import { GOAL_SPECS } from './storyDiagramGoalSpecs.js?v=71';

/**
 * SILICON GENESIS — Live Animated Logic & Physics Diagram Engine for Story Theater
 *
 * Renders crystal-clear, real-time animated circuit/physics diagrams inside
 * Dr. Kagari's visual guide cards so complete CS beginners can SEE electrons,
 * signals (0/1), carry ripples, feedback loops, and CPU data flows in motion!
 *
 * Players can also tap the diagram directly to step through input states manually
 * without advancing the story dialogue.
 */

import { sound } from '../audio/sound.js?v=71';

const W = 340;
const H = 126;
const HIRES_W = 360;
const HIRES_H = 168;
const STEP_PERIOD_SEC = 4.2;

// All 70+ diagrams now render natively on the spacious 360×168 motion canvas!
function isHiResDiagram() {
  return true;
}

function easeOutCubic(t) {
  const c = Math.max(0, Math.min(1, t));
  return 1 - (1 - c) ** 3;
}

function easeInOutQuad(t) {
  const c = Math.max(0, Math.min(1, t));
  return c < 0.5 ? 2 * c * c : 1 - (-2 * c + 2) ** 2 / 2;
}

function prefersReducedMotion() {
  try {
    return Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  } catch {
    return false;
  }
}

const SD_PLAY_SVG =
  '<svg class="sg-ico xs" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><polygon points="6 4 20 12 6 20 6 4"/></svg>';
const SD_PAUSE_SVG =
  '<svg class="sg-ico xs" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/></svg>';

function buildDiagramDeckDom(player, canvasEl) {
  const wrap = canvasEl.parentElement;
  if (!wrap) return null;
  wrap.classList.add('sd-upgraded');
  if (isHiResDiagram(player.kind)) {
    wrap.classList.add('sd-hires');
  }

  // Remove any previously attached deck on the same wrap (safety on re-mount)
  wrap.querySelector('.sd-deck')?.remove();

  const deck = document.createElement('div');
  deck.className = 'sd-deck';
  deck.innerHTML = `
    <div class="sd-progress-track" aria-hidden="true"><div class="sd-progress-fill"></div></div>
    <div class="sd-caption-row">
      <span class="sd-step-badge">1/1</span>
      <p class="sd-caption-text"></p>
    </div>
    <div class="sd-controls">
      <button type="button" class="sd-btn" data-sd-act="prev" aria-label="前のステップ">‹ 前</button>
      <div class="sd-dots" aria-hidden="true"></div>
      <button type="button" class="sd-btn sd-mode-btn" data-sd-act="auto" aria-label="ページ自動送り切替">→ 自動</button>
      <button type="button" class="sd-btn sd-play-btn" data-sd-act="toggle" aria-label="アニメーション一時停止">${SD_PAUSE_SVG}</button>
      <button type="button" class="sd-btn" data-sd-act="next" aria-label="次のステップ">次 ›</button>
    </div>
  `;
  wrap.appendChild(deck);

  const onDeckClick = (e) => {
    const btn = e.target.closest('[data-sd-act]');
    if (!btn) return;
    e.stopPropagation();
    e.preventDefault();
    const act = btn.dataset.sdAct;
    if (act === 'prev') {
      player.stepBy(-1, { lockPage: true });
    } else if (act === 'next') {
      player.stepBy(1, { lockPage: true });
    } else if (act === 'auto') {
      player.toggleAutoAdvance();
    } else if (act === 'toggle') {
      player.togglePlay();
    }
  };
  deck.addEventListener('click', onDeckClick);

  return {
    wrap,
    deck,
    fillEl: deck.querySelector('.sd-progress-fill'),
    badgeEl: deck.querySelector('.sd-step-badge'),
    textEl: deck.querySelector('.sd-caption-text'),
    dotsEl: deck.querySelector('.sd-dots'),
    autoBtn: deck.querySelector('[data-sd-act="auto"]'),
    toggleBtn: deck.querySelector('[data-sd-act="toggle"]'),
    onDeckClick,
    lastKey: '',
    lastDotsTotal: -1,
    lastPaused: null,
    lastAuto: null,
  };
}

function destroyDiagramDeckDom(deckRef) {
  if (!deckRef) return;
  deckRef.deck?.removeEventListener('click', deckRef.onDeckClick);
  deckRef.deck?.remove();
  deckRef.wrap?.classList.remove('sd-upgraded', 'sd-hires');
}

export class StoryDiagramPlayer {
  constructor() {
    this.canvas = null;
    this.ctx = null;
    this.kind = null;
    this.time = 0;
    this.stepIdx = 0;
    this.totalSteps = 1;
    this.stepTimer = 0;
    this.paused = false;
    this.autoAdvance = true;
    this._deck = null;
    this._captionMeta = null;
    this._raf = null;
    this._lastTs = 0;
    this._onClick = null;
  }

  _phaseT(idleFallback = 0.65) {
    if (this.paused && this.stepTimer <= 0.001) return idleFallback;
    return Math.min(1, this.stepTimer / STEP_PERIOD_SEC);
  }

  _advanceTick(dt) {
    if (this.paused) return;
    this.time += dt;
    this.stepTimer += dt;
    if (this.stepTimer >= STEP_PERIOD_SEC) {
      this.stepTimer = 0;
      if (this.autoAdvance) {
        this.stepIdx++;
      }
    }
  }

  stepBy(delta, { lockPage = false } = {}) {
    const total = Math.max(1, this.totalSteps || 1);
    this.stepIdx = ((this.stepIdx + delta) % total + total) % total;
    this.stepTimer = 0;
    if (lockPage) this.autoAdvance = false;
    sound.playSwitch(delta >= 0);
    this._render();
    this._syncDeckProgress();
  }

  toggleAutoAdvance() {
    this.autoAdvance = !this.autoAdvance;
    if (this.autoAdvance) {
      this.paused = false;
    }
    sound.playSwitch(this.autoAdvance);
    this._syncDeckProgress();
  }

  togglePlay() {
    this.paused = !this.paused;
    sound.playSwitch(!this.paused);
    this._syncDeckProgress();
  }

  _syncDeckProgress() {
    const d = this._deck;
    if (!d) return;
    if (d.lastPaused !== this.paused) {
      d.lastPaused = this.paused;
      d.toggleBtn.innerHTML = this.paused ? SD_PLAY_SVG : SD_PAUSE_SVG;
      const label = this.paused
        ? this.autoAdvance
          ? '自動再生を再開'
          : 'このページのアニメを再生'
        : 'アニメーション一時停止';
      d.toggleBtn.setAttribute('aria-label', label);
      d.toggleBtn.setAttribute('title', label);
      d.toggleBtn.setAttribute('aria-pressed', String(!this.paused));
      d.toggleBtn.classList.toggle('is-paused', this.paused);
    }
    if (d.lastAuto !== this.autoAdvance && d.autoBtn) {
      d.lastAuto = this.autoAdvance;
      d.autoBtn.textContent = this.autoAdvance ? '→ 自動' : '↻ 固定';
      const modeLabel = this.autoAdvance
        ? 'ページ自動送り中（タップでこのページに固定）'
        : 'このページに固定中（タップでページ自動送り再開）';
      d.autoBtn.setAttribute('aria-label', modeLabel);
      d.autoBtn.setAttribute('title', modeLabel);
      d.autoBtn.setAttribute('aria-pressed', String(this.autoAdvance));
      d.autoBtn.classList.toggle('is-auto', this.autoAdvance);
      d.autoBtn.classList.toggle('is-loop', !this.autoAdvance);
      d.fillEl.classList.toggle('is-loop', !this.autoAdvance);
      // Refresh play button tooltip so it matches current autoAdvance mode
      const playLabel = this.paused
        ? this.autoAdvance
          ? '自動再生を再開'
          : 'このページのアニメを再生'
        : 'アニメーション一時停止';
      d.toggleBtn.setAttribute('aria-label', playLabel);
      d.toggleBtn.setAttribute('title', playLabel);
    }
    const pct = Math.min(100, (this.stepTimer / STEP_PERIOD_SEC) * 100);
    d.fillEl.style.width = `${pct.toFixed(1)}%`;
  }

  _syncDeckCaption() {
    const d = this._deck;
    const meta = this._captionMeta;
    if (!d || !meta) return;
    const cur = ((meta.stepIdx % meta.totalSteps) + meta.totalSteps) % meta.totalSteps;
    const key = `${cur}|${meta.totalSteps}|${meta.accent}|${meta.text}`;
    if (d.lastKey === key) return;
    d.lastKey = key;

    d.badgeEl.textContent = `${cur + 1} / ${meta.totalSteps}`;
    d.badgeEl.style.color = meta.accent;
    d.badgeEl.style.borderColor = meta.accent;
    d.fillEl.style.background = meta.accent;
    d.textEl.textContent = meta.text;

    if (d.lastDotsTotal !== meta.totalSteps) {
      d.lastDotsTotal = meta.totalSteps;
      d.dotsEl.innerHTML = Array.from({ length: meta.totalSteps })
        .map((_, i) => `<button type="button" class="sd-dot" data-sd-dot="${i}" aria-label="ステップ${i + 1}"></button>`)
        .join('');
      d.dotsEl.querySelectorAll('[data-sd-dot]').forEach((dotBtn) => {
        dotBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          const idx = Number(dotBtn.dataset.sdDot);
          if (Number.isNaN(idx)) return;
          this.stepIdx = idx;
          this.stepTimer = 0;
          this.autoAdvance = false;
          sound.playSwitch(true);
          this._render();
          this._syncDeckProgress();
        });
      });
    }
    d.dotsEl.querySelectorAll('.sd-dot').forEach((el, i) => {
      const on = i === cur;
      el.classList.toggle('active', on);
      el.style.background = on ? meta.accent : '';
    });
  }

  mount(canvasEl, kind) {
    this.unmount();
    if (!canvasEl || !kind) return;
    this.canvas = canvasEl;
    this.ctx = canvasEl.getContext('2d');
    this.kind = kind;
    this.time = 0;
    this.stepIdx = 0;
    this.totalSteps = 1;
    this.stepTimer = 0;
    const reduced = prefersReducedMotion();
    this.paused = reduced;
    this.autoAdvance = !reduced;
    this._captionMeta = null;
    this._deck = buildDiagramDeckDom(this, canvasEl);

    this._onClick = (e) => {
      e.stopPropagation();
      e.preventDefault();
      this.stepBy(1, { lockPage: true });
    };
    this.canvas.addEventListener('click', this._onClick);

    this._render();
    this._syncDeckProgress();

    this._lastTs = performance.now();
    const tick = (now) => {
      const dt = Math.min(0.05, Math.max(0, (now - this._lastTs) / 1000));
      this._lastTs = now;
      this._advanceTick(dt);
      this._render();
      this._syncDeckProgress();
      this._raf = requestAnimationFrame(tick);
    };
    this._raf = requestAnimationFrame(tick);
  }

  unmount() {
    if (this._raf) {
      cancelAnimationFrame(this._raf);
      this._raf = null;
    }
    if (this.canvas && this._onClick) {
      this.canvas.removeEventListener('click', this._onClick);
    }
    destroyDiagramDeckDom(this._deck);
    this._deck = null;
    this._captionMeta = null;
    this.canvas = null;
    this.ctx = null;
    this.kind = null;
    this._onClick = null;
  }

  _render() {
    if (!this.canvas || !this.ctx) return;
    const isHiRes = isHiResDiagram(this.kind);
    const vW = isHiRes ? HIRES_W : W;
    const vH = isHiRes ? HIRES_H : H;

    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cw = Math.max(1, Math.round((rect.width || vW) * dpr));
    const ch = Math.max(1, Math.round((rect.height || vH) * dpr));
    if (this.canvas.width !== cw || this.canvas.height !== ch) {
      this.canvas.width = cw;
      this.canvas.height = ch;
    }

    const ctx = this.ctx;
    ctx.save();

    // Fill entire dark blueprint chamber first (prevents letterbox seam)
    ctx.fillStyle = '#080f17';
    ctx.fillRect(0, 0, cw, ch);

    // Uniform contain-scaling so diagrams NEVER stretch horizontally on landscape/desktop!
    const scale = Math.min(cw / vW, ch / vH);
    const offsetX = (cw - vW * scale) / 2;
    const offsetY = (ch - vH * scale) / 2;
    ctx.translate(offsetX, offsetY);
    ctx.scale(scale, scale);

    // Subtle schematic grid dots
    ctx.fillStyle = 'rgba(130, 175, 215, 0.08)';
    for (let gx = 16; gx < vW; gx += 20) {
      for (let gy = 14; gy < vH - 4; gy += 18) {
        ctx.fillRect(gx, gy, 1.5, 1.5);
      }
    }

    switch (this.kind) {
      case 'mosfet_bridge':
        this._drawMosfet(ctx);
        break;
      case 'short_spark':
        this._drawShortSpark(ctx);
        break;
      case 'pullup_drain':
        this._drawPullup(ctx);
        break;
      case 'nand_series':
        this._drawNandSeries(ctx);
        break;
      case 'sr_latch_loop':
        this._drawSrLatch(ctx);
        break;
      case 'd_latch_vault':
        this._drawDLatchVault(ctx);
        break;
      case 'dff_airlock':
        this._drawDffAirlock(ctx);
        break;
      case 'ch5_boot_loader':
        this._drawCh5BootLoader(ctx);
        break;
      case 'ch5_stack_abi':
        this._drawCh5StackAbi(ctx);
        break;
      case 'ch5_malloc_strdup':
        this._drawCh5MallocStrdup(ctx);
        break;
      case 'ch5_kalloc_map':
        this._drawCh5KallocMap(ctx);
        break;
      case 'ch5_heap_sbrk':
        this._drawCh5HeapSbrk(ctx);
        break;
      case 'ch5_syscall_mux':
        this._drawCh5SyscallMux(ctx);
        break;
      case 'ch5_pcb_ctx':
        this._drawCh5PcbCtx(ctx);
        break;
      case 'ch5_rr_sched':
        this._drawCh5RrSched(ctx);
        break;
      case 'ch5_fault_isolate':
        this._drawCh5FaultIsolate(ctx);
        break;
      case 'ch5_kernel_core':
        this._drawCh5KernelCore(ctx);
        break;
      case 'ch6_fork_clone':
        this._drawCh6ForkClone(ctx);
        break;
      case 'ch6_wait_io':
        this._drawCh6WaitIo(ctx);
        break;
      case 'ch6_exec_wait':
        this._drawCh6ExecWait(ctx);
        break;
      case 'ch6_fs_inode':
        this._drawCh6FsInode(ctx);
        break;
      case 'ch6_fs_rw_close':
        this._drawCh6FsRwClose(ctx);
        break;
      case 'ch6_arksh_cat':
        this._drawCh6ArkshCat(ctx);
        break;
      case 'goal_key_ascii':
      case 'key_ascii':
        this._drawSubKeyAscii(ctx);
        break;
      case 'goal_font_rom':
      case 'font_rom':
        this._drawSubFontRom(ctx);
        break;
      case 'goal_crt_core':
      case 'crt_core':
        this._drawSubCrtCore(ctx);
        break;
      case 'ch7_lex_token':
        this._drawCh7LexToken(ctx);
        break;
      case 'ch7_asm_self':
        this._drawCh7AsmSelf(ctx);
        break;
      case 'ch7_expr_calc':
        this._drawCh7ExprCalc(ctx);
        break;
      case 'ch7_mini_c_var':
        this._drawCh7MiniCVar(ctx);
        break;
      case 'ch7_mini_c_loop':
        this._drawCh7MiniCLoop(ctx);
        break;
      case 'ch7_ark_cc_ls':
        this._drawCh7ArkCcLs(ctx);
        break;
      default:
        if (GOAL_SPECS[this.kind]) {
          this._drawBlackBoxGoal(ctx, GOAL_SPECS[this.kind]);
        }
        break;
    }

    ctx.restore();
  }

  // =========================================================================
  // DRAWING PRIMITIVES
  // =========================================================================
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

  _wire(ctx, pts, active, color = '#52e3b6') {
    if (pts.length < 2) return;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = active ? color : '#334557';
    ctx.lineWidth = active ? 2.6 : 2;
    if (active) {
      ctx.shadowColor = color;
      ctx.shadowBlur = 7;
    }
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Animated signal pulse bead when active
    if (active) {
      let totalLen = 0;
      const segs = [];
      for (let i = 0; i < pts.length - 1; i++) {
        const dx = pts[i + 1][0] - pts[i][0];
        const dy = pts[i + 1][1] - pts[i][1];
        const len = Math.hypot(dx, dy);
        segs.push({ x0: pts[i][0], y0: pts[i][1], dx, dy, len });
        totalLen += len;
      }
      if (totalLen > 8) {
        const count = totalLen > 120 ? 2 : 1;
        for (let k = 0; k < count; k++) {
          let dist = ((this.time * 68 + (k * totalLen) / count) % totalLen);
          for (const s of segs) {
            if (dist <= s.len) {
              const t = s.len > 0 ? dist / s.len : 0;
              ctx.fillStyle = '#ffffff';
              ctx.beginPath();
              ctx.arc(s.x0 + s.dx * t, s.y0 + s.dy * t, 2.7, 0, Math.PI * 2);
              ctx.fill();
              break;
            }
            dist -= s.len;
          }
        }
      }
    }
    ctx.restore();
  }

  _chip(ctx, x, y, w, h, label, sub = '', accent = '#ffb84d', active = false) {
    ctx.save();
    ctx.fillStyle = active ? '#182b27' : '#131d28';
    this._roundRect(ctx, x, y, w, h, 6);
    ctx.fill();
    ctx.strokeStyle = active ? accent : 'rgba(145, 175, 205, 0.55)';
    ctx.lineWidth = active ? 2 : 1.4;
    if (active) {
      ctx.shadowColor = accent;
      ctx.shadowBlur = 8;
    }
    ctx.stroke();
    ctx.shadowBlur = 0;

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const subLines = sub ? String(sub).split('\n') : [];
    const totalLines = 1 + subLines.length;
    ctx.fillStyle = active ? '#ffffff' : '#dce8f5';
    ctx.font = 'bold 10.5px -apple-system, sans-serif';
    if (!subLines.length) {
      ctx.fillText(label, x + w / 2, y + h / 2, w - 6);
    } else if (subLines.length === 1) {
      ctx.fillText(label, x + w / 2, y + h * 0.36, w - 6);
      ctx.fillStyle = accent;
      ctx.font = 'bold 9px monospace';
      ctx.fillText(subLines[0], x + w / 2, y + h * 0.70, w - 6);
    } else {
      const gap = Math.min(13, (h - 10) / totalLines);
      const topY = y + h / 2 - ((totalLines - 1) * gap) / 2;
      ctx.fillText(label, x + w / 2, topY, w - 6);
      ctx.fillStyle = accent;
      ctx.font = 'bold 8.8px monospace';
      subLines.forEach((line, idx) => {
        ctx.fillText(line, x + w / 2, topY + (idx + 1) * gap, w - 6);
      });
    }
    ctx.restore();
  }

  _colHeader(ctx, x, y, w, text, color = '#ffd166', bg = 'rgba(255, 209, 102, 0.11)') {
    ctx.save();
    ctx.fillStyle = bg;
    this._roundRect(ctx, x, y, w, 14, 7);
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.fillStyle = color;
    ctx.font = 'bold 8.2px ui-monospace, Menlo, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x + w / 2, y + 7.4, w - 8);
    ctx.restore();
  }

  _outPill(ctx, x, y, w, h, text, active, activeColor = '#52e3b6') {
    ctx.save();
    ctx.fillStyle = active ? 'rgba(18, 58, 49, 0.96)' : '#12202d';
    this._roundRect(ctx, x, y, w, h, 6);
    ctx.fill();
    ctx.strokeStyle = active ? activeColor : '#4b6c85';
    ctx.lineWidth = active ? 1.8 : 1.3;
    if (active) {
      ctx.shadowColor = activeColor;
      ctx.shadowBlur = 7;
    }
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Distinctive left output terminal bar so OUT pills stand out from IN pills immediately
    ctx.fillStyle = active ? activeColor : '#4b6c85';
    this._roundRect(ctx, x + 2.5, y + 4, 3.2, Math.max(6, h - 8), 1.6);
    ctx.fill();

    ctx.fillStyle = active ? '#f0fff9' : '#c6daec';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const lines = String(text ?? '').split('\n');
    const textCx = x + 4 + (w - 4) / 2;
    if (lines.length > 1) {
      const lineGap = Math.min(12.5, (h - 6) / lines.length);
      const startY = y + h / 2 - ((lines.length - 1) * lineGap) / 2;
      lines.forEach((line, idx) => {
        ctx.font = idx === 0 ? 'bold 9.5px ui-monospace, Menlo, monospace' : 'bold 8px -apple-system, sans-serif';
        ctx.fillStyle = idx === 0 ? (active ? '#ffffff' : '#d5e6f5') : (active ? '#a7f7dc' : '#8da9c4');
        ctx.fillText(line, textCx, startY + idx * lineGap + 0.5, w - 12);
      });
    } else {
      ctx.font = 'bold 9.8px ui-monospace, Menlo, monospace';
      ctx.fillText(text, textCx, y + h / 2 + 0.5, w - 10);
    }
    ctx.restore();
  }

  _pill(ctx, x, y, w, h, text, active, activeColor = '#52e3b6') {
    ctx.save();
    ctx.fillStyle = active ? 'rgba(24, 62, 52, 0.95)' : '#15202b';
    this._roundRect(ctx, x, y, w, h, 5);
    ctx.fill();
    ctx.strokeStyle = active ? activeColor : '#455a6e';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = active ? '#ecfff8' : '#94a9be';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const lines = String(text ?? '').split('\n');
    if (lines.length > 1) {
      const lineGap = Math.min(13, (h - 6) / lines.length);
      const startY = y + h / 2 - ((lines.length - 1) * lineGap) / 2;
      lines.forEach((line, idx) => {
        ctx.font = idx === 0 ? 'bold 9.5px monospace' : 'bold 8.5px monospace';
        ctx.fillText(line, x + w / 2, startY + idx * lineGap + 0.5, w - 6);
      });
    } else {
      ctx.font = 'bold 10px monospace';
      ctx.fillText(text, x + w / 2, y + h / 2 + 0.5, w - 4);
    }
    ctx.restore();
  }

  _packet(ctx, pts, progress, label, color = '#ffd166', bg = '#152436', keepAtEnd = false, compact = false) {
    const p = Math.max(0, Math.min(1, progress));
    if (pts.length < 2) return;
    if (!keepAtEnd && p >= 0.99) return;
    let totalLen = 0;
    const segs = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const dx = pts[i + 1][0] - pts[i][0];
      const dy = pts[i + 1][1] - pts[i][1];
      const len = Math.hypot(dx, dy);
      segs.push({ x0: pts[i][0], y0: pts[i][1], dx, dy, len });
      totalLen += len;
    }
    let dist = p * totalLen;
    let px = pts[pts.length - 1][0];
    let py = pts[pts.length - 1][1];
    for (const s of segs) {
      if (dist <= s.len) {
        const t = s.len > 0 ? dist / s.len : 0;
        px = s.x0 + s.dx * t;
        py = s.y0 + s.dy * t;
        break;
      }
      dist -= s.len;
    }

    const alpha = keepAtEnd
      ? 1
      : p < 0.08
        ? p / 0.08
        : p > 0.80
          ? Math.max(0, (0.99 - p) / 0.19)
          : 1;

    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.font = compact
      ? 'bold 8.5px ui-monospace, SFMono-Regular, Menlo, monospace'
      : 'bold 10.5px ui-monospace, SFMono-Regular, Menlo, monospace';
    const tw = compact
      ? Math.max(15, ctx.measureText(String(label)).width + 8)
      : Math.max(20, ctx.measureText(String(label)).width + 12);
    const th = compact ? 14 : 19;
    ctx.shadowColor = color;
    ctx.shadowBlur = compact ? 7 : 11;
    ctx.fillStyle = bg;
    this._roundRect(ctx, px - tw / 2, py - th / 2, tw, th, th / 2);
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = compact ? 1.4 : 1.8;
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(label), px, py + 0.5);
    ctx.restore();
  }

  _easeMove(phaseT, start = 0.08, dur = 0.48) {
    return easeInOutQuad(Math.max(0, Math.min(1, (phaseT - start) / dur)));
  }

  _pulseFlash(phaseT, start = 0.56, dur = 0.34) {
    return phaseT >= start ? Math.max(0, 1 - (phaseT - start) / dur) : 0;
  }

  _box(ctx, x, y, w, h, r = 8, fill = '#0f1b27', stroke = 'rgba(255,255,255,0.16)', lw = 1.4, glow = '') {
    ctx.save();
    ctx.fillStyle = fill;
    this._roundRect(ctx, x, y, w, h, r);
    ctx.fill();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw;
    if (glow) {
      ctx.shadowColor = glow;
      ctx.shadowBlur = 10;
    }
    ctx.stroke();
    ctx.restore();
  }

  _badge(ctx, x, y, w, h, text, color = '#7ee8ff', bg = '#0f1c2a') {
    ctx.save();
    ctx.fillStyle = bg;
    const lines = String(text ?? '').split('\n');
    this._roundRect(ctx, x, y, w, h, lines.length > 1 ? 7 : h / 2);
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.font = 'bold 8.8px ui-monospace, Menlo, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (lines.length === 1) {
      ctx.fillText(lines[0], x + w / 2, y + h / 2 + 0.5, w - 8);
    } else {
      const gap = Math.min(13, (h - 6) / lines.length);
      const startY = y + h / 2 - ((lines.length - 1) * gap) / 2;
      lines.forEach((line, idx) => {
        ctx.fillText(line, x + w / 2, startY + idx * gap + 0.5, w - 8);
      });
    }
    ctx.restore();
  }

  _arrow(ctx, x1, y1, x2, y2, color = '#7ee8ff', lw = 1.8) {
    const ang = Math.atan2(y2 - y1, x2 - x1);
    const hl = 5.5;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = lw;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - hl * Math.cos(ang - 0.5), y2 - hl * Math.sin(ang - 0.5));
    ctx.lineTo(x2 - hl * Math.cos(ang + 0.5), y2 - hl * Math.sin(ang + 0.5));
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  _flashRect(ctx, x, y, w, h, r, strength, color = '#52e3b6') {
    if (strength <= 0.01) return;
    ctx.save();
    ctx.globalAlpha = Math.min(1, strength);
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.6;
    ctx.shadowColor = color;
    ctx.shadowBlur = 16;
    this._roundRect(ctx, x - 2, y - 2, w + 4, h + 4, r + 2);
    ctx.stroke();
    ctx.restore();
  }

  _caption(ctx, text, stepIdx, totalSteps, accent = '#ffd166') {
    this.totalSteps = Math.max(1, totalSteps || 1);
    if (this._deck) {
      this._captionMeta = { text, stepIdx, totalSteps: this.totalSteps, accent };
      this._syncDeckCaption();
      return;
    }
    ctx.save();
    ctx.fillStyle = 'rgba(13, 21, 31, 0.96)';
    ctx.fillRect(0, H - 22, W, 22);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, H - 22);
    ctx.lineTo(W, H - 22);
    ctx.stroke();

    ctx.fillStyle = accent;
    ctx.font = 'bold 10px -apple-system, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 8, H - 10.5, W - 70);

    // Step dots + subtle tap cue on right
    const cur = stepIdx % totalSteps;
    const dotStart = W - 10 - (totalSteps - 1) * 9;
    for (let i = 0; i < totalSteps; i++) {
      ctx.beginPath();
      ctx.arc(dotStart + i * 9, H - 11, i === cur ? 3 : 2, 0, Math.PI * 2);
      ctx.fillStyle = i === cur ? accent : '#425568';
      ctx.fill();
    }
    ctx.restore();
  }

  // =========================================================================
  // 17 LIVE ANIMATED DIAGRAMS
  // =========================================================================

  // =========================================================================
  // UNIFIED BEHAVIORAL MODULE DIAGRAM RENDERER (HI-RES 360×168)
  // Clearly abstracts IN (left) -> Module Role / Rule / State / CLK (center) -> OUT (right)
  // Covers all Ch.1–4 Module Encyclopedia, Clear Cards & Stage Goal diagrams!
  // =========================================================================
  _drawBlackBoxGoal(ctx, spec) {
    const step = spec.steps[this.stepIdx % spec.steps.length];
    const phaseT = this._phaseT(0.72);
    const isHold = step.clk === 'hold' || step.clk === 'high_hold';
    const isRise = step.clk === 'rise';
    const inT = this._easeMove(phaseT, 0.04, 0.34);
    const outT = this._easeMove(phaseT, 0.50, 0.34);
    const boxFlash = isHold ? 0 : this._pulseFlash(phaseT, 0.38, 0.28);
    const outFlash = isHold ? 0 : this._pulseFlash(phaseT, 0.82, 0.24);
    const accent = spec.accent || '#52e3b6';

    const inX = 5;
    const inW = 86;
    const boxX = 122;
    const boxY = 23;
    const boxW = 116;
    const boxH = 118;
    const outX = 269;
    const outW = 86;
    const areaTop = 22;
    const areaH = 122;

    // 1. Unmistakable top column headers: IN | CLK/Role | OUT
    this._colHeader(ctx, inX, 4, inW, 'IN 入力', '#ffd166', 'rgba(255, 209, 102, 0.10)');
    if (isRise) {
      const pulse = 0.72 + 0.28 * Math.sin(this.time * 7);
      ctx.save();
      ctx.globalAlpha = pulse;
      this._colHeader(ctx, boxX, 4, boxW, '⚡ CLK 0→1 で更新', '#e3c4ff', 'rgba(200, 155, 255, 0.22)');
      ctx.restore();
    } else if (step.clk === 'hold') {
      this._colHeader(ctx, boxX, 4, boxW, '⏸ CLK=0 待機 (不変)', '#9bb4cc', 'rgba(130, 165, 195, 0.12)');
    } else if (step.clk === 'high_hold') {
      this._colHeader(ctx, boxX, 4, boxW, '⏸ CLK=1 維持 (不変)', '#9bb4cc', 'rgba(130, 165, 195, 0.12)');
    } else if (spec.isSequential) {
      this._colHeader(ctx, boxX, 4, boxW, '⏱ 同期モジュール', '#d7b8ff', 'rgba(200, 155, 255, 0.14)');
    } else {
      this._colHeader(ctx, boxX, 4, boxW, 'モジュール機能', '#9cc4e8', 'rgba(126, 232, 255, 0.10)');
    }
    this._colHeader(ctx, outX, 4, outW, 'OUT 出力 ▸', '#6bf0c6', 'rgba(82, 227, 182, 0.14)');

    // 2. Left Column — Input Pills + Directed Wires + Packets
    const inCount = step.ins.length;
    const inH = inCount === 1 ? 38 : inCount === 2 ? 36 : inCount === 3 ? 30 : 24;
    const inGap = inCount === 1 ? 0 : inCount === 2 ? 16 : inCount === 3 ? 10 : 6;
    const inTotalH = inCount * inH + (inCount - 1) * inGap;
    const inStartY = areaTop + (areaH - inTotalH) / 2;

    step.ins.forEach((entry, idx) => {
      const [label, active, role, customTok] = entry;
      const isActive = Boolean(active);
      const col = role === 'clk' ? '#c89bff' : role === 'ctrl' ? '#6ec3ff' : '#ffd166';
      const y = inStartY + idx * (inH + inGap);
      const cy = y + inH / 2;
      const targetY = boxY + 26 + ((idx + 0.5) / inCount) * (boxH - 46);
      this._pill(ctx, inX, y, inW, inH, label, isActive, col);

      const wireOn = isActive && !(isHold && role !== 'clk');
      const midInX = Math.round((inX + inW + boxX) / 2);
      const pts = [[inX + inW, cy], [midInX, cy], [midInX, targetY], [boxX - 2, targetY]];
      this._wire(ctx, pts, wireOn, col);

      // Tiny entry arrowhead into center module
      ctx.save();
      ctx.fillStyle = wireOn ? col : '#4a6278';
      ctx.beginPath();
      ctx.moveTo(boxX, targetY);
      ctx.lineTo(boxX - 5, targetY - 3);
      ctx.lineTo(boxX - 5, targetY + 3);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      if (isHold) {
        if (isActive && role !== 'clk' && phaseT >= 0.08 && phaseT <= 0.62) {
          const bt = phaseT < 0.35
            ? this._easeMove(phaseT, 0.08, 0.25)
            : 1 - this._easeMove(phaseT, 0.35, 0.25);
          this._packet(ctx, [[inX + inW + 10, cy], [boxX - 10, targetY]], bt * 0.85, '×', '#9bb4cc', '#162330', false, true);
        }
      } else if (phaseT >= 0.04 && phaseT <= 0.42) {
        const tok = customTok != null ? String(customTok) : role === 'clk' ? (isActive ? '↑' : '0') : isActive ? '1' : '0';
        const bg = role === 'clk' ? '#2c1c42' : role === 'ctrl' ? '#10283a' : isActive ? '#332812' : '#14202c';
        this._packet(
          ctx,
          [[inX + inW + 8, cy], [midInX, cy], [midInX, targetY], [boxX - 9, targetY]],
          inT,
          tok,
          isActive ? col : '#7b93ab',
          bg,
          false,
          true
        );
      }
    });

    // 3. Center Column — Abstract Module IC Package (Title + Sub + Live Rule + Optional Internal State)
    ctx.save();
    ctx.fillStyle = '#0f1b27';
    this._roundRect(ctx, boxX, boxY, boxW, boxH, 8);
    ctx.fill();

    // Subtle IC header strip
    ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
    this._roundRect(ctx, boxX + 1, boxY + 1, boxW - 2, 39, 7);
    ctx.fill();

    // Outer border with subtle glow
    ctx.strokeStyle = isHold ? '#5e768f' : accent;
    ctx.lineWidth = isHold ? 1.5 : 1.9;
    if (!isHold) {
      ctx.shadowColor = accent;
      ctx.shadowBlur = 9;
    }
    this._roundRect(ctx, boxX, boxY, boxW, boxH, 8);
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Header divider line
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.10)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(boxX + 6, boxY + 41);
    ctx.lineTo(boxX + boxW - 6, boxY + 41);
    ctx.stroke();

    // Module Name & Abstract Role Subtitle
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11.2px ui-monospace, Menlo, -apple-system, sans-serif';
    ctx.fillText(spec.boxTitle, boxX + boxW / 2, boxY + 16, boxW - 12);

    ctx.fillStyle = isHold ? '#96afc7' : accent;
    ctx.font = 'bold 8.5px -apple-system, sans-serif';
    ctx.fillText(spec.boxSub || '', boxX + boxW / 2, boxY + 31, boxW - 12);

    const ruleText = step.rule || spec.rule || '';
    const stateText = step.state || '';
    const stateRevealed = isHold || phaseT >= 0.44;

    if (stateText) {
      // Stateful / Sequential layout: Rule pill (top) + Internal State card (bottom)
      if (ruleText) {
        const ruleCol = isHold ? '#9bb4cc' : isRise ? '#ffd166' : accent;
        const ruleBg = isHold ? 'rgba(130, 160, 190, 0.12)' : 'rgba(255, 209, 102, 0.11)';
        this._badge(ctx, boxX + 7, boxY + 47, boxW - 14, 24, ruleText, ruleCol, ruleBg);
      }
      const stY = boxY + 76;
      const stH = 35;
      ctx.fillStyle = stateRevealed && !isHold ? 'rgba(24, 48, 62, 0.92)' : '#12202d';
      this._roundRect(ctx, boxX + 7, stY, boxW - 14, stH, 6);
      ctx.fill();
      ctx.strokeStyle = isHold ? '#4d657d' : stateRevealed ? accent : 'rgba(255,255,255,0.16)';
      ctx.lineWidth = stateRevealed && !isHold ? 1.5 : 1;
      ctx.stroke();

      ctx.fillStyle = '#8aa8c4';
      ctx.font = 'bold 7.6px -apple-system, sans-serif';
      ctx.fillText('内部状態', boxX + boxW / 2, stY + 10.5, boxW - 18);

      ctx.fillStyle = isHold ? '#bfd4e8' : stateRevealed ? '#ffffff' : '#b7cde0';
      ctx.font = 'bold 10.2px ui-monospace, Menlo, -apple-system, sans-serif';
      ctx.fillText(stateText, boxX + boxW / 2, stY + 24.5, boxW - 18);
    } else if (ruleText) {
      // Combinational layout: Large, readable Rule / Formula card
      const rY = boxY + 50;
      const rH = 58;
      ctx.fillStyle = 'rgba(20, 38, 52, 0.9)';
      this._roundRect(ctx, boxX + 7, rY, boxW - 14, rH, 6);
      ctx.fill();
      ctx.strokeStyle = phaseT >= 0.40 ? accent : 'rgba(255, 255, 255, 0.15)';
      ctx.lineWidth = phaseT >= 0.40 ? 1.4 : 1;
      ctx.stroke();

      ctx.fillStyle = '#8aa8c4';
      ctx.font = 'bold 7.8px -apple-system, sans-serif';
      ctx.fillText('この入力での動作', boxX + boxW / 2, rY + 12, boxW - 18);

      const rLines = String(ruleText).split('\n');
      ctx.fillStyle = '#ffffff';
      if (rLines.length === 1) {
        ctx.font = 'bold 10.2px ui-monospace, Menlo, -apple-system, sans-serif';
        ctx.fillText(rLines[0], boxX + boxW / 2, rY + 37, boxW - 18);
      } else {
        ctx.font = 'bold 9.6px ui-monospace, Menlo, -apple-system, sans-serif';
        ctx.fillText(rLines[0], boxX + boxW / 2, rY + 29, boxW - 18);
        ctx.fillStyle = accent;
        ctx.font = 'bold 9px -apple-system, sans-serif';
        ctx.fillText(rLines[1], boxX + boxW / 2, rY + 45, boxW - 18);
      }
    } else {
      // Clean fallback for simple goal specs without rule/state
      const done = phaseT > 0.58;
      this._badge(
        ctx,
        boxX + 16,
        boxY + 66,
        boxW - 32,
        24,
        done ? '✓ 出力確定' : '処理中…',
        done ? '#52e3b6' : accent,
        done ? '#0e2820' : '#0f2030'
      );
    }
    ctx.restore();

    this._flashRect(ctx, boxX, boxY, boxW, boxH, 8, boxFlash, accent);

    // 4. Right Column — Output Wires + Directed Arrows + Unmistakable Output Pills
    const outCount = step.outs.length;
    const outH = outCount === 1 ? 44 : outCount === 2 ? 38 : outCount === 3 ? 30 : 24;
    const outGap = outCount === 1 ? 0 : outCount === 2 ? 16 : outCount === 3 ? 10 : 6;
    const outTotalH = outCount * outH + (outCount - 1) * outGap;
    const outStartY = areaTop + (areaH - outTotalH) / 2;

    step.outs.forEach((entry, idx) => {
      const [label, active, outRole, customTok] = entry;
      const isActive = Boolean(active);
      const outCol = outRole === 'warn' ? '#ff8a7a' : outRole === 'gold' ? '#ffd166' : accent;
      const y = outStartY + idx * (outH + outGap);
      const cy = y + outH / 2;
      const srcY = boxY + 26 + ((idx + 0.5) / outCount) * (boxH - 46);
      const revealed = isHold ? true : phaseT >= 0.66;
      const wireLit = isHold ? isActive : isActive && phaseT >= 0.46;

      const midOutX = Math.round((boxX + boxW + outX) / 2);
      const pts = [[boxX + boxW, srcY], [midOutX, srcY], [midOutX, cy], [outX - 2, cy]];
      this._wire(ctx, pts, wireLit, outCol);

      // Entry arrowhead into OUT pill
      ctx.save();
      ctx.fillStyle = wireLit ? outCol : '#4b6c85';
      ctx.beginPath();
      ctx.moveTo(outX, cy);
      ctx.lineTo(outX - 5, cy - 3);
      ctx.lineTo(outX - 5, cy + 3);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      this._outPill(ctx, outX, y, outW, outH, label, isActive && revealed, outCol);

      if (!isHold && phaseT >= 0.48 && phaseT <= 0.88) {
        const tok = customTok != null ? String(customTok) : isActive ? '1' : '0';
        this._packet(
          ctx,
          [[boxX + boxW + 9, srcY], [midOutX, srcY], [midOutX, cy], [outX - 9, cy]],
          outT,
          tok,
          isActive ? outCol : '#849db5',
          isActive ? '#102b26' : '#14202c',
          false,
          true
        );
      }
      if (revealed && isActive && !isHold) {
        this._flashRect(ctx, outX, y, outW, outH, 6, outFlash, outCol);
      }
    });

    // 5. Bottom One-Line Functional Takeaway
    const summaryText = step.summary || spec.summary || '左の入力(IN)に応じて、右の出力(OUT)が決まる';
    ctx.save();
    ctx.fillStyle = 'rgba(10, 19, 28, 0.72)';
    this._roundRect(ctx, 10, 146, HIRES_W - 20, 18, 5);
    ctx.fill();
    ctx.fillStyle = '#9fc0dc';
    ctx.font = 'bold 8.6px -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(summaryText, HIRES_W / 2, 155.3, HIRES_W - 28);
    ctx.restore();

    this._caption(ctx, step.msg, this.stepIdx, spec.steps.length, accent);
  }

  // 00-A: MOSFET Transistor Electron Bridge (HI-RES 360×168)
  _drawMosfet(ctx) {
    const on = this.stepIdx % 2 === 1;
    const phaseT = this._phaseT(0.65);
    const gateT = this._easeMove(phaseT, 0.04, 0.25);
    const bridgeGrow = on ? gateT : 1 - gateT;

    // Metal gate & glass insulator positioned clearly above substrate
    this._chip(ctx, 130, 14, 100, 28, on ? '金属ひねり: 1' : '金属ひねり: 0', on ? 'プラス電圧ON' : '電圧OFF', '#ffd166', on);
    this._box(ctx, 108, 48, 144, 18, 5, '#132638', '#7cd4f5', 1.4);
    ctx.save();
    ctx.fillStyle = '#9fe2ff';
    ctx.font = 'bold 9px -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('ガラスの壁（電気を通さない絶縁）', 180, 57.5);
    ctx.restore();

    // P-type substrate chamber
    this._box(ctx, 48, 70, 264, 78, 10, '#221c36', '#7a63b3', 1.6);
    ctx.save();
    ctx.fillStyle = '#b9a3ef';
    ctx.font = 'bold 9.5px -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('P型シリコン土台（ふだんは電子の壁）', 180, 136);
    ctx.restore();

    // Left & Right N-type pockets
    this._chip(ctx, 58, 82, 68, 38, 'N型', '電子の池', '#52e3b6', true);
    this._chip(ctx, 234, 82, 68, 38, 'N型', '電子の池', '#52e3b6', on && phaseT >= 0.35);

    // Input & output pins
    this._pill(ctx, 6, 86, 30, 30, '1', true, '#ffd166');
    this._wire(ctx, [[36, 101], [58, 101]], true, '#ffd166');
    this._wire(ctx, [[302, 101], [324, 101]], on && phaseT >= 0.45, '#52e3b6');
    this._pill(ctx, 324, 86, 30, 30, on && phaseT >= 0.45 ? '1' : '0', on && phaseT >= 0.45, '#52e3b6');

    if (bridgeGrow > 0.05) {
      // Electrostatic field arrows descending from gate
      ctx.save();
      ctx.globalAlpha = bridgeGrow;
      ctx.fillStyle = '#ffd166';
      ctx.font = 'bold 12px monospace';
      ctx.textAlign = 'center';
      for (const ax of [146, 180, 214]) {
        const dy = Math.sin(this.time * 7 + ax) * 1.5;
        ctx.fillText('↓', ax, 79 + dy);
      }
      // Glowing cyan electron bridge widening under the glass!
      const bw = 108 * bridgeGrow;
      this._box(ctx, 180 - bw / 2, 84, bw, 22, 5, 'rgba(82, 227, 182, 0.32)', '#6ff5ca', 1.6, '#52e3b6');
      ctx.restore();
    }

    if (on) {
      // Gliding electrons strictly inside the silicon bridge channel (zero overlap on N型 text!)
      if (phaseT >= 0.16) {
        for (let i = 0; i < 5; i++) {
          const p = (this.time * 0.62 + i / 5) % 1;
          const ex = 132 + p * 96;
          ctx.save();
          ctx.shadowColor = '#8fffdc';
          ctx.shadowBlur = 7;
          ctx.beginPath();
          ctx.arc(ex, 95, 3.2, 0, Math.PI * 2);
          ctx.fillStyle = '#d6fff2';
          ctx.fill();
          ctx.restore();
        }
      }
      this._badge(ctx, 134, 110, 92, 16, '電子の橋が開通!', '#52e3b6', '#0e2920');
    } else {
      // Blocked electron packet bouncing cleanly against the left edge of the wall
      const bounceT = phaseT < 0.5 ? this._easeMove(phaseT, 0.08, 0.34) : 1 - this._easeMove(phaseT, 0.42, 0.32);
      this._packet(ctx, [[122, 95], [132, 95]], bounceT, 'e-', '#ff8a7a', '#3a1a22');
      this._badge(ctx, 148, 86, 76, 22, '× 壁で遮断', '#ff8c94', '#2e141c');
    }

    this._caption(
      ctx,
      on ? 'ひねり=1 ▶ 静電気で「電子の橋」が開通！ でぐち=1' : 'ひねり=0 ▶ 橋がなく壁で遮断！ でぐち=0',
      this.stepIdx,
      2,
      on ? '#52e3b6' : '#ffd166'
    );
  }

  // 00-B: Pull-Up Resistor Safe Drain (HI-RES 360×168)
  _drawPullup(ctx) {
    const drain = this.stepIdx % 2 === 1;
    const phaseT = this._phaseT(0.65);
    const flowT = this._easeMove(phaseT, 0.1, 0.65);

    // Top power rail: Battery 5V -> Resistor -> Junction
    this._pill(ctx, 14, 22, 92, 32, '[5V] でんち', true, '#ffd166');
    this._wire(ctx, [[106, 38], [132, 38]], true, '#ffd166');
    this._chip(ctx, 132, 18, 96, 40, 'ていこう', '電流を細く制限', '#7cd4f5', true);

    // Center junction (246, 38 -> 246, 74)
    this._wire(ctx, [[228, 38], [246, 38], [246, 74]], true, drain ? '#ffd166' : '#52e3b6');
    ctx.save();
    ctx.fillStyle = drain ? '#ffd166' : '#52e3b6';
    ctx.beginPath();
    ctx.arc(246, 74, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Right branch to output lamp
    this._wire(ctx, [[246, 74], [278, 74]], !drain, '#52e3b6');
    this._pill(ctx, 278, 56, 72, 36, drain ? '0.0V\n(OUT=0)' : '5.0V\n(OUT=1)', !drain, '#52e3b6');

    // Bottom drain MOSFET to GND
    this._wire(ctx, [[246, 74], [246, 94]], drain, '#ffd166');
    this._chip(ctx, 184, 94, 124, 38, drain ? 'じゃぐちTR (開)' : 'じゃぐちTR (閉)', '00-Aの部品 (ぬけ)', '#ffbe6b', drain);
    this._wire(ctx, [[246, 132], [246, 148]], drain, '#ffd166');
    this._badge(ctx, 200, 144, 92, 18, 'GND 地面 (0V)', drain ? '#ffd166' : '#7b93ab', '#0f1822');

    // Moving voltage packet illustrating where the 5V goes!
    if (drain) {
      this._packet(ctx, [[106, 38], [246, 38], [246, 144]], flowT, '↓ 0Vへ逃す', '#ffd166', '#332814');
      this._badge(ctx, 16, 86, 148, 38, '細い道のおかげで\nショートせず安全に0!', '#ffd166', '#211c10');
    } else {
      this._packet(ctx, [[106, 38], [246, 38], [246, 74], [278, 74]], flowT, '5V → 1', '#52e3b6', '#103429');
      this._badge(ctx, 16, 86, 148, 38, '下のじゃぐち閉鎖中\n出口が 5V(1) に確定!', '#52e3b6', '#102820');
    }

    this._caption(
      ctx,
      drain ? 'ぬけ=1 ▶ 00-AのじゃぐちTRが開き、安全に地面へ逃げて 0！' : 'ぬけ=0 ▶ 電源5Vから抵抗越しに引っ張り上げられ 出力=1！',
      this.stepIdx,
      2,
      drain ? '#ffd166' : '#52e3b6'
    );
  }

  // 00-C: Physical Series NAND (HI-RES 360×168)
  _drawNandSeries(ctx) {
    const cases = [
      [0, 0],
      [0, 1],
      [1, 0],
      [1, 1],
    ];
    const [a, b] = cases[this.stepIdx % 4];
    const passA = a === 1;
    const passB = a === 1 && b === 1;
    const out = passB ? 0 : 1;
    const phaseT = this._phaseT(0.65);
    const moveT = this._easeMove(phaseT, 0.08, 0.56);

    // Battery source
    this._pill(ctx, 8, 66, 46, 32, '電源\n5V', true, '#ffd166');
    this._wire(ctx, [[54, 82], [68, 82]], true, '#ffd166');

    // Switch A
    this._pill(ctx, 78, 18, 48, 24, `A = ${a}`, a === 1, '#ffd166');
    this._wire(ctx, [[102, 42], [102, 62]], a === 1, '#ffd166');
    this._chip(ctx, 68, 62, 68, 40, 'じゃぐち①', a ? '開通' : '閉鎖', '#ffbe6b', passA);
    this._wire(ctx, [[136, 82], [150, 82]], passA, '#ffd166');

    // Switch B
    this._pill(ctx, 160, 18, 48, 24, `B = ${b}`, b === 1, '#ffd166');
    this._wire(ctx, [[184, 42], [184, 62]], b === 1, '#ffd166');
    this._chip(ctx, 150, 62, 68, 40, 'じゃぐち②', b ? '開通' : '閉鎖', '#ffbe6b', passB);
    this._wire(ctx, [[218, 82], [232, 82]], passB, '#ff7b6b');

    // Built-in PULL module (+5V top / GND bottom)
    this._badge(ctx, 224, 14, 86, 20, '内蔵5V + 抵抗', '#7cd4f5', '#0f2030');
    this._wire(ctx, [[267, 34], [267, 58]], true, passB ? '#ffd166' : '#52e3b6');
    this._chip(ctx, 232, 58, 70, 48, 'はいすい', passB ? 'TR開→0V' : '内蔵5V→1', '#7cd4f5', out === 1);
    this._wire(ctx, [[267, 106], [267, 134]], passB, '#ff7b6b');
    this._badge(ctx, 226, 134, 82, 20, 'GND (0V)', passB ? '#ff8c94' : '#7b93ab', '#1a1620');

    // Output pill
    this._wire(ctx, [[302, 82], [312, 82]], out === 1, '#52e3b6');
    this._pill(ctx, 312, 64, 42, 36, `OUT\n${out}`, out === 1, '#52e3b6');

    // Traveling trigger packet showing exact physical stopping point!
    if (passB) {
      this._packet(ctx, [[54, 82], [267, 82], [267, 134]], moveT, '0Vへ!', '#ff7b82', '#3a1a22');
    } else if (passA) {
      this._packet(ctx, [[54, 82], [150, 82]], moveT, 'Bで停止', '#ffd166', '#332812');
    } else {
      this._packet(ctx, [[54, 82], [72, 82]], moveT, 'Aで停止', '#ffd166', '#332812');
    }
    if (out === 1 && phaseT >= 0.48) {
      this._packet(ctx, [[267, 34], [267, 82], [312, 82]], this._easeMove(phaseT, 0.48, 0.36), '1', '#52e3b6', '#103429');
    }

    this._caption(
      ctx,
      passB
        ? 'A=1, B=1 ▶ 合図1が届き内蔵TRが開いて地面へ！ OUT=0'
        : `A=${a}, B=${b} ▶ 合図0 → 内蔵5Vから抵抗越しに OUT=1！`,
      this.stepIdx,
      4,
      passB ? '#ff8a7a' : '#52e3b6'
    );
  }

  // 11: SR Latch Cross-Coupled Feedback Loop (HI-RES 360×168)
  _drawSrLatch(ctx) {
    const phases = [
      { s: 1, r: 0, q: 1, qn: 0, msg: '① S=1（記憶ON）▶ 内部ループへ 1 を書き込み、出力 Q=1 に変化！' },
      { s: 0, r: 0, q: 1, qn: 0, msg: '② S=0, R=0（手を離す）▶ 信号が循環し続け、出力 Q=1 を保持！' },
      { s: 0, r: 1, q: 0, qn: 1, msg: '③ R=1（リセット）▶ 内部ループが反転し、出力 Q=0 に戻る！' },
      { s: 0, r: 0, q: 0, qn: 1, msg: '④ S=0, R=0（手を離す）▶ 解除状態のまま出力 Q=0 を保持！' },
    ];
    const p = phases[this.stepIdx % 4];
    const phaseT = this._phaseT(0.68);
    const loopT = (this.time * 0.45) % 1;

    this._colHeader(ctx, 8, 4, 62, 'IN 入力', '#ffd166', 'rgba(255, 209, 102, 0.10)');
    this._colHeader(ctx, 104, 4, 146, 'SR_LATCH (1bit記憶)', '#d5b3ff', 'rgba(200, 155, 255, 0.13)');
    this._colHeader(ctx, 272, 4, 80, 'OUT 出力 ▸', '#6bf0c6', 'rgba(82, 227, 182, 0.14)');

    this._pill(ctx, 8, 30, 62, 32, `S = ${p.s}`, p.s === 1, '#ff8a7a');
    this._pill(ctx, 8, 106, 62, 32, `R = ${p.r}`, p.r === 1, '#7cd4f5');
    this._wire(ctx, [[70, 46], [122, 46]], p.s === 1, '#ff8a7a');
    this._wire(ctx, [[70, 122], [122, 122]], p.r === 1, '#7cd4f5');

    // Cross-coupled X wires
    const qLoop = [[206, 46], [238, 46], [238, 76], [100, 96], [100, 112], [122, 112]];
    const qnLoop = [[206, 122], [238, 122], [238, 96], [100, 74], [100, 58], [122, 58]];
    this._wire(ctx, qLoop, p.q === 1, '#c89bff');
    this._wire(ctx, qnLoop, p.qn === 1, '#7cd4f5');

    this._chip(ctx, 122, 28, 84, 40, '記憶セル①', `保持: ${p.q}`, '#c89bff', p.q === 1);
    this._chip(ctx, 122, 100, 84, 40, '記憶セル②', `反転: ${p.qn}`, '#7cd4f5', p.qn === 1);

    this._wire(ctx, [[238, 46], [272, 46]], p.q === 1, '#c89bff');
    this._wire(ctx, [[238, 122], [272, 122]], p.qn === 1, '#7cd4f5');
    this._outPill(ctx, 272, 28, 80, 36, `Q = ${p.q}\n(記憶出力)`, p.q === 1, '#c89bff');
    this._outPill(ctx, 272, 104, 80, 36, `QN = ${p.qn}\n(反転出力)`, p.qn === 1, '#7cd4f5');

    if (p.q === 1) {
      this._packet(ctx, qLoop, loopT, '1', '#c89bff', '#2c1c42');
    } else {
      this._packet(ctx, qnLoop, loopT, '1', '#7cd4f5', '#102836');
    }
    if (p.s === 1 && phaseT < 0.5) {
      this._packet(ctx, [[70, 46], [122, 46]], this._easeMove(phaseT, 0.04, 0.36), 'SET', '#ff8a7a', '#3a1a22');
    }
    if (p.r === 1 && phaseT < 0.5) {
      this._packet(ctx, [[70, 122], [122, 122]], this._easeMove(phaseT, 0.04, 0.36), 'RST', '#7cd4f5', '#102836');
    }

    this._badge(ctx, 102, 147, 156, 17, p.s === 0 && p.r === 0 ? '↺ 入力0でも内部循環で保持' : 'Sで1セット ／ Rで0リセット', '#d5b3ff', '#1b1429');

    this._caption(ctx, p.msg, this.stepIdx, 4, p.q ? '#c89bff' : '#7cd4f5');
  }

  // 13: D Flip-Flop Master-Slave Airlock (HI-RES 360×168)
  _drawDffAirlock(ctx) {
    const phases = [
      { d: 1, clk: 0, m: 1, q: 0, msg: '① CLK=0 ▶ 前室が開いて D=1 が待機（出力 Q はまだ 0 のまま）' },
      { d: 1, clk: 1, m: 1, q: 1, msg: '② CLK 0→1 の瞬間! ▶ 前室が閉じ、後室が開いて出力 Q=1 が確定！' },
      { d: 0, clk: 1, m: 1, q: 1, msg: '③ CLK=1のまま D=0 ▶ 前室が閉じているので筒抜けにならず Q=1 を保持！' },
    ];
    const p = phases[this.stepIdx % 3];
    const phaseT = this._phaseT(0.68);
    const moveT = this._easeMove(phaseT, 0.1, 0.52);
    const frontOpen = p.clk === 0;
    const backOpen = p.clk === 1;
    const isRise = this.stepIdx % 3 === 1;

    this._colHeader(ctx, 6, 4, 70, 'IN 入力', '#ffd166', 'rgba(255, 209, 102, 0.10)');
    this._colHeader(
      ctx,
      86,
      4,
      198,
      isRise ? '⚡ CLK 0→1 で後室へ確定!' : frontOpen ? '⏸ CLK=0 待機 (前室で受入)' : '⏸ CLK=1 維持 (前室ロック)',
      isRise ? '#e3c4ff' : '#9bb4cc',
      isRise ? 'rgba(200, 155, 255, 0.22)' : 'rgba(130, 165, 195, 0.12)'
    );
    this._colHeader(ctx, 294, 4, 60, 'OUT ▸', '#6bf0c6', 'rgba(82, 227, 182, 0.14)');

    this._pill(ctx, 6, 36, 68, 34, `D = ${p.d}`, p.d === 1, '#ffd166');
    this._pill(ctx, 6, 104, 68, 32, isRise ? 'CLK 0→1' : `CLK = ${p.clk}`, p.clk === 1, '#c89bff');

    this._wire(ctx, [[74, 53], [88, 53]], p.d === 1 && frontOpen, '#ffd166');
    this._chip(
      ctx,
      88,
      28,
      88,
      56,
      '前室 (待機)',
      frontOpen ? `OPEN (中:${p.m})` : `LOCK (中:${p.m})`,
      frontOpen ? '#52e3b6' : '#7c8fa3',
      frontOpen
    );

    this._wire(ctx, [[176, 56], [194, 56]], p.m === 1 && backOpen, '#c89bff');
    this._chip(
      ctx,
      194,
      28,
      88,
      56,
      '後室 (確定)',
      backOpen ? `OPEN (Q:${p.q})` : `LOCK (Q:${p.q})`,
      backOpen ? '#c89bff' : '#7c8fa3',
      backOpen
    );

    this._wire(ctx, [[282, 56], [294, 56]], p.q === 1, '#c89bff');
    this._outPill(ctx, 294, 34, 60, 44, `Q = ${p.q}\n(出力)`, p.q === 1, '#c89bff');

    // Clock lines underneath
    this._wire(ctx, [[74, 120], [132, 120], [132, 84]], frontOpen, '#52e3b6');
    this._wire(ctx, [[74, 120], [238, 120], [238, 84]], backOpen, '#c89bff');
    this._badge(ctx, 94, 127, 76, 17, 'CLK=0で開', frontOpen ? '#52e3b6' : '#7b93ab', '#0f1c2b');
    this._badge(ctx, 200, 127, 76, 17, 'CLK=1で開', backOpen ? '#c89bff' : '#7b93ab', '#0f1c2b');

    if (this.stepIdx % 3 === 0) {
      this._packet(ctx, [[74, 53], [132, 53]], moveT, '1', '#ffd166', '#332814');
      this._flashRect(ctx, 88, 28, 88, 56, 6, this._pulseFlash(phaseT, 0.58, 0.3), '#52e3b6');
    } else if (this.stepIdx % 3 === 1) {
      this._packet(ctx, [[132, 56], [238, 56], [294, 56]], moveT, '1', '#c89bff', '#2c1c42');
      this._flashRect(ctx, 194, 28, 88, 56, 6, this._pulseFlash(phaseT, 0.52, 0.32), '#c89bff');
    } else {
      const bt = phaseT < 0.45 ? this._easeMove(phaseT, 0.08, 0.34) : 1 - this._easeMove(phaseT, 0.45, 0.32);
      this._packet(ctx, [[74, 53], [88, 53]], bt, '×', '#ff8c94', '#3a1a22');
      this._flashRect(ctx, 88, 28, 88, 56, 6, this._pulseFlash(phaseT, 0.38, 0.25), '#ff8c94');
    }

    this._caption(ctx, p.msg, this.stepIdx, 3, backOpen ? '#c89bff' : '#52e3b6');
  }

  // SHORT CIRCUIT vs RESISTOR SAFE DRAIN (HI-RES 360×168)
  _drawShortSpark(ctx) {
    const safe = this.stepIdx % 2 === 1;
    const phaseT = this._phaseT(0.65);

    this._pill(ctx, 12, 62, 80, 38, '[5V]\nでんち', true, '#ffd166');
    this._wire(ctx, [[92, 81], [128, 81]], true, safe ? '#ffd166' : '#ff5c5c');
    this._chip(
      ctx,
      128,
      54,
      104,
      54,
      safe ? 'ていこう（細道）' : 'ただの太い導線',
      safe ? '電流を安全に制限 ✓' : 'ブレーキ無し・危険!',
      safe ? '#7cd4f5' : '#ff5c5c',
      true
    );
    this._wire(ctx, [[232, 81], [270, 81]], true, safe ? '#7cd4f5' : '#ff5c5c');
    this._pill(ctx, 270, 62, 78, 38, 'GND\n0V', true, safe ? '#52e3b6' : '#ff5c5c');

    if (!safe) {
      const cx = 180;
      const cy = 81;
      ctx.save();
      for (let i = 0; i < 10; i++) {
        const ang = (i / 10) * Math.PI * 2 + this.time * 10;
        const r1 = 24;
        const r2 = 38 + Math.sin(this.time * 24 + i) * 7;
        ctx.strokeStyle = i % 2 === 0 ? '#ff5252' : '#ffd166';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(ang) * r1, cy + Math.sin(ang) * r1);
        ctx.lineTo(cx + Math.cos(ang) * r2, cy + Math.sin(ang) * r2);
        ctx.stroke();
      }
      ctx.restore();
      this._packet(ctx, [[92, 81], [270, 81]], (this.time * 1.15) % 1, '暴走!', '#ff5c5c', '#3a1414');
      this._badge(ctx, 118, 134, 124, 20, '! 過電流ショート焼損', '#ff8c94', '#31141a');
    } else {
      this._packet(ctx, [[92, 81], [270, 81]], this._easeMove(phaseT, 0.08, 0.78), '適量電流', '#7cd4f5', '#102836');
      this._badge(ctx, 122, 134, 116, 20, '✓ 火花ゼロ・安全', '#52e3b6', '#0e2820');
    }

    this._caption(
      ctx,
      safe
        ? '✓ 抵抗を挟む ▸ 電流が適度に絞られ、火花が出ず安全！'
        : '× 電池と地面を直結 ▸ 大電流が暴走してショート焼損！',
      this.stepIdx,
      2,
      safe ? '#52e3b6' : '#ff6b6b'
    );
  }

  // 12: D-LATCH 1-BIT MEMORY VAULT (HI-RES 360×168 Animated Door + Bounce + Hold Loop)
  _drawDLatchVault(ctx) {
    const phases = [
      {
        d: 1,
        we: 1,
        prevQ: 0,
        nextQ: 1,
        msg: '① WE=1（開）▶ 扉が開き、D=1 が金庫へ入って出力 Q=1 に更新！',
      },
      {
        d: 0,
        we: 0,
        prevQ: 1,
        nextQ: 1,
        msg: '② WE=0（ロック）▶ 扉が閉まり外の D=0 を遮断！ 出力 Q=1 を保持。',
      },
      {
        d: 0,
        we: 1,
        prevQ: 1,
        nextQ: 0,
        msg: '③ WE=1（開）▶ 再び扉が開き、新しい D=0 で出力 Q=0 に上書き。',
      },
      {
        d: 1,
        we: 0,
        prevQ: 0,
        nextQ: 0,
        msg: '④ WE=0（ロック）▶ 扉が閉じたまま D=1 を遮断し、出力 Q=0 を保持。',
      },
    ];
    const p = phases[this.stepIdx % 4];
    const phaseT = this._phaseT(0.55);
    const gateAnim = easeOutCubic(Math.min(1, phaseT / 0.18));
    const gateOpen = p.we ? gateAnim : 1 - gateAnim;
    const travelT = easeInOutQuad(Math.max(0, Math.min(1, (phaseT - 0.12) / 0.44)));
    const arriveT = Math.max(0, Math.min(1, (phaseT - 0.54) / 0.25));
    const qShown = p.we ? (phaseT >= 0.56 ? p.nextQ : p.prevQ) : p.prevQ;
    const qFlashed = p.we && p.prevQ !== p.nextQ && phaseT >= 0.55 ? Math.max(0, 1 - (phaseT - 0.55) / 0.35) : 0;

    this._colHeader(ctx, 8, 4, 72, 'IN 入力', '#ffd166', 'rgba(255, 209, 102, 0.10)');
    this._colHeader(ctx, 114, 4, 186, p.we ? 'D_LATCH: WE=1 通過・更新' : 'D_LATCH: WE=0 ロック保持', p.we ? '#6bf0c6' : '#d5b3ff', p.we ? 'rgba(82, 227, 182, 0.12)' : 'rgba(200, 155, 255, 0.12)');
    this._colHeader(ctx, 308, 4, 46, 'OUT ▸', '#6bf0c6', 'rgba(82, 227, 182, 0.14)');

    // Input pills (left)
    const dColor = p.d ? '#ffd166' : '#7b93ab';
    this._pill(ctx, 8, 36, 72, 34, `D = ${p.d}\n${p.d ? 'ON' : 'OFF'}`, p.d === 1, '#ffd166');
    this._pill(ctx, 8, 98, 72, 34, `WE = ${p.we}\n${p.we ? '書込開' : 'ロック'}`, p.we === 1, '#6ec3ff');

    // Wires into Gate Door
    this._wire(ctx, [[80, 53], [116, 53]], p.d === 1, '#ffd166');
    this._wire(ctx, [[80, 115], [154, 115], [154, 92]], p.we === 1, '#6ec3ff');

    // Central Sliding Gate Door ("WRITE GATE")
    ctx.save();
    ctx.fillStyle = '#0f1823';
    this._roundRect(ctx, 116, 26, 74, 66, 10);
    ctx.fill();
    ctx.strokeStyle = p.we ? '#52e3b6' : '#ff8c94';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    ctx.fillStyle = '#b9d0e5';
    ctx.font = 'bold 9.2px -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(p.we ? '扉 OPEN' : '扉 LOCK', 153, 39);

    const gapH = gateOpen * 26;
    const midY = 65;
    const bladeTopH = Math.max(4, midY - gapH / 2 - 46);
    const bladeBotY = midY + gapH / 2;
    const bladeBotH = Math.max(4, 86 - bladeBotY);
    ctx.fillStyle = p.we ? 'rgba(82, 227, 182, 0.3)' : 'rgba(255, 110, 118, 0.55)';
    this._roundRect(ctx, 145, 46, 16, bladeTopH, 3);
    ctx.fill();
    this._roundRect(ctx, 145, bladeBotY, 16, bladeBotH, 3);
    ctx.fill();
    if (!p.we && gateOpen < 0.2) {
      ctx.strokeStyle = '#ff9ea5';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(145, 52);
      ctx.lineTo(161, 80);
      ctx.moveTo(161, 52);
      ctx.lineTo(145, 80);
      ctx.stroke();
    }
    ctx.restore();

    // Wire from Gate to Vault
    const gatePassed = p.we === 1 && phaseT >= 0.32;
    this._wire(ctx, [[190, 59], [216, 59]], gatePassed, dColor);

    // Memory Vault with Hold Loop ring when locked!
    const vaultX = 216;
    const vaultY = 24;
    const vaultW = 80;
    const vaultH = 74;
    ctx.save();
    ctx.fillStyle = qShown ? 'rgba(54, 34, 82, 0.85)' : '#121d2b';
    this._roundRect(ctx, vaultX, vaultY, vaultW, vaultH, 12);
    ctx.fill();
    ctx.strokeStyle = qShown ? '#c89bff' : '#536c85';
    ctx.lineWidth = qShown ? 2.2 : 1.5;
    if (qShown) {
      ctx.shadowColor = '#c89bff';
      ctx.shadowBlur = 10;
    }
    ctx.stroke();
    ctx.shadowBlur = 0;

    ctx.textAlign = 'center';
    ctx.fillStyle = '#c8ddf0';
    ctx.font = 'bold 9.2px monospace';
    ctx.fillText('内部記憶', vaultX + vaultW / 2, 39);
    ctx.fillStyle = qShown ? '#ffffff' : '#9fb8d1';
    ctx.font = 'bold 28px ui-monospace, Menlo, monospace';
    ctx.fillText(String(qShown), vaultX + vaultW / 2, 68);
    ctx.fillStyle = p.we ? '#8fffdc' : '#d5b3ff';
    ctx.font = 'bold 8.8px -apple-system, sans-serif';
    ctx.fillText(p.we ? '書込中' : 'LOCK 保持', vaultX + vaultW / 2, 88);
    ctx.restore();

    if (!p.we) {
      ctx.save();
      const pulse = 0.55 + 0.45 * Math.sin(this.time * 5.2);
      ctx.strokeStyle = `rgba(200, 155, 255, ${0.45 + pulse * 0.5})`;
      ctx.lineWidth = 2.2;
      ctx.setLineDash([5, 4]);
      ctx.lineDashOffset = -this.time * 24;
      ctx.beginPath();
      ctx.moveTo(vaultX + vaultW - 14, vaultY + vaultH);
      ctx.bezierCurveTo(
        vaultX + vaultW - 14,
        vaultY + vaultH + 28,
        vaultX + 14,
        vaultY + vaultH + 28,
        vaultX + 14,
        vaultY + vaultH
      );
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#d8bcff';
      ctx.font = 'bold 9px -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('↺ 自分で自分を保持', vaultX + vaultW / 2, 139);
      ctx.restore();
    }

    // Output Q pill
    this._wire(ctx, [[296, 61], [308, 61]], qShown === 1, '#c89bff');
    this._outPill(ctx, 308, 39, 46, 44, `Q=${qShown}\n出力`, qShown === 1, '#c89bff');

    this._flashRect(ctx, vaultX, vaultY, vaultW, vaultH, 12, qFlashed, p.nextQ ? '#ffd166' : '#7ee8ff');

    if (p.we) {
      this._packet(ctx, [[76, 53], [153, 59], [234, 59]], travelT, String(p.d), dColor, '#17283a');
    } else {
      const hitT = Math.min(1, Math.max(0, (phaseT - 0.14) / 0.25));
      const bounceT = Math.max(0, Math.min(1, (phaseT - 0.39) / 0.26));
      if (bounceT === 0) {
        this._packet(ctx, [[76, 53], [136, 59]], easeOutCubic(hitT), String(p.d), '#ff8c94', '#381920');
      } else {
        const bx = 136 - easeOutCubic(bounceT) * 32;
        const by = 59 - Math.sin(bounceT * Math.PI) * 16;
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - bounceT * 0.9);
        this._packet(ctx, [[bx, by], [bx, by]], 1, '× 遮断', '#ff8c94', '#3a1a22', true);
        ctx.restore();
      }
      if (hitT > 0.85 && arriveT < 0.3) {
        this._flashRect(ctx, 116, 26, 74, 66, 10, (1 - bounceT) * 0.85, '#ff7b82');
      }
    }

    this._caption(ctx, p.msg, this.stepIdx, 4, p.we ? '#52e3b6' : '#c89bff');
  }

  // =========================================================================
  // CHAPTER 5: OS KERNEL CORE LIVE DIAGRAMS (STAGES 55–62)
  // =========================================================================

  // 55: BOOT_LOADER — Disk 0xF2 -> RAM 0x40..0x4D -> CALL 32 -> CRT (HI-RES 360×168)
  _drawCh5BootLoader(ctx) {
    const phases = [
      { dptr: 1, prev: 0, loaded: 0, jumped: false, crt: '...', msg: '① LOAD R2,[0xF2] ▶ 先頭1バイトからプログラム長(14B)を取得！' },
      { dptr: 8, prev: 0, loaded: 4, jumped: false, crt: '...', msg: '② LOAD [0xF2] → STR [R1] ループ ▶ ディスク機械語をRAM 0x40〜へ連続転送！' },
      { dptr: 15, prev: 4, loaded: 7, jumped: false, crt: '...', msg: '③ R2=0 到達 ▶ 全14バイトが揮発RAM 0x40..0x4D へ完全展開！' },
      { dptr: 15, prev: 7, loaded: 7, jumped: true, crt: 'OS!', msg: '④ CALL 32 (0x40) ▶ 読み込んだOS本体へ飛び、CRTに "OS!" を点灯！' },
    ];
    const p = phases[this.stepIdx % 4];
    const phaseT = this._phaseT(0.72);
    const moveT = this._easeMove(phaseT, 0.08, 0.58);
    const animLoaded = p.prev + Math.round((p.loaded - p.prev) * Math.min(1, phaseT / 0.72));

    this._chip(ctx, 10, 38, 82, 90, 'DISK 0xF2', `DPTR=${p.dptr}/15\n不揮発`, '#ffd166', !p.jumped);
    this._wire(ctx, [[92, 83], [116, 83]], !p.jumped, '#ffd166');

    // RAM 0x40..0x4D grid
    this._box(ctx, 116, 26, 134, 114, 10, '#0d1925', p.jumped ? '#52e3b6' : '#56ccf2', 1.8);
    ctx.save();
    ctx.fillStyle = '#9be8ff';
    ctx.font = 'bold 9.5px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('RAM 0x40..0x4D', 183, 44);
    ctx.fillStyle = '#6f8da8';
    ctx.font = 'bold 8.5px monospace';
    ctx.fillText('(PC 32~ 実行領域)', 183, 56);
    for (let i = 0; i < 7; i++) {
      const filled = i < animLoaded;
      const col = i % 4;
      const row = Math.floor(i / 4);
      const bx = 125 + col * 29;
      const by = 66 + row * 32;
      this._box(
        ctx,
        bx,
        by,
        25,
        26,
        5,
        filled ? (p.jumped ? 'rgba(38,146,106,0.85)' : 'rgba(32,100,138,0.85)') : '#172330',
        filled ? (p.jumped ? '#7effcf' : '#7ee8ff') : '#324558',
        filled ? 1.4 : 1
      );
      ctx.fillStyle = filled ? '#ecfff8' : '#5c748a';
      ctx.font = 'bold 9.5px monospace';
      ctx.textBaseline = 'middle';
      ctx.fillText(filled ? `I${i}` : '--', bx + 12.5, by + 13.5);
    }
    ctx.restore();

    this._wire(ctx, [[250, 83], [274, 83]], p.jumped, '#52e3b6');
    this._pill(ctx, 274, 48, 76, 70, p.jumped ? `CALL 32!\n\nCRT "${p.crt}"` : 'WAIT\n\n展開中…', p.jumped && phaseT >= 0.55, '#52e3b6');

    if (this.stepIdx % 4 === 0) {
      this._packet(ctx, [[92, 83], [183, 83]], moveT, 'len=14', '#ffd166', '#332814');
    } else if (this.stepIdx % 4 === 1 || this.stepIdx % 4 === 2) {
      const tok = `I${Math.max(0, animLoaded - 1)}`;
      this._packet(ctx, [[92, 83], [140 + ((animLoaded % 4) * 26), 88]], (phaseT * 2.2) % 1, tok, '#7ee8ff', '#102836');
    } else {
      this._packet(ctx, [[220, 83], [308, 83]], moveT, 'PC=32', '#52e3b6', '#103429');
      this._flashRect(ctx, 274, 48, 76, 70, 5, this._pulseFlash(phaseT, 0.58, 0.3), '#52e3b6');
    }

    this._caption(ctx, p.msg, this.stepIdx, 4, p.jumped ? '#52e3b6' : '#ffd166');
  }

  // 55b: STACK_ABI (HI-RES 360×168 Moving Register/Stack Packets & Sliding SP Arrow)
  _drawCh5StackAbi(ctx) {
    const phases = [
      {
        stage: 0,
        fn: 'outer()',
        fnSub: 'PUSH R1',
        fnCol: '#52e3b6',
        r1: "'A'",
        r1Col: '#52e3b6',
        spFrom: 0,
        spTo: 1,
        slots: [
          { addr: 'EF', val: 'retM', role: '戻先', cls: 'normal' },
          { addr: 'EE', val: "'A'", role: '退避!', cls: 'save' },
          { addr: 'ED', val: '--', role: '空き', cls: 'dim' },
          { addr: 'EC', val: '--', role: '空き', cls: 'dim' },
        ],
        buf: ['--', '--'],
        bufOk: false,
        msg: '① outer() が PUSH R1 を実行 ▶ 値 \'A\' がスタック 0xEE へ移動し、SP が1段下がります。',
      },
      {
        stage: 1,
        fn: 'inner()',
        fnSub: "R1 ← 'B'",
        fnCol: '#ff7b82',
        r1: "'B'",
        r1Col: '#ff7b82',
        spFrom: 1,
        spTo: 3,
        slots: [
          { addr: 'EF', val: 'retM', role: '戻先', cls: 'normal' },
          { addr: 'EE', val: "'A'", role: '保護中', cls: 'save' },
          { addr: 'ED', val: 'retO', role: '戻先', cls: 'normal' },
          { addr: 'EC', val: "'B'", role: '一時', cls: 'clobber' },
        ],
        buf: ['--', '--'],
        bufOk: false,
        msg: '② inner() が R1 を \'B\' で上書き！ でも 0xEE に退避した \'A\' は無傷で残ります。',
      },
      {
        stage: 2,
        fn: 'outer()',
        fnSub: 'POP R1 → STR',
        fnCol: '#52e3b6',
        r1: "'A'",
        r1Col: '#52e3b6',
        spFrom: 3,
        spTo: 0,
        slots: [
          { addr: 'EF', val: 'retM', role: 'SPここ', cls: 'normal' },
          { addr: 'EE', val: "'A'", role: '復元済', cls: 'dim' },
          { addr: 'ED', val: 'retO', role: '解放済', cls: 'dim' },
          { addr: 'EC', val: "'B'", role: '解放済', cls: 'dim' },
        ],
        buf: ["'B'", "'A'"],
        bufOk: true,
        msg: '③ POP R1 で \'A\' をレジスタへ復元し、呼出元の安全領域 [0x60..61] に "BA" を保存！',
      },
      {
        stage: 3,
        fn: 'other()',
        fnSub: "0xEE ← '!'",
        fnCol: '#ff9a62',
        r1: "'!'",
        r1Col: '#ff9a62',
        spFrom: 0,
        spTo: 1,
        slots: [
          { addr: 'EF', val: 'retO', role: '戻先', cls: 'normal' },
          { addr: 'EE', val: "'!'", role: '上書!', cls: 'clobber' },
          { addr: 'ED', val: '--', role: '旧枠', cls: 'dim' },
          { addr: 'EC', val: '--', role: '旧枠', cls: 'dim' },
        ],
        buf: ["'B'", "'A'"],
        bufOk: true,
        msg: '④ 別の関数が旧スタック 0xEE を \'!\' で上書きしても、安全領域の "BA" はずっと無傷！',
      },
    ];
    const p = phases[this.stepIdx % 4];
    const phaseT = this._phaseT(0.68);
    const moveT = easeInOutQuad(Math.max(0, Math.min(1, (phaseT - 0.1) / 0.45)));
    const flashT = phaseT >= 0.55 ? Math.max(0, 1 - (phaseT - 0.55) / 0.35) : 0;

    // Left: Active Function & Live R1 Register
    this._chip(ctx, 10, 18, 86, 52, p.fn, p.fnSub, p.fnCol, true);
    ctx.save();
    ctx.fillStyle = '#122030';
    this._roundRect(ctx, 10, 88, 86, 56, 9);
    ctx.fill();
    ctx.strokeStyle = p.r1Col;
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#9ec0db';
    ctx.font = 'bold 9.5px monospace';
    ctx.fillText('レジスタ R1', 53, 104);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 21px ui-monospace, Menlo, monospace';
    ctx.fillText(p.stage === 2 && phaseT < 0.5 ? "'?'" : p.r1, 53, 128);
    ctx.restore();

    // Center: Hardware Stack (0xEF..0xEC) with smooth gliding SP arrow!
    const sx = 122;
    const sy = 14;
    const sw = 132;
    const sh = 140;
    ctx.save();
    ctx.fillStyle = '#0d1924';
    this._roundRect(ctx, sx, sy, sw, sh, 10);
    ctx.fill();
    ctx.strokeStyle = p.stage === 3 ? '#ff8c94' : 'rgba(255, 209, 102, 0.58)';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.fillStyle = '#ffe39b';
    ctx.font = 'bold 9.5px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('STACK ↓ (0xEF→EC)', sx + sw / 2, 28);

    const rowY = (idx) => 38 + idx * 27;
    const curSpIdx = p.spFrom + (p.spTo - p.spFrom) * moveT;
    const spY = rowY(curSpIdx) + 11.5;

    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.moveTo(sx - 10, spY - 6);
    ctx.lineTo(sx - 1, spY);
    ctx.lineTo(sx - 10, spY + 6);
    ctx.closePath();
    ctx.fill();

    p.slots.forEach((s, i) => {
      const y = rowY(i);
      const valHiddenBeforeArrive =
        (p.stage === 0 && i === 1 && phaseT < 0.55) || (p.stage === 3 && i === 1 && phaseT < 0.55);
      const cls = valHiddenBeforeArrive ? 'dim' : s.cls;
      ctx.fillStyle =
        cls === 'clobber'
          ? 'rgba(156, 36, 48, 0.85)'
          : cls === 'save'
            ? 'rgba(18, 104, 76, 0.85)'
            : '#142230';
      this._roundRect(ctx, sx + 8, y, sw - 16, 23, 5);
      ctx.fill();
      ctx.strokeStyle =
        cls === 'clobber' ? '#ff7b82' : cls === 'save' ? '#52e3b6' : '#30485e';
      ctx.lineWidth = cls === 'save' || cls === 'clobber' ? 1.5 : 1;
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#8db4d4';
      ctx.font = 'bold 9.5px monospace';
      ctx.fillText(`0x${s.addr}`, sx + 14, y + 11.8);

      ctx.textAlign = 'center';
      ctx.fillStyle = cls === 'dim' ? '#6c849c' : '#ffffff';
      ctx.font = 'bold 11.5px monospace';
      ctx.fillText(valHiddenBeforeArrive ? '--' : s.val, sx + 74, y + 11.8);

      ctx.textAlign = 'right';
      ctx.fillStyle = cls === 'clobber' ? '#ffb8bd' : cls === 'save' ? '#9cffdc' : '#85a6c2';
      ctx.font = 'bold 8.5px -apple-system, sans-serif';
      ctx.fillText(valHiddenBeforeArrive ? '' : s.role, sx + sw - 14, y + 11.8);
    });
    ctx.restore();

    // Right: Safe Caller Buffer [0x60..0x61]
    const bx = 272;
    const by = 28;
    const bw = 78;
    const bh = 112;
    ctx.save();
    ctx.fillStyle = p.bufOk ? 'rgba(14, 58, 46, 0.92)' : '#0f1b27';
    this._roundRect(ctx, bx, by, bw, bh, 10);
    ctx.fill();
    ctx.strokeStyle = p.bufOk ? '#52e3b6' : '#365068';
    ctx.lineWidth = p.bufOk ? 2 : 1.3;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = p.bufOk ? '#9effdd' : '#8da9c4';
    ctx.font = 'bold 9.5px -apple-system, sans-serif';
    ctx.fillText('安全領域', bx + bw / 2, 46);
    ctx.font = 'bold 8.5px monospace';
    ctx.fillText('0x60..61', bx + bw / 2, 58);

    for (let i = 0; i < 2; i++) {
      const cy = 68 + i * 28;
      ctx.fillStyle = p.bufOk ? 'rgba(24, 120, 88, 0.9)' : '#172534';
      this._roundRect(ctx, bx + 10, cy, bw - 20, 23, 5);
      ctx.fill();
      ctx.strokeStyle = p.bufOk ? '#7effcf' : '#334b61';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = p.bufOk ? '#ffffff' : '#658099';
      ctx.font = 'bold 12px monospace';
      ctx.fillText(p.buf[i], bx + bw / 2, cy + 12);
    }
    ctx.fillStyle = p.bufOk ? '#8fffdc' : '#718da6';
    ctx.font = 'bold 9px -apple-system, sans-serif';
    ctx.fillText(p.bufOk ? '✓ 無傷!' : '待機中', bx + bw / 2, 131);
    ctx.restore();

    // Animated Data Packets traveling between R1, Stack 0xEE, and Buffer!
    if (p.stage === 0) {
      this._packet(ctx, [[53, 108], [196, rowY(1) + 12]], moveT, "'A'", '#52e3b6', '#103429');
      this._flashRect(ctx, sx + 8, rowY(1), sw - 16, 23, 5, flashT, '#52e3b6');
    } else if (p.stage === 1) {
      this._packet(ctx, [[53, 44], [53, 118]], moveT, "'B'", '#ff7b82', '#3a1a22');
      this._flashRect(ctx, 10, 88, 86, 56, 9, flashT, '#ff7b82');
    } else if (p.stage === 2) {
      this._packet(ctx, [[196, rowY(1) + 12], [53, 118]], Math.min(1, moveT * 1.1), "'A'", '#52e3b6', '#103429');
      if (phaseT >= 0.45) {
        const bT = easeInOutQuad(Math.min(1, (phaseT - 0.45) / 0.32));
        this._packet(ctx, [[96, 118], [bx + bw / 2, 108]], bT, '"BA"', '#ffd166', '#332814');
      }
      this._flashRect(ctx, bx, by, bw, bh, 10, flashT, '#52e3b6');
    } else {
      this._packet(ctx, [[53, 44], [196, rowY(1) + 12]], moveT, "'!'", '#ff7b82', '#3a1a22');
      this._flashRect(ctx, sx + 8, rowY(1), sw - 16, 23, 5, flashT, '#ff7b82');
    }

    this._caption(ctx, p.msg, this.stepIdx, 4, p.stage === 3 ? '#52e3b6' : p.fnCol);
  }

  // 55c: MALLOC_STRDUP (HI-RES 360×168 Heap Copy / Mutate / OOM Bounce / Free+Reuse)
  _drawCh5MallocStrdup(ctx) {
    const phases = [
      { stage: 0, c0Used: true, c0Txt: 'OK\\0', c1Used: false, c1Txt: '????', badge: 'p1 = 0x71', accent: '#52e3b6', msg: '① strdup(0x50) ▶ malloc が CHUNK 0 [0x70]=1 を確保し "OK\\0" を複製！' },
      { stage: 1, c0Used: true, c0Txt: 'MK\\0', c1Used: false, c1Txt: '????', badge: '*p1 ← \'M\'', accent: '#ffd166', msg: '② ヒープ複製側 *p1 だけ \'M\' に改変 ▶ 静的 "OK" は無傷、独立保持！' },
      { stage: 2, c0Used: true, c0Txt: 'MK\\0', c1Used: true, c1Txt: 'USED', badge: 'OOM → 0 (!)', accent: '#ff7b82', msg: '③ 2区画とも満杯で3回目の malloc ▶ 0 (OOM "!") を返して安全拒否！' },
      { stage: 3, c0Used: true, c0Txt: 'REUSE!', c1Used: true, c1Txt: 'USED', badge: 'free→p4==p1', accent: '#52e3b6', msg: '④ free(p1) で [0x70]←0 解放 ▶ 次の malloc が 0x71 を再利用 ("R")！' },
    ];
    const p = phases[this.stepIdx % 4];
    const phaseT = this._phaseT(0.7);
    const moveT = this._easeMove(phaseT, 0.1, 0.5);

    // Left: Static source string [0x50..0x52]
    this._box(ctx, 10, 34, 86, 100, 9, '#0f1f2e', '#7ee8ff', 1.6);
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#9be8ff';
    ctx.font = 'bold 9px monospace';
    ctx.fillText('静的 0x50..52', 53, 52);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 16px ui-monospace, Menlo, monospace';
    ctx.fillText('"OK\\0"', 53, 86);
    ctx.fillStyle = '#7effcf';
    ctx.font = 'bold 9.5px -apple-system, sans-serif';
    ctx.fillText('✓ 常に無傷!', 53, 118);
    ctx.restore();

    this._wire(ctx, [[96, 84], [118, 52]], p.stage === 0 || p.stage === 1, p.accent);

    const drawChunk = (y, title, hdrHex, used, payload, highlight, isReuse) => {
      const fill = used
        ? (highlight && p.stage === 1 ? 'rgba(104, 70, 18, 0.85)' : p.stage === 2 && !highlight ? 'rgba(104, 66, 18, 0.82)' : 'rgba(20, 68, 56, 0.85)')
        : '#121d28';
      this._box(ctx, 118, y, 146, 58, 9, fill, highlight ? p.accent : used ? '#ffd166' : '#3a5066', highlight ? 2 : 1.3, highlight ? p.accent : '');

      this._box(ctx, 126, y + 10, 48, 38, 6, used ? (isReuse ? '#1f8a65' : '#9c6318') : '#1c3b36', used ? (isReuse ? '#7effcf' : '#ffd166') : '#52e3b6', 1.2);
      ctx.save();
      ctx.textAlign = 'center';
      ctx.fillStyle = '#dceeff';
      ctx.font = 'bold 9px monospace';
      ctx.fillText(hdrHex, 150, y + 25);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 9.5px monospace';
      ctx.fillText(used ? (isReuse ? '0→1' : 'USED') : 'FREE', 150, y + 40);

      ctx.textAlign = 'left';
      ctx.fillStyle = '#9ec0da';
      ctx.font = 'bold 8.5px monospace';
      ctx.fillText(title, 182, y + 23);
      ctx.fillStyle = used ? '#ffffff' : '#657e96';
      ctx.font = 'bold 13.5px monospace';
      ctx.fillText(payload, 182, y + 42);
      ctx.restore();
    };

    drawChunk(18, 'CHUNK 0 (0x71~)', '0x70', p.c0Used, p.stage === 0 && phaseT < 0.5 ? '....' : p.c0Txt, p.stage !== 2, p.stage === 3);
    drawChunk(92, 'CHUNK 1 (0x81~)', '0x80', p.c1Used, p.c1Txt, p.stage === 2, false);

    this._wire(ctx, [[264, 84], [280, 84]], true, p.accent);
    this._pill(
      ctx,
      280,
      36,
      72,
      96,
      `${p.badge}\n\nCRT\n${p.stage === 0 ? '"OK"' : p.stage === 1 ? 'OK:MK' : p.stage === 2 ? 'OK:MK:!' : 'OK:MK:!R'}`,
      true,
      p.accent
    );

    if (p.stage === 0) {
      this._packet(ctx, [[53, 84], [210, 48]], moveT, '"OK"', '#52e3b6', '#103429');
    } else if (p.stage === 1) {
      this._packet(ctx, [[280, 50], [210, 48]], moveT, "'M'", '#ffd166', '#332814');
      this._flashRect(ctx, 118, 18, 146, 58, 9, this._pulseFlash(phaseT, 0.58, 0.3), '#ffd166');
    } else if (p.stage === 2) {
      const bt = phaseT < 0.45 ? this._easeMove(phaseT, 0.08, 0.34) : 1 - this._easeMove(phaseT, 0.45, 0.32);
      this._packet(ctx, [[96, 84], [116, 120]], bt, '満杯!', '#ff7b82', '#3a1a22');
      this._badge(ctx, 142, 76, 98, 16, '× OOM拒否 (0)', '#ff7b82', '#31141a');
    } else {
      this._packet(ctx, [[280, 50], [150, 48]], moveT, 'free→再利用', '#52e3b6', '#103429');
      this._flashRect(ctx, 118, 18, 146, 58, 9, this._pulseFlash(phaseT, 0.58, 0.32), '#52e3b6');
    }

    this._caption(ctx, p.msg, this.stepIdx, 4, p.accent);
  }

  // 56: KALLOC_MAP — 4-Slot Physical Bitmap Allocator (HI-RES 360×168 Sweep Cursor)
  _drawCh5KallocMap(ctx) {
    const phases = [
      { slots: [1, 0, 1, 0], before: 0, focus: 1, act: 'kalloc()', out: 'SLOT 1', msg: '① 初期ビットマップ [1,0,1,0] ▶ 先頭から空き(0)を走査し SLOT 1 を確保！' },
      { slots: [1, 1, 1, 0], before: 0, focus: 3, act: 'kalloc()', out: 'SLOT 3', msg: '② 次の kalloc() ▶ 0..2 は使用中(1)、空き SLOT 3 を発見し 1 に更新！' },
      { slots: [0, 1, 1, 1], before: 1, focus: 0, act: 'kfree(0)', out: '0→FREE', msg: '③ kfree(0) ▶ 終了プロセスの SLOT 0 へ 0 を書き戻し再利用可能に！' },
      { slots: [1, 1, 1, 1], before: 0, focus: 0, act: 'kalloc()', out: 'SLOT 0!', msg: '④ 再確保 kalloc() ▶ 解放された SLOT 0 を即座に再利用 → CRT "130"！' },
    ];
    const p = phases[this.stepIdx % 4];
    const phaseT = this._phaseT(0.72);
    const col = p.act.startsWith('kfree') ? '#56ccf2' : '#52e3b6';

    this._pill(ctx, 10, 56, 82, 56, `${p.act}\n\n→ ${p.out}`, true, col);
    this._wire(ctx, [[92, 84], [108, 84]], true, col);

    const scanIdx = Math.min(p.focus, Math.floor((phaseT / 0.56) * (p.focus + 1)));
    const settled = phaseT >= 0.56;

    for (let i = 0; i < 4; i++) {
      const isFocus = p.focus === i;
      const val = isFocus && !settled ? p.before : p.slots[i];
      const used = val === 1;
      const x = 108 + i * 62;
      const scanning = !settled && i === scanIdx;
      this._box(
        ctx,
        x,
        34,
        56,
        96,
        8,
        used ? 'rgba(130, 82, 20, 0.85)' : 'rgba(16, 86, 62, 0.88)',
        scanning ? '#ffffff' : isFocus && settled ? col : used ? '#ffd166' : '#52e3b6',
        scanning || (isFocus && settled) ? 2.2 : 1.3,
        scanning || (isFocus && settled) ? col : ''
      );
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#d4e8f8';
      ctx.font = 'bold 9.5px monospace';
      ctx.fillText(`SLOT ${i}`, x + 28, 52);
      ctx.fillStyle = used ? '#ffe39b' : '#96ffda';
      ctx.font = 'bold 13px monospace';
      ctx.fillText(used ? 'USED' : 'FREE', x + 28, 82);
      ctx.fillStyle = '#99b8d0';
      ctx.font = 'bold 9px monospace';
      ctx.fillText(`0x6${i}=${val}`, x + 28, 112);
      ctx.restore();

      if (scanning) {
        this._badge(ctx, x + 6, 12, 44, 17, '探索↓', '#ffd166', '#261e12');
      } else if (isFocus && settled) {
        this._badge(ctx, x + 4, 12, 48, 17, p.act.startsWith('kfree') ? '解放!' : '確保!', col, '#0e2820');
      }
    }

    if (settled) {
      this._flashRect(ctx, 108 + p.focus * 62, 34, 56, 96, 8, this._pulseFlash(phaseT, 0.56, 0.34), col);
    }
    this._badge(ctx, 128, 142, 168, 18, `Bitmap: [${p.slots.join(',')}]`, col, '#0f1c2b');
    this._caption(ctx, p.msg, this.stepIdx, 4, col);
  }

  // 57: HEAP_SBRK — Heap ↑ (BRK) vs ↓ Stack (SP) Collision Guard (HI-RES 360×168)
  _drawCh5HeapSbrk(ctx) {
    const phases = [
      { brkFrom: 46, brkTo: 46, sp: 62, req: 6, status: 'ok', msg: '① 初期空間(LIMIT=64): BRK=46, SP=62 (空き16B) ▶ sbrk(+6) を要求！' },
      { brkFrom: 46, brkTo: 52, sp: 62, req: 0, status: 'ok', msg: '② 46+6=52 <= SP(62) ▶ 安全なので許可！ BRK=52へ拡張し "H" を書込！' },
      { brkFrom: 52, brkTo: 52, sp: 62, req: 14, status: 'oom', msg: '③ sbrk(+14) 要求 ▶ 52+14=66 > SP(62)！ 衝突を検知し OOM拒否("!")！' },
      { brkFrom: 52, brkTo: 52, sp: 64, req: 0, status: 'safe', msg: '④ スタック無傷 ▶ POP で退避値 "S" を復元 → CRT "H!S" 安全完了！' },
    ];
    const p = phases[this.stepIdx % 4];
    const phaseT = this._phaseT(0.72);
    const moveT = this._easeMove(phaseT, 0.1, 0.58);
    const curBrk = p.brkFrom + (p.brkTo - p.brkFrom) * moveT;

    const barX = 16;
    const barY = 52;
    const barW = 328;
    const barH = 56;
    const toX = (v) => barX + Math.round((v / 64) * barW);

    this._box(ctx, barX, barY, barW, barH, 8, '#0e1925', p.status === 'oom' ? '#ff6b72' : '#56ccf2', 1.8);
    const codeEnd = toX(46);
    ctx.save();
    ctx.fillStyle = 'rgba(54, 88, 122, 0.72)';
    ctx.fillRect(barX + 1, barY + 1, codeEnd - barX - 1, barH - 2);
    ctx.fillStyle = '#cce4fa';
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('USER CODE (0..45)', (barX + codeEnd) / 2, barY + barH / 2);

    const brkX = toX(curBrk);
    if (brkX > codeEnd) {
      ctx.fillStyle = 'rgba(42, 168, 120, 0.88)';
      ctx.fillRect(codeEnd, barY + 1, brkX - codeEnd, barH - 2);
      ctx.fillStyle = '#ecfff8';
      ctx.font = 'bold 9.5px monospace';
      ctx.fillText('HEAP↑', (codeEnd + brkX) / 2, barY + barH / 2);
    }

    if (p.status === 'oom') {
      const reqVal = curBrk + p.req * moveT;
      const reqEnd = Math.min(barX + barW - 1, toX(Math.min(64, reqVal)));
      ctx.fillStyle = 'rgba(220, 48, 64, 0.54)';
      ctx.fillRect(brkX, barY + 2, reqEnd - brkX, barH - 4);
      ctx.strokeStyle = '#ff7b82';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 3]);
      ctx.strokeRect(brkX, barY + 2, reqEnd - brkX, barH - 4);
      ctx.setLineDash([]);
      if (moveT > 0.5) {
        this._badge(ctx, barX + barW - 110, 18, 108, 22, '× SPと衝突!', '#ff7b82', '#31141a');
      }
    }

    const spX = toX(p.sp);
    if (spX < barX + barW) {
      ctx.fillStyle = 'rgba(186, 128, 32, 0.86)';
      ctx.fillRect(spX, barY + 1, barX + barW - spX - 1, barH - 2);
    }
    ctx.restore();

    this._badge(ctx, brkX - 32, 24, 64, 20, `BRK=${Math.round(curBrk)}`, '#52e3b6', '#0e2820');
    this._badge(ctx, Math.min(barX + barW - 60, spX - 28), 118, 60, 20, `SP=${p.sp}`, '#ffd166', '#28200e');

    this._pill(
      ctx,
      16,
      118,
      198,
      30,
      p.status === 'oom' ? 'SHIELD OOM拒否 (BRK+14>SP)' : p.status === 'safe' ? '✓ スタック無傷 "H!S"' : `空き領域: ${Math.max(0, Math.round(p.sp - curBrk))}B`,
      true,
      p.status === 'oom' ? '#ff6b72' : '#52e3b6'
    );
    this._caption(ctx, p.msg, this.stepIdx, 4, p.status === 'oom' ? '#ff7b82' : '#52e3b6');
  }

  // 58: SYSCALL_MUX — Multi-Syscall Dispatcher (HI-RES 360×168)
  _drawCh5SyscallMux(ctx) {
    const phases = [
      { num: 2, active: 1, msg: '① R0=2 (SYS_READ) ▶ キーボード 0xF1 から1文字取得し R1 で返却！' },
      { num: 1, active: 0, msg: '② R0=1 (SYS_WRITE) ▶ R1 の文字を緑色 CRT 0xF0 へ代行出力し IRET！' },
      { num: 3, active: 2, msg: '③ R0=3 (SYS_EXIT) ▶ 入力終了(0)を検知 → カーネルが安全に HALT！' },
    ];
    const p = phases[this.stepIdx % 3];
    const phaseT = this._phaseT(0.68);
    const inT = this._easeMove(phaseT, 0.04, 0.34);
    const outT = this._easeMove(phaseT, 0.44, 0.38);
    const routes = [
      { lbl: '1: WRITE → CRT', y: 24, c: '#52e3b6' },
      { lbl: '2: READ ← KB', y: 68, c: '#ffd166' },
      { lbl: '3: EXIT → HALT', y: 112, c: '#ff8a7a' },
    ];

    this._pill(ctx, 10, 52, 82, 64, `USER K=0\nSYSCALL\nR0 = ${p.num}`, true, '#c89bff');
    this._wire(ctx, [[92, 84], [116, 84]], true, '#c89bff');
    this._chip(ctx, 116, 40, 82, 88, '0x08 MUX', 'R0 分岐判定', '#7ee8ff', true);

    routes.forEach((r, i) => {
      const on = p.active === i;
      const pts = [[198, 56 + i * 28], [224, r.y + 18]];
      this._wire(ctx, pts, on && phaseT >= 0.4, r.c);
      this._pill(ctx, 224, r.y, 126, 36, r.lbl, on && phaseT >= 0.72, r.c);
    });

    if (phaseT < 0.4) {
      this._packet(ctx, [[92, 84], [156, 84]], inT, `R0=${p.num}`, '#c89bff', '#2c1c42');
    } else {
      const r = routes[p.active];
      this._packet(ctx, [[198, 56 + p.active * 28], [286, r.y + 18]], outT, String(p.num), r.c, '#152436');
      this._flashRect(ctx, 224, r.y, 126, 36, 5, this._pulseFlash(phaseT, 0.72, 0.25), r.c);
    }

    this._caption(ctx, p.msg, this.stepIdx, 3, routes[p.active].c);
  }

  // 59: PCB_CTX_SW — PCB Context Switch + vDSO Trampoline (HI-RES 360×168)
  _drawCh5PcbCtx(ctx) {
    const phases = [
      { stage: 0, msg: '① Proc 0 ("A") が YIELD ▶ save_ctx が R0..R3・SP・EPC を PCB 0 へ退避！' },
      { stage: 1, msg: '② restore_ctx が PCB 1 の BASE=0xA4 を MMU へ設定し [EPC, R0] を積む！' },
      { stage: 2, msg: '③ SYSCALL 0 → IRET ▶ vDSO (POP R0; RET) で Proc 1 へ無傷復帰！' },
      { stage: 3, msg: '④ 交互に切替完了 ▶ レジスタもスタックも一切壊さず CRT "A1B2"！' },
    ];
    const p = phases[this.stepIdx % 4];
    const phaseT = this._phaseT(0.68);
    const moveT = this._easeMove(phaseT, 0.1, 0.56);

    const p0On = p.stage === 0 || p.stage === 3;
    const p1On = p.stage >= 1;
    this._chip(ctx, 10, 26, 98, 50, 'PCB 0 (A→B)', 'BASE: 0x80', '#7ee8ff', p0On);
    this._chip(ctx, 10, 92, 98, 50, 'PCB 1 (1→2)', 'BASE: 0xA4', '#ffd166', p1On);

    this._wire(ctx, [[108, 51], [134, 72]], p.stage === 0 || p.stage === 3, '#7ee8ff');
    this._wire(ctx, [[108, 117], [134, 96]], p.stage >= 1, '#ffd166');

    this._chip(ctx, 134, 34, 98, 100, 'CTX SWITCH', p.stage === 0 ? 'save_ctx' : 'MMU+SP切替', '#c89bff', true);
    this._wire(ctx, [[232, 84], [254, 84]], p.stage >= 2, '#52e3b6');
    this._pill(ctx, 254, 34, 98, 100, p.stage >= 2 ? 'vDSO復帰\n\nPOP R0\nRET → K=0' : '退避・準備\n\n[EPC, R0]\nPUSH完了', p.stage >= 2, '#52e3b6');

    if (p.stage === 0) {
      this._packet(ctx, [[183, 84], [59, 51]], moveT, 'save', '#7ee8ff', '#102836');
    } else if (p.stage === 1) {
      this._packet(ctx, [[59, 117], [183, 84]], moveT, 'restore', '#ffd166', '#332814');
    } else if (p.stage === 2) {
      this._packet(ctx, [[183, 84], [302, 84]], moveT, 'IRET!', '#52e3b6', '#103429');
    } else {
      this._packet(ctx, [[59, 51], [183, 84], [59, 117]], (this.time * 0.55) % 1, 'A↔1', '#52e3b6', '#103429');
    }
    this._caption(ctx, p.msg, this.stepIdx, 4, p.stage >= 2 ? '#52e3b6' : '#c89bff');
  }

  // 60: RR_SCHED — Preemptive Timer IRQ Round-Robin Scheduler (HI-RES 360×168)
  _drawCh5RrSched(ctx) {
    const phases = [
      { pid: 0, irq: false, crt: 'W', msg: '① Proc 0 (気象W) 実行中 ▶ 自ら譲らない無限ループでもタイマーが減算！' },
      { pid: 0, irq: true, crt: 'W', msg: '② TMR_IRQ 発火(0x04)！ ▶ ハードウェアが強制割込 → save_ctx → sched_next！' },
      { pid: 1, irq: false, crt: 'WP', msg: '③ sched_next (240−cur) ▶ Proc 1 (電力P) へ強制切替！ 電力制御も動く！' },
      { pid: 1, irq: true, crt: 'WPWPPP', msg: '④ 一定拍ごとに W ↔ P を自動交代 ▶ 1つのCPUで並列稼働 "WPWPPP"！' },
    ];
    const p = phases[this.stepIdx % 4];
    const phaseT = this._phaseT(0.68);
    const moveT = this._easeMove(phaseT, 0.08, 0.56);

    this._chip(ctx, 10, 34, 84, 84, 'TMR_IRQ', p.irq ? 'IRQ=1!' : 'CNT 減算中', '#52e3b6', p.irq);
    // Live shrinking timer bar underneath TMR_IRQ!
    const frac = p.irq ? 0.05 : Math.max(0.08, 1 - phaseT * 0.85);
    this._box(ctx, 14, 126, 76, 12, 6, '#13212f', '#385168', 1);
    ctx.save();
    ctx.fillStyle = p.irq ? '#ff7b82' : '#52e3b6';
    this._roundRect(ctx, 15, 127, Math.max(4, 74 * frac), 10, 5);
    ctx.fill();
    ctx.restore();

    this._wire(ctx, [[94, 76], [120, 76]], p.irq, '#52e3b6');
    this._chip(ctx, 120, 36, 94, 80, 'sched_next', '240 − cur_pcb', '#7ee8ff', true);

    this._wire(ctx, [[214, 58], [238, 46]], p.pid === 0, '#7ee8ff');
    this._wire(ctx, [[214, 94], [238, 106]], p.pid === 1, '#ffd166');

    this._pill(ctx, 238, 24, 114, 44, `P0: 気象 "W"${p.pid === 0 ? '\n◂ RUN' : ''}`, p.pid === 0, '#7ee8ff');
    this._pill(ctx, 238, 84, 114, 44, `P1: 電力 "P"${p.pid === 1 ? '\n◂ RUN' : ''}`, p.pid === 1, '#ffd166');
    this._badge(ctx, 126, 136, 184, 20, `CRT 履歴: "${p.crt}"`, '#52e3b6', '#0e2820');

    if (p.irq) {
      this._packet(ctx, [[94, 76], [167, 76]], moveT, 'IRQ', '#52e3b6', '#103429');
      this._flashRect(ctx, 120, 36, 94, 80, 6, this._pulseFlash(phaseT, 0.52, 0.3), '#52e3b6');
    } else {
      const targetY = p.pid === 0 ? 46 : 106;
      this._packet(ctx, [[167, 76], [238, targetY]], moveT, p.pid === 0 ? 'W' : 'P', p.pid === 0 ? '#7ee8ff' : '#ffd166', '#152436');
    }
    this._caption(ctx, p.msg, this.stepIdx, 4, p.irq ? '#52e3b6' : '#7ee8ff');
  }

  // 61: FAULT_ISOLATE — Faulty Process Isolation (HI-RES 360×168)
  _drawCh5FaultIsolate(ctx) {
    const phases = [
      { rogueDead: false, fault: true, crt: 'ARB', msg: '① 磁気嵐で暴走した P1 が CRT 0xF0 へ不正攻撃("X") ▶ MMU+PRIVが物理遮断！' },
      { rogueDead: true, fault: true, crt: 'ARB!', msg: '② 0x0C FAULT処理 ▶ P1 を DEAD(0) にして SLOT1 を kfree、警告 "!" 出力！' },
      { rogueDead: true, fault: false, crt: 'ARB!K', msg: '③ HALTせず sched_next へ復帰 ▶ 無事な生命維持 P0 が完走 → "ARB!K"！' },
    ];
    const p = phases[this.stepIdx % 3];
    const phaseT = this._phaseT(0.68);
    const moveT = this._easeMove(phaseT, 0.08, 0.5);

    this._chip(ctx, 10, 26, 98, 48, 'P0 生命維持', 'READY / RUN', '#52e3b6', !p.fault);
    this._chip(ctx, 10, 94, 98, 48, p.rogueDead ? 'P1 隔離済' : 'P1 暴走攻撃!', p.rogueDead ? 'DEAD / FREE' : 'STOR [0xF0] X', '#ff7b82', !p.rogueDead);

    this._wire(ctx, [[108, 50], [138, 70]], !p.fault, '#52e3b6');
    this._wire(ctx, [[108, 118], [138, 98]], p.fault, '#ff7b82');

    this._chip(ctx, 138, 34, 100, 100, '0x0C 隔離盾', p.rogueDead ? 'kill + kfree' : 'SAFE=0 遮断', p.fault ? '#ff7b82' : '#52e3b6', true);
    this._wire(ctx, [[238, 84], [262, 84]], true, p.fault ? '#ffd166' : '#52e3b6');
    this._pill(ctx, 262, 42, 88, 84, `CRT出力\n\n"${p.crt}"`, true, p.fault ? '#ffd166' : '#52e3b6');

    if (this.stepIdx % 3 === 0) {
      const hitT = Math.min(1, Math.max(0, (phaseT - 0.1) / 0.3));
      const bT = Math.max(0, Math.min(1, (phaseT - 0.4) / 0.3));
      if (bT === 0) {
        this._packet(ctx, [[108, 118], [138, 98]], easeOutCubic(hitT), '"X"', '#ff7b82', '#3a1a22');
      } else {
        this._packet(ctx, [[138, 98], [96, 146]], easeOutCubic(bT), '× 遮断!', '#ff7b82', '#3a1a22');
      }
      this._flashRect(ctx, 138, 34, 100, 100, 6, this._pulseFlash(phaseT, 0.36, 0.28), '#ff7b82');
    } else if (this.stepIdx % 3 === 1) {
      this._packet(ctx, [[238, 84], [306, 84]], moveT, '"!"', '#ffd166', '#332814');
      this._flashRect(ctx, 10, 94, 98, 48, 6, this._pulseFlash(phaseT, 0.5, 0.35), '#ff7b82');
    } else {
      this._packet(ctx, [[108, 50], [188, 84], [306, 84]], moveT, '"K" ✓', '#52e3b6', '#103429');
    }
    this._caption(ctx, p.msg, this.stepIdx, 3, p.fault ? '#ff7b82' : '#52e3b6');
  }

  // 62: ARK_KERNEL_CORE — Integrated 4-Pillar Microkernel (HI-RES 360×168)
  _drawCh5KernelCore(ctx) {
    const phases = [
      { pillar: 0, msg: '① 起動＋確保 ▶ kalloc で Slot0 を確保し DISK 0xF2 から防衛アプリを展開！' },
      { pillar: 1, msg: '② 割込並列 ▶ TMR_IRQ と SYSCALL が2プロセスを自動交代しながら実行！' },
      { pillar: 2, msg: '③ 異常隔離 ▶ 暴走タスクを 0x0C で即殺＆kfree、シェルターは止まらない！' },
      { pillar: 3, msg: '④ 統合完結 ▶ 4本柱のマイクロカーネルが 12,588 MOSFET 上で完全稼働！' },
    ];
    const p = phases[this.stepIdx % 4];
    const phaseT = this._phaseT(0.68);
    const moveT = this._easeMove(phaseT, 0.1, 0.56);

    const pillars = [
      { x: 10, y: 24, t: 'DISK起動', s: '0xF2→RAM', c: '#ffd166' },
      { x: 10, y: 94, t: 'kalloc/free', s: 'Slot管理', c: '#52e3b6' },
      { x: 256, y: 24, t: 'RRマルチ', s: 'IRQ+SYS', c: '#7ee8ff' },
      { x: 256, y: 94, t: '異常隔離', s: '0x0C防衛', c: '#ff7b82' },
    ];

    pillars.forEach((pl, i) => {
      const on = p.pillar === 3 || p.pillar === i;
      this._chip(ctx, pl.x, pl.y, 94, 48, pl.t, pl.s, pl.c, on);
      const pts = i < 2 ? [[104, pl.y + 24], [132, 84]] : [[228, 84], [256, pl.y + 24]];
      this._wire(ctx, pts, on, pl.c);
      if (on) {
        const tok = i === 0 ? 'OS' : i === 1 ? 'MEM' : i === 2 ? 'IRQ' : 'SHLD';
        this._packet(ctx, pts, (moveT + i * 0.12) % 1, tok, pl.c, '#152436');
      }
    });

    this._chip(ctx, 132, 38, 96, 92, 'ARK-OS', 'KERNEL CORE', '#c89bff', true);
    this._flashRect(ctx, 132, 38, 96, 92, 6, p.pillar === 3 ? 0.5 + 0.4 * Math.sin(this.time * 5) : this._pulseFlash(phaseT, 0.58, 0.28), p.pillar === 3 ? '#52e3b6' : '#c89bff');
    this._caption(ctx, p.msg, this.stepIdx, 4, p.pillar === 3 ? '#52e3b6' : pillars[p.pillar].c);
  }

  // =========================================================================
  // CHAPTER 6 LIVE DIAGRAMS (UNIX ENVIRONMENT ARK-OS, STAGES 63–68)
  // =========================================================================

  // 63: FORK_CLONE — RAM_BANK Copy + MMU Dual-PA Isolation (HI-RES 360×168)
  _drawCh6ForkClone(ctx) {
    const phases = [
      { stage: 0, bank: 1, msg: '① RAM_BANK[0xFA]←1 ▶ Bank1親砂場(0x40..6F)を子砂場(0x80..AF)へ48B複製！' },
      { stage: 1, bank: 0, msg: '② RAM_BANK←0 ▶ 同じSYSCALLから 親R0=1 / 子R0=0 の異なる返り値で復帰！' },
      { stage: 2, bank: 1, msg: '③ 子が仮想番地 VA 37 を \'X\' へ書換 ▶ MMU変換で子物理 B1[0xA5] だけ変化！' },
      { stage: 3, bank: 1, msg: '④ 親の同じ VA 37 は B1[0x65]=\'A\' のまま無傷！ ▶ CRT "XRK7:ARK7" 実証！' },
    ];
    const p = phases[this.stepIdx % 4];
    const phaseT = this._phaseT(0.68);
    const moveT = this._easeMove(phaseT, 0.1, 0.56);
    const copied = p.stage >= 1;
    const mutated = p.stage >= 2;

    this._chip(ctx, 10, 24, 96, 52, '親 0x40 (R0=1)', "VA37→0x65 'A'", '#7ee8ff', p.stage === 0 || p.stage === 3);
    this._chip(ctx, 10, 92, 96, 52, '子 0x80 (R0=0)', mutated ? "VA37→0xA5 'X'!" : copied ? "VA37→0xA5 'A'" : '未複製 (空)', mutated ? '#ffd166' : '#52e3b6', p.stage >= 1);

    this._wire(ctx, [[106, 50], [132, 72]], p.stage === 0 || p.stage === 3, '#7ee8ff');
    this._wire(ctx, [[106, 118], [132, 96]], p.stage >= 1, mutated ? '#ffd166' : '#52e3b6');

    this._chip(ctx, 132, 34, 98, 100, 'RAM_BANK', p.stage === 0 ? '0xFA=1 複製中' : p.stage === 1 ? '0xFA=0 PCB更新' : 'MMU 物理分離', p.bank ? '#52e3b6' : '#c89bff', true);
    this._wire(ctx, [[230, 84], [254, 84]], p.stage >= 2, '#52e3b6');
    this._pill(
      ctx,
      254,
      30,
      98,
      108,
      p.stage === 0
        ? 'Bank 1 Copy\n0x40 → 0x80\n48 Bytes'
        : p.stage === 1
          ? 'fork() 返り値\n\n親: R0 = 1\n子: R0 = 0'
          : p.stage === 2
            ? "子 VA37='X'\nB1[0xA5]←'X'\n親0x65は無傷!"
            : '✓ 物理分離!\n\n子 "XRK7"\n親 ":ARK7"',
      p.stage >= 2,
      p.stage === 3 ? '#52e3b6' : '#ffd166'
    );

    if (p.stage === 0) {
      this._packet(ctx, [[58, 50], [181, 84], [58, 118]], moveT, '48B複製', '#7ee8ff', '#102836');
    } else if (p.stage === 1) {
      this._packet(ctx, [[181, 84], [58, 50]], moveT, 'R0=1', '#7ee8ff', '#102836');
      this._packet(ctx, [[181, 84], [58, 118]], moveT, 'R0=0', '#52e3b6', '#103429');
    } else if (p.stage === 2) {
      this._packet(ctx, [[58, 118], [302, 84]], moveT, "0xA5←'X'", '#ffd166', '#332814');
      this._flashRect(ctx, 10, 92, 96, 52, 6, this._pulseFlash(phaseT, 0.56, 0.3), '#ffd166');
    } else {
      this._flashRect(ctx, 10, 24, 96, 52, 6, this._pulseFlash(phaseT, 0.5, 0.34), '#7ee8ff');
    }
    this._caption(ctx, p.msg, this.stepIdx, 4, p.stage === 3 ? '#52e3b6' : p.stage === 2 ? '#ffd166' : '#7ee8ff');
  }

  // 64: WAIT_IO — Blocking read(), WAIT_IO Queue & Delayed Key Wakeup (HI-RES 360×168)
  _drawCh6WaitIo(ctx) {
    const phases = [
      { aState: 'WAIT_IO', bRun: false, kb: '空', msg: '① Aが SYS_READ ▶ KB[0xF1]が空なので A を WAIT_IO(2) へ眠らせる！' },
      { aState: 'WAIT_IO', bRun: true, kb: '空', msg: '② AはCPUを占有せず停止 ▶ その間に B が稼働して "B1" を先行出力！' },
      { aState: 'READY!', bRun: false, kb: "'K'着!", msg: "③ 遅延キー 'K','!' 到着 ＋ TMR_IRQ ▶ KB読込→PCB0.r1配達→AをREADY(1)起床！" },
      { aState: 'RUN→EXIT', bRun: true, kb: '即返却!', msg: '④ 2文字目\'!\'は即IRET返却 ▶ A完走後にBが"2"を出力 → "B1A:K!2"！' },
    ];
    const stIdx = this.stepIdx % 4;
    const p = phases[stIdx];
    const phaseT = this._phaseT(0.68);
    const moveT = this._easeMove(phaseT, 0.1, 0.56);

    this._chip(ctx, 10, 24, 98, 52, 'Proc A (0x40)', p.aState, stIdx <= 1 ? '#c89bff' : '#52e3b6', stIdx === 0 || stIdx >= 2);
    this._chip(ctx, 10, 92, 98, 52, 'Proc B (0x80)', p.bRun ? '▸ RUN 演算中' : '待機 (READY)', '#7ee8ff', p.bRun);

    this._wire(ctx, [[108, 50], [134, 70]], stIdx !== 1, stIdx >= 2 ? '#52e3b6' : '#c89bff');
    this._wire(ctx, [[108, 118], [134, 98]], p.bRun, '#7ee8ff');
    this._chip(ctx, 134, 34, 96, 100, 'KB 0xF1', stIdx >= 2 ? `キー ${p.kb}` : 'キュー空 (0)', stIdx >= 2 ? '#ffd166' : '#88abc8', stIdx >= 2);

    this._wire(ctx, [[230, 84], [254, 84]], stIdx >= 1, stIdx >= 2 ? '#52e3b6' : '#7ee8ff');
    this._pill(
      ctx,
      254,
      30,
      98,
      108,
      stIdx === 0
        ? 'PCB0.state=2\nWAIT_IO\nCPUを譲る!'
        : stIdx === 1
          ? 'A睡眠中にB稼働\n\nCRT: "B1"'
          : stIdx === 2
            ? "IRQ起床!\nPCB0.r1←'K'\nstate←1"
            : '✓ 高速復帰!\n\nCRT:\n"B1A:K!2"',
      stIdx >= 2,
      stIdx === 3 ? '#52e3b6' : stIdx === 2 ? '#ffd166' : '#7ee8ff'
    );

    if (stIdx === 0) {
      this._badge(ctx, 20, 8, 78, 16, 'ZZZ 睡眠へ…', '#c89bff', '#26183a');
    } else if (stIdx === 1) {
      this._packet(ctx, [[108, 118], [280, 84]], moveT, '"B1"', '#7ee8ff', '#102836');
    } else if (stIdx === 2) {
      this._packet(ctx, [[182, 84], [58, 50]], moveT, "r1='K'", '#ffd166', '#332814');
      this._flashRect(ctx, 10, 24, 98, 52, 6, this._pulseFlash(phaseT, 0.56, 0.3), '#52e3b6');
    } else {
      this._packet(ctx, [[108, 50], [302, 84]], moveT, '"A:K!2"', '#52e3b6', '#103429');
    }
    this._caption(ctx, p.msg, this.stepIdx, 4, stIdx === 3 ? '#52e3b6' : stIdx === 2 ? '#ffd166' : '#c89bff');
  }

  // 65: EXEC_WAIT — fork() -> Child exec() from Disk -> Parent wait() Wakeup (HI-RES 360×168)
  _drawCh6ExecWait(ctx) {
    const phases = [
      { stage: 0, msg: '① 親が "P" 出力→fork→SYS_WAIT ▶ 親PCB0.state←3 (WAIT_CHILD) で待機！' },
      { stage: 1, msg: '② 子が SYS_EXEC(0x80) ▶ DISK[0x80] の別バイナリを Bank1[0x80] へ上書展開！' },
      { stage: 2, msg: '③ 子PCB1の EPC←0, SP←44 を初期化 ▶ 同一PIDのまま新プログラム "EX!" 実行！' },
      { stage: 3, msg: '④ 子が SYS_EXIT ▶ 待機親PCB0.state←1 起床回収！親が ">OK" → "PEX!>OK"！' },
    ];
    const p = phases[this.stepIdx % 4];
    const phaseT = this._phaseT(0.68);
    const moveT = this._easeMove(phaseT, 0.1, 0.56);

    this._chip(ctx, 10, 24, 98, 52, '親 PCB0 (0x40)', p.stage === 3 ? 'READY ">OK"' : 'WAIT_CHILD(3)', p.stage === 3 ? '#52e3b6' : '#c89bff', p.stage === 0 || p.stage === 3);
    this._chip(ctx, 10, 92, 98, 52, '子 PCB1 (0x80)', p.stage === 0 ? 'fork直後' : p.stage === 1 ? 'exec展開中' : p.stage === 2 ? 'EPC=0 SP=44' : 'EXITED(0)', '#ffd166', p.stage === 1 || p.stage === 2);

    this._wire(ctx, [[108, 50], [134, 70]], p.stage === 0 || p.stage === 3, '#52e3b6');
    this._wire(ctx, [[108, 118], [134, 98]], p.stage === 1 || p.stage === 2, '#ffd166');
    this._chip(ctx, 134, 34, 96, 100, p.stage === 1 ? 'DISK 0x80' : 'SYS_EXEC', p.stage === 1 ? '18B→Bank1' : p.stage === 2 ? '同一PID置換' : p.stage === 3 ? '親を起床!' : 'WAIT登録', p.stage === 3 ? '#52e3b6' : '#7ee8ff', true);

    this._wire(ctx, [[230, 84], [254, 84]], p.stage >= 2, '#52e3b6');
    this._pill(
      ctx,
      254,
      30,
      98,
      108,
      p.stage === 0
        ? '親が子待ち\n\nCRT: "P"'
        : p.stage === 1
          ? 'RAM_BANK=1\nDisk→0x80\n置換コピー!'
          : p.stage === 2
            ? '新アプリ稼働\n\nCRT: "PEX!"'
            : '✓ 親回収!\n\nCRT:\n"PEX!>OK"',
      p.stage >= 2,
      p.stage === 3 ? '#52e3b6' : '#ffd166'
    );

    if (p.stage === 1) {
      this._packet(ctx, [[182, 84], [58, 118]], moveT, '18B置換', '#ffd166', '#332814');
      this._flashRect(ctx, 10, 92, 98, 52, 6, this._pulseFlash(phaseT, 0.56, 0.3), '#ffd166');
    } else if (p.stage === 2) {
      this._packet(ctx, [[108, 118], [302, 84]], moveT, '"EX!"', '#ffd166', '#332814');
    } else if (p.stage === 3) {
      this._packet(ctx, [[182, 84], [58, 50]], moveT, '起床!', '#52e3b6', '#103429');
      this._flashRect(ctx, 10, 24, 98, 52, 6, this._pulseFlash(phaseT, 0.56, 0.3), '#52e3b6');
    }
    this._caption(ctx, p.msg, this.stepIdx, 4, p.stage === 3 ? '#52e3b6' : '#ffd166');
  }

  // 66: FS_INODE (HI-RES 360×168 2×2 Physical Lookup Map + Hopping Token + Byte Cursor)
  _drawCh6FsInode(ctx) {
    const phases = [
      { step: 0, msg: '① Dir表 [0x00] を名前 "log" で検索 ▶ 対応する管理番号 inode #1 が見つかります。' },
      { step: 1, msg: '② Inode表 [0x20] の #1 を参照 ▶ 本体の場所 block=0x40 と長さ size=4B を取り出します。' },
      { step: 2, msg: '③ FD表 [208..] に fd=0 を登録 ▶ used=1, block=0x40, offset=0 を記録して準備完了！' },
      { step: 3, msg: '④ Data Block [0x40] から1バイトずつ読出 ▶ offset が 0→1→2→3 と進み "LOG1" が読めます！' },
    ];
    const p = phases[this.stepIdx % 4];
    const phaseT = this._phaseT(0.72);
    const hopT = easeInOutQuad(Math.max(0, Math.min(1, (phaseT - 0.12) / 0.48)));
    const flashT = phaseT >= 0.58 ? Math.max(0, 1 - (phaseT - 0.58) / 0.32) : 0;

    const drawCard = (x, y, w, h, title, badge, color, active) => {
      ctx.save();
      ctx.fillStyle = active ? '#132433' : '#0d1620';
      this._roundRect(ctx, x, y, w, h, 10);
      ctx.fill();
      ctx.strokeStyle = active ? color : 'rgba(255, 255, 255, 0.12)';
      ctx.lineWidth = active ? 2 : 1.2;
      if (active) {
        ctx.shadowColor = color;
        ctx.shadowBlur = 9;
      }
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.textAlign = 'left';
      ctx.fillStyle = active ? color : '#8ea7bf';
      ctx.font = 'bold 10px -apple-system, sans-serif';
      ctx.fillText(title, x + 10, y + 16);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#7590aa';
      ctx.font = 'bold 8.5px monospace';
      ctx.fillText(badge, x + w - 10, y + 16);
      ctx.restore();
    };

    const dirX = 12, dirY = 12, cw = 152, ch = 64;
    const inoX = 196, inoY = 12;
    const fdX = 12, fdY = 92;
    const blkX = 196, blkY = 92;

    this._wire(ctx, [[dirX + cw, dirY + 32], [inoX, inoY + 32]], p.step >= 0, '#ffd166');
    this._wire(ctx, [[inoX + 76, inoY + ch], [inoX + 76, 84], [fdX + 76, 84], [fdX + 76, fdY]], p.step >= 1, '#7ee8ff');
    this._wire(ctx, [[fdX + cw, fdY + 32], [blkX, blkY + 32]], p.step >= 2, '#52e3b6');

    drawCard(dirX, dirY, cw, ch, '① Dir表（名前帳）', '0x00', '#ffd166', p.step === 0);
    ctx.save();
    ctx.fillStyle = p.step === 0 ? 'rgba(255, 209, 102, 0.16)' : '#111d29';
    this._roundRect(ctx, dirX + 8, dirY + 25, cw - 16, 17, 4);
    ctx.fill();
    ctx.font = 'bold 10px monospace';
    ctx.fillStyle = p.step === 0 ? '#fff2c2' : '#95b0ca';
    ctx.textAlign = 'left';
    ctx.fillText('"log"  →  inode #1', dirX + 14, dirY + 37);
    ctx.fillStyle = '#5e768d';
    ctx.fillText('"sys"  →  inode #0', dirX + 14, dirY + 54);
    ctx.restore();

    drawCard(inoX, inoY, cw, ch, '② Inode表（索引）', '0x20', '#7ee8ff', p.step === 1);
    ctx.save();
    ctx.fillStyle = p.step === 1 ? 'rgba(126, 232, 255, 0.15)' : '#111d29';
    this._roundRect(ctx, inoX + 8, inoY + 25, cw - 16, 17, 4);
    ctx.fill();
    ctx.font = 'bold 10px monospace';
    ctx.fillStyle = p.step === 1 ? '#d8f9ff' : '#95b0ca';
    ctx.textAlign = 'left';
    ctx.fillText('#1: 0x40  size=4B', inoX + 14, inoY + 37);
    ctx.fillStyle = '#5e768d';
    ctx.fillText('#0: 0x30  size=2B', inoX + 14, inoY + 54);
    ctx.restore();

    drawCard(fdX, fdY, cw, ch, '③ FD表（開いた棚）', '208..', '#c89bff', p.step === 2);
    ctx.save();
    ctx.font = 'bold 10px monospace';
    ctx.textAlign = 'left';
    if (p.step >= 2) {
      ctx.fillStyle = '#edd9ff';
      ctx.fillText('fd=0  used=1', fdX + 14, fdY + 37);
      ctx.fillStyle = '#9effdd';
      const curOff = p.step === 3 ? Math.min(3, Math.floor(phaseT * 4)) : 0;
      ctx.fillText(`blk=0x40  off=${curOff}`, fdX + 14, fdY + 54);
    } else {
      ctx.fillStyle = '#627a92';
      ctx.fillText('fd=0  （空き・待機）', fdX + 14, fdY + 44);
    }
    ctx.restore();

    drawCard(blkX, blkY, cw, ch, '④ 実データ領域', '0x40', '#52e3b6', p.step === 3);
    const bytes = ['L', 'O', 'G', '1'];
    const readIdx = p.step === 3 ? Math.min(3, Math.floor(phaseT * 4)) : -1;
    bytes.forEach((chTxt, bi) => {
      const bx = blkX + 10 + bi * 34;
      const by = blkY + 26;
      const lit = p.step === 3 && bi <= readIdx;
      const cur = p.step === 3 && bi === readIdx;
      ctx.save();
      ctx.fillStyle = cur ? 'rgba(82, 227, 182, 0.35)' : lit ? 'rgba(30, 96, 74, 0.65)' : '#111d29';
      this._roundRect(ctx, bx, by, 30, 29, 5);
      ctx.fill();
      ctx.strokeStyle = cur ? '#9effdd' : lit ? '#52e3b6' : '#2f455a';
      ctx.lineWidth = cur ? 1.8 : 1;
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.fillStyle = lit ? '#ffffff' : '#7c96b0';
      ctx.font = 'bold 13px monospace';
      ctx.fillText(chTxt, bx + 15, by + 16);
      ctx.fillStyle = cur ? '#ffd166' : '#5e768e';
      ctx.font = 'bold 7.5px monospace';
      ctx.fillText(`+${bi}`, bx + 15, by + 26);
      ctx.restore();
    });

    if (p.step === 0) {
      this._packet(ctx, [[dirX + 112, dirY + 34], [inoX + 26, inoY + 34]], hopT, '#1', '#ffd166', '#332814');
      this._flashRect(ctx, inoX, inoY, cw, ch, 10, flashT, '#ffd166');
    } else if (p.step === 1) {
      this._packet(
        ctx,
        [[inoX + 76, inoY + 42], [inoX + 76, 84], [fdX + 76, 84], [fdX + 76, fdY + 26]],
        hopT,
        '0x40',
        '#7ee8ff',
        '#112e3b'
      );
      this._flashRect(ctx, fdX, fdY, cw, ch, 10, flashT, '#7ee8ff');
    } else if (p.step === 2) {
      this._packet(ctx, [[fdX + cw - 12, fdY + 36], [blkX + 24, blkY + 36]], hopT, 'fd=0', '#c89bff', '#2c1c42');
      this._flashRect(ctx, blkX, blkY, cw, ch, 10, flashT, '#c89bff');
    } else {
      const targetX = blkX + 25 + readIdx * 34;
      this._packet(ctx, [[blkX + 25, blkY + 40], [targetX, blkY + 40]], 1, bytes[readIdx], '#52e3b6', '#113a2d', true);
    }

    const colors = ['#ffd166', '#7ee8ff', '#c89bff', '#52e3b6'];
    this._caption(ctx, p.msg, this.stepIdx, 4, colors[p.step]);
  }

  // 67: FS_RW_CLOSE — Read/Write/Close + Cold Reboot Persistence (HI-RES 360×168)
  _drawCh6FsRwClose(ctx) {
    const phases = [
      { stage: 0, msg: '① read(fd)連続実行 ▶ block+offset を読込み offset: 0→1→2 進行（"AB"）！' },
      { stage: 1, msg: '② close(fd) ▶ fd.used←0 で解放！直後の read() は 255 エラー("!")で拒否！' },
      { stage: 2, msg: '③ write(fd,"OK") ▶ 不揮発 DISK[0x50] へ直接書戻し＆offset進行（"AB!W"）！' },
      { stage: 3, msg: '④ [PWR] 電源断(RAM全消去)→再起動 ▸ DISK[0x50] から "OK" が蘇る永続化実証！' },
    ];
    const p = phases[this.stepIdx % 4];
    const phaseT = this._phaseT(0.7);
    const moveT = this._easeMove(phaseT, 0.1, 0.56);

    this._chip(ctx, 10, 34, 98, 98, 'FD 0 (RAM)', p.stage === 0 ? 'off: 0→1→2' : p.stage === 1 ? 'used←0 閉鎖!' : p.stage === 2 ? 'tag書込中' : '電源断→全消去', p.stage === 1 ? '#ff7b82' : p.stage === 3 ? '#88abc8' : '#7ee8ff', p.stage !== 3);
    this._wire(ctx, [[108, 83], [136, 83]], p.stage === 0 || p.stage === 2, p.stage === 2 ? '#ffd166' : '#7ee8ff');

    this._chip(ctx, 136, 34, 100, 98, 'DISK 不揮発', p.stage >= 2 ? '0x50: "OK"!' : '0x40: "ABXY"', p.stage >= 2 ? '#52e3b6' : '#ffd166', true);
    this._wire(ctx, [[236, 83], [262, 83]], p.stage >= 2, '#52e3b6');

    this._pill(
      ctx,
      262,
      34,
      90,
      98,
      p.stage === 0
        ? '連続read\n\n"A" → "B"'
        : p.stage === 1
          ? 'close後read\n\n→ 255 "!"'
          : p.stage === 2
            ? 'Pass 1完了\n\n"AB!W"'
            : 'PWR 再起動!\nDisk復元:\n"OK" ✓',
      p.stage >= 2,
      p.stage === 3 ? '#52e3b6' : p.stage === 1 ? '#ff7b82' : '#ffd166'
    );

    if (p.stage === 0) {
      this._packet(ctx, [[186, 83], [59, 83]], moveT, '"AB"', '#7ee8ff', '#102836');
    } else if (p.stage === 1) {
      const bt = phaseT < 0.45 ? this._easeMove(phaseT, 0.08, 0.34) : 1 - this._easeMove(phaseT, 0.45, 0.32);
      this._packet(ctx, [[136, 83], [104, 83]], bt, '255!', '#ff7b82', '#3a1a22');
      this._flashRect(ctx, 10, 34, 98, 98, 6, this._pulseFlash(phaseT, 0.38, 0.25), '#ff7b82');
    } else if (p.stage === 2) {
      this._packet(ctx, [[59, 83], [186, 83]], moveT, '"OK"', '#ffd166', '#332814');
      this._flashRect(ctx, 136, 34, 100, 98, 6, this._pulseFlash(phaseT, 0.56, 0.3), '#52e3b6');
    } else {
      this._packet(ctx, [[186, 83], [306, 83]], moveT, '"OK"復活', '#52e3b6', '#103429');
      this._badge(ctx, 16, 138, 86, 17, 'RAM消去済', '#88abc8', '#14202c');
      this._badge(ctx, 142, 138, 88, 17, 'DISK保持!', '#52e3b6', '#0e2820');
    }
    this._caption(ctx, p.msg, this.stepIdx, 4, p.stage === 3 ? '#52e3b6' : p.stage === 1 ? '#ff7b82' : '#ffd166');
  }

  // 68: ARKSH_CAT — GRAND FINALE: Interactive UNIX Shell `arksh` (HI-RES 360×168)
  _drawCh6ArkshCat(ctx) {
    const phases = [
      { stage: 0, msg: '① arksh(PID 0)起動 ▶ "$ " 表示 → キーボードから "cat log\\n" を読込！' },
      { stage: 1, msg: '② fork()＋wait() ▶ 親arkshが待機(3)する間に 子(PID 1)が Disk[0x80] cat をexec！' },
      { stage: 2, msg: '③ cat(PID 1)実行 ▶ open("log")→read/write→"ARK7\\n"出力→close(1)→exit！' },
      { stage: 3, msg: '④ 親arksh起床 ▶ 次の "$ " を表示！ 全8系統UNIX完全統合 "$ ARK7\\n$ "！' },
    ];
    const p = phases[this.stepIdx % 4];
    const phaseT = this._phaseT(0.7);
    const moveT = this._easeMove(phaseT, 0.1, 0.56);

    this._chip(ctx, 10, 24, 96, 52, 'PID 0: arksh', p.stage === 0 ? 'read "cat log"' : p.stage === 3 ? '起床→"$ "' : 'WAIT_CHILD(3)', '#52e3b6', p.stage === 0 || p.stage === 3);
    this._chip(ctx, 10, 92, 96, 52, 'PID 1: cat', p.stage === 0 ? '待機 (0)' : p.stage === 1 ? 'exec 0x80!' : p.stage === 2 ? 'open/read/cls' : 'EXITED(0)', '#ffd166', p.stage === 1 || p.stage === 2);

    this._wire(ctx, [[106, 50], [132, 70]], p.stage === 0 || p.stage === 3, '#52e3b6');
    this._wire(ctx, [[106, 118], [132, 98]], p.stage === 1 || p.stage === 2, '#ffd166');
    this._chip(ctx, 132, 34, 94, 100, 'ARK-OS', '8系統 SYSCALL', '#7ee8ff', true);
    this._wire(ctx, [[226, 84], [248, 84]], true, '#52e3b6');

    // Crisp mini green CRT terminal on right!
    this._box(ctx, 248, 22, 104, 124, 9, '#071411', '#52e3b6', 1.8, p.stage === 3 ? '#52e3b6' : '');
    ctx.save();
    ctx.textAlign = 'left';
    ctx.fillStyle = '#52e3b6';
    ctx.font = 'bold 8.5px monospace';
    ctx.fillText('● ARK-CRT', 258, 37);
    ctx.strokeStyle = 'rgba(82,227,182,0.28)';
    ctx.beginPath();
    ctx.moveTo(254, 44);
    ctx.lineTo(346, 44);
    ctx.stroke();

    ctx.font = 'bold 10.5px ui-monospace, Menlo, monospace';
    ctx.fillStyle = '#9effdd';
    const curOn = Math.floor(this.time * 2.5) % 2 === 0;
    ctx.fillText('$ cat log', 258, 66);
    if (p.stage === 1) {
      ctx.fillStyle = '#ffd166';
      ctx.fillText('exec 0x80…', 258, 86);
    }
    if (p.stage >= 2) {
      ctx.fillStyle = '#d6fff2';
      ctx.fillText('ARK7', 258, 88);
    }
    if (p.stage === 3) {
      ctx.fillStyle = '#52e3b6';
      ctx.fillText(`$ ${curOn ? '▌' : ' '}`, 258, 108);
      ctx.font = 'bold 9.5px -apple-system, sans-serif';
      ctx.fillStyle = '#ffd166';
      ctx.fillText('WIN UNIX完成!', 258, 130);
    }
    ctx.restore();

    if (p.stage === 0) {
      this._packet(ctx, [[106, 50], [178, 84]], moveT, 'cat log', '#52e3b6', '#103429');
    } else if (p.stage === 1) {
      this._packet(ctx, [[178, 84], [58, 118]], moveT, 'fork/exec', '#ffd166', '#332814');
    } else if (p.stage === 2) {
      this._packet(ctx, [[106, 118], [280, 84]], moveT, '"ARK7"', '#52e3b6', '#103429');
    } else {
      this._packet(ctx, [[178, 84], [58, 50]], moveT, '"$ "', '#52e3b6', '#103429');
    }

    this._caption(ctx, p.msg, this.stepIdx, 4, p.stage === 3 ? '#52e3b6' : p.stage === 1 ? '#ffd166' : '#7ee8ff');
  }

  // EX-1: KEY_ASCII — Physical key switches -> 8-bit ASCII code
  _drawSubKeyAscii(ctx) {
    const keys = [
      { label: 'K_A', ch: 'A', dec: 65, hex: '0x41', bin: '0100 0001', msg: '① キー "A" 押下 ▶ ASCII 65 (0x41), VALID=1 を出力！' },
      { label: 'K_R', ch: 'R', dec: 82, hex: '0x52', bin: '0101 0010', msg: '② キー "R" 押下 ▶ ASCII 82 (0x52), VALID=1 を出力！' },
      { label: 'K_K', ch: 'K', dec: 75, hex: '0x4B', bin: '0100 1011', msg: '③ キー "K" 押下 ▶ ASCII 75 (0x4B), VALID=1 を出力！' },
      { label: 'K_!', ch: '!', dec: 33, hex: '0x21', bin: '0010 0001', msg: '④ キー "!" 押下 ▶ ASCII 33 (0x21), VALID=1 を出力！' },
    ];
    const k = keys[this.stepIdx % 4];
    const phaseT = this._phaseT(0.68);
    const moveT = this._easeMove(phaseT, 0.1, 0.56);

    this._colHeader(ctx, 10, 4, 64, 'IN 入力', '#ffd166', 'rgba(255, 209, 102, 0.10)');
    this._colHeader(ctx, 122, 4, 104, 'モジュール機能', '#9cc4e8', 'rgba(126, 232, 255, 0.10)');
    this._colHeader(ctx, 248, 4, 102, 'OUT 出力 ▸', '#6bf0c6', 'rgba(82, 227, 182, 0.14)');

    keys.forEach((item, idx) => {
      const y = 24 + idx * 32;
      const on = idx === this.stepIdx % 4;
      this._pill(ctx, 10, y, 64, 24, `[ ${item.ch} ]`, on, '#ffd166');
      this._wire(ctx, [[74, y + 12], [122, 84]], on, '#ffd166');
    });

    this._chip(ctx, 122, 38, 104, 92, 'KEY_ASCII', 'キー→ASCII符号化\n8bit文字コード', '#ffd166', true);
    this._wire(ctx, [[226, 72], [248, 72]], true, '#52e3b6');
    this._wire(ctx, [[226, 112], [248, 112]], true, '#7ee8ff');

    this._box(ctx, 248, 34, 102, 58, 8, '#0b1820', '#52e3b6', 1.7);
    ctx.save();
    ctx.fillStyle = '#52e3b6';
    this._roundRect(ctx, 250.5, 38, 3.2, 50, 1.6);
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#52e3b6';
    ctx.font = 'bold 11px ui-monospace, Menlo, monospace';
    ctx.fillText(`CODE=${k.dec}`, 301, 55);
    ctx.fillStyle = '#bfe9ff';
    ctx.font = 'bold 9px ui-monospace, Menlo, monospace';
    ctx.fillText(`${k.hex} (${k.bin})`, 301, 76, 90);
    ctx.restore();

    this._outPill(ctx, 248, 100, 102, 28, 'VALID = 1', true, '#7ee8ff');

    const activeY = 36 + (this.stepIdx % 4) * 32;
    this._packet(ctx, [[74, activeY], [122, 84]], moveT, k.ch, '#ffd166', '#2e220c');
    this._packet(ctx, [[226, 72], [248, 72]], moveT, String(k.dec), '#52e3b6', '#0d2d22');
    this._caption(ctx, k.msg, this.stepIdx, 4, '#ffd166');
  }

  // EX-2: FONT_ROM — Character + Row -> 4x4 Dot Matrix scanline
  _drawSubFontRom(ctx) {
    const glyphs = [
      { ch: 'A', cBits: '01', rows: [6, 9, 15, 9] },
      { ch: 'R', cBits: '10', rows: [14, 9, 14, 9] },
      { ch: 'K', cBits: '11', rows: [9, 12, 12, 9] },
    ];
    const gIdx = Math.floor(this.stepIdx / 4) % glyphs.length;
    const row = this.stepIdx % 4;
    const g = glyphs[gIdx];
    const pix = g.rows[row];
    const bin4 = pix.toString(2).padStart(4, '0');

    this._colHeader(ctx, 8, 4, 82, 'IN 入力', '#ffd166', 'rgba(255, 209, 102, 0.10)');
    this._colHeader(ctx, 120, 4, 104, 'モジュール機能', '#9cc4e8', 'rgba(126, 232, 255, 0.10)');
    this._colHeader(ctx, 248, 4, 104, 'OUT 出力 ▸', '#6bf0c6', 'rgba(82, 227, 182, 0.14)');

    this._pill(ctx, 8, 42, 82, 32, `文字 C=${g.cBits}\n("${g.ch}")`, true, '#ffd166');
    this._pill(ctx, 8, 92, 82, 32, `行 ROW = ${row}`, true, '#6ec3ff');
    this._wire(ctx, [[90, 58], [120, 70]], true, '#ffd166');
    this._wire(ctx, [[90, 108], [120, 96]], true, '#6ec3ff');

    this._chip(ctx, 120, 36, 104, 94, 'FONT_ROM', '文字＋行番号 →\n4bit画素パターン', '#52e3b6', true);
    this._wire(ctx, [[224, 83], [248, 83]], true, '#52e3b6');

    // 4x4 live dot matrix preview on right
    this._box(ctx, 248, 24, 104, 120, 8, '#071411', '#52e3b6', 1.7);
    const gx = 264;
    const gy = 34;
    const cell = 19;
    for (let r = 0; r < 4; r += 1) {
      const val = g.rows[r];
      const isScan = r === row;
      if (isScan) {
        ctx.save();
        ctx.fillStyle = 'rgba(126, 232, 255, 0.16)';
        ctx.fillRect(gx - 4, gy + r * cell - 2, cell * 4 + 8, cell);
        ctx.restore();
      }
      for (let c = 0; c < 4; c += 1) {
        const bit = (val >> (3 - c)) & 1;
        ctx.save();
        ctx.fillStyle = bit ? (isScan ? '#9effdd' : '#3eb890') : 'rgba(255,255,255,0.07)';
        ctx.fillRect(gx + c * cell, gy + r * cell, 13, 13);
        ctx.restore();
      }
    }
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#9effdd';
    ctx.font = 'bold 9.5px ui-monospace, Menlo, monospace';
    ctx.fillText(`PIX = ${bin4} (${pix})`, 300, 132);
    ctx.restore();

    this._caption(ctx, `文字 "${g.ch}"(${g.cBits}) の ${row}行目を走査 ▶ 出力 PIX[3:0] = ${bin4}`, this.stepIdx % 12, 12, '#52e3b6');
  }

  // EX-3: CRT_CORE — Behavioral IN (DATA/WE/CLK) -> Internal VRAM+Cursor -> OUT (Dot Matrix PIX)
  _drawSubCrtCore(ctx) {
    const glyphs = {
      A: [6, 9, 15, 9],
      R: [14, 9, 14, 9],
      K: [9, 12, 12, 9],
    };
    const steps = [
      { data: 'DATA="A"(65)', we: 1, clk: 'rise', written: ['A'], state: 'CUR: 0→1', rule: 'WE=1 → VRAM書込', msg: '① WE=1, DATA="A", CLK↑ ▶ 内部VRAM[0]に "A" を保存しカーソル+1！' },
      { data: 'DATA="R"(82)', we: 1, clk: 'rise', written: ['A', 'R'], state: 'CUR: 1→2', rule: 'WE=1 → VRAM書込', msg: '② WE=1, DATA="R", CLK↑ ▶ 内部VRAM[1]に "R" を保存しカーソル+1！' },
      { data: 'DATA="K"(75)', we: 1, clk: 'rise', written: ['A', 'R', 'K'], state: 'CUR: 2→3', rule: 'WE=1 → VRAM書込', msg: '③ WE=1, DATA="K", CLK↑ ▶ 内部VRAM[2]に "K" を保存しカーソル+1！' },
      { data: 'COL/ROW 走査', we: 0, clk: 'scan', written: ['A', 'R', 'K'], state: 'VRAM: "ARK"', rule: 'WE=0 → 画素出力', msg: '④ WE=0 ▶ 指定した列・行の4×4画素を出力 PIX として画面に描画！' },
    ];
    const s = steps[this.stepIdx % 4];
    const phaseT = this._phaseT(0.68);
    const moveT = this._easeMove(phaseT, 0.08, 0.54);

    this._colHeader(ctx, 5, 4, 84, 'IN 入力', '#ffd166', 'rgba(255, 209, 102, 0.10)');
    this._colHeader(
      ctx,
      112,
      4,
      104,
      s.we ? '⚡ CLK 0→1 で書込' : '走査読出モード',
      s.we ? '#e3c4ff' : '#7ee8ff',
      s.we ? 'rgba(200, 155, 255, 0.20)' : 'rgba(126, 232, 255, 0.12)'
    );
    this._colHeader(ctx, 240, 4, 115, 'OUT 出力 (画面) ▸', '#6bf0c6', 'rgba(82, 227, 182, 0.14)');

    // Left inputs
    this._pill(ctx, 5, 28, 84, 30, s.data, true, '#ffd166');
    this._pill(ctx, 5, 66, 84, 30, s.we ? 'WE = 1 (書込)' : 'WE = 0 (走査)', s.we === 1, '#6ec3ff');
    this._pill(ctx, 5, 104, 84, 30, s.we ? 'CLK 0→1' : 'CLK = 0', s.we === 1, '#c89bff');
    this._wire(ctx, [[89, 43], [112, 56]], true, '#ffd166');
    this._wire(ctx, [[89, 81], [112, 81]], s.we === 1, '#6ec3ff');
    this._wire(ctx, [[89, 119], [112, 106]], s.we === 1, '#c89bff');

    // Center CRT_CORE module box
    this._chip(ctx, 112, 26, 104, 110, 'CRT_CORE', `${s.rule}\n内部 ${s.state}`, '#7ee8ff', true);
    this._wire(ctx, [[216, 81], [240, 81]], true, '#52e3b6');

    // Right live 3-character dot-matrix CRT screen output
    this._box(ctx, 240, 26, 115, 110, 8, '#071411', '#52e3b6', 1.7, this.stepIdx % 4 === 3 ? '#52e3b6' : '');
    ctx.save();
    ctx.fillStyle = '#52e3b6';
    ctx.font = 'bold 8.5px ui-monospace, Menlo, monospace';
    ctx.fillText('● PIX 出力画面', 249, 42);
    ctx.restore();

    for (let idx = 0; idx < 3; idx += 1) {
      const ch = s.written[idx];
      const rows = ch ? glyphs[ch] : [0, 0, 0, 0];
      const ox = 249 + idx * 33;
      const oy = 56;
      for (let r = 0; r < 4; r += 1) {
        for (let c = 0; c < 4; c += 1) {
          const on = (rows[r] >> (3 - c)) & 1;
          ctx.save();
          ctx.fillStyle = on ? '#8fffe0' : 'rgba(255,255,255,0.06)';
          ctx.fillRect(ox + c * 6.3, oy + r * 6.3, 4.6, 4.6);
          ctx.restore();
        }
      }
    }
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#9effdd';
    ctx.font = 'bold 9px ui-monospace, Menlo, monospace';
    ctx.fillText(`表示: "${s.written.join('')}"`, 297, 124);
    ctx.restore();

    if (s.we) {
      this._packet(ctx, [[96, 47], [108, 54]], moveT, s.written[s.written.length - 1], '#ffd166', '#2e220c', false, true);
    } else {
      this._packet(ctx, [[223, 81], [234, 81]], moveT, 'PIX', '#52e3b6', '#0d2d22', false, true);
    }

    this._caption(ctx, s.msg, this.stepIdx, 4, this.stepIdx % 4 === 3 ? '#52e3b6' : '#7ee8ff');
  }

  // 69: LEX_TOKEN — Skip whitespace & ASCII digits -> binary integer
  _drawCh7LexToken(ctx) {
    const steps = [
      { tok: '"  "', acc: 0, msg: '① 空白(32)を ADDI 224 で判定してスキップ！' },
      { tok: '"6"(54)', acc: 6, msg: '② "6" - 48 = 6 ▶ acc = 0×10 + 6 = 6' },
      { tok: '"5"(53)', acc: 65, msg: '③ "5" - 48 = 5 ▶ acc = 6×10 + 5 = 65！' },
      { tok: '65→"A"', acc: 65, msg: '④ 数値 65 を CRT[0xF0] へ出力 ▶ "A" 点灯！' },
    ];
    const s = steps[this.stepIdx % 4];
    const moveT = this._easeMove(this._phaseT(0.68), 0.1, 0.56);
    this._pill(ctx, 12, 46, 86, 36, s.tok, true, '#ffd166');
    this._wire(ctx, [[98, 64], [132, 64]], true, '#ffd166');
    this._chip(ctx, 132, 34, 96, 62, 'LEX_TOKEN', 'atoi (×10+d)', '#7ee8ff', true);
    this._wire(ctx, [[228, 64], [258, 64]], true, '#52e3b6');
    this._pill(ctx, 258, 46, 88, 36, `R0 = ${s.acc}`, this.stepIdx % 4 >= 2, '#52e3b6');
    this._packet(ctx, [[98, 64], [132, 64]], moveT, s.tok.slice(0, 4), '#ffd166', '#2e220c');
    this._packet(ctx, [[228, 64], [258, 64]], moveT, String(s.acc), '#52e3b6', '#0d2d22');
    this._caption(ctx, s.msg, this.stepIdx, 4, '#7ee8ff');
  }

  // 70: ASM_SELF — Self-Hosting Assembler (Text -> RAM[0x80] -> CALL 64)
  _drawCh7AsmSelf(ctx) {
    const steps = [
      { src: 'L 65;', bytes: '[65, 04]', msg: '① "L 65;" ▶ 機械語 [65, 0x04] (LDI R1, 65) を RAM[0x80]へ生成！' },
      { src: 'P;', bytes: '[F0, 51]', msg: '② "P;" ▶ 機械語 [240, 0x51] (STOR R1,[240]) を生成！' },
      { src: 'H;', bytes: '[00, 90]', msg: '③ "H;" ▶ 機械語 [0, 0x90] (RET) を生成！' },
      { src: 'CALL 64', bytes: 'EXEC!', msg: '④ CALL 64 で生成バイト列を実機実行 ▶ CRTに "A" 点灯！' },
    ];
    const s = steps[this.stepIdx % 4];
    const moveT = this._easeMove(this._phaseT(0.68), 0.1, 0.56);
    this._pill(ctx, 10, 46, 80, 36, s.src, true, '#ffd166');
    this._wire(ctx, [[90, 64], [122, 64]], true, '#ffd166');
    this._chip(ctx, 122, 34, 104, 62, 'ASM_SELF', 'RAM[0x80]生成', '#ffd166', true);
    this._wire(ctx, [[226, 64], [252, 64]], true, '#52e3b6');
    this._chip(ctx, 252, 34, 96, 62, this.stepIdx % 4 === 3 ? 'CRT: "A"' : 'RAM[0x80]', s.bytes, '#52e3b6', this.stepIdx % 4 === 3);
    this._packet(ctx, [[90, 64], [122, 64]], moveT, s.src, '#ffd166', '#2e220c');
    this._packet(ctx, [[226, 64], [252, 64]], moveT, s.bytes, '#52e3b6', '#0d2d22');
    this._caption(ctx, s.msg, this.stepIdx, 4, '#ffd166');
  }

  // 71: EXPR_CALC — Hardware Stack RPN Evaluator
  _drawCh7ExprCalc(ctx) {
    const steps = [
      { tok: '8, 9', stack: '[ 8, 9 ]', msg: '① 数字 8・9 をハードウェアスタック(SP)へ PUSH！' },
      { tok: '*', stack: '[ 72 ]', msg: '② "*" で 2個 POP → 8×9=72 を再び PUSH！' },
      { tok: '3, +', stack: '[ 75 ]', msg: '③ 3 を PUSH → "+" で 72+3=75 を PUSH！' },
      { tok: 'POP→CRT', stack: '"K"(75)', msg: '④ 終端で POP R0 → CRT[0xF0] に "K" (75) 点灯！' },
    ];
    const s = steps[this.stepIdx % 4];
    const moveT = this._easeMove(this._phaseT(0.68), 0.1, 0.56);
    this._pill(ctx, 12, 46, 82, 36, s.tok, true, '#7ee8ff');
    this._wire(ctx, [[94, 64], [130, 64]], true, '#7ee8ff');
    this._chip(ctx, 130, 32, 98, 66, 'STACK (SP)', s.stack, '#52e3b6', true);
    this._wire(ctx, [[228, 64], [258, 64]], true, '#52e3b6');
    this._pill(ctx, 258, 46, 88, 36, this.stepIdx % 4 === 3 ? 'CRT: "K"' : 'CALC...', this.stepIdx % 4 === 3, '#52e3b6');
    this._packet(ctx, [[94, 64], [130, 64]], moveT, s.tok, '#7ee8ff', '#102636');
    this._caption(ctx, s.msg, this.stepIdx, 4, '#52e3b6');
  }

  // 72: MINI_C_VAR — Mini-C Symbol Table & Code Generation
  _drawCh7MiniCVar(ctx) {
    const steps = [
      { code: 'a=65;', asm: 'LDI/STOR [D8]', msg: '① "a=65;" ▶ 変数a=0xD8 へ LDI 65 + STOR 生成！' },
      { code: 'b=a+1;', asm: 'LOAD+ADDI 1', msg: '② "b=a+1;" ▶ LOAD[D8]+ADDI 1+STOR[D9] 生成！' },
      { code: 'p(b);', asm: 'STOR R1,[F0]', msg: '③ "p(b);" ▶ LOAD R1,[D9]+STOR R1,[240] 生成！' },
      { code: 'CALL 80', asm: 'CRT: "B"', msg: '④ CALL 80 でコンパイル結果を実行 ▶ "B"(66) 点灯！' },
    ];
    const s = steps[this.stepIdx % 4];
    const moveT = this._easeMove(this._phaseT(0.68), 0.1, 0.56);
    this._pill(ctx, 10, 46, 84, 36, s.code, true, '#9bb5ff');
    this._wire(ctx, [[94, 64], [126, 64]], true, '#9bb5ff');
    this._chip(ctx, 126, 32, 102, 66, 'MINI_C_VAR', 'Sym: a→0xD8', '#9bb5ff', true);
    this._wire(ctx, [[228, 64], [252, 64]], true, '#52e3b6');
    this._chip(ctx, 252, 32, 98, 66, 'RAM[0xA0]', s.asm, '#52e3b6', this.stepIdx % 4 === 3);
    this._packet(ctx, [[94, 64], [126, 64]], moveT, s.code, '#9bb5ff', '#181c36');
    this._caption(ctx, s.msg, this.stepIdx, 4, '#9bb5ff');
  }

  // 73: MINI_C_LOOP — While Loop & JNZ Back-Branch Codegen
  _drawCh7MiniCLoop(ctx) {
    const steps = [
      { code: 'w(n){', st: 'PUSH PC93', msg: '① "w(n){" ▶ 現在の生成PC(93)をスタックへ退避！' },
      { code: 'p(65);n-;', st: 'CRT + ADDI-1', msg: '② 本体 "p(65);n-;" の機械語を RAM[0xB8..] へ生成！' },
      { code: '}', st: 'JNZ R0, 93', msg: '③ "}" ▶ POP した先頭PCへ戻る JNZ(HI=48) を自動生成！' },
      { code: 'CALL 92', st: 'CRT: "AAA"', msg: '④ CALL 92 で実機実行 ▶ ループが3回回り "AAA" 点灯！' },
    ];
    const s = steps[this.stepIdx % 4];
    const moveT = this._easeMove(this._phaseT(0.68), 0.1, 0.56);
    this._pill(ctx, 10, 46, 88, 36, s.code, true, '#ff8cb0');
    this._wire(ctx, [[98, 64], [128, 64]], true, '#ff8cb0');
    this._chip(ctx, 128, 32, 100, 66, 'MINI_C_LOOP', s.st, '#ff8cb0', true);
    this._wire(ctx, [[228, 64], [254, 64]], true, '#52e3b6');
    this._pill(ctx, 254, 46, 94, 36, this.stepIdx % 4 === 3 ? '"AAA"' : 'PC 92..', this.stepIdx % 4 === 3, '#52e3b6');
    this._packet(ctx, [[98, 64], [128, 64]], moveT, s.code, '#ff8cb0', '#331424');
    this._caption(ctx, s.msg, this.stepIdx, 4, '#ff8cb0');
  }

  // 74: ARK_CC_LS — Grand Finale: arksh + cc compiles `ls` from Disk -> executes `ls`!
  _drawCh7ArkCcLs(ctx) {
    const steps = [
      { stage: 0, msg: '① arksh "$ " ▶ KBから "ls" を受信 → DISK[0x70]のミニCソースを読込！' },
      { stage: 1, msg: '② オンボード cc ▶ ミニCソースを実機16bit機械語へ翻訳(RAM[0xB0]=PC88)！' },
      { stage: 2, msg: '③ CALL 88 実行 ▶ 生成された ls が Diskディレクトリ(0x00/0x04)を走査！' },
      { stage: 3, msg: '④ "$ log sos\\n$ " 点灯！ 自作Cコンパイラが生んだ本物の ls 稼働！！' },
    ];
    const s = steps[this.stepIdx % 4];
    const moveT = this._easeMove(this._phaseT(0.68), 0.1, 0.56);

    this._chip(ctx, 10, 26, 90, 48, 'DISK[0x70]', 'ls.c ソース', '#ffd166', s.stage === 0);
    this._chip(ctx, 10, 86, 90, 48, 'DISK[0x00]', 'log / sos', '#7ee8ff', s.stage === 2);
    this._wire(ctx, [[100, 50], [128, 72]], s.stage <= 1, '#ffd166');
    this._wire(ctx, [[100, 110], [128, 94]], s.stage >= 2, '#7ee8ff');

    this._chip(ctx, 128, 34, 96, 96, 'cc → ls', s.stage <= 1 ? 'コンパイル中' : 'PC 88 実行!', '#52e3b6', true);
    this._wire(ctx, [[224, 82], [248, 82]], true, '#52e3b6');

    this._box(ctx, 248, 26, 104, 112, 8, '#071411', '#52e3b6', 1.8, s.stage === 3 ? '#52e3b6' : '');
    ctx.save();
    ctx.textAlign = 'left';
    ctx.fillStyle = '#52e3b6';
    ctx.font = 'bold 8.5px monospace';
    ctx.fillText('● ARK-OS cc', 258, 42);
    ctx.font = 'bold 10.5px ui-monospace, Menlo, monospace';
    ctx.fillStyle = '#9effdd';
    ctx.fillText('$ ls', 258, 66);
    if (s.stage === 1) {
      ctx.fillStyle = '#ffd166';
      ctx.fillText('cc -> PC88', 258, 86);
    }
    if (s.stage >= 2) {
      ctx.fillStyle = '#d6fff2';
      ctx.fillText('log sos', 258, 88);
    }
    if (s.stage === 3) {
      ctx.fillStyle = '#52e3b6';
      ctx.fillText('$ ▌', 258, 108);
      ctx.fillStyle = '#ffd166';
      ctx.font = 'bold 9.5px -apple-system, sans-serif';
      ctx.fillText('全7章完結!', 258, 128);
    }
    ctx.restore();

    if (s.stage <= 1) {
      this._packet(ctx, [[100, 50], [176, 82]], moveT, 'ls.c', '#ffd166', '#2e220c');
    } else {
      this._packet(ctx, [[176, 82], [280, 82]], moveT, 'log sos', '#52e3b6', '#0d2d22');
    }
    this._caption(ctx, s.msg, this.stepIdx, 4, s.stage === 3 ? '#52e3b6' : '#ffd166');
  }
}

/**
 * Multi-canvas coordinator for the Module Encyclopedia modal:
 * Drives all visible `<canvas data-anim="...">` elements inside a scroll container
 * using a SINGLE shared requestAnimationFrame loop for zero mobile battery/GPU waste.
 */
export class StoryDiagramGroup {
  constructor() {
    this.items = [];
    this._raf = null;
    this._lastTs = 0;
  }

  mountAll(containerEl) {
    this.unmountAll();
    if (!containerEl) return;
    const canvases = containerEl.querySelectorAll('canvas[data-anim]');
    canvases.forEach((canvas) => {
      const kind = canvas.dataset.anim;
      if (!kind) return;
      const player = new StoryDiagramPlayer();
      player.canvas = canvas;
      player.ctx = canvas.getContext('2d');
      player.kind = kind;
      const reduced = prefersReducedMotion();
      player.paused = reduced;
      player.autoAdvance = !reduced;
      player._deck = buildDiagramDeckDom(player, canvas);
      player._onClick = (e) => {
        e.stopPropagation();
        player.stepBy(1, { lockPage: true });
      };
      canvas.addEventListener('click', player._onClick);
      player._render();
      player._syncDeckProgress();
      this.items.push(player);
    });

    if (this.items.length === 0) return;
    this._lastTs = performance.now();
    const loop = (now) => {
      const dt = Math.min(0.05, Math.max(0, (now - this._lastTs) / 1000));
      this._lastTs = now;
      const vh = window.innerHeight || 844;
      for (const p of this.items) {
        if (!p.canvas) continue;
        const r = p.canvas.getBoundingClientRect();
        // Only tick & repaint canvases currently visible on screen
        if (r.width > 0 && r.bottom >= -40 && r.top <= vh + 40) {
          p._advanceTick(dt);
          p._render();
          p._syncDeckProgress();
        }
      }
      this._raf = requestAnimationFrame(loop);
    };
    this._raf = requestAnimationFrame(loop);
  }

  unmountAll() {
    if (this._raf) {
      cancelAnimationFrame(this._raf);
      this._raf = null;
    }
    for (const p of this.items) {
      if (p.canvas && p._onClick) {
        p.canvas.removeEventListener('click', p._onClick);
      }
      destroyDiagramDeckDom(p._deck);
      p._deck = null;
      p._captionMeta = null;
      p.canvas = null;
      p.ctx = null;
    }
    this.items = [];
  }
}
