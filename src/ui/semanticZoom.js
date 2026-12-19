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
import { sound } from '../audio/sound.js?v=63';
import { svgIcon } from './icons.js?v=63';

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
  const spanX = Math.max(maxX - minX, 120);
  const spanY = Math.max(maxY - minY, 90);

  const nodeMap = new Map();
  const nodes = rawNodes.map((n, i) => {
    const def = customChips?.[n.type]?.circuit ? customChips[n.type] : getChipDef(n.type, customChips);
    const nx = 0.2 + ((Number.isFinite(n.x) ? n.x : 220) - minX) / spanX * 0.6;
    const ny = 0.17 + ((Number.isFinite(n.y) ? n.y : 140) - minY) / spanY * 0.66;
    const isPhys = n.type === 'SW' || n.type === 'PULL';
    const isBus = n.type === 'SPLIT4' || n.type === 'JOIN4' || n.type === 'SPLIT8' || n.type === 'JOIN8';
    const isFocus = n.id === focusNodeId;
    // Focus chip gets a generous uniform portal aspect ratio (0.20 × 0.20 in normalized space = viewport aspect!)
    const w = isFocus ? 0.21 : isBus ? 0.055 : isPhys ? 0.145 : rawNodes.length > 14 ? 0.095 : 0.125;
    const h = isFocus ? 0.21 : isBus ? 0.068 : isPhys ? 0.125 : rawNodes.length > 14 ? 0.088 : 0.11;
    const obj = {
      id: n.id,
      type: n.type,
      label: def?.shortName || def?.name || n.type,
      fullName: def?.name || n.type,
      color: def?.color || '#21445c',
      accent: def?.accent || '#7ee8ff',
      nx,
      ny,
      w,
      h,
      inCount: Math.max(1, def?.inputs?.length || 1),
      outCount: Math.max(1, def?.outputs?.length || 1),
      idx: i,
    };
    nodeMap.set(n.id, obj);
    return obj;
  });

  const inputPins = inputs.map((name, idx) => ({
    name: String(name),
    nx: 0.065,
    ny: inputs.length === 1 ? 0.5 : 0.15 + (idx / (inputs.length - 1)) * 0.7,
  }));

  const outputPins = outputs.map((name, idx) => ({
    name: String(name),
    nx: 0.935,
    ny: outputs.length === 1 ? 0.5 : 0.15 + (idx / (outputs.length - 1)) * 0.7,
  }));

  const resolveEndpoint = (ep, isOut) => {
    if (!ep) return null;
    if (ep.kind === 'input') {
      const p = inputPins[ep.pin];
      return p ? { x: p.nx + 0.024, y: p.ny } : null;
    }
    if (ep.kind === 'output') {
      const p = outputPins[ep.pin];
      return p ? { x: p.nx - 0.024, y: p.ny } : null;
    }
    if (ep.kind === 'node') {
      const nd = nodeMap.get(ep.nodeId);
      if (!nd) return null;
      const count = isOut ? nd.outCount : nd.inCount;
      const frac = count <= 1 ? 0.5 : (ep.pin + 0.5) / count;
      return {
        x: isOut ? nd.nx + nd.w * 0.5 : nd.nx - nd.w * 0.5,
        y: nd.ny - nd.h * 0.5 + frac * nd.h,
      };
    }
    return null;
  };

  const wirePaths = [];
  for (let i = 0; i < wires.length; i += 1) {
    const w = wires[i];
    const a = resolveEndpoint(w.from, true);
    const b = resolveEndpoint(w.to, false);
    if (!a || !b) continue;
    wirePaths.push({ a, b, idx: i });
  }

  return { nodes, nodeMap, inputPins, outputPins, wirePaths };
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
    this.canvas = null;
    this.ctx = null;
    this.customChips = {};
    this.levels = [];
    this.depth = 0;
    this.playing = true;
    this.direction = 1; // 1 = Dive-In (Macro -> MOSFET), -1 = Zoom-Out (MOSFET -> Macro)
    this.targetDepth = null;
    this.hoverNodeId = null;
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
      if (e.key === 'Escape') this.close();
      if (e.key === ' ') {
        e.preventDefault();
        this._togglePlay();
      }
    };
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
    this.customChips = customChips || {};
    this.levels = levels;
    this._onClose = onClose;
    this.direction = startMode === 'zoomout' ? -1 : 1;
    this.depth = this.direction === 1 ? 0 : levels.length - 1;
    this.playing = true;
    this.targetDepth = null;
    this.hoverNodeId = null;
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
          <button type="button" class="sz-ctrl-btn primary" id="sz-btn-play" aria-label="再生切替">⏸ 停止</button>
          <button type="button" class="sz-ctrl-btn" id="sz-btn-dir" title="潜入(マクロ→MOSFET) / 引上(MOSFET→マクロ)">⇄ ${this.direction === 1 ? '潜入中' : '引上中'}</button>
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

    // Mouse wheel & Mac trackpad pinch zoom support right on the canvas!
    this.canvas?.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        this.playing = false;
        this.targetDepth = null;
        // Trackpad pinch sets ctrlKey=true with negative deltaY on pinch-out -> dive deeper
        const delta = e.ctrlKey ? -e.deltaY * 0.012 : e.deltaY * 0.0022;
        // If zooming IN while cursor is over a drillable chip, automatically retarget to THAT chip!
        if (delta > 0 && this.depth - Math.floor(this.depth) < 0.35) {
          const hit = this._hitTestDrillableNode(e.clientX, e.clientY);
          if (hit) this._retargetPortal(hit.layerIdx, hit.node);
        }
        const maxD = Math.max(0, this.levels.length - 1);
        this.depth = clamp(this.depth + delta, 0, maxD);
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

    this.canvas?.addEventListener(
      'touchstart',
      (e) => {
        if (e.touches.length === 2) {
          e.preventDefault();
          const midX = (e.touches[0].clientX + e.touches[1].clientX) * 0.5;
          const midY = (e.touches[0].clientY + e.touches[1].clientY) * 0.5;
          // Retarget portal to whichever chip is under the 2-finger pinch midpoint!
          if (this.depth - Math.floor(this.depth) < 0.4) {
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
    this.canvas?.addEventListener(
      'touchmove',
      (e) => {
        if (e.touches.length === 2 && pinchStartDist > 0) {
          e.preventDefault();
          const dist = Math.max(12, getTouchDist(e.touches));
          const maxD = Math.max(0, this.levels.length - 1);
          const deltaDepth = Math.log(dist / pinchStartDist) / Math.log(2.35);
          this.depth = clamp(pinchStartDepth + deltaDepth, 0, maxD);
          this._syncControls();
          this._render();
        }
      },
      { passive: false }
    );
    this.canvas?.addEventListener('touchend', (e) => {
      if (e.touches.length < 2) {
        pinchStartDist = 0;
        if (e.touches.length === 0 && this._wasPinching) {
          setTimeout(() => {
            this._wasPinching = false;
          }, 180);
        }
      }
    });
    this.canvas?.addEventListener('touchcancel', () => {
      pinchStartDist = 0;
      this._wasPinching = false;
    });

    // Interactive tap/click on ANY drillable chip to switch dive target & zoom straight into it!
    this.canvas?.addEventListener('pointermove', (e) => {
      const hit = this._hitTestDrillableNode(e.clientX, e.clientY);
      const nextHover = hit?.node?.id || null;
      if (nextHover !== this.hoverNodeId) {
        this.hoverNodeId = nextHover;
        if (this.canvas) this.canvas.style.cursor = nextHover ? 'pointer' : 'default';
      }
    });
    this.canvas?.addEventListener('click', (e) => {
      if (this._wasPinching) return;
      const hit = this._hitTestDrillableNode(e.clientX, e.clientY);
      if (!hit) return;
      this._retargetAndDive(hit.layerIdx, hit.node);
    });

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
    this._sliderEl?.addEventListener('input', () => {
      this.playing = false;
      this.targetDepth = null;
      const curMax = Math.max(0, this.levels.length - 1);
      this.depth = clamp(Number(this._sliderEl.value) / 100, 0, curMax);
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
    if (this.overlay) {
      this.overlay.remove();
      this.overlay = null;
    }
    this.canvas = null;
    this.ctx = null;
    const cb = this._onClose;
    this._onClose = null;
    if (!silent) cb?.();
  }

  _isNodeDrillable(node) {
    if (!node || !node.type) return false;
    if (node.type === 'SW' || node.type === 'PULL' || node.type === 'CONST_0' || node.type === 'CONST_1') return false;
    if (node.type === 'SPLIT4' || node.type === 'JOIN4' || node.type === 'SPLIT8' || node.type === 'JOIN8') return false;
    const def = this.customChips?.[node.type]?.circuit ? this.customChips[node.type] : getChipDef(node.type, this.customChips);
    return Boolean(def?.circuit?.nodes?.length);
  }

  _hitTestDrillableNode(clientX, clientY) {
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
    if (!cur || cur.kind !== 'circuit' || !cur.layout?.nodes) return null;

    // Invert optical camera transform to map screen (sx, sy) -> cur canvas (lx, ly)
    const fb = cur.focusBox || { nx: 0.5, ny: 0.5, w: 0.21, h: 0.21 };
    const S = next ? 1 / Math.max(fb.w, fb.h, 0.12) : 1;
    const scaleCur = Math.pow(S, frac);
    const rayT = S > 1.001 ? (1 - 1 / scaleCur) / (1 - 1 / S) : 0;
    const camX = w * 0.5 + (fb.nx * w - w * 0.5) * rayT;
    const camY = h * 0.5 + (fb.ny * h - h * 0.5) * rayT;

    const lx = (sx - w * 0.5) / scaleCur + camX;
    const ly = (sy - h * 0.5) / scaleCur + camY;

    // Check nodes in reverse draw order (focus node first, then others)
    for (const nd of cur.layout.nodes) {
      if (!this._isNodeDrillable(nd)) continue;
      const cx = nd.nx * w;
      const cy = nd.ny * h;
      const nw = Math.max(42, nd.w * w);
      const nh = Math.max(28, nd.h * h);
      if (lx >= cx - nw * 0.5 && lx <= cx + nw * 0.5 && ly >= cy - nh * 0.5 && ly <= cy + nh * 0.5) {
        return { layerIdx: idx, node: nd };
      }
    }
    return null;
  }

  _retargetPortal(layerIdx, node) {
    const cur = this.levels[layerIdx];
    if (!cur || !node || cur.focusNodeId === node.id) return false;
    const def = this.customChips?.[cur.id]?.circuit ? this.customChips[cur.id] : getChipDef(cur.id, this.customChips);
    if (def?.circuit) {
      const newLayout = computeLayerLayout(def.circuit, this.customChips, node.id);
      const newFocus = newLayout.nodeMap.get(node.id);
      cur.layout = newLayout;
      cur.focusNodeId = node.id;
      if (newFocus) {
        cur.focusBox = { nx: newFocus.nx, ny: newFocus.ny, w: newFocus.w, h: newFocus.h };
      }
    }
    const tail = buildSemanticZoomChain(node.type, this.customChips);
    this.levels = [...this.levels.slice(0, layerIdx + 1), ...tail];
    this._rebuildCrumbs();
    return true;
  }

  _retargetAndDive(layerIdx, node) {
    const cur = this.levels[layerIdx];
    if (!cur || !node) return;
    sound.playSwitch(true);

    if (this._retargetPortal(layerIdx, node)) {
      this.depth = layerIdx;
    }

    // Smoothly glide straight into the tapped chip!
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
      this._playBtn.textContent = this.playing ? '⏸ 停止' : '▶ 再生';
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
            ? `実機シリコン最深部 · MOSFET ${sw}個 ＋ 抵抗 ${lv.pullCount || 1}本`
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
      if (Math.abs(diff) < 0.008) {
        this.depth = this.targetDepth;
        this.targetDepth = null;
      } else {
        this.depth += diff * Math.min(1, dt * 6.5);
      }
      this._syncControls();
    } else if (this.playing && maxDepth > 0) {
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

    // 1. Render `cur` layer transformed by optical camera, with `next` live inside its focus chip portal!
    ctx.save();
    ctx.translate(w * 0.5, h * 0.5);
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

  _drawLevel(ctx, lv, w, h, { portalChild = null, portalGrandChild = null, portalFrac = 0, outerAlpha = 1, isNested = false } = {}) {
    if (lv.kind === 'macro_crt') {
      this._drawMacroCrt(ctx, lv, w, h, { portalChild, portalGrandChild, portalFrac, outerAlpha });
      return;
    }

    const { nodes, inputPins, outputPins, wirePaths } = lv.layout;
    const isLeaf = lv.kind === 'silicon_leaf';

    ctx.save();
    ctx.globalAlpha *= outerAlpha;

    // 1. Wires + live animated signal packets
    for (const wp of wirePaths) {
      const ax = wp.a.x * w;
      const ay = wp.a.y * h;
      const bx = wp.b.x * w;
      const by = wp.b.y * h;
      const mx = (ax + bx) * 0.5;
      const active = (Math.floor(this.time * 2.2) + wp.idx) % 3 !== 0;

      ctx.strokeStyle = active
        ? isLeaf ? 'rgba(255, 209, 102, 0.78)' : 'rgba(82, 227, 182, 0.65)'
        : 'rgba(120, 165, 200, 0.24)';
      ctx.lineWidth = isLeaf ? 2.4 : 1.5;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.bezierCurveTo(mx, ay, mx, by, bx, by);
      ctx.stroke();

      if (active && !isNested) {
        const pt = (this.time * 0.55 + wp.idx * 0.17) % 1;
        const u = 1 - pt;
        const px = u * u * u * ax + 3 * u * u * pt * mx + 3 * u * pt * pt * mx + pt * pt * pt * bx;
        const py = u * u * u * ay + 3 * u * u * pt * ay + 3 * u * pt * pt * by + pt * pt * pt * by;
        ctx.fillStyle = isLeaf ? '#ffe399' : '#9effdd';
        ctx.beginPath();
        ctx.arc(px, py, isLeaf ? 3.2 : 2.1, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 2. Input & output pin strips
    ctx.font = 'bold 9.5px ui-monospace, Menlo, monospace';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    for (const ip of inputPins) {
      const x = ip.nx * w;
      const y = ip.ny * h;
      ctx.fillStyle = '#0e2030';
      ctx.strokeStyle = 'rgba(126, 232, 255, 0.55)';
      ctx.lineWidth = 1.2;
      this._roundRect(ctx, x - 22, y - 9, 44, 18, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#cbeeff';
      ctx.fillText(ip.name.slice(0, 7), x, y);
    }
    for (const op of outputPins) {
      const x = op.nx * w;
      const y = op.ny * h;
      ctx.fillStyle = '#0c261f';
      ctx.strokeStyle = 'rgba(82, 227, 182, 0.6)';
      ctx.lineWidth = 1.2;
      this._roundRect(ctx, x - 22, y - 9, 44, 18, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#a8ffe2';
      ctx.fillText(op.name.slice(0, 7), x, y);
    }

    // 3. Draw non-focus nodes first
    let focusNodeObj = null;
    for (const nd of nodes) {
      if (nd.id === lv.focusNodeId && portalChild) {
        focusNodeObj = nd;
        continue;
      }
      this._drawNodeBox(ctx, nd, w, h, false);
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

      // Transform into the exact (0..w, 0..h) coordinate space of `portalChild` inside (rx, ry, nw, nh)!
      ctx.save();
      ctx.translate(rx, ry);
      ctx.scale(nw / w, nh / h);
      const childReveal = isNested ? 0.55 : smoothstep(0.0, 0.42, portalFrac) * 0.72 + 0.28;
      ctx.globalAlpha *= childReveal;
      this._drawLevel(ctx, portalChild, w, h, {
        portalChild: !isNested && portalGrandChild && portalFrac > 0.35 ? portalGrandChild : null,
        portalGrandChild: null,
        portalFrac: 0,
        outerAlpha: 1,
        isNested: true,
      });
      ctx.restore();
      ctx.restore();

      // Dissolving chip title overlay (fades away smoothly as you dive into the glass lid!)
      const lidAlpha = isNested ? 0.78 : 1 - smoothstep(0.08, 0.46, portalFrac);
      if (lidAlpha > 0.02) {
        ctx.save();
        ctx.globalAlpha *= lidAlpha;
        this._roundRect(ctx, rx, ry, nw, nh, radius);
        ctx.fillStyle = 'rgba(12, 24, 38, 0.62)';
        ctx.fill();

        ctx.fillStyle = '#fff3c4';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = `bold ${Math.max(10, Math.min(14, nw * 0.13))}px ui-monospace, Menlo, monospace`;
        ctx.fillText(focusNodeObj.fullName, cx, cy - 7);
        ctx.fillStyle = '#ffd166';
        ctx.font = `bold ${Math.max(8, Math.min(10, nw * 0.09))}px -apple-system, sans-serif`;
        ctx.fillText('▼ 内部シリコンへ', cx, cy + 9);
        ctx.restore();
      }

      // Glowing golden portal frame (fades cleanly as frame leaves the screen at frac -> 1)
      const frameAlpha = 1 - smoothstep(0.84, 0.99, portalFrac);
      if (frameAlpha > 0.01) {
        ctx.save();
        ctx.globalAlpha *= frameAlpha;
        ctx.strokeStyle = '#ffd166';
        ctx.lineWidth = Math.max(0.8, 2.2 * (1 - portalFrac * 0.6));
        ctx.shadowColor = '#ffd166';
        ctx.shadowBlur = 12 * (1 - portalFrac);
        this._roundRect(ctx, rx, ry, nw, nh, radius);
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  _drawNodeBox(ctx, nd, w, h, isFocus) {
    const cx = nd.nx * w;
    const cy = nd.ny * h;
    const nw = Math.max(38, nd.w * w);
    const nh = Math.max(24, nd.h * h);
    const isSw = nd.type === 'SW';
    const isPull = nd.type === 'PULL';
    const isHover = nd.id === this.hoverNodeId;
    const drillable = this._isNodeDrillable(nd);

    ctx.save();
    if (isHover) {
      ctx.shadowColor = '#ffd166';
      ctx.shadowBlur = 14;
    } else if (isSw || isPull) {
      ctx.shadowColor = isSw ? '#52e3b6' : '#ffd166';
      ctx.shadowBlur = 14;
    }
    ctx.fillStyle = isHover ? '#1a2f44' : isSw ? '#103a2e' : isPull ? '#3b2810' : '#101d2b';
    ctx.strokeStyle = isHover || isFocus ? '#ffd166' : isSw ? '#52e3b6' : isPull ? '#ffd166' : nd.accent;
    ctx.lineWidth = isHover || isSw || isPull ? 2.2 : 1.3;
    this._roundRect(ctx, cx - nw * 0.5, cy - nh * 0.5, nw, nh, 7);
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;

    ctx.fillStyle = isHover ? '#fff3c4' : '#eef6ff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `bold ${nw < 56 ? 9 : 11}px ui-monospace, Menlo, monospace`;
    const mainLbl = isSw ? 'MOSFET' : isPull ? 'PULL-UP' : nd.label;
    ctx.fillText(mainLbl, cx, isSw || isPull || isHover ? cy - 6 : cy);

    if (isSw || isPull) {
      ctx.font = '8.5px -apple-system, sans-serif';
      ctx.fillStyle = isSw ? '#8fffe0' : '#ffe399';
      ctx.fillText(isSw ? '砂のじゃぐち' : 'プルアップ抵抗', cx, cy + 9);
    } else if (isHover && drillable) {
      ctx.font = 'bold 8px -apple-system, sans-serif';
      ctx.fillStyle = '#ffd166';
      ctx.fillText('タップで潜入 ▸', cx, cy + 9);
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
