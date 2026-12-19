/**
 * SILICON GENESIS — Real-Circuit Semantic Zoom Viewer (`semanticZoom.js`)
 *
 * Continuously zooms through the player's ACTUAL nested `save.customChips` netlists
 * from Macro CRT / OS / CPU all the way down to Stage 00-C physical MOSFETs (`SW`)
 * and Pull-Up Resistors (`PULL`), with 60fps optical cross-fade, live signal pulses,
 * Dive-In / Zoom-Out autoplay, manual scrub slider, and layer breadcrumb jump!
 */

import { getChipDef, computeCircuitMetrics } from '../engine/circuit.js';
import { sound } from '../audio/sound.js?v=59';
import { svgIcon } from './icons.js?v=59';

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

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

/**
 * Picks the most educational / iconic sub-chip inside `circuit.nodes` to dive into next.
 */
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
 */
function computeLayerLayout(circuit, customChips) {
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
    const def = getChipDef(n.type, customChips);
    const nx = 0.19 + ((Number.isFinite(n.x) ? n.x : 220) - minX) / spanX * 0.62;
    const ny = 0.16 + ((Number.isFinite(n.y) ? n.y : 140) - minY) / spanY * 0.68;
    const isPhys = n.type === 'SW' || n.type === 'PULL';
    const isBus = n.type === 'SPLIT4' || n.type === 'JOIN4' || n.type === 'SPLIT8' || n.type === 'JOIN8';
    const w = isBus ? 0.055 : isPhys ? 0.125 : rawNodes.length > 14 ? 0.088 : 0.115;
    const h = isBus ? 0.068 : isPhys ? 0.105 : rawNodes.length > 14 ? 0.078 : 0.098;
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
 *
 * @param {string} rootChipId
 * @param {Record<string, any>} customChips
 * @param {{ contextTitle?: string, crtText?: string, boardSwCount?: number }} [opts]
 */
export function buildSemanticZoomChain(rootChipId, customChips = {}, opts = {}) {
  const levels = [];
  const rootDef = getChipDef(rootChipId, customChips);
  if (!rootDef?.circuit) return levels;

  // Optional Macro CRT / OS Terminal Layer 0 (for OS/UNIX/Compiler stages!)
  if (opts.crtText || opts.contextTitle) {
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
      focusBox: { nx: 0.5, ny: 0.72, w: 0.34, h: 0.22 },
    });
  }

  const visited = new Set();
  let curId = rootChipId;

  while (curId && !visited.has(curId) && levels.length < 16) {
    visited.add(curId);
    const def = customChips?.[curId]?.circuit ? customChips[curId] : getChipDef(curId, customChips);
    if (!def?.circuit?.nodes?.length) break;

    const metrics = computeCircuitMetrics(def.circuit, customChips);
    const layout = computeLayerLayout(def.circuit, customChips);
    const nextNode = pickFocusNode(def.circuit, customChips, visited);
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
        : { nx: 0.5, ny: 0.5, w: 0.14, h: 0.12 },
    });

    curId = nextNode?.type || null;
  }

  return levels;
}

/**
 * Interactive & Cinematic Full-Screen Semantic Zoom Modal.
 */
export class SemanticZoomModal {
  constructor() {
    this.overlay = null;
    this.canvas = null;
    this.ctx = null;
    this.levels = [];
    this.depth = 0;
    this.playing = true;
    this.direction = 1; // 1 = Dive-In (Macro -> MOSFET), -1 = Zoom-Out (MOSFET -> Macro)
    this.targetDepth = null;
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
    startMode = 'dive', // 'dive' | 'zoomout'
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
    this.levels = levels;
    this._onClose = onClose;
    this.direction = startMode === 'zoomout' ? -1 : 1;
    this.depth = this.direction === 1 ? 0 : levels.length - 1;
    this.playing = true;
    this.targetDepth = null;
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
      this.depth = clamp(Number(this._sliderEl.value) / 100, 0, Math.max(0, this.levels.length - 1));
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
    const activeIdx = clamp(Math.round(this.depth), 0, Math.max(0, this.levels.length - 1));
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
      if (Math.abs(diff) < 0.012) {
        this.depth = this.targetDepth;
        this.targetDepth = null;
      } else {
        this.depth += diff * Math.min(1, dt * 6.5);
      }
      this._syncControls();
    } else if (this.playing && maxDepth > 0) {
      const speed = 0.44; // ~2.2s per layer for crisp readability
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

    // Deep dark silicon backdrop with subtle coordinate grid
    ctx.fillStyle = '#070e15';
    ctx.fillRect(0, 0, w, h);
    this._drawBgGrid(ctx, w, h);

    const maxIdx = this.levels.length - 1;
    const idx = clamp(Math.floor(this.depth), 0, maxIdx);
    const frac = idx < maxIdx ? this.depth - idx : 0;
    const eased = easeInOutCubic(frac);

    const cur = this.levels[idx];
    const next = idx < maxIdx ? this.levels[idx + 1] : null;

    // 1. Draw current layer zooming smoothly into its `focusBox`
    if (cur) {
      const fb = cur.focusBox || { nx: 0.5, ny: 0.5, w: 0.14, h: 0.12 };
      const targetScale = next ? clamp(0.76 / Math.max(fb.w, fb.h, 0.08), 3.2, 8.5) : 1;
      const scale = Math.pow(targetScale, eased);
      const alpha = next ? 1 - smoothstep(0.45, 0.92, frac) : 1;
      if (alpha > 0.01) {
        ctx.save();
        ctx.globalAlpha = alpha;
        const fx = fb.nx * w;
        const fy = fb.ny * h;
        ctx.translate(w * 0.5, h * 0.5);
        ctx.scale(scale, scale);
        ctx.translate(-(w * 0.5 + (fx - w * 0.5) * eased), -(h * 0.5 + (fy - h * 0.5) * eased));
        this._drawLevel(ctx, cur, w, h, true);
        ctx.restore();
      }
    }

    // 2. Draw next layer emerging directly out of `cur.focusBox`!
    if (next && frac > 0.12) {
      const fb = cur.focusBox || { nx: 0.5, ny: 0.5, w: 0.14, h: 0.12 };
      const startScale = clamp(Math.min(fb.w, fb.h) * 1.15, 0.14, 0.35);
      const scale = startScale * Math.pow(1 / startScale, eased);
      const alpha = smoothstep(0.16, 0.72, frac);
      if (alpha > 0.01) {
        ctx.save();
        ctx.globalAlpha = alpha;
        const startX = fb.nx * w;
        const startY = fb.ny * h;
        const cx = startX + (w * 0.5 - startX) * eased;
        const cy = startY + (h * 0.5 - startY) * eased;
        ctx.translate(cx, cy);
        ctx.scale(scale, scale);
        ctx.translate(-w * 0.5, -h * 0.5);
        this._drawLevel(ctx, next, w, h, false);
        ctx.restore();
      }
    }

    ctx.restore();
  }

  _drawBgGrid(ctx, w, h) {
    const step = 28;
    ctx.save();
    ctx.strokeStyle = 'rgba(126, 232, 255, 0.05)';
    ctx.lineWidth = 1;
    for (let x = (this.depth * 22) % step; x < w; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = (this.depth * 22) % step; y < h; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawLevel(ctx, lv, w, h, highlightFocus) {
    if (lv.kind === 'macro_crt') {
      this._drawMacroCrt(ctx, lv, w, h);
      return;
    }

    const { nodes, inputPins, outputPins, wirePaths } = lv.layout;
    const isLeaf = lv.kind === 'silicon_leaf';

    // Wires + animated glowing signal packets!
    for (const wp of wirePaths) {
      const ax = wp.a.x * w;
      const ay = wp.a.y * h;
      const bx = wp.b.x * w;
      const by = wp.b.y * h;
      const mx = (ax + bx) * 0.5;
      const active = (Math.floor(this.time * 2.2) + wp.idx) % 3 !== 0;

      ctx.save();
      ctx.strokeStyle = active
        ? isLeaf ? 'rgba(255, 209, 102, 0.72)' : 'rgba(82, 227, 182, 0.62)'
        : 'rgba(120, 165, 200, 0.25)';
      ctx.lineWidth = isLeaf ? 2.4 : 1.5;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.bezierCurveTo(mx, ay, mx, by, bx, by);
      ctx.stroke();

      if (active) {
        const pt = (this.time * 0.55 + wp.idx * 0.17) % 1;
        const u = 1 - pt;
        const px = u * u * u * ax + 3 * u * u * pt * mx + 3 * u * pt * pt * mx + pt * pt * pt * bx;
        const py = u * u * u * ay + 3 * u * u * pt * ay + 3 * u * pt * pt * by + pt * pt * pt * by;
        ctx.fillStyle = isLeaf ? '#ffe399' : '#9effdd';
        ctx.beginPath();
        ctx.arc(px, py, isLeaf ? 3 : 2.1, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Input & output pin strips
    ctx.save();
    ctx.font = 'bold 9.5px ui-monospace, Menlo, monospace';
    ctx.textBaseline = 'middle';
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
      ctx.textAlign = 'center';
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
      ctx.textAlign = 'center';
      ctx.fillText(op.name.slice(0, 7), x, y);
    }
    ctx.restore();

    // Circuit nodes (highlighting the exact child chip we are diving into!)
    for (const nd of nodes) {
      const cx = nd.nx * w;
      const cy = nd.ny * h;
      const nw = Math.max(40, nd.w * w);
      const nh = Math.max(26, nd.h * h);
      const isFocus = highlightFocus && nd.id === lv.focusNodeId;
      const isSw = nd.type === 'SW';
      const isPull = nd.type === 'PULL';

      ctx.save();
      if (isFocus) {
        ctx.shadowColor = '#ffd166';
        ctx.shadowBlur = 16;
      } else if (isSw || isPull) {
        ctx.shadowColor = isSw ? '#52e3b6' : '#ffd166';
        ctx.shadowBlur = 12;
      }
      ctx.fillStyle = isSw ? '#11382d' : isPull ? '#3b2810' : '#101d2b';
      ctx.strokeStyle = isFocus ? '#ffd166' : isSw ? '#52e3b6' : isPull ? '#ffd166' : nd.accent;
      ctx.lineWidth = isFocus ? 2.4 : 1.4;
      this._roundRect(ctx, cx - nw * 0.5, cy - nh * 0.5, nw, nh, 7);
      ctx.fill();
      ctx.stroke();
      ctx.shadowBlur = 0;

      ctx.fillStyle = isFocus ? '#fff3c4' : '#eef6ff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `bold ${nw < 56 ? 9 : 11}px ui-monospace, Menlo, monospace`;
      const mainLbl = isSw ? 'MOSFET' : isPull ? 'PULL-UP' : nd.label;
      ctx.fillText(mainLbl, cx, isSw || isPull || isFocus ? cy - 5 : cy);

      if (isSw || isPull) {
        ctx.font = '8.5px -apple-system, sans-serif';
        ctx.fillStyle = isSw ? '#8fffe0' : '#ffe399';
        ctx.fillText(isSw ? '砂のじゃぐち' : 'プルアップ抵抗', cx, cy + 9);
      } else if (isFocus) {
        ctx.font = 'bold 8px -apple-system, sans-serif';
        ctx.fillStyle = '#ffd166';
        ctx.fillText('▼ 潜入対象', cx, cy + 9);
      }
      ctx.restore();
    }
  }

  _drawMacroCrt(ctx, lv, w, h) {
    // Glowing Emerald CRT Monitor at top
    const mw = Math.min(w * 0.78, 420);
    const mh = h * 0.44;
    const mx = (w - mw) * 0.5;
    const my = h * 0.08;

    ctx.save();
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
    ctx.fillText('● EMERALD CRT · MMIO 0xF0', mx + 14, my + 20);

    ctx.fillStyle = '#b4ffe6';
    ctx.font = 'bold 18px ui-monospace, Menlo, monospace';
    const lines = String(lv.crtText || '').split('\n').slice(0, 3);
    lines.forEach((line, i) => {
      ctx.fillText(line || ' ', mx + 18, my + 52 + i * 24);
    });

    // Wire from CRT down into the CPU die box (focusBox)
    const fb = lv.focusBox;
    const cx = fb.nx * w;
    const cy = fb.ny * h;
    const cw = fb.w * w;
    const ch = fb.h * h;

    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx, my + mh);
    ctx.lineTo(cx, cy - ch * 0.5);
    ctx.stroke();

    ctx.fillStyle = '#132638';
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 2.4;
    ctx.shadowColor = '#ffd166';
    ctx.shadowBlur = 16;
    this._roundRect(ctx, cx - cw * 0.5, cy - ch * 0.5, cw, ch, 10);
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;

    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff3c4';
    ctx.font = 'bold 13px ui-monospace, Menlo, monospace';
    ctx.fillText(lv.targetChipName, cx, cy - 6);
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 10px -apple-system, sans-serif';
    ctx.fillText(`▼ 実機 ${Number(lv.swCount || 0).toLocaleString()} MOSFET 内部へ潜入`, cx, cy + 12);
    ctx.restore();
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
