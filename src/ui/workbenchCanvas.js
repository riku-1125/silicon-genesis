/**
 * SILICON GENESIS — Mobile-First Interactive Circuit Workbench Canvas
 *
 * Supports:
 *   - Tap-to-wire AND Drag-to-wire with generous touch hit areas (>=22px screen-space)
 *   - Tap-to-place chips from palette (with grid snap)
 *   - 1-finger chip dragging, 1-finger canvas pan, 2-finger pinch zoom, mouse wheel zoom
 *   - Fixed Left Input Switches & Right Output Lamps with live 4-bit decimal badges
 *   - Live glowing copper traces with flowing current pulses & oscillation sparks
 *   - Selection callbacks for mobile floating action pills (Duplicate / Inspect / Delete / Cut Wire)
 */

import { getChipDef, getChipPorts, getPinWidth, parsePinSpec, unpackBusVector } from '../engine/circuit.js';

const GRID = 16;
const BASE_BOARD_W = 760;
const RAIL_MARGIN = 12;
const RAIL_W = 92;
const LEFT_X = RAIL_MARGIN + RAIL_W / 2;       // 58 (switch box spans 12..104)
const PIN_STUB = 14;                           // Clear copper stem separating body from circular socket
const RAIL_TRACK_W = RAIL_MARGIN + RAIL_W + 8; // 112 visual rail divider; pin pad pokes out at 118 / (boardW - 118)
const NODE_MIN_X = RAIL_TRACK_W + 30;          // 142 so node left pins (x - 14 = 128) stay clear of rail pins (118)

function snap(v) {
  return Math.round(v / GRID) * GRID;
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function evalCubic(p0, p1, p2, p3, t) {
  const mt = 1 - t;
  const mt2 = mt * mt;
  const t2 = t * t;
  return {
    x: mt2 * mt * p0.x + 3 * mt2 * t * p1.x + 3 * mt * t2 * p2.x + t2 * t * p3.x,
    y: mt2 * mt * p0.y + 3 * mt2 * t * p1.y + 3 * mt * t2 * p2.y + t2 * t * p3.y,
  };
}

export class WorkbenchCanvas {
  constructor(canvas, callbacks = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.cb = callbacks;

    this.stage = null;
    this.circuit = null;
    this.customChips = {};
    this.simulator = null;
    this.inputBits = [];
    this.boardW = BASE_BOARD_W;
    this.boardH = 380;
    this.boardPadW = 0;
    this.boardPadH = 0;

    // Camera transform (screen = world * scale + offset)
    this.scale = 1;
    this.offsetX = 0;
    this.offsetY = 0;

    // Interactive states
    this.armedChipType = null;
    this.pendingPin = null;       // { role: 'src'|'dst', endpoint, x, y }
    this.wireDragPos = null;      // current world pointer while dragging a wire
    this.hoverPin = null;         // desktop hover halo pin
    this.selectedNodeId = null;
    this.selectedWireId = null;
    this.pinGuide = null;
    this.highlightTestPulse = 0;
    this.particles = [];

    // Pointer tracking (multi-touch ready)
    this.pointers = new Map();
    this.gesture = null;          // { kind: 'pan'|'dragNode'|'wire'|'pinch', ... }
    this.time = 0;
    this._raf = null;

    this._bindEvents();
  }

  setContext({ stage, circuit, customChips, simulator, inputBits, fit = false }) {
    const stageChanged = stage && stage !== this.stage;
    if (stage !== undefined) this.stage = stage;
    if (circuit !== undefined) this.circuit = circuit;
    if (customChips !== undefined) this.customChips = customChips;
    if (simulator !== undefined) this.simulator = simulator;
    if (inputBits !== undefined) this.inputBits = inputBits;

    if (this.stage) {
      this.boardH = Math.max(this.boardH, this._getMinBoardH());
    }

    if (stageChanged) {
      this.pinGuide = null;
      this.boardPadW = 0;
      this.boardPadH = 0;
    }

    if (stageChanged || fit) {
      this.pendingPin = null;
      this.wireDragPos = null;
      this.selectedNodeId = null;
      this.selectedWireId = null;
      this.armedChipType = null;
      this.fitToView();
      this._notifySelection();
    }
  }

  _getMinBoardH(isLandscape = false) {
    if (!this.stage) return isLandscape ? 350 : 460;
    const maxPins = Math.max(this.stage.inputs.length, this.stage.outputs.length);
    if (isLandscape) {
      return maxPins >= 8 ? 540 : maxPins >= 6 ? 440 : maxPins >= 4 ? 380 : 340;
    }
    return maxPins >= 8 ? 580 : maxPins >= 6 ? 500 : 460;
  }

  _rightX() {
    return this.boardW - LEFT_X;
  }

  setArmedChip(chipType) {
    this.armedChipType = chipType;
    if (chipType) {
      this.pendingPin = null;
      this.selectedNodeId = null;
      this.selectedWireId = null;
    }
    this._notifySelection();
  }

  clearSelection() {
    this.selectedNodeId = null;
    this.selectedWireId = null;
    this.pendingPin = null;
    this.wireDragPos = null;
    this._notifySelection();
  }

  setPinGuide(step) {
    this.pinGuide = step && step.supported ? step : null;
  }

  triggerTestFlash() {
    this.highlightTestPulse = 1.0;
  }

  spawnBurst(wx, wy, color = '#ffd166', count = 12) {
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + Math.random() * 0.4;
      const spd = 38 + Math.random() * 75;
      this.particles.push({
        x: wx,
        y: wy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 0.45 + Math.random() * 0.2,
        maxLife: 0.65,
        color,
        r: 2 + Math.random() * 2,
      });
    }
  }

  fitToView() {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width < 20 || rect.height < 20) return;
    const isLandscape = rect.width > rect.height * 1.25;
    const isShortLandscape = isLandscape && rect.height < 420;
    const padX = 6;
    const padTop = isShortLandscape ? 34 : 6;
    const padBottom = 6;
    const availW = Math.max(40, rect.width - padX * 2);
    const availH = Math.max(40, rect.height - padTop - padBottom);
    const minH = this._getMinBoardH(isLandscape);

    let maxNodeRight = BASE_BOARD_W;
    let maxNodeBottom = 0;
    for (const n of this.circuit?.nodes || []) {
      const dim = this.getChipDimensions(n.type);
      maxNodeRight = Math.max(maxNodeRight, n.x + dim.w + NODE_MIN_X);
      maxNodeBottom = Math.max(maxNodeBottom, n.y + dim.h + 24);
    }

    if (isLandscape) {
      // Landscape phone / tablet: keep buttons chunky on short screens and fill full widescreen width!
      const idealH = availH >= 460 ? Math.max(minH, Math.min(620, Math.round(availH * 0.96))) : minH;
      this.boardH = clamp(Math.max(idealH + this.boardPadH, maxNodeBottom), minH, 2000);
      const sy = availH / this.boardH;
      const wideWorldW = sy > 0 ? Math.floor(availW / sy) : BASE_BOARD_W;
      this.boardW = clamp(Math.max(BASE_BOARD_W + this.boardPadW, wideWorldW, maxNodeRight), BASE_BOARD_W, 2400);
    } else {
      // Portrait phone / tablet: expand boardH vertically so the PCB fills the entire workbench height!
      this.boardW = clamp(Math.max(BASE_BOARD_W + this.boardPadW, maxNodeRight), BASE_BOARD_W, 2400);
      const sx = availW / this.boardW;
      const portraitWorldH = sx > 0 ? Math.floor(availH / sx) : minH;
      this.boardH = clamp(Math.max(minH + this.boardPadH, portraitWorldH, maxNodeBottom), minH, 2000);
    }

    const sx = availW / this.boardW;
    const sy = availH / this.boardH;
    this.scale = clamp(Math.min(sx, sy), 0.34, 2.4);
    this.offsetX = (rect.width - this.boardW * this.scale) / 2;
    this.offsetY = padTop + (availH - this.boardH * this.scale) / 2;
  }

  expandBoard(dw = 220, dh = 180) {
    const prevW = this.boardW;
    const prevH = this.boardH;
    this.boardPadW = Math.min(1800, this.boardPadW + dw);
    this.boardPadH = Math.min(1400, this.boardPadH + dh);
    this.fitToView();
    return {
      boardW: this.boardW,
      boardH: this.boardH,
      expanded: this.boardW > prevW || this.boardH > prevH,
    };
  }

  shrinkBoard(dw = 220, dh = 180) {
    const prevW = this.boardW;
    const prevH = this.boardH;
    const prevPadW = this.boardPadW;
    const prevPadH = this.boardPadH;
    this.boardPadW = Math.max(0, this.boardPadW - dw);
    this.boardPadH = Math.max(0, this.boardPadH - dh);
    this.fitToView();
    return {
      boardW: this.boardW,
      boardH: this.boardH,
      shrunk: this.boardW < prevW || this.boardH < prevH,
      atMin: prevPadW === 0 && prevPadH === 0,
    };
  }

  zoomBy(factor) {
    const rect = this.canvas.getBoundingClientRect();
    const cx = rect.width / 2;
    const cy = rect.height / 2;
    const nextScale = clamp(this.scale * factor, 0.34, 2.5);
    const wx = (cx - this.offsetX) / this.scale;
    const wy = (cy - this.offsetY) / this.scale;
    this.scale = nextScale;
    this.offsetX = cx - wx * this.scale;
    this.offsetY = cy - wy * this.scale;
  }

  /** Finds a clean unoccupied board position for auto-placing a chip. */
  findOpenSpot(chipType, _didExpand = false) {
    const dim = this.getChipDimensions(chipType);
    const midX = this.boardW / 2;
    const minX = NODE_MIN_X;
    const maxX = Math.max(minX, this.boardW - NODE_MIN_X - dim.w);
    const minY = this.boardH >= 640 ? 96 : this.boardH >= 440 ? 64 : 52;
    const maxY = Math.max(minY, this.boardH - dim.h - 40);

    // If Pin Guide is prompting to place this chip at a ghost position, snap cleanly into it when free!
    if (
      this.pinGuide?.supported &&
      this.pinGuide.kind === 'place_node' &&
      this.pinGuide.chipType === chipType &&
      this.pinGuide.ghostPos
    ) {
      const gx = snap(clamp(this.pinGuide.ghostPos.x, minX, maxX));
      const gy = snap(clamp(this.pinGuide.ghostPos.y, minY, maxY));
      const overlapsGhost = (this.circuit?.nodes || []).some((n) => {
        const nd = this.getChipDimensions(n.type);
        return Math.abs(n.x - gx) < (dim.w + nd.w) * 0.45 && Math.abs(n.y - gy) < (dim.h + nd.h) * 0.45;
      });
      if (!overlapsGhost) return { x: gx, y: gy };
    }

    const cols = [midX - 150, midX - 50, midX + 50, midX + 150, midX - 100, midX, midX + 100];
    const rows = [
      this.boardH * 0.34,
      this.boardH * 0.50,
      this.boardH * 0.66,
      this.boardH * 0.24,
      this.boardH * 0.42,
      this.boardH * 0.58,
      this.boardH * 0.74,
      this.boardH * 0.82,
    ];
    for (const ry of rows) {
      for (const cx of cols) {
        const x = snap(clamp(cx - dim.w / 2, minX, maxX));
        const y = snap(clamp(ry - dim.h / 2, minY, maxY));
        const overlaps = (this.circuit?.nodes || []).some((n) => {
          const nd = this.getChipDimensions(n.type);
          return Math.abs(n.x - x) < (dim.w + nd.w) * 0.52 && Math.abs(n.y - y) < (dim.h + nd.h) * 0.52;
        });
        if (!overlaps) return { x, y };
      }
    }
    // Board is full — auto-expand once and pick the first clean slot in the new area!
    if (!_didExpand && this.boardW < 2400) {
      this.expandBoard(200, 140);
      return this.findOpenSpot(chipType, true);
    }
    return {
      x: snap(clamp(this.boardW / 2 - dim.w / 2 + ((Math.random() * 64) | 0) - 32, minX, maxX)),
      y: snap(clamp(this.boardH / 2 - dim.h / 2 + ((Math.random() * 64) | 0) - 32, minY, maxY)),
    };
  }

  /** Returns true if placing `chipType` at (x, y) overlaps another node (including pin lead margin). */
  _overlapsOtherNode(nodeId, chipType, x, y, padX = 16, padY = 12) {
    const dim = this.getChipDimensions(chipType);
    const l1 = x - padX;
    const r1 = x + dim.w + padX;
    const t1 = y - padY;
    const b1 = y + dim.h + padY;
    return (this.circuit?.nodes || []).some((n) => {
      if (n.id === nodeId) return false;
      const nd = this.getChipDimensions(n.type);
      const l2 = n.x;
      const r2 = n.x + nd.w;
      const t2 = n.y;
      const b2 = n.y + nd.h;
      return l1 < r2 && r1 > l2 && t1 < b2 && b1 > t2;
    });
  }

  /** Snaps a dropped node to the nearest unoccupied grid spot so chips never stack. */
  _resolveNonOverlappingSpot(node, rawX, rawY, fallbackX, fallbackY) {
    const dim = this.getChipDimensions(node.type);
    const minX = NODE_MIN_X;
    const maxX = Math.max(minX, this.boardW - NODE_MIN_X - dim.w);
    const minY = this.boardH >= 640 ? 78 : 48;
    const maxY = Math.max(minY, this.boardH - dim.h - 16);

    const sx = snap(clamp(rawX, minX, maxX));
    const sy = snap(clamp(rawY, minY, maxY));
    if (!this._overlapsOtherNode(node.id, node.type, sx, sy)) {
      return { x: sx, y: sy };
    }

    // Expanding square ring search on the snap grid for the closest free slot
    const step = 20;
    for (let ring = 1; ring <= 14; ring += 1) {
      let best = null;
      let bestDist = Infinity;
      for (let gx = -ring; gx <= ring; gx += 1) {
        for (let gy = -ring; gy <= ring; gy += 1) {
          if (Math.abs(gx) !== ring && Math.abs(gy) !== ring) continue;
          const cx = snap(clamp(sx + gx * step, minX, maxX));
          const cy = snap(clamp(sy + gy * step, minY, maxY));
          if (this._overlapsOtherNode(node.id, node.type, cx, cy)) continue;
          const d = Math.hypot(cx - sx, cy - sy);
          if (d < bestDist) {
            bestDist = d;
            best = { x: cx, y: cy };
          }
        }
      }
      if (best) return best;
    }
    return { x: fallbackX, y: fallbackY };
  }

  _isBusMode() {
    return Boolean(this.circuit?.busMode || this.stage?.busMode);
  }

  _getNodePorts(type) {
    const def = getChipDef(type, this.customChips);
    return getChipPorts(def, this._isBusMode());
  }

  _pinsWidthCompatible(pinA, pinB) {
    if (!pinA || !pinB || pinA.role === pinB.role) return false;
    const src = pinA.role === 'src' ? pinA : pinB;
    const dst = pinA.role === 'dst' ? pinA : pinB;
    const sw = src.width || 1;
    const dw = dst.width || 1;
    if (sw === dw) return true;
    if (sw === 1 && (src.chipType === 'CONST_0' || src.chipType === 'CONST_1')) return true;
    return false;
  }

  getChipDimensions(type) {
    const def = getChipDef(type, this.customChips);
    if (!def) return { w: 84, h: 56, pinStep: 28 };
    if (type === 'SW') return { w: 102, h: 66, pinStep: 28 };
    if (type === 'PULL') return { w: 96, h: 62, pinStep: 28 };
    if (type === 'CONST_1' || type === 'CONST_0') return { w: 78, h: 50, pinStep: 24 };
    const ports = this._getNodePorts(type);
    const maxPins = Math.max(ports.inputs.length, ports.outputs.length, 1);
    const pinStep = maxPins >= 8 ? 22 : maxPins >= 5 ? 25 : 28;
    const badgePad = def.nandCount > 0 && maxPins >= 3 ? 12 : 0;
    const h = Math.max(56, maxPins * pinStep + 22 + badgePad);
    const labelLen = Math.max((def.name || type).length, 4);
    const hasBusLabel = [...ports.inputs, ...ports.outputs].some((p) => getPinWidth(p) > 1);
    const w = hasBusLabel
      ? Math.max(118, Math.round(labelLen * 9.5 + 42))
      : maxPins >= 6
        ? Math.max(114, Math.round(labelLen * 9 + 36))
        : Math.max(86, Math.round(labelLen * 10 + 34));
    return { w, h, pinStep, badgePad };
  }

  _getRailMetrics(n) {
    const count = Math.max(1, n || 1);
    const hasGroups = Boolean(
      this.stage?.pinGroups?.inputs?.length || this.stage?.pinGroups?.outputs?.length
    );
    const isTallPortrait = this.boardH >= 760;
    const topMargin = this.boardH >= 640 ? 96 : this.boardH >= 440 ? 74 : 62;
    const bottomMargin = this.boardH >= 640 ? 64 : this.boardH >= 440 ? 38 : 26;
    const avail = Math.max(120, this.boardH - topMargin - bottomMargin);
    const idealStep = isTallPortrait
      ? (count <= 2 ? 176 : count <= 4 ? 148 : count <= 6 ? 124 : count <= 8 ? 106 : 94)
      : (count <= 2 ? 168 : count <= 4 ? 136 : count <= 6 ? 108 : count <= 8 ? 88 : 78);
    const totalSpan = count <= 1 ? 0 : Math.min(avail, (count - 1) * idealStep);
    const step = count <= 1 ? avail : totalSpan / (count - 1);
    const centerY = topMargin + avail / 2;
    const startY = count <= 1 ? centerY : centerY - totalSpan / 2;

    const preferredH = isTallPortrait
      ? (count <= 4 ? 66 : count <= 6 ? 60 : count <= 8 ? 54 : 50)
      : (count <= 4 ? 64 : count <= 6 ? 54 : count <= 8 ? 46 : 40);
    const minGap = hasGroups ? 22 : 12;
    const maxSafeH = count <= 1 ? preferredH : Math.max(30, Math.floor(step - minGap));
    const boxH = clamp(Math.min(preferredH, maxSafeH), 30, 66);

    return { startY, step, boxH };
  }

  _getInputRailPos(idx) {
    const n = this.stage?.inputs.length || 1;
    const { startY, step, boxH } = this._getRailMetrics(n);
    const y = n <= 1 ? startY : startY + idx * step;
    const boxX = LEFT_X - RAIL_W / 2;
    return {
      boxX,
      boxY: y - boxH / 2,
      boxW: RAIL_W,
      boxH,
      step,
      pinX: boxX + RAIL_W + PIN_STUB,
      pinY: y,
    };
  }

  _getOutputRailPos(idx) {
    const n = this.stage?.outputs.length || 1;
    const { startY, step, boxH } = this._getRailMetrics(n);
    const y = n <= 1 ? startY : startY + idx * step;
    const boxX = this._rightX() - RAIL_W / 2;
    return {
      boxX,
      boxY: y - boxH / 2,
      boxW: RAIL_W,
      boxH,
      step,
      pinX: boxX - PIN_STUB,
      pinY: y,
    };
  }

  _getNodePinPos(node, side, pinIdx) {
    const dim = this.getChipDimensions(node.type);
    const ports = this._getNodePorts(node.type);
    const pins = side === 'in' ? ports.inputs : ports.outputs;
    const n = pins.length;
    const bodyTop = node.y + 20;
    const bodyH = Math.max(24, dim.h - 20 - (dim.badgePad || 0));
    const totalH = (n - 1) * dim.pinStep;
    const startY = bodyTop + bodyH / 2 - totalH / 2;
    const y = n <= 1 ? bodyTop + bodyH / 2 : startY + pinIdx * dim.pinStep;
    const x = side === 'in' ? node.x - PIN_STUB : node.x + dim.w + PIN_STUB;
    return { x, y };
  }

  _getEndpointPos(ep) {
    if (ep.kind === 'input') {
      const r = this._getInputRailPos(ep.pin);
      return { x: r.pinX, y: r.pinY };
    }
    if (ep.kind === 'output') {
      const r = this._getOutputRailPos(ep.pin);
      return { x: r.pinX, y: r.pinY };
    }
    if (ep.kind === 'node') {
      const node = this.circuit?.nodes.find((n) => n.id === ep.nodeId);
      if (!node) return null;
      return this._getNodePinPos(node, ep._side || 'out', ep.pin);
    }
    return null;
  }

  _getWireCurve(wire) {
    const fromPos = this._getEndpointPos({ ...wire.from, _side: 'out' });
    const toPos = this._getEndpointPos({ ...wire.to, _side: 'in' });
    if (!fromPos || !toPos) return null;
    const dx = toPos.x - fromPos.x;
    // Feedback loop (wire going right-to-left) arches smoothly outward so it's super readable!
    if (dx < 24) {
      const loopSpan = clamp(Math.abs(dx) * 0.45 + 56, 56, 145);
      const bendY = fromPos.y < this.boardH / 2 ? -36 : 36;
      return {
        p0: fromPos,
        p1: { x: fromPos.x + loopSpan, y: fromPos.y + bendY },
        p2: { x: toPos.x - loopSpan, y: toPos.y + bendY },
        p3: toPos,
      };
    }
    const ctrl = clamp(dx * 0.45, 32, 130);
    return {
      p0: fromPos,
      p1: { x: fromPos.x + ctrl, y: fromPos.y },
      p2: { x: toPos.x - ctrl, y: toPos.y },
      p3: toPos,
    };
  }

  _screenToWorld(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    return {
      x: (sx - this.offsetX) / this.scale,
      y: (sy - this.offsetY) / this.scale,
      sx,
      sy,
    };
  }

  /** Collects all interactive pins for hit testing and highlighting. */
  _allPins() {
    const pins = [];
    if (!this.stage || !this.circuit) return pins;

    // External inputs act as signal SOURCES ('src')
    for (let i = 0; i < this.stage.inputs.length; i++) {
      const r = this._getInputRailPos(i);
      const lbl = this.stage.inputs[i];
      pins.push({
        role: 'src',
        endpoint: { kind: 'input', pin: i },
        x: r.pinX,
        y: r.pinY,
        label: lbl,
        width: getPinWidth(lbl),
        chipType: null,
      });
    }
    // External outputs act as signal DESTINATIONS ('dst')
    for (let i = 0; i < this.stage.outputs.length; i++) {
      const r = this._getOutputRailPos(i);
      const lbl = this.stage.outputs[i];
      pins.push({
        role: 'dst',
        endpoint: { kind: 'output', pin: i },
        x: r.pinX,
        y: r.pinY,
        label: lbl,
        width: getPinWidth(lbl),
        chipType: null,
      });
    }
    // Node pins
    for (const node of this.circuit.nodes) {
      const def = getChipDef(node.type, this.customChips);
      if (!def) continue;
      const ports = this._getNodePorts(node.type);
      ports.inputs.forEach((lbl, idx) => {
        const p = this._getNodePinPos(node, 'in', idx);
        pins.push({
          role: 'dst',
          endpoint: { kind: 'node', nodeId: node.id, pin: idx },
          x: p.x,
          y: p.y,
          label: lbl,
          width: getPinWidth(lbl),
          chipType: node.type,
        });
      });
      ports.outputs.forEach((lbl, idx) => {
        const p = this._getNodePinPos(node, 'out', idx);
        pins.push({
          role: 'src',
          endpoint: { kind: 'node', nodeId: node.id, pin: idx },
          x: p.x,
          y: p.y,
          label: lbl,
          width: getPinWidth(lbl),
          chipType: node.type,
        });
      });
    }
    return pins;
  }

  _hitTestPin(wx, wy, filterRole = null, { dropGenerous = false } = {}) {
    // Clamp world radius so pins stay easy to hit on mobile WITHOUT swallowing chip bodies or input buttons!
    const hitR = dropGenerous
      ? clamp(28 / this.scale, 24, 44)
      : clamp(21 / this.scale, 18, 30);
    let best = null;
    let bestDist = hitR;
    for (const pin of this._allPins()) {
      if (filterRole && pin.role !== filterRole) continue;
      const d = Math.hypot(pin.x - wx, pin.y - wy);
      if (d < bestDist) {
        bestDist = d;
        best = pin;
      }
    }
    return best;
  }

  _hitTestInputSwitch(wx, wy) {
    if (!this.stage) return -1;
    const n = this.stage.inputs.length;
    for (let i = 0; i < n; i++) {
      const r = this._getInputRailPos(i);
      // Generous non-overlapping vertical touch padding + full left-edge reach!
      const halfGap = n <= 1 ? 22 : Math.max(4, Math.floor((r.step - r.boxH) / 2) - 1);
      const padY = Math.min(20, halfGap);
      if (wx >= 0 && wx <= r.boxX + r.boxW + 2 && wy >= r.boxY - padY && wy <= r.boxY + r.boxH + padY) {
        return i;
      }
    }
    return -1;
  }

  _hitTestOutputLamp(wx, wy) {
    if (!this.stage) return -1;
    const n = this.stage.outputs.length;
    for (let i = 0; i < n; i++) {
      const r = this._getOutputRailPos(i);
      const halfGap = n <= 1 ? 22 : Math.max(4, Math.floor((r.step - r.boxH) / 2) - 1);
      const padY = Math.min(20, halfGap);
      if (wx >= r.boxX - 2 && wx <= this.boardW && wy >= r.boxY - padY && wy <= r.boxY + r.boxH + padY) {
        return i;
      }
    }
    return -1;
  }

  _hitTestNode(wx, wy) {
    if (!this.circuit) return null;
    for (let i = this.circuit.nodes.length - 1; i >= 0; i--) {
      const node = this.circuit.nodes[i];
      const dim = this.getChipDimensions(node.type);
      // Exact chip interior body (+2px top/bottom comfort); pins sit outside at +/- PIN_STUB (14px)!
      if (wx >= node.x - 1 && wx <= node.x + dim.w + 1 && wy >= node.y - 2 && wy <= node.y + dim.h + 2) {
        return node;
      }
    }
    return null;
  }

  _hitTestWire(wx, wy) {
    if (!this.circuit) return null;
    const tol = clamp(15 / this.scale, 12, 22);
    let best = null;
    let bestDist = tol;
    for (const wire of this.circuit.wires) {
      const curve = this._getWireCurve(wire);
      if (!curve) continue;
      for (let s = 1; s < 16; s++) {
        const pt = evalCubic(curve.p0, curve.p1, curve.p2, curve.p3, s / 16);
        const d = Math.hypot(pt.x - wx, pt.y - wy);
        if (d < bestDist) {
          bestDist = d;
          best = wire;
        }
      }
    }
    return best;
  }

  _tryCompleteWire(pinA, pinB) {
    if (!pinA || !pinB || pinA.role === pinB.role) return false;
    if (!this._pinsWidthCompatible(pinA, pinB)) {
      const sw = pinA.width || 1;
      const dw = pinB.width || 1;
      this.cb.onWireError?.(`ビット幅が合いません（${sw}bit と ${dw}bit）。同じ幅同士で繋ぐか、SPLIT/JOIN コネクタを使おう！`);
      this.pendingPin = null;
      this.wireDragPos = null;
      return false;
    }
    const src = pinA.role === 'src' ? pinA.endpoint : pinB.endpoint;
    const dst = pinA.role === 'dst' ? pinA.endpoint : pinB.endpoint;
    const dstPos = pinA.role === 'dst' ? pinA : pinB;
    if (dstPos && typeof dstPos.x === 'number') {
      this.spawnBurst(dstPos.x, dstPos.y, '#52e3b6', 10);
    }
    this.pendingPin = null;
    this.wireDragPos = null;
    this.cb.onConnectWire?.(src, dst);
    return true;
  }

  _notifySelection() {
    this.cb.onSelectionChange?.({
      nodeId: this.selectedNodeId,
      wireId: this.selectedWireId,
      pendingPin: this.pendingPin,
      armedChipType: this.armedChipType,
    });
  }

  _bindEvents() {
    const el = this.canvas;

    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      el.setPointerCapture?.(e.pointerId);
      const pt = this._screenToWorld(e.clientX, e.clientY);
      this.pointers.set(e.pointerId, { clientX: e.clientX, clientY: e.clientY });

      // Two-finger pinch zoom
      if (this.pointers.size === 2) {
        const [p1, p2] = Array.from(this.pointers.values());
        const rect = el.getBoundingClientRect();
        this.gesture = {
          kind: 'pinch',
          startDist: Math.hypot(p2.clientX - p1.clientX, p2.clientY - p1.clientY) || 1,
          startScale: this.scale,
          midX: (p1.clientX + p2.clientX) / 2 - rect.left,
          midY: (p1.clientY + p2.clientY) / 2 - rect.top,
          startOffsetX: this.offsetX,
          startOffsetY: this.offsetY,
        };
        this.wireDragPos = null;
        return;
      }

      // 1. Armed chip placement
      if (this.armedChipType) {
        const dim = this.getChipDimensions(this.armedChipType);
        const minX = NODE_MIN_X;
        const maxX = Math.max(minX, this.boardW - NODE_MIN_X - dim.w);
        const minY = this.boardH >= 640 ? 84 : 52;
        const x = snap(clamp(pt.x - dim.w / 2, minX, maxX));
        const y = snap(clamp(pt.y - dim.h / 2, minY, this.boardH - dim.h - 20));
        const type = this.armedChipType;
        this.armedChipType = null;
        this.cb.onPlaceChip?.(type, x, y);
        this._notifySelection();
        return;
      }

      // 2. If already in Tap-to-Wire mode, prioritize completing onto a compatible target pin (or rail switch/lamp!)
      if (this.pendingPin) {
        const neededRole = this.pendingPin.role === 'src' ? 'dst' : 'src';
        const targetPin = this._hitTestPin(pt.x, pt.y, neededRole, { dropGenerous: true });
        if (targetPin) {
          this._tryCompleteWire(this.pendingPin, targetPin);
          this._notifySelection();
          return;
        }
        // Convenience: tapping anywhere on the output lamp or input switch body while wiring completes it!
        if (neededRole === 'dst') {
          const outIdx = this._hitTestOutputLamp(pt.x, pt.y);
          if (outIdx >= 0) {
            const r = this._getOutputRailPos(outIdx);
            const lbl = this.stage.outputs[outIdx];
            this._tryCompleteWire(this.pendingPin, {
              role: 'dst',
              endpoint: { kind: 'output', pin: outIdx },
              x: r.pinX,
              y: r.pinY,
              label: lbl,
              width: getPinWidth(lbl),
            });
            this._notifySelection();
            return;
          }
        } else {
          const inIdx = this._hitTestInputSwitch(pt.x, pt.y);
          if (inIdx >= 0) {
            const r = this._getInputRailPos(inIdx);
            const lbl = this.stage.inputs[inIdx];
            this._tryCompleteWire(this.pendingPin, {
              role: 'src',
              endpoint: { kind: 'input', pin: inIdx },
              x: r.pinX,
              y: r.pinY,
              label: lbl,
              width: getPinWidth(lbl),
            });
            this._notifySelection();
            return;
          }
        }
      }

      // 3. Input toggle switch body FIRST -> tapping 1-bit toggles 0<->1; tapping bus switch left/right steps -1/+1!
      const inIdx = this._hitTestInputSwitch(pt.x, pt.y);
      if (inIdx >= 0) {
        this.pendingPin = null;
        this.selectedNodeId = null;
        this.selectedWireId = null;
        const r = this._getInputRailPos(inIdx);
        const w = getPinWidth(this.stage.inputs[inIdx]);
        const delta = w > 1 ? (pt.x < r.boxX + r.boxW * 0.44 ? -1 : 1) : 1;
        this.cb.onToggleInput?.(inIdx, delta);
        this._notifySelection();
        return;
      }

      // 4. Placed chip body SECOND -> touching inside a module ALWAYS selects & moves it (never stolen by pins or underlying wires!)
      const node = this._hitTestNode(pt.x, pt.y);
      if (node) {
        this.pendingPin = null;
        this.selectedWireId = null;
        this.selectedNodeId = node.id;
        this.gesture = {
          kind: 'dragNode',
          nodeId: node.id,
          origX: node.x,
          origY: node.y,
          startWX: pt.x,
          startWY: pt.y,
          moved: false,
        };
        this.cb.onGrabChip?.(node.id);
        this._notifySelection();
        return;
      }

      // 5. Pin socket hit test -> starts both tap-to-wire AND drag-to-wire cleanly from protruding copper pads
      const hitPin = this._hitTestPin(pt.x, pt.y);
      if (hitPin) {
        this.selectedNodeId = null;
        this.selectedWireId = null;
        this.gesture = {
          kind: 'wire',
          startPin: hitPin,
          startX: e.clientX,
          startY: e.clientY,
          moved: false,
        };
        this.wireDragPos = { x: pt.x, y: pt.y };
        return;
      }

      // 6. Output lamp body -> start wiring from output pin
      const outIdx = this._hitTestOutputLamp(pt.x, pt.y);
      if (outIdx >= 0) {
        const r = this._getOutputRailPos(outIdx);
        const lbl = this.stage.outputs[outIdx];
        const lampPin = {
          role: 'dst',
          endpoint: { kind: 'output', pin: outIdx },
          x: r.pinX,
          y: r.pinY,
          label: lbl,
          width: getPinWidth(lbl),
        };
        this.selectedNodeId = null;
        this.selectedWireId = null;
        this.gesture = {
          kind: 'wire',
          startPin: lampPin,
          startX: e.clientX,
          startY: e.clientY,
          moved: false,
        };
        this.wireDragPos = { x: pt.x, y: pt.y };
        return;
      }

      // 7. Wire hit test (strictly BEHIND chips & pins) -> select (or tap again to snip!)
      const wire = this._hitTestWire(pt.x, pt.y);
      if (wire) {
        this.pendingPin = null;
        this.selectedNodeId = null;
        if (this.selectedWireId === wire.id) {
          this.selectedWireId = null;
          this.cb.onDeleteWire?.(wire.id);
        } else {
          this.selectedWireId = wire.id;
        }
        this._notifySelection();
        return;
      }

      // 8. Empty space -> pan camera (and clear pending wire/selection on simple tap)
      this.gesture = {
        kind: 'pan',
        startX: e.clientX,
        startY: e.clientY,
        origOffsetX: this.offsetX,
        origOffsetY: this.offsetY,
        moved: false,
      };
    });

    el.addEventListener('pointermove', (e) => {
      if (!this.pointers.has(e.pointerId)) {
        // Desktop / mouse / pen hover feedback (zero impact on touch!)
        if (e.pointerType !== 'touch' && !this.gesture && this.stage && this.circuit) {
          const pt = this._screenToWorld(e.clientX, e.clientY);
          const filterRole = this.pendingPin ? (this.pendingPin.role === 'src' ? 'dst' : 'src') : null;
          const pin = this._hitTestPin(pt.x, pt.y, filterRole);
          this.hoverPin = pin;
          if (this.armedChipType) el.style.cursor = 'copy';
          else if (pin) el.style.cursor = 'crosshair';
          else if (this._hitTestInputSwitch(pt.x, pt.y) >= 0) el.style.cursor = 'pointer';
          else if (this._hitTestNode(pt.x, pt.y)) el.style.cursor = 'grab';
          else if (this._hitTestOutputLamp(pt.x, pt.y) >= 0 || this._hitTestWire(pt.x, pt.y)) el.style.cursor = 'pointer';
          else el.style.cursor = 'default';
        }
        return;
      }
      this.pointers.set(e.pointerId, { clientX: e.clientX, clientY: e.clientY });

      if (!this.gesture) return;

      if (this.gesture.kind === 'pinch' && this.pointers.size === 2) {
        const [p1, p2] = Array.from(this.pointers.values());
        const dist = Math.hypot(p2.clientX - p1.clientX, p2.clientY - p1.clientY) || 1;
        const nextScale = clamp(this.gesture.startScale * (dist / this.gesture.startDist), 0.36, 2.5);
        const worldMidX = (this.gesture.midX - this.gesture.startOffsetX) / this.gesture.startScale;
        const worldMidY = (this.gesture.midY - this.gesture.startOffsetY) / this.gesture.startScale;
        this.scale = nextScale;
        this.offsetX = this.gesture.midX - worldMidX * this.scale;
        this.offsetY = this.gesture.midY - worldMidY * this.scale;
        return;
      }

      const pt = this._screenToWorld(e.clientX, e.clientY);

      if (this.gesture.kind === 'wire') {
        if (Math.hypot(e.clientX - this.gesture.startX, e.clientY - this.gesture.startY) > 10) {
          this.gesture.moved = true;
        }
        this.wireDragPos = { x: pt.x, y: pt.y };
        return;
      }

      if (this.gesture.kind === 'dragNode') {
        el.style.cursor = 'grabbing';
        const dx = pt.x - this.gesture.startWX;
        const dy = pt.y - this.gesture.startWY;
        if (Math.hypot(dx, dy) > 4) this.gesture.moved = true;
        const node = this.circuit?.nodes.find((n) => n.id === this.gesture.nodeId);
        if (node) {
          const dim = this.getChipDimensions(node.type);
          const minX = NODE_MIN_X;
          const maxX = Math.max(minX, this.boardW - NODE_MIN_X - dim.w);
          const minY = this.boardH >= 640 ? 78 : 48;
          // Smooth continuous drag while moving; snaps crisply to grid on pointer release!
          node.x = clamp(this.gesture.origX + dx, minX, maxX);
          node.y = clamp(this.gesture.origY + dy, minY, this.boardH - dim.h - 16);
        }
        return;
      }

      if (this.gesture.kind === 'pan') {
        const dx = e.clientX - this.gesture.startX;
        const dy = e.clientY - this.gesture.startY;
        if (Math.hypot(dx, dy) > 6) this.gesture.moved = true;
        this.offsetX = this.gesture.origOffsetX + dx;
        this.offsetY = this.gesture.origOffsetY + dy;
      }
    });

    el.addEventListener('pointerleave', () => {
      this.hoverPin = null;
      if (!this.gesture) el.style.cursor = 'default';
    });

    const endPointer = (e) => {
      const wasGesture = this.gesture;
      this.pointers.delete(e.pointerId);

      if (wasGesture?.kind === 'wire') {
        const pt = this._screenToWorld(e.clientX, e.clientY);
        const neededRole = wasGesture.startPin.role === 'src' ? 'dst' : 'src';
        let dropPin = this._hitTestPin(pt.x, pt.y, neededRole, { dropGenerous: true });
        // Also allow dropping a dragged wire straight onto an Output Lamp or Input Switch body!
        if (!dropPin && wasGesture.moved) {
          if (neededRole === 'dst') {
            const outIdx = this._hitTestOutputLamp(pt.x, pt.y);
            if (outIdx >= 0) {
              const r = this._getOutputRailPos(outIdx);
              dropPin = { role: 'dst', endpoint: { kind: 'output', pin: outIdx }, x: r.pinX, y: r.pinY };
            }
          } else {
            const inIdx = this._hitTestInputSwitch(pt.x, pt.y);
            if (inIdx >= 0) {
              const r = this._getInputRailPos(inIdx);
              dropPin = { role: 'src', endpoint: { kind: 'input', pin: inIdx }, x: r.pinX, y: r.pinY };
            }
          }
        }
        if (wasGesture.moved && dropPin) {
          this._tryCompleteWire(wasGesture.startPin, dropPin);
        } else if (!wasGesture.moved) {
          // Quick tap on a pin toggles Tap-to-Wire mode!
          if (
            this.pendingPin &&
            this.pendingPin.x === wasGesture.startPin.x &&
            this.pendingPin.y === wasGesture.startPin.y
          ) {
            this.pendingPin = null;
          } else {
            this.pendingPin = wasGesture.startPin;
          }
        } else {
          this.pendingPin = null;
        }
        this.wireDragPos = null;
        this._notifySelection();
      } else if (wasGesture?.kind === 'dragNode' && wasGesture.moved) {
        const node = this.circuit?.nodes.find((n) => n.id === wasGesture.nodeId);
        if (node) {
          const resolved = this._resolveNonOverlappingSpot(
            node,
            node.x,
            node.y,
            wasGesture.origX,
            wasGesture.origY
          );
          node.x = resolved.x;
          node.y = resolved.y;
          this.cb.onMoveChip?.(node.id, node.x, node.y);
        }
      } else if (wasGesture?.kind === 'pan' && !wasGesture.moved) {
        if (this.pendingPin || this.selectedNodeId || this.selectedWireId) {
          this.pendingPin = null;
          this.selectedNodeId = null;
          this.selectedWireId = null;
          this._notifySelection();
        }
      }

      if (this.pointers.size === 0) {
        this.gesture = null;
      }
    };

    el.addEventListener('pointerup', endPointer);
    el.addEventListener('pointercancel', endPointer);

    // Desktop scroll-wheel zoom
    el.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        const rect = el.getBoundingClientRect();
        const mx = e.clientX - rect.left;
        const my = e.clientY - rect.top;
        const factor = e.deltaY < 0 ? 1.12 : 0.89;
        const nextScale = clamp(this.scale * factor, 0.42, 2.5);
        const wx = (mx - this.offsetX) / this.scale;
        const wy = (my - this.offsetY) / this.scale;
        this.scale = nextScale;
        this.offsetX = mx - wx * this.scale;
        this.offsetY = my - wy * this.scale;
      },
      { passive: false }
    );
  }

  start() {
    if (this._raf) return;
    let last = performance.now();
    const loop = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      this.time += dt;
      if (this.highlightTestPulse > 0) {
        this.highlightTestPulse = Math.max(0, this.highlightTestPulse - dt * 1.8);
      }
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.92;
        p.vy *= 0.92;
        p.life -= dt;
        if (p.life <= 0) this.particles.splice(i, 1);
      }
      this.render();
      this._raf = requestAnimationFrame(loop);
    };
    this._raf = requestAnimationFrame(loop);
  }

  stop() {
    if (this._raf) {
      cancelAnimationFrame(this._raf);
      this._raf = null;
    }
  }

  _resizeIfNeeded() {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.round(rect.width * dpr));
    const h = Math.max(1, Math.round(rect.height * dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
      this.fitToView();
    }
    return { w: rect.width, h: rect.height, dpr };
  }

  render() {
    const { w, h, dpr } = this._resizeIfNeeded();
    if (w < 10 || h < 10) return;
    const ctx = this.ctx;
    ctx.save();
    ctx.scale(dpr, dpr);

    // Outer recessed dark steel chassis
    ctx.fillStyle = '#0d131a';
    ctx.fillRect(0, 0, w, h);

    if (!this.stage || !this.circuit) {
      ctx.restore();
      return;
    }

    // Apply camera transform
    ctx.save();
    ctx.translate(this.offsetX, this.offsetY);
    ctx.scale(this.scale, this.scale);

    this._drawBoardFrame(ctx);
    this._drawPinGroupBadges(ctx);
    this._drawWires(ctx);
    this._drawLiveWirePreview(ctx);
    this._drawInputRail(ctx);
    this._drawOutputRail(ctx);
    this._drawNodes(ctx);
    this._drawWiringTargetHighlights(ctx);
    this._drawPinGuide(ctx);
    this._drawParticles(ctx);

    ctx.restore();

    // Subtle status pill at top-center of workbench if armed / dragging / wiring
    if (this.armedChipType) {
      const def = getChipDef(this.armedChipType, this.customChips);
      const hintLabel = def?.shortRuleJa || def?.titleJa || '';
      const hint = hintLabel ? `｜${hintLabel}` : '';
      this._drawCanvasBanner(ctx, w, h, `[${def?.name || this.armedChipType}] 置く場所をタップ${hint}`, '#ffb347', 'plus');
    } else if (this.gesture?.kind === 'dragNode' && this.gesture.moved) {
      this._drawCanvasBanner(ctx, w, h, 'モジュールを移動中（指を離すと配置）', '#ffd166', 'move');
    } else if (this.pendingPin) {
      const msg =
        this.pendingPin.role === 'src'
          ? '接続先の「入力ピン（丸印）」をタップ'
          : '接続元の「出力ピン（丸印）」をタップ';
      this._drawCanvasBanner(ctx, w, h, msg, '#52e3b6', 'wire');
    } else if (this.simulator?.unstable) {
      this._drawCanvasBanner(ctx, w, h, '信号が無限ループ（発振）しています！', '#ff6b6b', 'warn');
    }

    ctx.restore();
  }

  _drawCanvasBanner(ctx, w, h, text, accent, iconKind = null) {
    ctx.save();
    ctx.font = 'bold 11.5px -apple-system, BlinkMacSystemFont, "Hiragino Sans", sans-serif';
    const iconSlot = iconKind ? 18 : 0;
    const textW = ctx.measureText(text).width;
    const tw = Math.min(w - 20, textW + 24 + iconSlot);
    const x = (w - tw) / 2;
    const y = this.pinGuide ? (h < 320 ? 74 : 92) : 46;
    const cy = y + 13;
    ctx.fillStyle = 'rgba(12, 18, 25, 0.94)';
    this._roundRect(ctx, x, y, tw, 26, 13);
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    if (iconKind) {
      const ix = x + 15;
      ctx.save();
      ctx.strokeStyle = accent;
      ctx.fillStyle = accent;
      ctx.lineWidth = 1.5;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      if (iconKind === 'plus') {
        ctx.beginPath();
        ctx.moveTo(ix - 4, cy);
        ctx.lineTo(ix + 4, cy);
        ctx.moveTo(ix, cy - 4);
        ctx.lineTo(ix, cy + 4);
        ctx.stroke();
      } else if (iconKind === 'move') {
        ctx.beginPath();
        ctx.moveTo(ix - 5, cy);
        ctx.lineTo(ix + 5, cy);
        ctx.moveTo(ix, cy - 5);
        ctx.lineTo(ix, cy + 5);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(ix - 3.2, cy - 2);
        ctx.lineTo(ix - 5.2, cy);
        ctx.lineTo(ix - 3.2, cy + 2);
        ctx.moveTo(ix + 3.2, cy - 2);
        ctx.lineTo(ix + 5.2, cy);
        ctx.lineTo(ix + 3.2, cy + 2);
        ctx.moveTo(ix - 2, cy - 3.2);
        ctx.lineTo(ix, cy - 5.2);
        ctx.lineTo(ix + 2, cy - 3.2);
        ctx.moveTo(ix - 2, cy + 3.2);
        ctx.lineTo(ix, cy + 5.2);
        ctx.lineTo(ix + 2, cy + 3.2);
        ctx.stroke();
      } else if (iconKind === 'wire') {
        ctx.beginPath();
        ctx.moveTo(ix + 1, cy - 5.5);
        ctx.lineTo(ix - 3.8, cy + 0.5);
        ctx.lineTo(ix, cy + 0.5);
        ctx.lineTo(ix - 1, cy + 5.5);
        ctx.lineTo(ix + 3.8, cy - 0.5);
        ctx.lineTo(ix, cy - 0.5);
        ctx.closePath();
        ctx.fill();
      } else if (iconKind === 'warn') {
        ctx.beginPath();
        ctx.moveTo(ix, cy - 5);
        ctx.lineTo(ix + 5.5, cy + 4.5);
        ctx.lineTo(ix - 5.5, cy + 4.5);
        ctx.closePath();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(ix, cy - 1.7);
        ctx.lineTo(ix, cy + 1.4);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(ix, cy + 3.1, 0.75, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.fillStyle = accent;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, w / 2 + iconSlot / 2, y + 13.5, tw - 16 - iconSlot);
    ctx.restore();
  }

  _drawBoardFrame(ctx) {
    const bw = this.boardW;
    // PCB dark emerald-slate surface
    ctx.fillStyle = '#111a22';
    this._roundRect(ctx, 4, 4, bw - 8, this.boardH - 8, 12);
    ctx.fill();

    // Subtle vintage PCB copper trace artwork + brass corner mounting rivets
    ctx.strokeStyle = 'rgba(184, 138, 72, 0.07)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(124, 34);
    ctx.lineTo(186, 34);
    ctx.lineTo(206, 54);
    ctx.moveTo(bw - 224, this.boardH - 34);
    ctx.lineTo(bw - 296, this.boardH - 34);
    ctx.lineTo(bw - 316, this.boardH - 54);
    ctx.stroke();

    const rivets = [
      [14, 14],
      [bw - 14, 14],
      [14, this.boardH - 14],
      [bw - 14, this.boardH - 14],
    ];
    for (const [rx, ry] of rivets) {
      ctx.beginPath();
      ctx.arc(rx, ry, 3.5, 0, Math.PI * 2);
      ctx.fillStyle = '#2a3642';
      ctx.fill();
      ctx.strokeStyle = 'rgba(184, 138, 72, 0.45)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // Subtle solder-dot grid
    ctx.fillStyle = 'rgba(130, 165, 195, 0.14)';
    for (let x = RAIL_TRACK_W + 14; x <= bw - RAIL_TRACK_W - 14; x += GRID * 2) {
      for (let y = 24; y <= this.boardH - 20; y += GRID * 2) {
        ctx.fillRect(x - 1, y - 1, 2, 2);
      }
    }

    // Left / Right rail separation tracks
    ctx.fillStyle = 'rgba(8, 13, 18, 0.55)';
    ctx.fillRect(8, 10, RAIL_TRACK_W - 8, this.boardH - 20);
    ctx.fillRect(bw - RAIL_TRACK_W, 10, RAIL_TRACK_W - 8, this.boardH - 20);

    ctx.strokeStyle = 'rgba(220, 160, 75, 0.2)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(RAIL_TRACK_W, 12);
    ctx.lineTo(RAIL_TRACK_W, this.boardH - 12);
    ctx.moveTo(bw - RAIL_TRACK_W, 12);
    ctx.lineTo(bw - RAIL_TRACK_W, this.boardH - 12);
    ctx.stroke();

    // Rail headers (positioned cleanly above first pin, or bottom ONLY if clear of last switch!)
    const nIn = this.stage?.inputs.length || 1;
    const nOut = this.stage?.outputs.length || 1;
    const firstIn = this._getInputRailPos(0);
    const lastIn = this._getInputRailPos(nIn - 1);
    const firstOut = this._getOutputRailPos(0);
    const lastOut = this._getOutputRailPos(nOut - 1);
    const hasInGroup = Boolean(this.stage?.pinGroups?.inputs?.length);
    const hasOutGroup = Boolean(this.stage?.pinGroups?.outputs?.length);
    const inHeaderY = firstIn.boxY - (hasInGroup ? 28 : 14);
    const outHeaderY = firstOut.boxY - (hasOutGroup ? 28 : 14);
    const inSafeTop = this.boardH >= 440 ? 84 : 62;
    const inHasBottomRoom = lastIn.boxY + lastIn.boxH + 18 <= this.boardH - 8;
    const outHasBottomRoom = lastOut.boxY + lastOut.boxH + 18 <= this.boardH - 8;
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'center';
    if (inHeaderY >= inSafeTop) {
      ctx.fillStyle = 'rgba(235, 182, 102, 0.72)';
      ctx.fillText('INPUT (タップ切替)', LEFT_X, inHeaderY, RAIL_W + 6);
    } else if (!hasInGroup && inHasBottomRoom) {
      ctx.fillStyle = 'rgba(235, 182, 102, 0.72)';
      ctx.fillText('INPUT (タップ切替)', LEFT_X, this.boardH - 14, RAIL_W + 6);
    }
    if (outHeaderY >= 24) {
      ctx.fillStyle = 'rgba(82, 227, 182, 0.75)';
      ctx.fillText('OUTPUT', this._rightX(), outHeaderY);
    } else if (!hasOutGroup && outHasBottomRoom) {
      ctx.fillStyle = 'rgba(82, 227, 182, 0.75)';
      ctx.fillText('OUTPUT', this._rightX(), this.boardH - 14);
    }

    // Outer riveted border
    ctx.strokeStyle =
      this.highlightTestPulse > 0
        ? `rgba(82, 227, 182, ${0.4 + this.highlightTestPulse * 0.6})`
        : 'rgba(180, 145, 95, 0.35)';
    ctx.lineWidth = 2;
    this._roundRect(ctx, 4, 4, bw - 8, this.boardH - 8, 12);
    ctx.stroke();

    // Empty workbench hint for complete beginners
    if (
      this.circuit.nodes.length === 0 &&
      !this.armedChipType &&
      !(this.pinGuide?.supported && this.pinGuide.kind === 'place_node')
    ) {
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = 'rgba(175, 198, 218, 0.34)';
      ctx.font = 'bold 14.5px -apple-system, BlinkMacSystemFont, "Hiragino Sans", sans-serif';
      ctx.fillText('下のパレットから部品をタップして配置', bw / 2, this.boardH / 2 - 14);
      ctx.font = '12.5px -apple-system, BlinkMacSystemFont, "Hiragino Sans", sans-serif';
      ctx.fillText('部品の本体ドラッグで移動 ／ 丸ピン同士で配線！', bw / 2, this.boardH / 2 + 12);
      ctx.restore();
    }
  }

  _drawPinGroupBadges(ctx) {
    const groups = this.stage?.pinGroups;
    if (!groups) return;

    const drawGroups = (list, side) => {
      if (!list) return;
      for (const g of list) {
        const firstIdx = g.indices[0];
        const lastIdx = g.indices[g.indices.length - 1];
        const p0 = side === 'in' ? this._getInputRailPos(firstIdx) : this._getOutputRailPos(firstIdx);
        const p1 = side === 'in' ? this._getInputRailPos(lastIdx) : this._getOutputRailPos(lastIdx);
        const bits = side === 'in' ? this.inputBits : (this.simulator ? this.simulator.getOutputs() : []);
        let val = 0;
        g.indices.forEach((pinIdx, bitPos) => {
          if (bits[pinIdx]) val |= 1 << bitPos;
        });

        const bx = side === 'in' ? 6 : this.boardW - 6;
        ctx.save();
        ctx.strokeStyle = side === 'in' ? 'rgba(255, 179, 71, 0.6)' : 'rgba(82, 227, 182, 0.62)';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(bx + (side === 'in' ? 5 : -5), p0.boxY + 5);
        ctx.lineTo(bx, p0.boxY + 5);
        ctx.lineTo(bx, p1.boxY + p1.boxH - 5);
        ctx.lineTo(bx + (side === 'in' ? 5 : -5), p1.boxY + p1.boxH - 5);
        ctx.stroke();

        // Compact crisp decimal readout pill directly above the group
        const badgeText = `${g.label}=${val}`;
        ctx.font = 'bold 11px monospace';
        const bw = ctx.measureText(badgeText).width + 10;
        const rx = side === 'in' ? RAIL_MARGIN : this.boardW - RAIL_MARGIN - bw;
        const ry = p0.boxY - 19;
        ctx.fillStyle = 'rgba(13, 21, 29, 0.94)';
        this._roundRect(ctx, rx, ry, bw, 16, 5);
        ctx.fill();
        ctx.strokeStyle = side === 'in' ? 'rgba(255, 179, 71, 0.7)' : 'rgba(82, 227, 182, 0.7)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.fillStyle = side === 'in' ? '#ffd166' : '#52e3b6';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(badgeText, rx + bw / 2, ry + 8.5);
        ctx.restore();
      }
    };

    drawGroups(groups.inputs, 'in');
    drawGroups(groups.outputs, 'out');
  }

  _drawInputRail(ctx) {
    const busVals = unpackBusVector(this.stage.inputs, this.inputBits);
    this.stage.inputs.forEach((label, idx) => {
      const r = this._getInputRailPos(idx);
      const spec = parsePinSpec(label);
      const val = busVals[idx] || 0;
      const on = val > 0;
      const isClk = label === 'CLK';
      const tall = r.boxH >= 50;

      ctx.save();
      ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
      this._roundRect(ctx, r.boxX, r.boxY + 3, r.boxW, r.boxH, 10);
      ctx.fill();

      if (on) {
        ctx.shadowColor = spec.width > 1 ? 'rgba(86, 204, 242, 0.42)' : isClk ? 'rgba(208, 155, 255, 0.42)' : 'rgba(255, 184, 77, 0.45)';
        ctx.shadowBlur = 10;
      }
      ctx.fillStyle = spec.width > 1
        ? (on ? '#14384a' : '#162432')
        : (on ? (isClk ? '#442b62' : '#4a3312') : '#1c2836');
      this._roundRect(ctx, r.boxX, r.boxY, r.boxW, r.boxH, 10);
      ctx.fill();
      ctx.shadowBlur = 0;

      ctx.fillStyle = on ? 'rgba(255, 240, 200, 0.12)' : 'rgba(255, 255, 255, 0.06)';
      this._roundRect(ctx, r.boxX + 2, r.boxY + 2, r.boxW - 4, Math.min(14, r.boxH * 0.34), 8);
      ctx.fill();

      ctx.strokeStyle = spec.width > 1
        ? (on ? (spec.width >= 8 ? '#52e3b6' : '#56ccf2') : '#446880')
        : (on ? (isClk ? '#d8a8ff' : '#ffc15e') : '#50677f');
      ctx.lineWidth = on ? 2.4 : 1.8;
      this._roundRect(ctx, r.boxX, r.boxY, r.boxW, r.boxH, 10);
      ctx.stroke();

      if (spec.width > 1) {
        // Multi-bit physical ribbon bus switch (tap left -1 / right +1!)
        ctx.font = `bold ${tall ? 11.5 : 10.5}px monospace`;
        ctx.fillStyle = spec.width >= 8 ? '#7ef7cf' : '#8ee5ff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${spec.base} [${spec.width}b]`, r.boxX + r.boxW / 2, r.boxY + r.boxH * 0.3, r.boxW - 8);

        const valCy = r.boxY + r.boxH * 0.72;
        const valCx = r.boxX + r.boxW / 2;
        ctx.font = `bold ${tall ? 14 : 12.5}px monospace`;
        ctx.fillStyle = on ? '#fff5dc' : '#b7cee2';
        ctx.fillText(`${val}`, valCx, valCy, r.boxW - 24);
        // Crisp geometric stepper arrows (avoid OS emoji rendering for U+25C0/U+25B6)
        ctx.fillStyle = on ? '#ffd98a' : '#7b95ad';
        const arrowOff = Math.min(r.boxW * 0.36, 22);
        ctx.beginPath();
        ctx.moveTo(valCx - arrowOff - 4, valCy);
        ctx.lineTo(valCx - arrowOff + 1, valCy - 3.5);
        ctx.lineTo(valCx - arrowOff + 1, valCy + 3.5);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(valCx + arrowOff + 4, valCy);
        ctx.lineTo(valCx + arrowOff - 1, valCy - 3.5);
        ctx.lineTo(valCx + arrowOff - 1, valCy + 3.5);
        ctx.closePath();
        ctx.fill();
      } else {
        const labelFont = tall ? 14 : 12.5;
        ctx.font = `bold ${labelFont}px monospace`;
        ctx.fillStyle = on ? '#fff5dc' : '#c3d5e6';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, r.boxX + 9, r.pinY, r.boxW - 49);

        const pillW = 34;
        const pillH = tall ? 22 : 18;
        const pillX = r.boxX + r.boxW - pillW - 6;
        const pillY = r.pinY - pillH / 2;
        ctx.fillStyle = on ? (isClk ? '#7b48b5' : '#b86d14') : '#101821';
        this._roundRect(ctx, pillX, pillY, pillW, pillH, pillH / 2);
        ctx.fill();
        ctx.strokeStyle = on ? (isClk ? '#e4c4ff' : '#ffd98a') : '#3c5064';
        ctx.lineWidth = 1.4;
        ctx.stroke();

        const thumbR = Math.max(5.5, pillH / 2 - 3.5);
        const thumbX = on ? pillX + pillW - thumbR - 3 : pillX + thumbR + 3;
        ctx.beginPath();
        ctx.arc(thumbX, r.pinY, thumbR, 0, Math.PI * 2);
        ctx.fillStyle = on ? '#fff6dc' : '#6f859b';
        ctx.fill();

        ctx.font = `bold ${tall ? 11 : 10}px monospace`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = on ? '#fff7e0' : '#8ea4ba';
        ctx.fillText(on ? '1' : '0', on ? pillX + 9.5 : pillX + pillW - 9.5, r.pinY + 0.5);
      }

      this._drawPinPad(ctx, r.boxX + r.boxW, r.pinY, r.pinX, r.pinY, on, false, spec.width);
      ctx.restore();
    });
  }

  _drawOutputRail(ctx) {
    const outBusVals = this.simulator ? this.simulator.getOutputBusValues() : [];
    this.stage.outputs.forEach((label, idx) => {
      const r = this._getOutputRailPos(idx);
      const spec = parsePinSpec(label);
      const val = outBusVals[idx] || 0;
      const on = val > 0;
      const tall = r.boxH >= 50;

      ctx.save();
      if (on) {
        ctx.shadowColor = 'rgba(82, 227, 182, 0.55)';
        ctx.shadowBlur = 14;
      }
      ctx.fillStyle = on ? '#123e30' : '#18222d';
      this._roundRect(ctx, r.boxX, r.boxY, r.boxW, r.boxH, 10);
      ctx.fill();
      ctx.shadowBlur = 0;

      ctx.strokeStyle = on ? '#5ef0c2' : '#43586d';
      ctx.lineWidth = on ? 2.4 : 1.7;
      ctx.stroke();

      if (spec.width > 1) {
        ctx.font = `bold ${tall ? 11.5 : 10.5}px monospace`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = on ? '#9dfae0' : '#96b0c8';
        ctx.fillText(`${spec.base} [${spec.width}b]`, r.boxX + r.boxW / 2, r.boxY + r.boxH * 0.3, r.boxW - 8);

        ctx.font = `bold ${tall ? 14 : 12.5}px monospace`;
        ctx.fillStyle = on ? '#ffffff' : '#829bb3';
        const hex = val.toString(16).toUpperCase().padStart(spec.width >= 8 ? 2 : 1, '0');
        ctx.fillText(`${val} (0x${hex})`, r.boxX + r.boxW / 2, r.boxY + r.boxH * 0.72, r.boxW - 8);
      } else {
        ctx.font = `bold ${tall ? 14.5 : 13}px monospace`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = on ? '#8fffdc' : '#6c849c';
        ctx.fillText(on ? '1' : '0', r.boxX + 10, r.pinY);

        ctx.font = `bold ${tall ? 13.5 : 12}px monospace`;
        ctx.textAlign = 'right';
        ctx.fillStyle = on ? '#eefff9' : '#afc3d6';
        ctx.fillText(label, r.boxX + r.boxW - 25, r.pinY, r.boxW - 44);

        const bulbR = tall ? 7 : 5.8;
        ctx.beginPath();
        ctx.arc(r.boxX + r.boxW - 13, r.pinY, bulbR, 0, Math.PI * 2);
        ctx.fillStyle = on ? '#5ef0c2' : '#253342';
        ctx.fill();
        ctx.strokeStyle = on ? '#d4fff0' : '#465c72';
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }

      this._drawPinPad(ctx, r.boxX, r.pinY, r.pinX, r.pinY, on, true, spec.width);
      ctx.restore();
    });
  }

  _drawPinPad(ctx, baseX, baseY, pinX, pinY, high, isEmerald, width = 1) {
    const isBus = width > 1;
    const busCol = width >= 8 ? '#52e3b6' : '#56ccf2';
    ctx.strokeStyle = isBus ? (high ? busCol : '#4f738f') : high ? (isEmerald ? '#52e3b6' : '#ffb84d') : '#688098';
    ctx.lineWidth = width >= 8 ? 6.4 : width >= 4 ? 5.0 : 3.4;
    ctx.beginPath();
    ctx.moveTo(baseX, baseY);
    ctx.lineTo(pinX, pinY);
    ctx.stroke();

    if (isBus) {
      const sz = width >= 8 ? 14 : 12.5;
      this._roundRect(ctx, pinX - sz / 2, pinY - sz / 2, sz, sz, 3.5);
      ctx.fillStyle = high ? busCol : '#172836';
      ctx.fill();
      ctx.strokeStyle = high ? '#ffffff' : '#85b8d4';
      ctx.lineWidth = 2;
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(pinX, pinY, 6.8, 0, Math.PI * 2);
      ctx.fillStyle = high ? (isEmerald ? '#6ff5ca' : '#ffd166') : '#1c2a38';
      ctx.fill();
      ctx.strokeStyle = high ? '#ffffff' : '#90aac4';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  _drawNodes(ctx) {
    for (const node of this.circuit.nodes) {
      const def = getChipDef(node.type, this.customChips);
      const dim = this.getChipDimensions(node.type);
      const selected = this.selectedNodeId === node.id;
      const isDragging = this.gesture?.kind === 'dragNode' && this.gesture.nodeId === node.id && this.gesture.moved;
      const pinVals = this.simulator ? this.simulator.getNodePinValues(node.id) : { inputs: [], outputs: [] };

      ctx.save();

      // Crisp dashed grid-snap landing ghost while actively dragging a module!
      if (isDragging) {
        const minX = NODE_MIN_X;
        const maxX = Math.max(minX, this.boardW - NODE_MIN_X - dim.w);
        const minY = this.boardH >= 640 ? 78 : 48;
        const gx = snap(clamp(node.x, minX, maxX));
        const gy = snap(clamp(node.y, minY, this.boardH - dim.h - 16));
        ctx.save();
        ctx.setLineDash([5, 4]);
        ctx.strokeStyle = 'rgba(255, 209, 102, 0.55)';
        ctx.lineWidth = 1.8;
        this._roundRect(ctx, gx, gy, dim.w, dim.h, 9);
        ctx.stroke();
        ctx.restore();
      }

      // Drop shadow (elevated while dragging!)
      ctx.fillStyle = isDragging ? 'rgba(0, 0, 0, 0.62)' : 'rgba(0, 0, 0, 0.46)';
      this._roundRect(ctx, node.x + (isDragging ? 6 : 3), node.y + (isDragging ? 9 : 4), dim.w, dim.h, 9);
      ctx.fill();

      // Ceramic/Bakelite IC Package body
      ctx.fillStyle = isDragging ? '#222f3e' : '#1b242f';
      this._roundRect(ctx, node.x, node.y, dim.w, dim.h, 9);
      ctx.fill();

      // Colored header stripe (20px tall drag handle)
      ctx.fillStyle = def?.color || '#5c6b7a';
      this._roundRect(ctx, node.x + 1, node.y + 1, dim.w - 2, 19, 8);
      ctx.fill();
      ctx.fillRect(node.x + 1, node.y + 11, dim.w - 2, 10);

      // Subtle grip dots on left/right of header bar to signal "draggable module!"
      ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
      for (const gx of [node.x + 7, node.x + dim.w - 7]) {
        ctx.fillRect(gx - 1, node.y + 6, 2, 2);
        ctx.fillRect(gx - 1, node.y + 10, 2, 2);
        ctx.fillRect(gx - 1, node.y + 14, 2, 2);
      }

      // DIP top notch
      ctx.fillStyle = '#10171f';
      ctx.beginPath();
      ctx.arc(node.x + dim.w / 2, node.y + 1, 5, 0, Math.PI);
      ctx.fill();

      // Border
      if (isDragging) {
        ctx.shadowColor = 'rgba(255, 209, 102, 0.55)';
        ctx.shadowBlur = 12;
      }
      ctx.strokeStyle = isDragging || selected ? '#ffd166' : (def?.accent || '#7c92a6');
      ctx.lineWidth = isDragging ? 3 : selected ? 2.5 : 1.6;
      this._roundRect(ctx, node.x, node.y, dim.w, dim.h, 9);
      ctx.stroke();
      ctx.shadowBlur = 0;

      // Chip title
      ctx.font = 'bold 12px monospace';
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(def?.name || node.type, node.x + dim.w / 2, node.y + 11.5, dim.w - 22);

      // Subtle physical diagram inside SW (animated switch blade) & PULL (resistor + earth drain)
      if (node.type === 'SW') {
        const flowOn = Boolean(pinVals.inputs[0]);
        const gateOn = Boolean(pinVals.inputs[1]);
        const cx = node.x + dim.w / 2 + 4;
        const cy = node.y + dim.h - 15;
        ctx.strokeStyle = gateOn ? (flowOn ? '#ffd166' : '#ffbe6b') : '#6f859b';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx - 10, cy, 2.4, 0, Math.PI * 2);
        ctx.arc(cx + 10, cy, 2.4, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(cx - 8, cy);
        ctx.lineTo(cx + 8, gateOn ? cy : cy - 9);
        ctx.strokeStyle = gateOn ? '#ffd166' : '#8ea5bc';
        ctx.lineWidth = 2.6;
        ctx.stroke();
      } else if (node.type === 'PULL') {
        const drained = Boolean(pinVals.inputs[0]);
        const cx = node.x + dim.w / 2;
        const cy = node.y + dim.h - 16;
        ctx.strokeStyle = drained ? '#ffb84d' : '#52e3b6';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(cx - 10, cy - 5);
        ctx.lineTo(cx - 5, cy - 9);
        ctx.lineTo(cx, cy - 2);
        ctx.lineTo(cx + 5, cy - 9);
        ctx.lineTo(cx + 10, cy - 5);
        ctx.stroke();
        ctx.strokeStyle = drained ? '#ffd166' : '#5f768c';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(cx, cy + 1);
        ctx.lineTo(cx, cy + 6);
        ctx.moveTo(cx - 7, cy + 6);
        ctx.lineTo(cx + 7, cy + 6);
        ctx.moveTo(cx - 4, cy + 9.5);
        ctx.lineTo(cx + 4, cy + 9.5);
        ctx.stroke();
      } else if (def && def.nandCount > 0) {
        ctx.font = 'bold 9.5px monospace';
        ctx.fillStyle = 'rgba(180, 200, 220, 0.44)';
        ctx.fillText(`${def.nandCount}N`, node.x + dim.w / 2, node.y + dim.h - 8);
      }

      // Input pins (left)
      const ports = this._getNodePorts(node.type);
      ports.inputs.forEach((lbl, idx) => {
        const p = this._getNodePinPos(node, 'in', idx);
        const w = getPinWidth(lbl);
        const high = Boolean(pinVals.inputs[idx]);
        this._drawPinPad(ctx, node.x, p.y, p.x, p.y, high, false, w);
        ctx.font = 'bold 9.5px monospace';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = w > 1 ? (high ? '#8ee5ff' : '#8cb3cc') : (high ? '#ffd166' : '#9bb3c9');
        ctx.fillText(lbl, node.x + 6, p.y, dim.w * 0.55);
      });

      // Output pins (right)
      ports.outputs.forEach((lbl, idx) => {
        const p = this._getNodePinPos(node, 'out', idx);
        const w = getPinWidth(lbl);
        const high = Boolean(pinVals.outputs[idx]);
        this._drawPinPad(ctx, node.x + dim.w, p.y, p.x, p.y, high, true, w);
        ctx.font = 'bold 9.5px monospace';
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = w > 1 ? (high ? '#7ef7cf' : '#8cb3cc') : (high ? '#72f2c8' : '#9bb3c9');
        ctx.fillText(lbl, node.x + dim.w - 6, p.y, dim.w * 0.55);
      });

      ctx.restore();
    }
  }

  _drawWires(ctx) {
    const unstable = Boolean(this.simulator?.unstable);
    for (const wire of this.circuit.wires) {
      const curve = this._getWireCurve(wire);
      if (!curve) continue;
      const busInfo = this.simulator ? this.simulator.getWireBusValue(wire.id) : { value: 0, width: 1 };
      const high = busInfo.value > 0;
      const isBus = busInfo.width > 1;
      const selected = this.selectedWireId === wire.id;

      ctx.save();
      ctx.lineCap = 'round';

      // Dark outer casing for crisp wire crossing readability
      ctx.beginPath();
      ctx.moveTo(curve.p0.x, curve.p0.y);
      ctx.bezierCurveTo(curve.p1.x, curve.p1.y, curve.p2.x, curve.p2.y, curve.p3.x, curve.p3.y);
      ctx.strokeStyle = 'rgba(8, 13, 19, 0.88)';
      ctx.lineWidth = selected ? (isBus ? 11 : 8) : (isBus ? (busInfo.width >= 8 ? 10 : 8.5) : 6);
      ctx.stroke();

      // Main conductive wire (thick cyan/emerald ribbon for 4-bit/8-bit bus bundles!)
      const busColor = busInfo.width >= 8 ? '#52e3b6' : '#56ccf2';
      if (selected) {
        ctx.strokeStyle = '#ff6b6b';
        ctx.lineWidth = isBus ? 6.5 : 4;
      } else if (unstable) {
        ctx.strokeStyle = Math.sin(this.time * 24) > 0 ? '#ff5252' : '#ff9f43';
        ctx.lineWidth = isBus ? 5.5 : 3.2;
      } else if (high) {
        ctx.shadowColor = isBus ? 'rgba(86, 204, 242, 0.55)' : 'rgba(255, 184, 77, 0.65)';
        ctx.shadowBlur = 8;
        ctx.strokeStyle = isBus ? busColor : '#ffb84d';
        ctx.lineWidth = isBus ? (busInfo.width >= 8 ? 6.2 : 4.8) : 3.2;
      } else {
        ctx.strokeStyle = isBus ? '#395a73' : '#475c70';
        ctx.lineWidth = isBus ? (busInfo.width >= 8 ? 5.2 : 4.2) : 2.4;
      }
      ctx.stroke();
      ctx.shadowBlur = 0;

      // Flowing electric current pulse particles along active wires!
      if (high && !selected && !unstable) {
        const phase = (this.time * 0.9) % 1;
        for (let k = 0; k < 2; k++) {
          const t = (phase + k * 0.5) % 1;
          const pt = evalCubic(curve.p0, curve.p1, curve.p2, curve.p3, t);
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, isBus ? 3.2 : 2.7, 0, Math.PI * 2);
          ctx.fillStyle = isBus ? '#e8ffff' : '#fff5cc';
          ctx.fill();
        }
      }

      // Live numeric value pill on selected or active multi-bit bus wires
      if (isBus && (selected || high)) {
        const mid = evalCubic(curve.p0, curve.p1, curve.p2, curve.p3, 0.5);
        const tag = `${busInfo.value}`;
        ctx.font = 'bold 9.5px monospace';
        const tw = Math.max(20, ctx.measureText(tag).width + 8);
        ctx.fillStyle = 'rgba(10, 18, 26, 0.92)';
        this._roundRect(ctx, mid.x - tw / 2, mid.y - 7.5, tw, 15, 4);
        ctx.fill();
        ctx.strokeStyle = selected ? '#ff6b6b' : busColor;
        ctx.lineWidth = 1.1;
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(tag, mid.x, mid.y + 0.5);
      }
      ctx.restore();
    }
  }

  _drawLiveWirePreview(ctx) {
    const startPin = this.gesture?.kind === 'wire' ? this.gesture.startPin : this.pendingPin;
    if (!startPin) return;

    // Highlight active start pin
    ctx.save();
    const pulse = 9 + Math.sin(this.time * 8) * 2.5;
    ctx.beginPath();
    ctx.arc(startPin.x, startPin.y, pulse, 0, Math.PI * 2);
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Rubber-band wire during active drag (with magnetic snap preview onto compatible pin!)
    if (this.wireDragPos) {
      const from = startPin;
      const neededRole = startPin.role === 'src' ? 'dst' : 'src';
      const snapPin = this._hitTestPin(this.wireDragPos.x, this.wireDragPos.y, neededRole, { dropGenerous: true });
      const to = snapPin ? { x: snapPin.x, y: snapPin.y } : this.wireDragPos;
      const ctrl = clamp(Math.abs(to.x - from.x) * 0.45, 28, 110);
      ctx.beginPath();
      ctx.setLineDash(snapPin ? [] : [6, 5]);
      ctx.moveTo(from.x, from.y);
      ctx.bezierCurveTo(
        from.x + (startPin.role === 'src' ? ctrl : -ctrl),
        from.y,
        to.x + (startPin.role === 'src' ? -ctrl : ctrl),
        to.y,
        to.x,
        to.y
      );
      ctx.strokeStyle = snapPin ? '#52e3b6' : '#ffd166';
      ctx.lineWidth = snapPin ? 3.2 : 2.6;
      ctx.stroke();
      ctx.setLineDash([]);

      if (snapPin) {
        ctx.beginPath();
        ctx.arc(snapPin.x, snapPin.y, 13, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(82, 227, 182, 0.22)';
        ctx.fill();
        ctx.strokeStyle = '#7ef7cf';
        ctx.lineWidth = 2.4;
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  _drawWiringTargetHighlights(ctx) {
    const activePin = this.gesture?.kind === 'wire' ? this.gesture.startPin : this.pendingPin;
    if (!activePin) {
      if (this.hoverPin && !this.armedChipType) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(this.hoverPin.x, this.hoverPin.y, 10.5, 0, Math.PI * 2);
        ctx.strokeStyle = this.hoverPin.role === 'src' ? 'rgba(255, 209, 102, 0.85)' : 'rgba(111, 214, 255, 0.85)';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();
      }
      return;
    }
    const targetRole = activePin.role === 'src' ? 'dst' : 'src';
    const r = 10 + Math.sin(this.time * 7) * 2;
    ctx.save();
    for (const pin of this._allPins()) {
      if (pin.role !== targetRole) continue;
      if (!this._pinsWidthCompatible(activePin, pin)) continue;
      ctx.beginPath();
      ctx.arc(pin.x, pin.y, r, 0, Math.PI * 2);
      ctx.strokeStyle = pin.width > 1 ? 'rgba(86, 204, 242, 0.9)' : 'rgba(82, 227, 182, 0.85)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawPinGuide(ctx) {
    const g = this.pinGuide;
    if (!g || !g.supported) return;

    const pulse = 0.5 + 0.5 * Math.sin(this.time * 6.0);

    if (g.kind === 'place_node' && g.ghostPos) {
      const dim = this.getChipDimensions(g.chipType);
      const minX = NODE_MIN_X;
      const maxX = Math.max(minX, this.boardW - NODE_MIN_X - dim.w);
      const minY = 28;
      const maxY = Math.max(minY, this.boardH - dim.h - 18);
      const gx = clamp(g.ghostPos.x, minX, maxX);
      const gy = clamp(g.ghostPos.y, minY, maxY);
      const label = `+ ${g.chipLabel || g.chipType || ''}`;

      ctx.save();
      // Soft outer pulsing aura
      ctx.fillStyle = `rgba(82, 227, 182, ${0.1 + pulse * 0.1})`;
      this._roundRect(ctx, gx - 3, gy - 3, dim.w + 6, dim.h + 6, 11);
      ctx.fill();

      // Dashed marching-ants landing frame
      ctx.setLineDash([7, 5]);
      ctx.lineDashOffset = -(this.time * 24);
      ctx.strokeStyle = pulse > 0.5 ? '#5ef0c2' : '#ffd166';
      ctx.lineWidth = 2.4;
      ctx.shadowColor = 'rgba(82, 227, 182, 0.55)';
      ctx.shadowBlur = 10;
      this._roundRect(ctx, gx, gy, dim.w, dim.h, 9);
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.setLineDash([]);

      // Ghost chip title & placement prompt
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = 'bold 12px monospace';
      ctx.fillStyle = '#e8fff7';
      const hasSub = dim.h >= 46;
      ctx.fillText(label, gx + dim.w / 2, gy + dim.h / 2 - (hasSub ? 7 : 0), dim.w - 10);
      if (hasSub) {
        ctx.font = 'bold 10px -apple-system, BlinkMacSystemFont, "Hiragino Sans", sans-serif';
        ctx.fillStyle = '#ffd166';
        ctx.fillText('ここに配置', gx + dim.w / 2, gy + dim.h / 2 + 10, dim.w - 10);
      }
      ctx.restore();
      return;
    }

    if (g.kind === 'wire' && g.from && g.to) {
      const curve = this._getWireCurve({ from: g.from, to: g.to });
      if (!curve) return;

      const { p0, p1, p2, p3 } = curve;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      // 1. Soft glowing guide corridor
      const glowGrad = ctx.createLinearGradient(p0.x, p0.y, p3.x, p3.y);
      glowGrad.addColorStop(0, 'rgba(255, 209, 102, 0.32)');
      glowGrad.addColorStop(0.5, 'rgba(86, 204, 242, 0.28)');
      glowGrad.addColorStop(1, 'rgba(82, 227, 182, 0.34)');
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.bezierCurveTo(p1.x, p1.y, p2.x, p2.y, p3.x, p3.y);
      ctx.strokeStyle = glowGrad;
      ctx.lineWidth = 9.5;
      ctx.stroke();

      // 2. Dark contrast backing dashes (stays readable over bright live wires)
      ctx.setLineDash([10, 7]);
      ctx.lineDashOffset = -(this.time * 42);
      ctx.strokeStyle = 'rgba(7, 13, 19, 0.78)';
      ctx.lineWidth = 5.4;
      ctx.stroke();

      // 3. Marching-ants glowing dashed Bezier guide curve (amber -> cyan -> emerald)
      const lineGrad = ctx.createLinearGradient(p0.x, p0.y, p3.x, p3.y);
      lineGrad.addColorStop(0, '#ffd166');
      lineGrad.addColorStop(0.5, '#56ccf2');
      lineGrad.addColorStop(1, '#52e3b6');
      ctx.shadowColor = 'rgba(86, 204, 242, 0.65)';
      ctx.shadowBlur = 9;
      ctx.strokeStyle = lineGrad;
      ctx.lineWidth = 3.2;
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.setLineDash([]);

      // 4. Moving directional chevron / arrow dots flowing from -> to
      for (let k = 0; k < 2; k++) {
        const t = (this.time * 0.5 + k * 0.5) % 1;
        const pos = evalCubic(p0, p1, p2, p3, t);
        const ahead = evalCubic(p0, p1, p2, p3, Math.min(1, t + 0.025));
        const behind = evalCubic(p0, p1, p2, p3, Math.max(0, t - 0.025));
        const ang = Math.atan2(ahead.y - behind.y, ahead.x - behind.x);

        ctx.save();
        ctx.translate(pos.x, pos.y);
        ctx.rotate(ang);
        ctx.shadowColor = 'rgba(255, 255, 255, 0.8)';
        ctx.shadowBlur = 6;
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#0b141e';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(6.5, 0);
        ctx.lineTo(-4.5, -4.8);
        ctx.lineTo(-2.2, 0);
        ctx.lineTo(-4.5, 4.8);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // 5. Pulsing halo rings & ripples around from (amber/cyan) and to (emerald) pins
      const ripple = (this.time * 0.85) % 1;
      const drawPinHalo = (pt, ringColor, fillColor, rippleRgb) => {
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 10 + ripple * 16, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(${rippleRgb}, ${(1 - ripple) * 0.72})`;
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 11.5 + pulse * 3.2, 0, Math.PI * 2);
        ctx.fillStyle = fillColor;
        ctx.fill();
        ctx.shadowColor = ringColor;
        ctx.shadowBlur = 10;
        ctx.strokeStyle = ringColor;
        ctx.lineWidth = 2.6;
        ctx.stroke();
        ctx.shadowBlur = 0;
      };

      drawPinHalo(p0, '#ffd166', 'rgba(255, 209, 102, 0.22)', '255, 209, 102');
      drawPinHalo(p3, '#52e3b6', 'rgba(82, 227, 182, 0.22)', '82, 227, 182');

      // 6. Crisp non-overlapping tags: ① ここから / ② ここへ
      const fromAbove = p0.y >= 42;
      let toAbove = p3.y >= 42;
      if (Math.abs(p0.x - p3.x) < 116 && Math.abs(p0.y - p3.y) < 42) {
        toAbove = !fromAbove;
      }
      const fromTagY = fromAbove ? p0.y - 25 : p0.y + 25;
      const toTagY = toAbove ? p3.y - 25 : p3.y + 25;
      this._drawGuideTag(ctx, p0.x, fromTagY, '① ここから', '#ffd166', '#fff2c6');
      this._drawGuideTag(ctx, p3.x, toTagY, '② ここへ', '#52e3b6', '#d8fff1');

      ctx.restore();
    }
  }

  _drawGuideTag(ctx, cx, cy, text, borderColor, textColor) {
    ctx.save();
    ctx.font = 'bold 10.5px -apple-system, BlinkMacSystemFont, "Hiragino Sans", sans-serif';
    const padX = 7;
    const h = 19;
    const w = ctx.measureText(text).width + padX * 2;
    const x = clamp(cx - w / 2, 6, Math.max(6, this.boardW - w - 6));
    const y = clamp(cy - h / 2, 6, Math.max(6, this.boardH - h - 6));

    ctx.fillStyle = 'rgba(9, 15, 22, 0.94)';
    this._roundRect(ctx, x, y, w, h, 6);
    ctx.fill();
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.fillStyle = textColor;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x + w / 2, y + h / 2 + 0.5);
    ctx.restore();
  }

  _drawParticles(ctx) {
    if (this.particles.length === 0) return;
    ctx.save();
    for (const p of this.particles) {
      const a = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * (0.5 + a * 0.6), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _roundRect(ctx, x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }
}
