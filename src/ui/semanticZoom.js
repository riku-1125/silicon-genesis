/**
 * SILICON GENESIS — Real-Circuit Optical Semantic Zoom Viewer (`semanticZoom.js`)
 *
 * True "Powers of Ten" continuous exponential zoom through the player's ACTUAL
 * nested `save.customChips` netlists:
 *   - Every child layer is rendered LIVE INSIDE its parent focus chip's exact
 *     screen-space rounded rectangle (clipped portal) with 1:1 optical scale lock!
 *   - Constant log-space velocity across layer boundaries (zero stop-and-go stutter).
 *   - Logarithmic multi-octave zooming background grid + recursive 3-layer peek
 *     (current layer + child inside focus chip + grandchild preview inside child).
 *   - Descends all the way down to Stage 00-C physical MOSFETs (`SW`) + `PULL`!
 */

import { getChipDef, computeCircuitMetrics } from '../engine/circuit.js';
import { sound } from '../audio/sound.js?v=72';
import { svgIcon } from './icons.js?v=72';

const PREFERRED_DESCEND_ORDER = [
  'ARK8_OS_HW',
  'ARK8_SYS',
  'ARK4_SYS',
  'ARK4_CORE',
  'CRT_CORE',
  'ALU_8B',
  'SRAM_16B',
  'REGFILE_4',
  'RAM4_8B',
  'MMU_8B',
  'ADD_8B',
  'ALU_4BIT',
  'ADD_4BIT',
  'FULL_ADDER',
  'HALF_ADDER',
  'REG_8B',
  'REG_4BIT',
  'D_FF',
  'D_LATCH',
  'SR_LATCH',
  'MUX4_8B',
  'MUX4_4B',
  'MUX_4BIT',
  'MUX',
  'XOR_4B',
  'XOR',
  'AND',
  'OR',
  'NOT',
  'NAND',
];

function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function pickFocusNode(circuit, customChips, visitedIds) {
  const nodes = Array.isArray(circuit?.nodes) ? circuit.nodes : [];
  let best = null;
  let bestScore = -1;

  for (const n of nodes) {
    if (!n || !n.type) continue;
    if (n.type === 'SW' || n.type === 'PULL' || n.type === 'CONST_0' || n.type === 'CONST_1') continue;
    if (n.type === 'SPLIT4' || n.type === 'JOIN4' || n.type === 'SPLIT8' || n.type === 'JOIN8') continue;
    if (visitedIds.has(n.type)) continue;

    const def = customChips?.[n.type]?.circuit ? customChips[n.type] : getChipDef(n.type, customChips);
    if (!def?.circuit?.nodes?.length) continue;

    const prefIdx = PREFERRED_DESCEND_ORDER.indexOf(n.type);
    const prefBonus = prefIdx >= 0 ? (PREFERRED_DESCEND_ORDER.length - prefIdx) * 100 : 0;
    const nandBonus = Math.min(def.nandCount || 1, 500);
    const score = prefBonus + nandBonus;
    if (score > bestScore) {
      bestScore = score;
      best = n;
    }
  }
  return best;
}

/**
 * Computes normalized layout coordinates (0..1 space) for a circuit's inputs, nodes, outputs & wires.
 * Gives the focus node a clean aspect ratio matching the viewport so portal zoom has zero distortion.
 */
function computeLayerLayout(circuit, customChips, focusNodeId = null) {
  const inputs = Array.isArray(circuit?.inputs) ? circuit.inputs : [];
  const outputs = Array.isArray(circuit?.outputs) ? circuit.outputs : [];
  const rawNodes = Array.isArray(circuit?.nodes) ? circuit.nodes : [];
  const wires = Array.isArray(circuit?.wires) ? circuit.wires : [];

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const n of rawNodes) {
    const x = Number.isFinite(n.x) ? n.x : 220;
    const y = Number.isFinite(n.y) ? n.y : 140;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  if (!Number.isFinite(minX)) {
    minX = 0;
    maxX = 400;
    minY = 0;
    maxY = 260;
  }
  const spanX = maxX - minX;
  const spanY = maxY - minY;
  const hasSpanX = spanX > 1;
  const hasSpanY = spanY > 1;

  const nodeMap = new Map();
  const nodes = rawNodes.map((n, i) => {
    const def = customChips?.[n.type]?.circuit ? customChips[n.type] : getChipDef(n.type, customChips);
    // Reserve generous side & vertical gutters so even the wide focus portal chip
    // never overlaps input/output pin badges or the bottom breadcrumb rail.
    const nx = hasSpanX
      ? 0.27 + (((Number.isFinite(n.x) ? n.x : 220) - minX) / spanX) * 0.46
      : 0.5;
    const ny = hasSpanY
      ? 0.18 + (((Number.isFinite(n.y) ? n.y : 140) - minY) / spanY) * 0.58
      : 0.47;
    const isPhys = n.type === 'SW' || n.type === 'PULL';
    const isBus = n.type === 'SPLIT4' || n.type === 'JOIN4' || n.type === 'SPLIT8' || n.type === 'JOIN8';
    const isFocus = n.id === focusNodeId;
    // Keep focus portal compact relative to neighbors so selecting a chip never crushes adjacent terminals!
    const w = isFocus ? (rawNodes.length > 14 ? 0.115 : 0.142) : isBus ? 0.052 : isPhys ? 0.135 : rawNodes.length > 14 ? 0.088 : 0.115;
    const h = isFocus ? (rawNodes.length > 14 ? 0.108 : 0.134) : isBus ? 0.064 : isPhys ? 0.115 : rawNodes.length > 14 ? 0.084 : 0.105;
    const obj = {
      id: n.id,
      type: n.type,
      label: def?.shortName || def?.name || n.type,
      fullName: def?.name || n.type,
      color: def?.color || '#21445c',
      accent: def?.accent || '#7ee8ff',
      nx,
      ny,
      origNx: nx,
      origNy: ny,
      w,
      h,
      baseW: isBus ? 0.052 : isPhys ? 0.135 : rawNodes.length > 14 ? 0.088 : 0.115,
      baseH: isBus ? 0.064 : isPhys ? 0.115 : rawNodes.length > 14 ? 0.084 : 0.105,
      focusW: rawNodes.length > 14 ? 0.115 : 0.142,
      focusH: rawNodes.length > 14 ? 0.108 : 0.134,
      inCount: Array.isArray(def?.inputs) ? def.inputs.length : 1,
      outCount: Array.isArray(def?.outputs) ? def.outputs.length : 1,
      busInWidths: [],
      busOutWidths: [],
      idx: i,
    };
    nodeMap.set(n.id, obj);
    return obj;
  });

  // Automatically group consecutive scalar bit-pins (e.g. A0..A3, B0..B3, CIN -> [4, 4, 1])
  // so EVERY bus-mode chip (MUX_4BIT, REG_4BIT, ADD_4BIT, ZERO_4BIT, etc.) maps 100% accurately!
  const groupScalarPinWidths = (pinNames = []) => {
    const widths = [];
    let i = 0;
    while (i < pinNames.length) {
      const m = String(pinNames[i] || '').match(/^([A-Za-z_]+)0$/);
      if (m) {
        const prefix = m[1];
        let k = 1;
        while (
          i + k < pinNames.length &&
          String(pinNames[i + k] || '') === `${prefix}${k}`
        ) {
          k += 1;
        }
        if (k >= 2) {
          widths.push(k);
          i += k;
          continue;
        }
      }
      widths.push(1);
      i += 1;
    }
    return widths;
  };

  if (circuit?.busMode) {
    for (const nd of nodes) {
      const cDef = customChips?.[nd.type]?.circuit ? customChips[nd.type] : getChipDef(nd.type, customChips);
      const maxInPin = wires
        .filter((w) => w.to?.kind === 'node' && w.to.nodeId === nd.id)
        .reduce((m, w) => Math.max(m, w.to.pin), -1);
      const maxOutPin = wires
        .filter((w) => w.from?.kind === 'node' && w.from.nodeId === nd.id)
        .reduce((m, w) => Math.max(m, w.from.pin), -1);

      const inGroups = groupScalarPinWidths(cDef?.inputs || []);
      if (inGroups.length > 0 && inGroups.length < nd.inCount && maxInPin + 1 <= inGroups.length) {
        nd.inCount = inGroups.length;
        nd.busInWidths = inGroups;
      }

      const outGroups = groupScalarPinWidths(cDef?.outputs || []);
      if (outGroups.length > 0 && outGroups.length < nd.outCount && maxOutPin + 1 <= outGroups.length) {
        nd.outCount = outGroups.length;
        nd.busOutWidths = outGroups;
      }
    }
  }

  // Multi-pass anti-overlap solver (X/Y minimum-penetration push) so chips never stack
  for (let pass = 0; pass < 12; pass += 1) {
    let moved = false;
    for (let i = 0; i < nodes.length; i += 1) {
      for (let j = i + 1; j < nodes.length; j += 1) {
        const a = nodes[i];
        const b = nodes[j];
        const minDx = (a.w + b.w) * 0.5 + 0.03;
        const minDy = (a.h + b.h) * 0.5 + 0.026;
        const dx = b.nx - a.nx;
        const dy = b.ny - a.ny;
        const penX = minDx - Math.abs(dx);
        const penY = minDy - Math.abs(dy);
        if (penX > 0 && penY > 0) {
          moved = true;
          if (penY <= penX) {
            const push = penY * 0.52;
            const dir = dy >= 0 ? 1 : -1;
            a.ny -= push * dir;
            b.ny += push * dir;
          } else {
            const push = penX * 0.52;
            const dir = dx >= 0 ? 1 : -1;
            a.nx -= push * dir;
            b.nx += push * dir;
          }
        }
      }
    }
    for (const nd of nodes) {
      const halfW = nd.w * 0.5;
      const halfH = nd.h * 0.5;
      nd.nx = clamp(nd.nx, 0.175 + halfW, 0.825 - halfW);
      nd.ny = clamp(nd.ny, 0.09 + halfH, 0.81 - halfH);
    }
    if (!moved) break;
  }

  for (const nd of nodes) {
    nd.origNx = nd.nx;
    nd.origNy = nd.ny;
  }

  const inputPins = inputs.map((name, idx) => ({
    name: String(name),
    nx: 0.088,
    ny: inputs.length === 1 ? 0.48 : 0.12 + ((idx + 0.5) / inputs.length) * 0.68,
  }));

  const outputPins = outputs.map((name, idx) => ({
    name: String(name),
    nx: 0.912,
    ny: outputs.length === 1 ? 0.48 : 0.12 + ((idx + 0.5) / outputs.length) * 0.68,
  }));

  const wirePaths = wires.map((w, i) => ({ a: { x: 0, y: 0 }, b: { x: 0, y: 0 }, idx: i, from: w.from, to: w.to }));
  const layout = { nodes, nodeMap, inputPins, outputPins, wirePaths };
  recomputeLayerWires(layout);
  return layout;
}

/**
 * Recomputes normalized wire endpoints (a -> b) from current node positions so
 * dragging any module in Semantic Zoom immediately updates all attached wires!
 */
export function recomputeLayerWires(layout) {
  if (!layout) return;
  const { nodeMap, inputPins, outputPins, wirePaths } = layout;
  const resolveEndpoint = (ep, isOut) => {
    if (!ep) return null;
    if (ep.kind === 'input') {
      const p = inputPins[ep.pin];
      return p ? { x: p.nx + 0.044, y: p.ny } : null;
    }
    if (ep.kind === 'output') {
      const p = outputPins[ep.pin];
      return p ? { x: p.nx - 0.044, y: p.ny } : null;
    }
    if (ep.kind === 'node') {
      const nd = nodeMap.get(ep.nodeId);
      if (!nd) return null;
      const count = isOut ? nd.outCount : nd.inCount;
      // Exact same vertical mapping as inputPins/outputPins so abstract node pins
      // align 1:1 horizontally with concrete child circuit pins inside the portal!
      const frac = count <= 1 ? 0.48 : 0.12 + ((ep.pin + 0.5) / count) * 0.68;
      return {
        x: isOut ? nd.nx + nd.w * 0.5 : nd.nx - nd.w * 0.5,
        y: nd.ny - nd.h * 0.5 + frac * nd.h,
      };
    }
    return null;
  };

  for (let i = wirePaths.length - 1; i >= 0; i -= 1) {
    const wp = wirePaths[i];
    const a = resolveEndpoint(wp.from, true);
    const b = resolveEndpoint(wp.to, false);
    if (!a || !b) {
      wirePaths.splice(i, 1);
      continue;
    }
    wp.a = a;
    wp.b = b;
  }
}

/**
 * Builds the ordered hierarchy of real circuits from Macro (optional CRT/OS layer)
 * down through `rootChipId` all the way to physical Stage 00-C `NAND` (`SW`×2 + `PULL`).
 */
export function buildSemanticZoomChain(rootChipId, customChips = {}, opts = {}) {
  const levels = [];
  const rootDef = customChips?.[rootChipId]?.circuit ? customChips[rootChipId] : getChipDef(rootChipId, customChips);
  if (!rootDef?.circuit) return levels;

  // Optional Macro CRT / OS Terminal Layer 0 (ONLY when an actual CRT output text is supplied!)
  if (opts.crtText) {
    const rootMetrics = computeCircuitMetrics(rootDef.circuit, customChips);
    levels.push({
      kind: 'macro_crt',
      id: '__macro__',
      name: opts.contextTitle || rootDef.name,
      titleJa: opts.contextTitle || rootDef.titleJa || rootDef.name,
      crtText: opts.crtText || '$ ARK-OS READY',
      targetChipName: rootDef.name,
      accent: '#52e3b6',
      nandCount: rootMetrics.nandCount,
      swCount: opts.boardSwCount || rootMetrics.swCount,
      pullCount: rootMetrics.pullCount,
      // Uniform portal box matching viewport aspect ratio (0.30 × 0.30)
      focusBox: { nx: 0.5, ny: 0.74, w: 0.3, h: 0.3 },
    });
  }

  const visited = new Set();
  let curId = rootChipId;

  while (curId && !visited.has(curId) && levels.length < 16) {
    visited.add(curId);
    const def = customChips?.[curId]?.circuit ? customChips[curId] : getChipDef(curId, customChips);
    if (!def?.circuit?.nodes?.length) break;

    const metrics = computeCircuitMetrics(def.circuit, customChips);
    const nextNode = pickFocusNode(def.circuit, customChips, visited);
    const layout = computeLayerLayout(def.circuit, customChips, nextNode?.id || null);
    const focusNodeLayout = nextNode ? layout.nodeMap.get(nextNode.id) : null;
    const isSiliconLeaf = def.circuit.nodes.some((n) => n.type === 'SW' || n.type === 'PULL');

    levels.push({
      kind: isSiliconLeaf ? 'silicon_leaf' : 'circuit',
      id: curId,
      name: def.name || curId,
      titleJa: def.titleJa || def.name || curId,
      accent: def.accent || '#7ee8ff',
      color: def.color || '#1b6d7c',
      nandCount: def.nandCount ?? metrics.nandCount,
      swCount: def.swCount ?? metrics.swCount,
      pullCount: def.pullCount ?? metrics.pullCount,
      nodeCount: def.circuit.nodes.length,
      wireCount: def.circuit.wires.length,
      layout,
      focusNodeId: nextNode?.id || null,
      focusBox: focusNodeLayout
        ? { nx: focusNodeLayout.nx, ny: focusNodeLayout.ny, w: focusNodeLayout.w, h: focusNodeLayout.h }
        : { nx: 0.5, ny: 0.5, w: 0.21, h: 0.21 },
    });

    curId = nextNode?.type || null;
  }

  return levels;
}

/**
 * Interactive & Cinematic Full-Screen Optical Semantic Zoom Modal.
 */
export class SemanticZoomModal {
  constructor() {
    this.overlay = null;
    this.mountEl = null;
    this.isInline = false;
    this.canvas = null;
    this.ctx = null;
    this.customChips = {};
    this.levels = [];
    this.depth = 0;
    this.playing = true;
    this.direction = 1; // 1 = Dive-In (Macro -> MOSFET), -1 = Zoom-Out (MOSFET -> Macro)
    this.targetDepth = null;
    this.hoverNodeId = null;
    this.draggingNodeId = null;
    this.selectedWireNodeId = null;
    this._customNodePos = new Map();
    this.panX = 0;
    this.panY = 0;
    this._childPreviewCache = new Map();
    this.time = 0;
    this._raf = null;
    this._lastTs = 0;
    this._onClose = null;
    this._sliderEl = null;
    this._hudTitleEl = null;
    this._hudStatsEl = null;
    this._crumbEl = null;
    this._playBtn = null;
    this._dirBtn = null;
    this._onKeyDown = (e) => {
      if (this.isInline) return;
      if (e.key === 'Escape') this.close();
      if (e.key === ' ') {
        e.preventDefault();
        this._togglePlay();
      }
    };
  }

  _bindCanvasInteractions() {
    if (!this.canvas) return;

    // Mouse wheel & Mac trackpad pinch zoom support right on the canvas!
    this.canvas.addEventListener(
      'wheel',
      (e) => {
        if (this.levels.length <= 1) return;
        e.preventDefault();
        e.stopPropagation();
        this.playing = false;
        this.targetDepth = null;
        // Trackpad pinch sets ctrlKey=true with negative deltaY on pinch-out -> dive deeper
        const delta = e.ctrlKey ? -e.deltaY * 0.012 : e.deltaY * 0.0022;
        if (delta > 0 && this.depth - Math.floor(this.depth) < 0.82) {
          const hit = this._hitTestDrillableNode(e.clientX, e.clientY);
          if (hit) this._retargetPortal(hit.layerIdx, hit.node);
        }
        const maxD = Math.max(0, this.levels.length - 1);
        this.depth = clamp(this.depth + delta, 0, maxD);
        // Magnetically pull the focused module toward screen center as you zoom in!
        if (delta > 0) {
          const pull = Math.max(0.55, 1 - Math.abs(delta) * 2.4);
          this.panX *= pull;
          this.panY *= pull;
          if (Math.abs(this.panX) < 1) this.panX = 0;
          if (Math.abs(this.panY) < 1) this.panY = 0;
        }
        this._syncControls();
        this._render();
      },
      { passive: false }
    );

    // Mobile 2-finger pinch-out (dive deeper) / pinch-in (zoom out) with 1:1 log-space feel!
    let pinchStartDist = 0;
    let pinchStartDepth = 0;
    this._wasPinching = false;
    const getTouchDist = (touches) =>
      Math.hypot(touches[0].clientX - touches[1].clientX, touches[0].clientY - touches[1].clientY);

    this.canvas.addEventListener(
      'touchstart',
      (e) => {
        if (this.levels.length <= 1) return;
        if (e.touches.length === 2) {
          e.preventDefault();
          const midX = (e.touches[0].clientX + e.touches[1].clientX) * 0.5;
          const midY = (e.touches[0].clientY + e.touches[1].clientY) * 0.5;
          if (this.depth - Math.floor(this.depth) < 0.82) {
            const hit = this._hitTestDrillableNode(midX, midY);
            if (hit) this._retargetPortal(hit.layerIdx, hit.node);
          }
          pinchStartDist = Math.max(12, getTouchDist(e.touches));
          pinchStartDepth = this.depth;
          this.playing = false;
          this.targetDepth = null;
          this._wasPinching = true;
          this._syncControls();
        }
      },
      { passive: false }
    );
    this.canvas.addEventListener(
      'touchmove',
      (e) => {
        if (this.levels.length <= 1) return;
        if (e.touches.length === 2 && pinchStartDist > 0) {
          e.preventDefault();
          const dist = Math.max(12, getTouchDist(e.touches));
          const maxD = Math.max(0, this.levels.length - 1);
          const deltaDepth = Math.log(dist / pinchStartDist) / Math.log(2.35);
          const prevD = this.depth;
          this.depth = clamp(pinchStartDepth + deltaDepth, 0, maxD);
          if (this.depth > prevD) {
            const pull = Math.max(0.55, 1 - (this.depth - prevD) * 2.2);
            this.panX *= pull;
            this.panY *= pull;
          }
          this._syncControls();
          this._render();
        }
      },
      { passive: false }
    );
    this.canvas.addEventListener('touchend', (e) => {
      if (e.touches.length < 2) {
        pinchStartDist = 0;
        if (e.touches.length === 0 && this._wasPinching) {
          setTimeout(() => {
            this._wasPinching = false;
          }, 180);
        }
      }
    });
    this.canvas.addEventListener('touchcancel', () => {
      pinchStartDist = 0;
      this._wasPinching = false;
    });

    // Interactive 1-finger module drag (untangle wires!), background pan, and tap to dive!
    let dragMode = 'none'; // 'none' | 'pending_node' | 'node' | 'pan'
    let activePointerId = null;
    let dragStartX = 0;
    let dragStartY = 0;
    let lastClientX = 0;
    let lastClientY = 0;
    let dragOrigPanX = 0;
    let dragOrigPanY = 0;
    let dragHit = null;
    let didDrag = false;

    const cancelActiveDrag = () => {
      if (activePointerId !== null) {
        try {
          this.canvas?.releasePointerCapture?.(activePointerId);
        } catch {
          // ignore if pointer already released
        }
      }
      activePointerId = null;
      dragMode = 'none';
      dragHit = null;
      this.draggingNodeId = null;
      if (this.canvas) this.canvas.style.cursor = this.hoverNodeId ? 'grab' : 'default';
    };

    // Cancel any 1-finger module drag cleanly when a 2nd finger starts pinch-zooming
    this.canvas.addEventListener(
      'touchstart',
      (e) => {
        if (e.touches.length >= 2 && dragMode !== 'none') {
          cancelActiveDrag();
        }
      },
      { passive: true }
    );

    this.canvas.addEventListener('pointerdown', (e) => {
      if (this._wasPinching) return;
      if (e.button !== undefined && e.button !== 0) return;
      if (activePointerId !== null) return;
      activePointerId = e.pointerId;
      didDrag = false;
      dragStartX = e.clientX;
      dragStartY = e.clientY;
      lastClientX = e.clientX;
      lastClientY = e.clientY;
      dragOrigPanX = this.panX;
      dragOrigPanY = this.panY;

      const curFrac = this.depth - Math.floor(this.depth);
      const hit = this._hitTestNode(e.clientX, e.clientY, {
        drillableOnly: false,
        includeFocus: curFrac < 0.48,
      });
      if (hit) {
        dragMode = 'pending_node';
        dragHit = hit;
        try {
          this.canvas.setPointerCapture?.(e.pointerId);
        } catch {
          // ignore
        }
      } else {
        dragMode = 'pan';
        dragHit = null;
      }
    });

    this.canvas.addEventListener('pointermove', (e) => {
      if (this._wasPinching) return;
      if (dragMode !== 'none' && e.pointerId === activePointerId) {
        const totalDx = e.clientX - dragStartX;
        const totalDy = e.clientY - dragStartY;
        const stepDx = e.clientX - lastClientX;
        const stepDy = e.clientY - lastClientY;
        lastClientX = e.clientX;
        lastClientY = e.clientY;

        if (dragMode === 'pending_node' && Math.hypot(totalDx, totalDy) > 5) {
          dragMode = 'node';
          didDrag = true;
          this.playing = false;
          this.targetDepth = null;
          this.draggingNodeId = dragHit.node.id;
          this.selectedWireNodeId = dragHit.node.id;
          if (this.canvas) this.canvas.style.cursor = 'grabbing';
          // Apply initial accumulated movement so module tracks pointer 1:1 with zero lag
          this._moveNodeByScreenDelta(dragHit.layerIdx, dragHit.node, totalDx, totalDy);
          this._syncControls();
          this._render();
          return;
        }
        if (dragMode === 'node') {
          this._moveNodeByScreenDelta(dragHit.layerIdx, dragHit.node, stepDx, stepDy);
          this._render();
          return;
        }
        if (dragMode === 'pan' && Math.hypot(totalDx, totalDy) > 5) {
          didDrag = true;
          this.playing = false;
          this.targetDepth = null;
          const rect = this.canvas.getBoundingClientRect();
          const curScale = this._getCurrentScale();
          const maxPanX = Math.max(220, Math.max(300, rect.width) * curScale * 0.58);
          const maxPanY = Math.max(160, Math.max(220, rect.height) * curScale * 0.58);
          this.panX = clamp(dragOrigPanX + totalDx, -maxPanX, maxPanX);
          this.panY = clamp(dragOrigPanY + totalDy, -maxPanY, maxPanY);
          if (this.canvas) this.canvas.style.cursor = 'grabbing';
          this._render();
          return;
        }
        return;
      }

      // Passive hover: trace connected wires of ANY hovered node + seamless portal retarget on drillable chips
      const curFrac = this.depth - Math.floor(this.depth);
      const anyHit = this._hitTestNode(e.clientX, e.clientY, {
        drillableOnly: false,
        includeFocus: curFrac < 0.48,
      });
      const nextHover = anyHit?.node?.id || null;
      if (nextHover !== this.hoverNodeId) {
        this.hoverNodeId = nextHover;
        if (this.canvas) this.canvas.style.cursor = nextHover ? 'grab' : 'default';
        this._render();
      }
      if (anyHit && this._isNodeDrillable(anyHit.node) && curFrac < 0.82 && !this.playing) {
        const curLv = this.levels[anyHit.layerIdx];
        if (curLv && curLv.focusNodeId !== anyHit.node.id) {
          this._retargetPortal(anyHit.layerIdx, anyHit.node);
          this._syncControls();
          this._render();
        }
      }
    });

    const endDrag = (e) => {
      if (activePointerId === null) return;
      if (e && e.pointerId !== undefined && e.pointerId !== activePointerId) return;
      cancelActiveDrag();
      this._render();
    };
    this.canvas.addEventListener('pointerup', endDrag);
    this.canvas.addEventListener('pointercancel', endDrag);
    this.canvas.addEventListener('pointerleave', (e) => {
      if (dragMode === 'none') {
        if (this.hoverNodeId) {
          this.hoverNodeId = null;
          this._render();
        }
        return;
      }
      if (dragMode === 'pan') endDrag(e);
    });
    this.canvas.addEventListener('click', (e) => {
      if (this._wasPinching || didDrag) {
        didDrag = false;
        return;
      }
      const drillHit = this._hitTestDrillableNode(e.clientX, e.clientY);
      if (drillHit) {
        this.selectedWireNodeId = null;
        this._retargetAndDive(drillHit.layerIdx, drillHit.node);
        return;
      }
      const anyHit = this._hitTestNode(e.clientX, e.clientY, { drillableOnly: false, includeFocus: false });
      if (anyHit) {
        this.selectedWireNodeId = this.selectedWireNodeId === anyHit.node.id ? null : anyHit.node.id;
        sound.playSwitch(Boolean(this.selectedWireNodeId));
        this._render();
        return;
      }
      if (this.selectedWireNodeId) {
        this.selectedWireNodeId = null;
        this._render();
      }
    });
    // Double-click empty space to smoothly recenter pan
    this.canvas.addEventListener('dblclick', (e) => {
      if (this._hitTestNode(e.clientX, e.clientY, { drillableOnly: false, includeFocus: true })) return;
      this.panX = 0;
      this.panY = 0;
      this._render();
    });
  }

  /**
   * Embeds the player's actual circuit inline inside a modal/card container.
   * Starts PAUSED by default so the user can inspect the circuit cleanly and
   * zoom/dive on demand via tap, pinch, wheel, slider, or the zoom button.
   */
  mountInline(containerEl, rootChipId, customChips, {
    contextTitle = '',
    crtText = '',
    boardSwCount = null,
    onExpand = null,
    onInspect = null,
  } = {}) {
    if (!containerEl || !rootChipId) return false;
    const levels = buildSemanticZoomChain(rootChipId, customChips, {
      contextTitle,
      crtText,
      boardSwCount,
    });
    if (levels.length === 0) return false;

    this.close({ silent: true });
    this.isInline = true;
    this.mountEl = containerEl;
    this.overlay = containerEl;
    this.customChips = customChips || {};
    this.levels = levels;
    this.direction = 1;
    this.depth = 0;
    this.playing = false; // Default paused!
    this.targetDepth = null;
    this.hoverNodeId = null;
    this.draggingNodeId = null;
    this.selectedWireNodeId = null;
    this._customNodePos = new Map();
    this.panX = 0;
    this.panY = 0;
    this._childPreviewCache = new Map();
    this.time = 0;

    const maxDepth = Math.max(0, levels.length - 1);
    const hasDepth = maxDepth > 0;
    const crumbsHtml = hasDepth
      ? levels
          .map(
            (lv, idx) =>
              `<button type="button" class="sz-crumb" data-sz-idx="${idx}">${esc(lv.kind === 'macro_crt' ? 'CRT' : lv.name)}</button>`
          )
          .join('<span class="sz-crumb-sep">›</span>')
      : '';

    containerEl.innerHTML = `
      <div class="sz-inline-shell">
        <div class="sz-inline-head">
          <div class="sz-inline-meta">
            <span class="sz-inline-layer" id="sz-hud-title"></span>
            <span class="sz-inline-stats" id="sz-hud-stats"></span>
          </div>
          <div class="sz-inline-actions">
            <button type="button" class="sz-inline-act" id="sz-inline-reset" title="チップ配置と視点を初期位置に戻す">${svgIcon('crosshair', 'xs')}<span>戻す</span></button>
            ${onInspect ? `<button type="button" class="sz-inline-act" id="sz-inline-inspect" title="ピン配置・回路詳細">${svgIcon('sliders', 'xs')}<span>詳細</span></button>` : ''}
            ${onExpand ? `<button type="button" class="sz-inline-act" id="sz-inline-expand" title="全画面で開く">${svgIcon('search', 'xs')}<span>全画面</span></button>` : ''}
          </div>
        </div>
        <div class="sz-inline-stage">
          <canvas class="sz-canvas sz-inline-canvas" id="sz-canvas"></canvas>
          ${hasDepth ? `<div class="sz-depth-rail sz-inline-crumbs" id="sz-crumbs">${crumbsHtml}</div>` : ''}
        </div>
        ${
          hasDepth
            ? `<div class="sz-inline-controls">
                <button type="button" class="sz-ctrl-btn primary sz-inline-play" id="sz-btn-play" aria-label="ズーム再生切替">▶ ズーム</button>
                <label class="sz-slider-wrap sz-inline-slider-wrap">
                  <span class="sz-slider-lbl">深度</span>
                  <input type="range" class="sz-slider" id="sz-slider" min="0" max="${maxDepth * 100}" value="0" step="1" />
                </label>
              </div>`
            : ''
        }
      </div>
    `;

    this.canvas = containerEl.querySelector('#sz-canvas');
    this.ctx = this.canvas?.getContext('2d') || null;
    this._sliderEl = containerEl.querySelector('#sz-slider');
    this._hudTitleEl = containerEl.querySelector('#sz-hud-title');
    this._hudStatsEl = containerEl.querySelector('#sz-hud-stats');
    this._crumbEl = containerEl.querySelector('#sz-crumbs');
    this._playBtn = containerEl.querySelector('#sz-btn-play');
    this._dirBtn = null;

    this._bindCanvasInteractions();

    this._playBtn?.addEventListener('click', () => this._togglePlay());
    this._sliderEl?.addEventListener('input', () => {
      this.playing = false;
      this.targetDepth = null;
      const curMax = Math.max(0, this.levels.length - 1);
      const prevD = this.depth;
      this.depth = clamp(Number(this._sliderEl.value) / 100, 0, curMax);
      if (this.depth > prevD) {
        const pull = Math.max(0.55, 1 - (this.depth - prevD) * 2.2);
        this.panX *= pull;
        this.panY *= pull;
      }
      this._syncControls();
      this._render();
    });
    this._crumbEl?.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-sz-idx]');
      if (!btn) return;
      sound.playSwitch(true);
      this.playing = false;
      this.targetDepth = Number(btn.dataset.szIdx);
      this._syncControls();
    });
    containerEl.querySelector('#sz-inline-reset')?.addEventListener('click', () => {
      this._resetViewAndLayout({ resetDepthToZero: true });
    });
    containerEl.querySelector('#sz-inline-expand')?.addEventListener('click', () => {
      sound.playSwitch(true);
      onExpand?.();
    });
    containerEl.querySelector('#sz-inline-inspect')?.addEventListener('click', () => {
      sound.playSwitch(true);
      onInspect?.();
    });

    this._syncControls();
    this._render();
    this._lastTs = performance.now();
    this._loop(this._lastTs);
    return true;
  }

  open(rootChipId, customChips, {
    contextTitle = '',
    crtText = '',
    boardSwCount = null,
    startMode = 'dive',
    closeLabel = '閉じる',
    onClose = null,
  } = {}) {
    const levels = buildSemanticZoomChain(rootChipId, customChips, {
      contextTitle,
      crtText,
      boardSwCount,
    });
    if (levels.length === 0) {
      onClose?.();
      return false;
    }

    this.close({ silent: true });
    this.isInline = false;
    this.mountEl = null;
    this.customChips = customChips || {};
    this.levels = levels;
    this._onClose = onClose;
    this.direction = startMode === 'zoomout' ? -1 : 1;
    this.depth = this.direction === 1 ? 0 : levels.length - 1;
    this.playing = false;
    this.targetDepth = null;
    this.hoverNodeId = null;
    this.draggingNodeId = null;
    this.selectedWireNodeId = null;
    this._customNodePos = new Map();
    this.panX = 0;
    this.panY = 0;
    this._childPreviewCache = new Map();
    this.time = 0;

    const maxDepth = Math.max(0, levels.length - 1);
    const crumbsHtml = levels
      .map(
        (lv, idx) =>
          `<button type="button" class="sz-crumb" data-sz-idx="${idx}">${esc(lv.kind === 'macro_crt' ? 'CRT' : lv.name)}</button>`
      )
      .join('<span class="sz-crumb-sep">›</span>');

    const el = document.createElement('div');
    el.className = 'sz-overlay';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-label', '実回路セマンティックズーム');
    el.innerHTML = `
      <div class="sz-shell">
        <header class="sz-head">
          <div class="sz-head-left">
            <span class="sz-eyebrow">${svgIcon('search', 'xs')} REAL SILICON SEMANTIC ZOOM</span>
            <h3 class="sz-title" id="sz-hud-title"></h3>
          </div>
          <div class="sz-head-right">
            <span class="sz-stats" id="sz-hud-stats"></span>
            <button type="button" class="sz-close-btn" id="sz-btn-close">${esc(closeLabel)}</button>
          </div>
        </header>

        <div class="sz-stage">
          <canvas class="sz-canvas" id="sz-canvas"></canvas>
          <div class="sz-depth-rail" id="sz-crumbs">${crumbsHtml}</div>
        </div>

        <footer class="sz-controls">
          <button type="button" class="sz-ctrl-btn primary" id="sz-btn-play" aria-label="再生切替">▶ 再生</button>
          <button type="button" class="sz-ctrl-btn" id="sz-btn-dir" title="潜入(マクロ→MOSFET) / 引上(MOSFET→マクロ)">⇄ ${this.direction === 1 ? '潜入中' : '引上中'}</button>
          <button type="button" class="sz-ctrl-btn" id="sz-btn-reset" title="チップ配置と視点を初期位置に戻す">${svgIcon('crosshair', 'xs')} 戻す</button>
          <label class="sz-slider-wrap">
            <span class="sz-slider-lbl">深度</span>
            <input type="range" class="sz-slider" id="sz-slider" min="0" max="${maxDepth * 100}" value="${Math.round(this.depth * 100)}" step="1" />
          </label>
        </footer>
      </div>
    `;

    document.body.appendChild(el);
    this.overlay = el;
    this.canvas = el.querySelector('#sz-canvas');
    this.ctx = this.canvas.getContext('2d');
    this._sliderEl = el.querySelector('#sz-slider');
    this._hudTitleEl = el.querySelector('#sz-hud-title');
    this._hudStatsEl = el.querySelector('#sz-hud-stats');
    this._crumbEl = el.querySelector('#sz-crumbs');
    this._playBtn = el.querySelector('#sz-btn-play');
    this._dirBtn = el.querySelector('#sz-btn-dir');

    this._bindCanvasInteractions();

    el.querySelector('#sz-btn-close')?.addEventListener('click', () => {
      sound.playSwitch(false);
      this.close();
    });
    el.addEventListener('click', (e) => {
      if (e.target === el) this.close();
    });
    this._playBtn?.addEventListener('click', () => this._togglePlay());
    this._dirBtn?.addEventListener('click', () => {
      sound.playSwitch(true);
      this.direction = -this.direction;
      this.targetDepth = null;
      this.playing = true;
      if (this.direction === 1 && this.depth >= this.levels.length - 1.02) this.depth = 0;
      if (this.direction === -1 && this.depth <= 0.02) this.depth = this.levels.length - 1;
      this._syncControls();
    });
    el.querySelector('#sz-btn-reset')?.addEventListener('click', () => {
      this._resetViewAndLayout({ resetDepthToZero: false });
    });
    this._sliderEl?.addEventListener('input', () => {
      this.playing = false;
      this.targetDepth = null;
      const curMax = Math.max(0, this.levels.length - 1);
      const prevD = this.depth;
      this.depth = clamp(Number(this._sliderEl.value) / 100, 0, curMax);
      if (this.depth > prevD) {
        const pull = Math.max(0.55, 1 - (this.depth - prevD) * 2.2);
        this.panX *= pull;
        this.panY *= pull;
      }
      this._syncControls();
      this._render();
    });
    this._crumbEl?.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-sz-idx]');
      if (!btn) return;
      sound.playSwitch(true);
      this.playing = false;
      this.targetDepth = Number(btn.dataset.szIdx);
      this._syncControls();
    });

    document.addEventListener('keydown', this._onKeyDown);
    sound.playPowerUp();
    this._syncControls();
    this._lastTs = performance.now();
    this._loop(this._lastTs);
    return true;
  }

  close({ silent = false } = {}) {
    if (this._raf) {
      cancelAnimationFrame(this._raf);
      this._raf = null;
    }
    document.removeEventListener('keydown', this._onKeyDown);
    if (this.isInline) {
      if (this.mountEl) {
        this.mountEl.innerHTML = '';
        this.mountEl = null;
      }
      this.overlay = null;
    } else if (this.overlay) {
      this.overlay.remove();
      this.overlay = null;
    }
    this.isInline = false;
    this.canvas = null;
    this.ctx = null;
    const cb = this._onClose;
    this._onClose = null;
    if (!silent) cb?.();
  }

  _getCurrentScale() {
    if (!this.levels.length) return 1;
    const maxIdx = this.levels.length - 1;
    const idx = clamp(Math.floor(this.depth), 0, maxIdx);
    const frac = idx < maxIdx ? this.depth - idx : 0;
    const cur = this.levels[idx];
    const next = idx < maxIdx ? this.levels[idx + 1] : null;
    if (!cur || !next) return 1;
    const fb = cur.focusBox || { nx: 0.5, ny: 0.5, w: 0.21, h: 0.21 };
    const S = 1 / Math.max(fb.w, fb.h, 0.12);
    return Math.pow(S, frac);
  }

  _isNodeDrillable(node) {
    if (!node || !node.type) return false;
    if (node.type === 'SW' || node.type === 'PULL' || node.type === 'CONST_0' || node.type === 'CONST_1') return false;
    if (node.type === 'SPLIT4' || node.type === 'JOIN4' || node.type === 'SPLIT8' || node.type === 'JOIN8') return false;
    const def = this.customChips?.[node.type]?.circuit ? this.customChips[node.type] : getChipDef(node.type, this.customChips);
    return Boolean(def?.circuit?.nodes?.length);
  }

  _hitTestNode(clientX, clientY, { drillableOnly = false, includeFocus = true } = {}) {
    if (!this.canvas || !this.levels.length) return null;
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(300, rect.width);
    const h = Math.max(220, rect.height);
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;

    const maxIdx = this.levels.length - 1;
    const idx = clamp(Math.floor(this.depth), 0, maxIdx);
    const frac = idx < maxIdx ? this.depth - idx : 0;
    const cur = this.levels[idx];
    const next = idx < maxIdx ? this.levels[idx + 1] : null;
    if (!cur || cur.kind === 'macro_crt' || !cur.layout?.nodes) return null;

    // Invert optical camera transform (including user pan) to map screen (sx, sy) -> cur canvas (lx, ly)
    const fb = cur.focusBox || { nx: 0.5, ny: 0.5, w: 0.21, h: 0.21 };
    const S = next ? 1 / Math.max(fb.w, fb.h, 0.12) : 1;
    const scaleCur = Math.pow(S, frac);
    const rayT = S > 1.001 ? (1 - 1 / scaleCur) / (1 - 1 / S) : 0;
    const camX = w * 0.5 + (fb.nx * w - w * 0.5) * rayT;
    const camY = h * 0.5 + (fb.ny * h - h * 0.5) * rayT;

    const lx = (sx - this.panX - w * 0.5) / scaleCur + camX;
    const ly = (sy - this.panY - h * 0.5) / scaleCur + camY;

    const testOne = (nd, isFocusPortal) => {
      if (drillableOnly && !this._isNodeDrillable(nd)) return null;
      const cx = nd.nx * w;
      const cy = nd.ny * h;
      const nw = isFocusPortal ? nd.w * w : Math.max(38, nd.w * w);
      const nh = isFocusPortal ? nd.h * h : Math.max(24, nd.h * h);
      if (lx >= cx - nw * 0.5 && lx <= cx + nw * 0.5 && ly >= cy - nh * 0.5 && ly <= cy + nh * 0.5) {
        return { layerIdx: idx, node: nd };
      }
      return null;
    };

    // Check topmost focus portal node first (when allowed), then remaining nodes in reverse draw order
    if (includeFocus && cur.focusNodeId) {
      const fnd = cur.layout.nodeMap?.get(cur.focusNodeId);
      if (fnd) {
        const hit = testOne(fnd, Boolean(next));
        if (hit) return hit;
      }
    }
    for (let i = cur.layout.nodes.length - 1; i >= 0; i -= 1) {
      const nd = cur.layout.nodes[i];
      if (nd.id === cur.focusNodeId) continue;
      const hit = testOne(nd, false);
      if (hit) return hit;
    }
    return null;
  }

  _hitTestDrillableNode(clientX, clientY) {
    return this._hitTestNode(clientX, clientY, { drillableOnly: true, includeFocus: true });
  }

  _moveNodeByScreenDelta(layerIdx, node, dxPx, dyPx) {
    const cur = this.levels[layerIdx];
    if (!cur || !node || !cur.layout || !this.canvas) return;
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(300, Math.round(rect.width));
    const h = Math.max(220, Math.round(rect.height));
    const maxIdx = this.levels.length - 1;
    const frac = layerIdx < maxIdx ? clamp(this.depth - layerIdx, 0, 0.999) : 0;
    const next = layerIdx < maxIdx ? this.levels[layerIdx + 1] : null;
    const fb = cur.focusBox || { nx: 0.5, ny: 0.5, w: 0.21, h: 0.21 };
    const S = next ? 1 / Math.max(fb.w, fb.h, 0.12) : 1;
    const scaleCur = Math.pow(S, frac);
    const rayT = S > 1.001 ? (1 - 1 / scaleCur) / (1 - 1 / S) : 0;

    const oldNx = node.nx;
    const oldNy = node.ny;
    const halfW = node.w * 0.5;
    const halfH = node.h * 0.5;
    const nextNx = clamp(oldNx + dxPx / (scaleCur * w), 0.14 + halfW, 0.86 - halfW);
    const nextNy = clamp(oldNy + dyPx / (scaleCur * h), 0.06 + halfH, 0.87 - halfH);
    node.nx = nextNx;
    node.ny = nextNy;

    // Persist moved position across portal retargets within this viewer session
    if (!this._customNodePos) this._customNodePos = new Map();
    let layerPos = this._customNodePos.get(cur.id);
    if (!layerPos) {
      layerPos = new Map();
      this._customNodePos.set(cur.id, layerPos);
    }
    layerPos.set(node.id, { nx: nextNx, ny: nextNy });

    recomputeLayerWires(cur.layout);

    // If dragging the currently focused portal node, keep all sibling nodes visually locked on screen!
    if (cur.focusNodeId === node.id && cur.focusBox) {
      cur.focusBox.nx = nextNx;
      cur.focusBox.ny = nextNy;
      this.panX += (nextNx - oldNx) * w * rayT * scaleCur;
      this.panY += (nextNy - oldNy) * h * rayT * scaleCur;
    }
  }

  _resetViewAndLayout({ resetDepthToZero = false } = {}) {
    sound.playSwitch(false);
    this.playing = false;
    this.draggingNodeId = null;
    this.selectedWireNodeId = null;
    this._customNodePos?.clear();

    for (const lv of this.levels) {
      if (lv.kind === 'macro_crt' || !lv.layout?.nodes) continue;
      for (const nd of lv.layout.nodes) {
        if (Number.isFinite(nd.origNx)) nd.nx = nd.origNx;
        if (Number.isFinite(nd.origNy)) nd.ny = nd.origNy;
      }
      recomputeLayerWires(lv.layout);
      if (lv.focusNodeId && lv.layout.nodeMap?.get(lv.focusNodeId)) {
        const fnd = lv.layout.nodeMap.get(lv.focusNodeId);
        lv.focusBox = { nx: fnd.nx, ny: fnd.ny, w: fnd.w, h: fnd.h };
      }
    }

    if (resetDepthToZero) {
      this.targetDepth = 0;
    } else {
      this.targetDepth = null;
      this.panX = 0;
      this.panY = 0;
    }
    this._syncControls();
    this._render();
  }

  _retargetPortal(layerIdx, node) {
    const cur = this.levels[layerIdx];
    if (!cur || !node || cur.focusNodeId === node.id) return false;

    // Measure old camera transform so we can compensate panX/panY for ZERO pixel teleport!
    const rect = this.canvas?.getBoundingClientRect();
    const w = Math.max(300, Math.round(rect?.width || 400));
    const h = Math.max(220, Math.round(rect?.height || 260));
    const frac = clamp(this.depth - layerIdx, 0, 0.999);
    const oldFb = cur.focusBox || { nx: 0.5, ny: 0.5, w: 0.21, h: 0.21 };
    const oldS = 1 / Math.max(oldFb.w, oldFb.h, 0.12);
    const oldScale = Math.pow(oldS, frac);
    const oldRayT = oldS > 1.001 ? (1 - 1 / oldScale) / (1 - 1 / oldS) : 0;
    const oldCamX = w * 0.5 + (oldFb.nx * w - w * 0.5) * oldRayT;
    const oldCamY = h * 0.5 + (oldFb.ny * h - h * 0.5) * oldRayT;

    // Preserve any user-moved node positions in-place while resizing old/new focus portal chip!
    if (cur.layout?.nodeMap) {
      const prevFocus = cur.focusNodeId ? cur.layout.nodeMap.get(cur.focusNodeId) : null;
      if (prevFocus && Number.isFinite(prevFocus.baseW)) {
        prevFocus.w = prevFocus.baseW;
        prevFocus.h = prevFocus.baseH;
      }
      const nextFocus = cur.layout.nodeMap.get(node.id);
      if (nextFocus && Number.isFinite(nextFocus.focusW)) {
        nextFocus.w = nextFocus.focusW;
        nextFocus.h = nextFocus.focusH;
      }
      recomputeLayerWires(cur.layout);
      cur.focusNodeId = node.id;
      if (nextFocus) {
        cur.focusBox = { nx: nextFocus.nx, ny: nextFocus.ny, w: nextFocus.w, h: nextFocus.h };
      }
    }

    const tail = buildSemanticZoomChain(node.type, this.customChips);
    // Re-apply any previously dragged positions on rebuilt child layers too!
    if (this._customNodePos?.size) {
      for (const lv of tail) {
        const saved = this._customNodePos.get(lv.id);
        if (!saved || !lv.layout?.nodeMap) continue;
        for (const [nid, pos] of saved.entries()) {
          const nd = lv.layout.nodeMap.get(nid);
          if (nd) {
            nd.nx = pos.nx;
            nd.ny = pos.ny;
          }
        }
        recomputeLayerWires(lv.layout);
        const fnd = lv.focusNodeId ? lv.layout.nodeMap.get(lv.focusNodeId) : null;
        if (fnd) lv.focusBox = { nx: fnd.nx, ny: fnd.ny, w: fnd.w, h: fnd.h };
      }
    }
    this.levels = [...this.levels.slice(0, layerIdx + 1), ...tail];

    // Compensate panX/panY so every visible chip stays locked to its exact screen pixel!
    const newFb = cur.focusBox || oldFb;
    const newS = 1 / Math.max(newFb.w, newFb.h, 0.12);
    const newScale = Math.pow(newS, frac);
    const newRayT = newS > 1.001 ? (1 - 1 / newScale) / (1 - 1 / newS) : 0;
    const newCamX = w * 0.5 + (newFb.nx * w - w * 0.5) * newRayT;
    const newCamY = h * 0.5 + (newFb.ny * h - h * 0.5) * newRayT;
    this.panX = this.panX + (newCamX * newScale - oldCamX * oldScale);
    this.panY = this.panY + (newCamY * newScale - oldCamY * oldScale);

    this._rebuildCrumbs();
    return true;
  }

  _retargetAndDive(layerIdx, node) {
    const cur = this.levels[layerIdx];
    if (!cur || !node) return;
    sound.playSwitch(true);

    // Retarget in-place with zero pixel teleport (never snap `this.depth` back to layerIdx!)
    this._retargetPortal(layerIdx, node);

    // Smoothly glide straight into the tapped chip from the current zoom level!
    this.playing = false;
    this.direction = 1;
    this.targetDepth = Math.min(layerIdx + 1, this.levels.length - 1);
    this._syncControls();
  }

  _rebuildCrumbs() {
    const maxDepth = Math.max(0, this.levels.length - 1);
    if (this._sliderEl) {
      this._sliderEl.max = String(maxDepth * 100);
    }
    if (this._crumbEl) {
      this._crumbEl.innerHTML = this.levels
        .map(
          (lv, idx) =>
            `<button type="button" class="sz-crumb" data-sz-idx="${idx}">${esc(lv.kind === 'macro_crt' ? 'CRT' : lv.name)}</button>`
        )
        .join('<span class="sz-crumb-sep">›</span>');
    }
  }

  _togglePlay() {
    sound.playSwitch(true);
    this.targetDepth = null;
    this.playing = !this.playing;
    if (this.playing) {
      if (this.direction === 1 && this.depth >= this.levels.length - 1.01) this.depth = 0;
      if (this.direction === -1 && this.depth <= 0.01) this.depth = this.levels.length - 1;
    }
    this._syncControls();
  }

  _syncControls() {
    if (this._playBtn) {
      this._playBtn.textContent = this.playing ? '⏸ 停止' : this.isInline ? '▶ ズーム' : '▶ 再生';
    }
    if (this._dirBtn) {
      this._dirBtn.textContent = this.direction === 1 ? '⇄ 潜入中' : '⇄ 引上中';
    }
    if (this._sliderEl) {
      this._sliderEl.value = String(Math.round(this.depth * 100));
    }
    const activeIdx = clamp(Math.floor(this.depth + 0.35), 0, Math.max(0, this.levels.length - 1));
    const lv = this.levels[activeIdx];
    if (lv) {
      if (this._hudTitleEl) {
        this._hudTitleEl.textContent = `L${activeIdx + 1}/${this.levels.length} · ${lv.titleJa}`;
      }
      if (this._hudStatsEl) {
        const sw = Number(lv.swCount || 0).toLocaleString();
        const nd = Number(lv.nandCount || 0).toLocaleString();
        this._hudStatsEl.textContent =
          lv.kind === 'silicon_leaf'
            ? this.isInline
              ? `MOSFET ${sw}個 ＋ 抵抗 ${lv.pullCount || 1}本`
              : `実機シリコン最深部 · MOSFET ${sw}個 ＋ 抵抗 ${lv.pullCount || 1}本`
            : `${nd} NAND · MOSFET ${sw}個`;
      }
    }
    if (this._crumbEl) {
      this._crumbEl.querySelectorAll('.sz-crumb').forEach((btn) => {
        const idx = Number(btn.dataset.szIdx);
        btn.classList.toggle('active', idx === activeIdx);
      });
    }
  }

  _loop(ts) {
    if (!this.overlay) return;
    const dt = Math.min(0.05, Math.max(0.001, (ts - this._lastTs) / 1000));
    this._lastTs = ts;
    this.time += dt;

    const maxDepth = Math.max(0, this.levels.length - 1);
    if (this.targetDepth !== null) {
      const diff = this.targetDepth - this.depth;
      this.panX *= Math.max(0, 1 - dt * 8);
      this.panY *= Math.max(0, 1 - dt * 8);
      if (Math.abs(diff) < 0.008 && Math.hypot(this.panX, this.panY) < 1.5) {
        this.depth = this.targetDepth;
        this.targetDepth = null;
        this.panX = 0;
        this.panY = 0;
      } else {
        this.depth += diff * Math.min(1, dt * 6.5);
      }
      this._syncControls();
    } else if (this.playing && maxDepth > 0) {
      this.panX *= Math.max(0, 1 - dt * 8);
      this.panY *= Math.max(0, 1 - dt * 8);
      // Smooth continuous log-space optical dive (~1.9s per layer, slight ease ONLY at very start/end of full journey)
      const edgeSlow =
        this.direction === 1
          ? smoothstep(0, 0.25, this.depth) * 0.45 + 0.55
          : smoothstep(0, 0.25, maxDepth - this.depth) * 0.45 + 0.55;
      const speed = 0.52 * edgeSlow;
      this.depth += this.direction * speed * dt;
      if (this.depth >= maxDepth) {
        this.depth = maxDepth;
        this.playing = false;
      } else if (this.depth <= 0) {
        this.depth = 0;
        this.playing = false;
      }
      this._syncControls();
    }

    this._render();
    this._raf = requestAnimationFrame((t) => this._loop(t));
  }

  _render() {
    if (!this.canvas || !this.ctx || !this.levels.length) return;
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(300, Math.round(rect.width));
    const h = Math.max(220, Math.round(rect.height));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (this.canvas.width !== Math.round(w * dpr) || this.canvas.height !== Math.round(h * dpr)) {
      this.canvas.width = Math.round(w * dpr);
      this.canvas.height = Math.round(h * dpr);
    }

    const ctx = this.ctx;
    ctx.save();
    ctx.scale(dpr, dpr);

    // Deep dark silicon backdrop with true logarithmic zooming octave grid
    ctx.fillStyle = '#060c13';
    ctx.fillRect(0, 0, w, h);
    this._drawLogZoomGrid(ctx, w, h);

    const maxIdx = this.levels.length - 1;
    const idx = clamp(Math.floor(this.depth), 0, maxIdx);
    const frac = idx < maxIdx ? this.depth - idx : 0;

    const cur = this.levels[idx];
    const next = idx < maxIdx ? this.levels[idx + 1] : null;
    const grand = idx + 2 <= maxIdx ? this.levels[idx + 2] : null;

    if (!cur) {
      ctx.restore();
      return;
    }

    // TRUE OPTICAL CAMERA LOCK:
    // At frac = 0: `cur` fills (0, 0, w, h) at scale = 1.
    // At frac = 1: `cur`'s `focusBox` fills (0, 0, w, h) EXACTLY!
    // Because scale(frac) = S^frac (exponential), zoom velocity is 100% constant across layer boundaries!
    const fb = cur.focusBox || { nx: 0.5, ny: 0.5, w: 0.21, h: 0.21 };
    const S = next ? 1 / Math.max(fb.w, fb.h, 0.12) : 1;
    const scaleCur = Math.pow(S, frac);

    // Exact camera center trajectory in `cur` pixel coordinates so that:
    //   at frac=0 (scale=1): center = (w/2, h/2)
    //   at frac=1 (scale=S): center = (fb.nx * w, fb.ny * h)
    // Using the exact exponential-zoom invariant formula:
    //   lerpFactor = (1 - 1/scaleCur) / (1 - 1/S)  -> ensures focusBox moves on a straight optical ray!
    const rayT = S > 1.001 ? (1 - 1 / scaleCur) / (1 - 1 / S) : 0;
    const fx = fb.nx * w;
    const fy = fb.ny * h;
    const camX = w * 0.5 + (fx - w * 0.5) * rayT;
    const camY = h * 0.5 + (fy - h * 0.5) * rayT;

    // 1. Render `cur` layer transformed by optical camera (+ user pan), with `next` live inside its focus chip portal!
    ctx.save();
    ctx.translate(w * 0.5 + this.panX, h * 0.5 + this.panY);
    ctx.scale(scaleCur, scaleCur);
    ctx.translate(-camX, -camY);

    // Draw `cur` (fading outer structure gently only near the very end as its portal walls leave the screen)
    const curAlpha = next ? 1 - smoothstep(0.82, 0.99, frac) : 1;
    this._drawLevel(ctx, cur, w, h, {
      portalChild: next,
      portalGrandChild: grand,
      portalFrac: frac,
      outerAlpha: curAlpha,
    });
    ctx.restore();

    // Screen-space wire-spotlight legend pill (appears only while tracing/dragging a module)
    const activeTraceId = this.draggingNodeId || this.hoverNodeId || this.selectedWireNodeId;
    if (activeTraceId && cur.kind !== 'macro_crt' && cur.layout?.nodeMap?.has(activeTraceId)) {
      const tracedNd = cur.layout.nodeMap.get(activeTraceId);
      const pillW = Math.min(w - 20, 268);
      const pillH = 22;
      const px = (w - pillW) * 0.5;
      const py = 8;
      ctx.save();
      this._roundRect(ctx, px, py, pillW, pillH, 11);
      ctx.fillStyle = 'rgba(6, 14, 22, 0.86)';
      ctx.fill();
      ctx.strokeStyle = this.draggingNodeId ? 'rgba(126, 232, 255, 0.55)' : 'rgba(255, 209, 102, 0.42)';
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.font = 'bold 10px -apple-system, BlinkMacSystemFont, sans-serif';
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      const cy = py + pillH * 0.5;
      let cursorX = px + 10;

      // Module badge
      const modTag = (tracedNd?.label || '').slice(0, 7);
      ctx.fillStyle = '#eef6ff';
      ctx.fillText(modTag, cursorX, cy);
      cursorX += ctx.measureText(modTag).width + 8;

      // Cyan IN dot + label
      ctx.fillStyle = '#7ee8ff';
      ctx.beginPath();
      ctx.arc(cursorX + 3, cy, 3.2, 0, Math.PI * 2);
      ctx.fill();
      cursorX += 9;
      ctx.fillStyle = '#bfefff';
      ctx.fillText('入力', cursorX, cy);
      cursorX += ctx.measureText('入力').width + 9;

      // Gold OUT dot + label
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.arc(cursorX + 3, cy, 3.2, 0, Math.PI * 2);
      ctx.fill();
      cursorX += 9;
      ctx.fillStyle = '#ffe9ad';
      ctx.fillText('出力', cursorX, cy);
      cursorX += ctx.measureText('出力').width + 9;

      // Action cue
      ctx.fillStyle = '#8ea9c4';
      ctx.font = '9.5px -apple-system, BlinkMacSystemFont, sans-serif';
      const cue = this.draggingNodeId ? 'ドラッグ移動中' : 'ドラッグで移動';
      if (cursorX + ctx.measureText(cue).width < px + pillW - 6) {
        ctx.fillText(`· ${cue}`, cursorX, cy);
      }
      ctx.restore();
    }

    ctx.restore();
  }

  /**
   * Two-octave logarithmic zooming grid (like an infinite CAD microscope)
   * so the player physically feels continuous optical depth at 60fps!
   */
  _drawLogZoomGrid(ctx, w, h) {
    const f = this.depth - Math.floor(this.depth);
    const scale = Math.pow(4.5, f);
    const baseStep = 36;
    const drawOctave = (step, alpha) => {
      if (alpha <= 0.005 || step < 6 || step > 400) return;
      ctx.save();
      ctx.strokeStyle = `rgba(126, 232, 255, ${alpha.toFixed(3)})`;
      ctx.lineWidth = 1;
      const ox = (w * 0.5) % step;
      const oy = (h * 0.5) % step;
      ctx.beginPath();
      for (let x = ox; x < w; x += step) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
      }
      for (let y = oy; y < h; y += step) {
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
      }
      ctx.stroke();
      ctx.restore();
    };
    drawOctave(baseStep * scale, 0.065 * (1 - f * 0.75));
    drawOctave((baseStep / 4.5) * scale, 0.065 * smoothstep(0.15, 0.95, f));
  }

  _drawLevel(ctx, lv, w, h, { portalChild = null, portalGrandChild = null, portalFrac = 0, outerAlpha = 1, isNested = false, forcedActiveIn = null, forcedActiveOut = null } = {}) {
    if (lv.kind === 'macro_crt') {
      this._drawMacroCrt(ctx, lv, w, h, { portalChild, portalGrandChild, portalFrac, outerAlpha });
      return;
    }

    const { nodes, inputPins, outputPins, wirePaths } = lv.layout;
    const isLeaf = lv.kind === 'silicon_leaf';

    ctx.save();
    ctx.globalAlpha *= outerAlpha;

    // Determine live active state per input/output pin from connected wires up front
    // so both pin strips and focus portal bond-wires read complete state regardless of wire pass order
    const activeInputPins = new Set();
    const activeOutputPins = new Set();
    const activeNodeInPins = new Set();
    const activeNodeOutPins = new Set();
    for (const wp of wirePaths) {
      const active = (Math.floor(this.time * 2.2) + wp.idx) % 3 !== 0;
      if (!active) continue;
      if (wp.from?.kind === 'input') activeInputPins.add(wp.from.pin);
      if (wp.to?.kind === 'output') activeOutputPins.add(wp.to.pin);
      if (wp.from?.kind === 'node') activeNodeOutPins.add(`${wp.from.nodeId}:${wp.from.pin}`);
      if (wp.to?.kind === 'node') activeNodeInPins.add(`${wp.to.nodeId}:${wp.to.pin}`);
    }

    // 1. Wires + live animated signal packets
    // When dragging / hovering / selecting a module, spotlight ONLY its connected wires
    // (cyan = inputs into the module, gold = outputs leaving the module) and dim unrelated wires!
    const traceNodeId = !isNested ? (this.draggingNodeId || this.hoverNodeId || this.selectedWireNodeId) : null;
    const hasTrace = Boolean(traceNodeId && lv.layout.nodeMap?.has(traceNodeId));
    const pinHalfWForWire = isNested ? 12 : w < 440 ? 19 : 22;

    const resolveDrawnPt = (ep, fallback, isOut) => {
      if (ep?.kind === 'input' && inputPins[ep.pin]) {
        return { x: inputPins[ep.pin].nx * w + pinHalfWForWire, y: inputPins[ep.pin].ny * h };
      }
      if (ep?.kind === 'output' && outputPins[ep.pin]) {
        return { x: outputPins[ep.pin].nx * w - pinHalfWForWire, y: outputPins[ep.pin].ny * h };
      }
      if (ep?.kind === 'node') {
        const nd = lv.layout.nodeMap?.get(ep.nodeId);
        if (nd) {
          const isFocusPortal = Boolean(portalChild && nd.id === lv.focusNodeId);
          const nw = isFocusPortal ? nd.w * w : Math.max(38, nd.w * w);
          const nh = isFocusPortal ? nd.h * h : Math.max(24, nd.h * h);
          const count = isOut ? nd.outCount : nd.inCount;
          const fracY = count <= 1 ? 0.48 : 0.12 + ((ep.pin + 0.5) / count) * 0.68;
          return {
            x: nd.nx * w + (isOut ? nw * 0.5 : -nw * 0.5),
            y: nd.ny * h - nh * 0.5 + fracY * nh,
          };
        }
      }
      return { x: fallback.x * w, y: fallback.y * h };
    };

    const drawWirePass = (wantTraced) => {
      for (const wp of wirePaths) {
        const isInToTrace = hasTrace && wp.to?.kind === 'node' && wp.to.nodeId === traceNodeId;
        const isOutFromTrace = hasTrace && wp.from?.kind === 'node' && wp.from.nodeId === traceNodeId;
        const isTraced = isInToTrace || isOutFromTrace;
        if (hasTrace && isTraced !== wantTraced) continue;

        const ptA = resolveDrawnPt(wp.from, wp.a, true);
        const ptB = resolveDrawnPt(wp.to, wp.b, false);
        const ax = ptA.x;
        const ay = ptA.y;
        const bx = ptB.x;
        const by = ptB.y;
        const mx = (ax + bx) * 0.5;
        const active = (Math.floor(this.time * 2.2) + wp.idx) % 3 !== 0;

        const isBackward = bx < ax - 4;
        const stub = isBackward ? Math.max(24, Math.min(64, Math.abs(ax - bx) * 0.25 + 22)) : 0;
        const cp1x = isBackward ? ax + stub : mx;
        const cp2x = isBackward ? bx - stub : mx;
        const cp1y = isBackward ? ay + (by >= ay ? 18 : -18) : ay;
        const cp2y = isBackward ? by + (by >= ay ? -18 : 18) : by;

        ctx.save();
        if (hasTrace && !isTraced) {
          ctx.strokeStyle = 'rgba(95, 145, 175, 0.20)';
          ctx.lineWidth = 1.05;
        } else if (hasTrace && isTraced) {
          const traceCol = isInToTrace && isOutFromTrace ? '#c89bff' : isInToTrace ? '#7ee8ff' : '#ffd166';
          ctx.strokeStyle = traceCol;
          ctx.lineWidth = 2.6;
          ctx.shadowColor = traceCol;
          ctx.shadowBlur = 9;
        } else {
          ctx.strokeStyle = active
            ? isLeaf ? 'rgba(255, 209, 102, 0.92)' : 'rgba(82, 227, 182, 0.86)'
            : isNested ? 'rgba(110, 170, 198, 0.52)' : 'rgba(110, 170, 198, 0.42)';
          ctx.lineWidth = isLeaf ? 2.4 : active ? 1.85 : isNested ? 1.55 : 1.4;
        }
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, bx, by);
        ctx.stroke();

        // Crisp endpoint contact dots on traced wires so pin entry is 100% unmistakable!
        if (hasTrace && isTraced) {
          ctx.shadowBlur = 0;
          const dotCol = isInToTrace ? '#a8f0ff' : '#ffe399';
          ctx.fillStyle = dotCol;
          ctx.beginPath();
          ctx.arc(ax, ay, 3.0, 0, Math.PI * 2);
          ctx.arc(bx, by, 3.0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();

        if (!isNested && ((hasTrace && isTraced) || (!hasTrace && active))) {
          const pt = (this.time * 0.55 + wp.idx * 0.17) % 1;
          const u = 1 - pt;
          const px = u * u * u * ax + 3 * u * u * pt * cp1x + 3 * u * pt * pt * cp2x + pt * pt * pt * bx;
          const py = u * u * u * ay + 3 * u * u * pt * cp1y + 3 * u * pt * pt * cp2y + pt * pt * pt * by;
          ctx.fillStyle = hasTrace && isTraced ? (isInToTrace ? '#e6fbff' : '#fff2c2') : isLeaf ? '#ffe399' : '#b4ffe8';
          ctx.beginPath();
          ctx.arc(px, py, hasTrace && isTraced ? 3.0 : isLeaf ? 3.2 : 2.3, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    };

    // Pass 1: draw all wires (or dimmed unrelated wires when spotlighting a node)
    drawWirePass(false);

    // 2. Input & output pin strips (live glowing bezel + terminal contact dot)
    const pinPulse = 0.5 + 0.5 * Math.sin(this.time * 4.2);
    const pinHalfW = isNested ? 12 : w < 440 ? 19 : 22;
    const pinHalfH = isNested ? 6 : 9;
    ctx.font = `bold ${w < 440 ? 8.5 : 9.5}px ui-monospace, Menlo, monospace`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    for (let i = 0; i < inputPins.length; i += 1) {
      const ip = inputPins[i];
      const x = ip.nx * w;
      const y = ip.ny * h;
      const isActive = forcedActiveIn ? forcedActiveIn.has(i) : activeInputPins.has(i) || (!wirePaths.length && i % 2 === 0);
      ctx.save();
      if (isActive) {
        ctx.shadowColor = '#7ee8ff';
        ctx.shadowBlur = 7 + pinPulse * 6;
      }
      ctx.fillStyle = isActive ? '#113548' : '#0c1b28';
      ctx.strokeStyle = isActive ? '#7ee8ff' : 'rgba(126, 232, 255, 0.35)';
      ctx.lineWidth = isActive ? 1.7 : 1.1;
      this._roundRect(ctx, x - pinHalfW, y - pinHalfH, pinHalfW * 2, pinHalfH * 2, isNested ? 3 : 5);
      ctx.fill();
      ctx.stroke();
      ctx.shadowBlur = 0;
      if (!isNested) {
        ctx.fillStyle = isActive ? '#e8fbff' : '#8cb4c9';
        ctx.fillText(ip.name.slice(0, w < 440 ? 5 : 7), x, y);
      }
      // Terminal contact dot on inner edge
      ctx.fillStyle = isActive ? '#a8f0ff' : 'rgba(126, 232, 255, 0.35)';
      ctx.beginPath();
      ctx.arc(x + pinHalfW, y, isActive ? 2.6 : 1.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    for (let i = 0; i < outputPins.length; i += 1) {
      const op = outputPins[i];
      const x = op.nx * w;
      const y = op.ny * h;
      const isActive = forcedActiveOut ? forcedActiveOut.has(i) : activeOutputPins.has(i) || (!wirePaths.length && i % 2 === 0);
      const glowColor = isLeaf ? '#ffd166' : '#52e3b6';
      ctx.save();
      if (isActive) {
        ctx.shadowColor = glowColor;
        ctx.shadowBlur = 8 + pinPulse * 6;
      }
      ctx.fillStyle = isActive ? (isLeaf ? '#3a2d10' : '#0e3d30') : '#0b2019';
      ctx.strokeStyle = isActive ? glowColor : 'rgba(82, 227, 182, 0.35)';
      ctx.lineWidth = isActive ? 1.7 : 1.1;
      this._roundRect(ctx, x - pinHalfW, y - pinHalfH, pinHalfW * 2, pinHalfH * 2, isNested ? 3 : 5);
      ctx.fill();
      ctx.stroke();
      ctx.shadowBlur = 0;
      if (!isNested) {
        ctx.fillStyle = isActive ? (isLeaf ? '#fff3c4' : '#d2fff0') : '#7eb8a5';
        ctx.fillText(op.name.slice(0, w < 440 ? 5 : 7), x, y);
      }
      // Terminal contact dot on inner edge
      ctx.fillStyle = isActive ? (isLeaf ? '#ffe399' : '#9effdd') : 'rgba(82, 227, 182, 0.35)';
      ctx.beginPath();
      ctx.arc(x - pinHalfW, y, isActive ? 2.6 : 1.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 3. Draw non-focus nodes first (defer traced non-focus node so it & its traced wires float cleanly above unrelated chips!)
    let focusNodeObj = null;
    let tracedNonFocusNode = null;
    for (const nd of nodes) {
      if (nd.id === lv.focusNodeId && portalChild) {
        focusNodeObj = nd;
        continue;
      }
      if (hasTrace && nd.id === traceNodeId) {
        tracedNonFocusNode = nd;
        continue;
      }
      this._drawNodeBox(ctx, nd, w, h, false, isNested);
    }
    // If spotlighting the focus portal chip itself, draw its traced wires cleanly above all sibling chips
    if (hasTrace && !tracedNonFocusNode) {
      drawWirePass(true);
    }
    ctx.restore();

    // 4. Draw the FOCUS PORTAL NODE with `portalChild` rendered LIVE INSIDE IT at 1:1 optical scale!
    if (focusNodeObj && portalChild) {
      const cx = focusNodeObj.nx * w;
      const cy = focusNodeObj.ny * h;
      const nw = focusNodeObj.w * w;
      const nh = focusNodeObj.h * h;
      const rx = cx - nw * 0.5;
      const ry = cy - nh * 0.5;
      const radius = 8 * (1 - smoothstep(0.75, 0.98, portalFrac));

      // Portal backdrop + clipped live child circuit!
      ctx.save();
      this._roundRect(ctx, rx, ry, nw, nh, radius);
      ctx.fillStyle = '#07111a';
      ctx.fill();
      ctx.clip();

      // Build exact parent -> child pin mapping (handles bus-to-scalar fan-out SPL4/SPL8 & JOIN4/JOIN8!)
      const cIns = portalChild.layout?.inputPins || [];
      const cOuts = portalChild.layout?.outputPins || [];
      const inCount = Math.max(1, focusNodeObj.inCount || cIns.length || 1);
      const outCount = Math.max(1, focusNodeObj.outCount || cOuts.length || 1);

      const inPairs = []; // [{ pIdx, cIdx }]
      const outPairs = []; // [{ pIdx, cIdx }]
      const buildPairs = (pCount, cCount, widths) => {
        const pairs = [];
        if (pCount === cCount || cCount === 0) {
          for (let i = 0; i < Math.min(pCount, cCount); i += 1) pairs.push({ pIdx: i, cIdx: i });
          return pairs;
        }
        if (widths && widths.length === pCount) {
          let cursor = 0;
          for (let p = 0; p < pCount; p += 1) {
            const wBits = widths[p] || 1;
            for (let b = 0; b < wBits && cursor < cCount; b += 1) {
              pairs.push({ pIdx: p, cIdx: cursor });
              cursor += 1;
            }
          }
          return pairs;
        }
        // Fallback even spread
        for (let c = 0; c < cCount; c += 1) {
          pairs.push({ pIdx: Math.min(pCount - 1, Math.floor((c / cCount) * pCount)), cIdx: c });
        }
        return pairs;
      };
      inPairs.push(...buildPairs(inCount, cIns.length, focusNodeObj.busInWidths));
      outPairs.push(...buildPairs(outCount, cOuts.length, focusNodeObj.busOutWidths));

      // Build exact active pin sets from parent focusNodeObj.
      // For multi-bit bus fan-out (e.g. [3:0] -> A0..A3), cycle a per-bit pattern so it never looks stuck at all-1s!
      const bitPhase = Math.floor(this.time * 1.4);
      const isFanOutIn = inPairs.length > inCount;
      const isFanOutOut = outPairs.length > outCount;
      const isPairHot = (parentActive, pair, isFanOut) => {
        if (!parentActive) return false;
        if (!isFanOut) return true;
        return (((bitPhase + pair.pIdx * 3) >> (pair.cIdx % 4)) & 1) === 1;
      };
      const childActiveIn = new Set();
      const childActiveOut = new Set();
      for (const pair of inPairs) {
        if (isPairHot(activeNodeInPins.has(`${focusNodeObj.id}:${pair.pIdx}`), pair, isFanOutIn)) {
          childActiveIn.add(pair.cIdx);
        }
      }
      for (const pair of outPairs) {
        if (isPairHot(activeNodeOutPins.has(`${focusNodeObj.id}:${pair.pIdx}`), pair, isFanOutOut)) {
          childActiveOut.add(pair.cIdx);
        }
      }

      // Transform into the exact (0..w, 0..h) coordinate space of `portalChild` inside (rx, ry, nw, nh)!
      ctx.save();
      ctx.translate(rx, ry);
      ctx.scale(nw / w, nh / h);
      const childReveal = isNested ? 0.78 : smoothstep(0.0, 0.42, portalFrac) * 0.5 + 0.5;
      ctx.globalAlpha *= childReveal;
      this._drawLevel(ctx, portalChild, w, h, {
        portalChild: !isNested && portalGrandChild && portalFrac > 0.35 ? portalGrandChild : null,
        portalGrandChild: null,
        portalFrac: 0,
        outerAlpha: 1,
        isNested: true,
        forcedActiveIn: childActiveIn,
        forcedActiveOut: childActiveOut,
      });
      ctx.restore();

      // Physical bond-wire bridges (including SPL4/JOIN4 bus fan-out/fan-in!) connecting parent edge pads -> child pads!
      const bridgeAlpha = (1 - smoothstep(0.78, 0.97, portalFrac)) * (isNested ? 0.78 : 0.98);
      if (bridgeAlpha > 0.02 && portalChild.kind !== 'macro_crt' && portalChild.layout) {
        ctx.save();
        ctx.globalAlpha *= bridgeAlpha;
        const childScaleX = nw / w;
        const nestedPadHalfW = 12 * childScaleX;
        const crispLw = Math.max(0.45, Math.min(1.4, 1.3 * childScaleX));
        const crispHotLw = Math.max(0.65, Math.min(1.9, 1.85 * childScaleX));

        for (const { pIdx, cIdx } of inPairs) {
          if (!cIns[cIdx]) continue;
          const fracY = inCount <= 1 ? 0.48 : 0.12 + ((pIdx + 0.5) / inCount) * 0.68;
          const ox = rx;
          const oy = ry + fracY * nh;
          // Exact outer-left face of the nested rounded pin pad rectangle
          const ix = rx + cIns[cIdx].nx * nw - nestedPadHalfW;
          const iy = ry + cIns[cIdx].ny * nh;
          const isHot = childActiveIn.has(cIdx);
          ctx.strokeStyle = isHot ? 'rgba(126, 232, 255, 0.95)' : 'rgba(126, 232, 255, 0.55)';
          ctx.lineWidth = isHot ? (isFanOutIn ? crispLw * 1.15 : crispHotLw) : crispLw;
          ctx.beginPath();
          ctx.moveTo(ox, oy);
          ctx.bezierCurveTo((ox + ix) * 0.5, oy, (ox + ix) * 0.5, iy, ix, iy);
          ctx.stroke();
        }
        for (const { pIdx, cIdx } of outPairs) {
          if (!cOuts[cIdx]) continue;
          const fracY = outCount <= 1 ? 0.48 : 0.12 + ((pIdx + 0.5) / outCount) * 0.68;
          const ox = rx + nw;
          const oy = ry + fracY * nh;
          // Exact outer-right face of the nested rounded pin pad rectangle
          const ix = rx + cOuts[cIdx].nx * nw + nestedPadHalfW;
          const iy = ry + cOuts[cIdx].ny * nh;
          const isHot = childActiveOut.has(cIdx);
          ctx.strokeStyle = isHot ? 'rgba(82, 227, 182, 0.95)' : 'rgba(82, 227, 182, 0.55)';
          ctx.lineWidth = isHot ? (isFanOutOut ? crispLw * 1.15 : crispHotLw) : crispLw;
          ctx.beginPath();
          ctx.moveTo(ix, iy);
          ctx.bezierCurveTo((ox + ix) * 0.5, iy, (ox + ix) * 0.5, oy, ox, oy);
          ctx.stroke();
        }
        ctx.restore();
      }
      ctx.restore();

      // Dissolving chip title overlay (fades away smoothly as you dive into the glass lid!)
      const isDraggingFocus = !isNested && focusNodeObj.id === this.draggingNodeId;
      const lidAlpha = isNested ? 0.78 : 1 - smoothstep(0.08, 0.46, portalFrac);
      if (lidAlpha > 0.02) {
        ctx.save();
        ctx.globalAlpha *= lidAlpha;
        this._roundRect(ctx, rx, ry, nw, nh, radius);
        ctx.fillStyle = isDraggingFocus ? 'rgba(10, 32, 48, 0.72)' : 'rgba(12, 24, 38, 0.62)';
        ctx.fill();

        ctx.fillStyle = isDraggingFocus ? '#e8fbff' : '#fff3c4';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = `bold ${Math.max(10, Math.min(14, nw * 0.13))}px ui-monospace, Menlo, monospace`;
        ctx.fillText(focusNodeObj.fullName, cx, cy - 7);
        ctx.fillStyle = isDraggingFocus ? '#7ee8ff' : '#ffd166';
        ctx.font = `bold ${Math.max(8, Math.min(10, nw * 0.09))}px -apple-system, sans-serif`;
        ctx.fillText(isDraggingFocus ? '移動中' : '▼ 内部シリコンへ', cx, cy + 9);
        ctx.restore();
      }

      // Glowing golden (or cyan while dragging) portal frame + outer leadframe solder pads (exact wire attachment points!)
      const frameAlpha = 1 - smoothstep(0.84, 0.99, portalFrac);
      if (frameAlpha > 0.01) {
        ctx.save();
        ctx.globalAlpha *= frameAlpha;
        ctx.strokeStyle = isDraggingFocus ? '#7ee8ff' : '#ffd166';
        ctx.lineWidth = Math.max(0.8, (isDraggingFocus ? 2.8 : 2.2) * (1 - portalFrac * 0.6));
        ctx.shadowColor = isDraggingFocus ? '#7ee8ff' : '#ffd166';
        ctx.shadowBlur = (isDraggingFocus ? 18 : 12) * (1 - portalFrac);
        this._roundRect(ctx, rx, ry, nw, nh, radius);
        ctx.stroke();

        // Solder pads on the outer package border matching parent wires exactly
        ctx.shadowBlur = 0;
        const padScale = 1 - portalFrac * 0.45;
        const inCount = Math.max(1, focusNodeObj.inCount || 1);
        const outCount = Math.max(1, focusNodeObj.outCount || 1);
        const padBaseR = inCount > 6 ? 1.55 : 2.1;
        for (let i = 0; i < inCount; i += 1) {
          const fracY = inCount <= 1 ? 0.48 : 0.12 + ((i + 0.5) / inCount) * 0.68;
          const isHot = activeNodeInPins.has(`${focusNodeObj.id}:${i}`);
          ctx.fillStyle = isHot ? '#a8f0ff' : '#ffd166';
          ctx.beginPath();
          ctx.arc(rx, ry + fracY * nh, (isHot ? padBaseR + 0.5 : padBaseR) * padScale, 0, Math.PI * 2);
          ctx.fill();
        }
        const outBaseR = outCount > 6 ? 1.55 : 2.1;
        for (let i = 0; i < outCount; i += 1) {
          const fracY = outCount <= 1 ? 0.48 : 0.12 + ((i + 0.5) / outCount) * 0.68;
          const isHot = activeNodeOutPins.has(`${focusNodeObj.id}:${i}`);
          ctx.fillStyle = isHot ? '#9effdd' : '#ffd166';
          ctx.beginPath();
          ctx.arc(rx + nw, ry + fracY * nh, (isHot ? outBaseR + 0.5 : outBaseR) * padScale, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    // 5. Spotlight pass for a dragged / hovered / selected non-focus chip so its connected wires & body stay 100% unobstructed!
    if (hasTrace && tracedNonFocusNode) {
      ctx.save();
      ctx.globalAlpha *= outerAlpha;
      drawWirePass(true);
      this._drawNodeBox(ctx, tracedNonFocusNode, w, h, false, false);
      ctx.restore();
    }
  }

  _getChildPreviewLayout(chipType) {
    if (!chipType) return null;
    if (!this._childPreviewCache) this._childPreviewCache = new Map();
    if (this._childPreviewCache.has(chipType)) return this._childPreviewCache.get(chipType);
    const def = this.customChips?.[chipType]?.circuit
      ? this.customChips[chipType]
      : getChipDef(chipType, this.customChips);
    const layout = def?.circuit?.nodes?.length ? computeLayerLayout(def.circuit, this.customChips, null) : null;
    this._childPreviewCache.set(chipType, layout);
    return layout;
  }

  _drawNodeBox(ctx, nd, w, h, isFocus, isNested = false) {
    const cx = nd.nx * w;
    const cy = nd.ny * h;
    const nw = Math.max(38, nd.w * w);
    const nh = Math.max(24, nd.h * h);
    const isSw = nd.type === 'SW';
    const isPull = nd.type === 'PULL';
    const isSplit = nd.type === 'SPLIT4' || nd.type === 'SPLIT8';
    const isJoin = nd.type === 'JOIN4' || nd.type === 'JOIN8';
    const isBusConn = isSplit || isJoin;
    const isHover = !isNested && nd.id === this.hoverNodeId;
    const isDraggingThis = !isNested && nd.id === this.draggingNodeId;
    const isSelectedWire = !isNested && nd.id === this.selectedWireNodeId;
    const isEmphasized = isHover || isDraggingThis || isSelectedWire;
    const drillable = this._isNodeDrillable(nd);

    ctx.save();
    if (isDraggingThis) {
      ctx.shadowColor = '#7ee8ff';
      ctx.shadowBlur = 18;
    } else if (isEmphasized) {
      ctx.shadowColor = '#ffd166';
      ctx.shadowBlur = 14;
    } else if (isSw || isPull) {
      ctx.shadowColor = isSw ? '#52e3b6' : '#ffd166';
      ctx.shadowBlur = 14;
    }
    ctx.fillStyle = isEmphasized ? '#1a2f44' : isSw ? '#103a2e' : isPull ? '#3b2810' : isBusConn ? '#09151d' : '#0b1622';
    ctx.strokeStyle = isDraggingThis
      ? '#7ee8ff'
      : isEmphasized || isFocus
        ? '#ffd166'
        : isSw
          ? '#52e3b6'
          : isPull
            ? '#ffd166'
            : isBusConn
              ? 'rgba(82, 227, 182, 0.55)'
              : nd.accent;
    ctx.lineWidth = isEmphasized || isSw || isPull ? 2.2 : isBusConn ? 1.1 : 1.3;
    if (isBusConn) ctx.setLineDash([3, 2]);
    this._roundRect(ctx, cx - nw * 0.5, cy - nh * 0.5, nw, nh, 7);
    ctx.fill();
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.shadowBlur = 0;

    // Terminal contact dots along left (IN) & right (OUT) borders so pin connections stay unmistakable
    const inCnt = nd.inCount ?? 0;
    const outCnt = nd.outCount ?? 0;
    const dotR = isEmphasized ? 2.3 : 1.5;
    ctx.fillStyle = isEmphasized ? '#7ee8ff' : 'rgba(126, 232, 255, 0.45)';
    for (let i = 0; i < inCnt; i += 1) {
      const fy = inCnt <= 1 ? 0.48 : 0.12 + ((i + 0.5) / inCnt) * 0.68;
      ctx.beginPath();
      ctx.arc(cx - nw * 0.5, cy - nh * 0.5 + fy * nh, dotR, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = isEmphasized ? '#ffd166' : 'rgba(82, 227, 182, 0.45)';
    for (let i = 0; i < outCnt; i += 1) {
      const fy = outCnt <= 1 ? 0.48 : 0.12 + ((i + 0.5) / outCnt) * 0.68;
      ctx.beginPath();
      ctx.arc(cx + nw * 0.5, cy - nh * 0.5 + fy * nh, dotR, 0, Math.PI * 2);
      ctx.fill();
    }

    // Physical ribbon-cable split/merge glyph for 0-MOSFET bus connectors (SPL4/JON4/SPL8/JON8)
    if (isBusConn && nw >= 30 && nh >= 22) {
      const branches = nd.type.endsWith('8') ? 2 : 4;
      const lx = cx - nw * 0.42;
      const rx = cx + nw * 0.42;
      ctx.save();
      ctx.strokeStyle = 'rgba(82, 227, 182, 0.65)';
      ctx.lineWidth = 1.1;
      for (let i = 0; i < branches; i += 1) {
        const by = cy - nh * 0.28 + (branches === 1 ? 0 : (i / (branches - 1)) * nh * 0.56);
        ctx.beginPath();
        if (isSplit) {
          ctx.moveTo(lx, cy);
          ctx.bezierCurveTo(cx, cy, cx, by, rx, by);
        } else {
          ctx.moveTo(lx, by);
          ctx.bezierCurveTo(cx, by, cx, cy, rx, cy);
        }
        ctx.stroke();
      }
      ctx.restore();
    }

    // Live X-ray internal schematic peek inside EVERY drillable sibling chip!
    if (drillable && nw >= 42 && nh >= 26) {
      const preview = this._getChildPreviewLayout(nd.type);
      if (preview && preview.nodes?.length) {
        const px = cx - nw * 0.5 + 3;
        const py = cy - nh * 0.5 + 3;
        const pw = nw - 6;
        const ph = nh - 6;
        ctx.save();
        this._roundRect(ctx, px, py, pw, ph, 5);
        ctx.clip();
        ctx.globalAlpha = isEmphasized ? 0.88 : 0.45;

        // Mini internal wires
        ctx.strokeStyle = isEmphasized ? 'rgba(126, 232, 255, 0.9)' : 'rgba(82, 227, 182, 0.65)';
        ctx.lineWidth = 0.7;
        for (const wp of preview.wirePaths.slice(0, 24)) {
          ctx.beginPath();
          ctx.moveTo(px + wp.a.x * pw, py + wp.a.y * ph);
          ctx.lineTo(px + wp.b.x * pw, py + wp.b.y * ph);
          ctx.stroke();
        }
        // Mini internal blocks
        for (const sn of preview.nodes.slice(0, 14)) {
          const sx = px + sn.nx * pw;
          const sy = py + sn.ny * ph;
          const sw = Math.max(3, sn.w * pw);
          const sh = Math.max(2.5, sn.h * ph);
          ctx.fillStyle = sn.type === 'SW' ? '#104938' : sn.type === 'PULL' ? '#4f3512' : '#14293d';
          ctx.strokeStyle = sn.type === 'SW' ? '#52e3b6' : sn.type === 'PULL' ? '#ffd166' : sn.accent || '#7ee8ff';
          ctx.lineWidth = 0.6;
          ctx.fillRect(sx - sw * 0.5, sy - sh * 0.5, sw, sh);
          ctx.strokeRect(sx - sw * 0.5, sy - sh * 0.5, sw, sh);
        }
        ctx.restore();
      }
    }

    // Subtle dark backing scrim behind label so x-ray schematic stays legible
    const hasSubLabel = isSw || isPull || isDraggingThis || isSelectedWire || (isHover && drillable);
    if (drillable && !isSw && !isPull) {
      ctx.fillStyle = 'rgba(6, 12, 19, 0.66)';
      const badgeW = Math.min(nw - 6, Math.max(28, nd.label.length * 7.2 + 10));
      const badgeH = hasSubLabel ? 24 : 15;
      this._roundRect(ctx, cx - badgeW * 0.5, cy - badgeH * 0.5, badgeW, badgeH, 4);
      ctx.fill();
    }

    ctx.fillStyle = isDraggingThis ? '#e8fbff' : isEmphasized ? '#fff3c4' : '#eef6ff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `bold ${nw < 56 ? 9 : 11}px ui-monospace, Menlo, monospace`;
    const mainLbl = isSw ? 'MOSFET' : isPull ? 'PULL-UP' : nd.label;
    ctx.fillText(mainLbl, cx, hasSubLabel ? cy - 6 : cy);

    if (isSw || isPull) {
      ctx.font = '8.5px -apple-system, sans-serif';
      ctx.fillStyle = isDraggingThis ? '#7ee8ff' : isSw ? '#8fffe0' : '#ffe399';
      ctx.fillText(isDraggingThis ? '移動中' : isSw ? '砂のじゃぐち' : 'プルアップ抵抗', cx, cy + 9);
    } else if (isDraggingThis) {
      ctx.font = `bold ${Math.max(6.5, Math.min(8.5, nw * 0.13))}px -apple-system, sans-serif`;
      ctx.fillStyle = '#7ee8ff';
      ctx.fillText('移動中', cx, cy + Math.min(10, nh * 0.25));
    } else if (isHover && drillable) {
      ctx.font = `bold ${Math.max(6.5, Math.min(8.5, nw * 0.13))}px -apple-system, sans-serif`;
      ctx.fillStyle = '#ffd166';
      ctx.fillText(nw < 58 ? '潜入/移動' : 'タップ潜入・ドラッグ移動', cx, cy + Math.min(10, nh * 0.25));
    } else if (isSelectedWire) {
      ctx.font = `bold ${Math.max(6.5, Math.min(8.5, nw * 0.13))}px -apple-system, sans-serif`;
      ctx.fillStyle = '#7ee8ff';
      ctx.fillText(nw < 58 ? '配線表示' : 'ドラッグで移動', cx, cy + Math.min(10, nh * 0.25));
    } else if (drillable) {
      // Subtle corner dot indicating this chip is also tappable!
      ctx.fillStyle = 'rgba(255, 209, 102, 0.55)';
      ctx.beginPath();
      ctx.arc(cx + nw * 0.5 - 6, cy - nh * 0.5 + 6, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawMacroCrt(ctx, lv, w, h, { portalChild = null, portalGrandChild = null, portalFrac = 0, outerAlpha = 1 } = {}) {
    const mw = Math.min(w * 0.78, 440);
    const mh = h * 0.42;
    const mx = (w - mw) * 0.5;
    const my = h * 0.06;

    const fb = lv.focusBox;
    const cx = fb.nx * w;
    const cy = fb.ny * h;
    const cw = fb.w * w;
    const ch = fb.h * h;
    const rx = cx - cw * 0.5;
    const ry = cy - ch * 0.5;

    ctx.save();
    ctx.globalAlpha *= outerAlpha;
    // Glowing Emerald CRT Monitor at top
    ctx.fillStyle = '#071713';
    ctx.strokeStyle = '#52e3b6';
    ctx.lineWidth = 2;
    ctx.shadowColor = 'rgba(82, 227, 182, 0.35)';
    ctx.shadowBlur = 18;
    this._roundRect(ctx, mx, my, mw, mh, 12);
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;

    ctx.fillStyle = '#52e3b6';
    ctx.font = 'bold 10px ui-monospace, Menlo, monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('● EMERALD CRT · MMIO 0xF0', mx + 14, my + 20);

    ctx.fillStyle = '#b4ffe6';
    ctx.font = 'bold 18px ui-monospace, Menlo, monospace';
    const lines = String(lv.crtText || '').split('\n').slice(0, 3);
    lines.forEach((line, i) => {
      ctx.fillText(line || ' ', mx + 18, my + 52 + i * 24);
    });

    // Wire from CRT down into CPU die portal
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx, my + mh);
    ctx.lineTo(cx, ry);
    ctx.stroke();
    ctx.restore();

    // CPU Die Portal — renders `portalChild` (ARK8_OS_HW) LIVE INSIDE the die!
    const radius = 10 * (1 - smoothstep(0.75, 0.98, portalFrac));
    ctx.save();
    this._roundRect(ctx, rx, ry, cw, ch, radius);
    ctx.fillStyle = '#07111a';
    ctx.fill();
    ctx.clip();

    if (portalChild) {
      ctx.save();
      ctx.translate(rx, ry);
      ctx.scale(cw / w, ch / h);
      ctx.globalAlpha *= smoothstep(0.0, 0.4, portalFrac) * 0.65 + 0.35;
      this._drawLevel(ctx, portalChild, w, h, {
        portalChild: portalGrandChild && portalFrac > 0.35 ? portalGrandChild : null,
        portalGrandChild: null,
        portalFrac: 0,
        outerAlpha: 1,
        isNested: true,
      });
      ctx.restore();
    }
    ctx.restore();

    const lidAlpha = 1 - smoothstep(0.08, 0.48, portalFrac);
    if (lidAlpha > 0.02) {
      ctx.save();
      ctx.globalAlpha *= lidAlpha;
      this._roundRect(ctx, rx, ry, cw, ch, radius);
      ctx.fillStyle = 'rgba(12, 24, 38, 0.64)';
      ctx.fill();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#fff3c4';
      ctx.font = 'bold 13px ui-monospace, Menlo, monospace';
      ctx.fillText(lv.targetChipName, cx, cy - 8);
      ctx.fillStyle = '#ffd166';
      ctx.font = 'bold 10px -apple-system, sans-serif';
      ctx.fillText(`▼ 実機 ${Number(lv.swCount || 0).toLocaleString()} MOSFET 内部へ潜入`, cx, cy + 11);
      ctx.restore();
    }

    const frameAlpha = 1 - smoothstep(0.84, 0.99, portalFrac);
    if (frameAlpha > 0.01) {
      ctx.save();
      ctx.globalAlpha *= frameAlpha;
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = Math.max(0.8, 2.4 * (1 - portalFrac * 0.6));
      ctx.shadowColor = '#ffd166';
      ctx.shadowBlur = 14 * (1 - portalFrac);
      this._roundRect(ctx, rx, ry, cw, ch, radius);
      ctx.stroke();
      ctx.restore();
    }
  }

  _roundRect(ctx, x, y, w, h, r) {
    const rr = Math.min(r, w * 0.5, h * 0.5);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }
}
