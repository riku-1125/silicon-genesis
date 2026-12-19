/**
 * SILICON GENESIS — 4-Mode Free Lab Instrument Toolbar
 *
 * Compact dark slate/brass strip with:
 *   Row 1 (.lab-mode-tabs): circuit / ark4 / ark8 / arkos mode switcher
 *   Row 2 (.lab-tool-strip): horizontally scrollable mode-specific tools
 */

import { svgIcon } from './icons.js?v=63';

const LAB_MODES = [
  { id: 'circuit', label: '回路', icon: 'cpu', unlockKey: null, lockHint: '' },
  { id: 'ark4', label: 'ARK-4', icon: 'code', unlockKey: 'ark4', lockHint: 'ARK-4（第2章解放で使用可能）' },
  { id: 'ark8', label: 'ARK-8', icon: 'layers', unlockKey: 'ark8', lockHint: 'ARK-8（第3章解放で使用可能）' },
  { id: 'arkos', label: 'OS・UNIX', icon: 'terminal', unlockKey: 'arkos', lockHint: 'OS・UNIX（第4章解放で使用可能）' },
];

const VALID_MODE_IDS = new Set(LAB_MODES.map((m) => m.id));

function esc(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function normalizeUnlocks(unlocks) {
  const src = unlocks && typeof unlocks === 'object' ? unlocks : {};
  return {
    ark4: Boolean(src.ark4),
    ark8: Boolean(src.ark8),
    arkos: Boolean(src.arkos),
    arksh: Boolean(src.arksh),
  };
}

function formatAutoClkLabel(hz) {
  const n = Number(hz);
  if (!Number.isFinite(n) || n <= 0) return '自動CLK: OFF';
  return `自動CLK: ${n}Hz`;
}

export class LabToolbar {
  /**
   * @param {HTMLElement} hostEl
   * @param {object} [callbacks]
   * @param {(mode: string) => void} [callbacks.onSelectMode]
   * @param {() => void} [callbacks.onOpenPins]
   * @param {() => void} [callbacks.onToggleAutoClk]
   * @param {() => void} [callbacks.onOpenTruthTable]
   * @param {() => void} [callbacks.onExportVerilog]
   * @param {() => void} [callbacks.onOpenPresets]
   * @param {() => void} [callbacks.onOpenSlots]
   * @param {() => void} [callbacks.onToggleArksh]
   */
  constructor(hostEl, callbacks = {}) {
    this.hostEl = hostEl || null;
    this.callbacks = callbacks && typeof callbacks === 'object' ? callbacks : {};
    this._visible = false;
    this._state = {
      mode: 'circuit',
      unlocks: { ark4: false, ark8: false, arkos: false, arksh: false },
      autoClkHz: 0,
      slotCount: 0,
      arkshOpen: false,
      pinLabel: '',
    };

    this._onClick = (event) => {
      const target = event?.target;
      const btn = target && typeof target.closest === 'function'
        ? target.closest('button[data-lab-mode], button[data-lab-action]')
        : null;
      if (!btn || btn.disabled) return;

      const mode = btn.dataset?.labMode;
      if (mode) {
        if (VALID_MODE_IDS.has(mode) && mode !== this._state.mode) {
          this.callbacks.onSelectMode?.(mode);
        }
        return;
      }

      const action = btn.dataset?.labAction;
      switch (action) {
        case 'pins':
          this.callbacks.onOpenPins?.();
          break;
        case 'autoClk':
          this.callbacks.onToggleAutoClk?.();
          break;
        case 'truthTable':
          this.callbacks.onOpenTruthTable?.();
          break;
        case 'verilog':
          this.callbacks.onExportVerilog?.();
          break;
        case 'presets':
          this.callbacks.onOpenPresets?.();
          break;
        case 'slots':
          this.callbacks.onOpenSlots?.();
          break;
        case 'arksh':
          if (this._state.unlocks.arksh) {
            this.callbacks.onToggleArksh?.();
          }
          break;
        default:
          break;
      }
    };

    if (this.hostEl && typeof this.hostEl.addEventListener === 'function') {
      this.hostEl.addEventListener('click', this._onClick);
    }
  }

  show() {
    this._visible = true;
    if (!this.hostEl) return;
    this.hostEl.classList?.remove('hidden');
    this.hostEl.setAttribute?.('aria-hidden', 'false');
  }

  hide() {
    this._visible = false;
    if (!this.hostEl) return;
    this.hostEl.classList?.add('hidden');
    this.hostEl.setAttribute?.('aria-hidden', 'true');
  }

  /**
   * Render the 4-mode lab bar and active tool strip.
   * @param {object} [state]
   */
  render(state = {}) {
    const src = state && typeof state === 'object' ? state : {};
    const mode = VALID_MODE_IDS.has(src.mode) ? src.mode : 'circuit';
    const unlocks = normalizeUnlocks(src.unlocks);
    const autoClkHz = Number.isFinite(Number(src.autoClkHz)) && Number(src.autoClkHz) > 0
      ? Number(src.autoClkHz)
      : 0;
    const slotCount = Number.isFinite(Number(src.slotCount)) && Number(src.slotCount) > 0
      ? Math.floor(Number(src.slotCount))
      : 0;
    const arkshOpen = Boolean(src.arkshOpen);
    const pinLabel = typeof src.pinLabel === 'string' ? src.pinLabel.trim() : '';

    this._state = { mode, unlocks, autoClkHz, slotCount, arkshOpen, pinLabel };
    if (!this.hostEl) return;

    const prevStrip = typeof this.hostEl.querySelector === 'function'
      ? this.hostEl.querySelector('.lab-tool-strip')
      : null;
    const prevScrollLeft = prevStrip ? prevStrip.scrollLeft : 0;

    const modeTabsHtml = LAB_MODES.map((item) => {
      const unlocked = item.unlockKey === null || unlocks[item.unlockKey];
      const active = item.id === mode;
      const cls = ['lab-mode-tab'];
      if (active) cls.push('is-active');
      if (!unlocked) cls.push('is-locked');
      const title = unlocked ? `${item.label}モード` : item.lockHint;
      const lockIcon = unlocked ? '' : svgIcon('lock', 'xs');
      return `<button type="button" role="tab" class="${cls.join(' ')}" data-lab-mode="${esc(item.id)}" aria-selected="${active ? 'true' : 'false'}"${unlocked ? '' : ' disabled aria-disabled="true"'} title="${esc(title)}">${svgIcon(item.icon, 'xs')}<span>${esc(item.label)}</span>${lockIcon}</button>`;
    }).join('');

    const toolsHtml = this._buildToolsHtml();

    this.hostEl.innerHTML = `<div class="lab-bar" role="region" aria-label="自由実験室ツールバー"><div class="lab-mode-tabs" role="tablist" aria-label="実験モード切替">${modeTabsHtml}</div><div class="lab-tool-strip" role="toolbar" aria-label="実験ツール">${toolsHtml}</div></div>`;

    if (prevScrollLeft > 0 && typeof this.hostEl.querySelector === 'function') {
      const nextStrip = this.hostEl.querySelector('.lab-tool-strip');
      if (nextStrip) nextStrip.scrollLeft = prevScrollLeft;
    }
  }

  _buildToolsHtml() {
    const { mode, unlocks, autoClkHz, slotCount, arkshOpen, pinLabel } = this._state;
    const parts = [];

    if (mode === 'circuit') {
      const pinText = pinLabel ? `ピン構成 · ${pinLabel}` : 'ピン構成';
      const pinTitle = pinLabel ? `ピン構成を変更（現在: ${pinLabel}）` : 'ピン構成を変更';
      parts.push(this._toolBtn('pins', 'sliders', pinText, { title: pinTitle }));

      const clkOn = autoClkHz > 0;
      parts.push(this._toolBtn('autoClk', 'clock', formatAutoClkLabel(autoClkHz), {
        isOn: clkOn,
        pressed: clkOn,
        title: '自動クロック切替（OFF / 1Hz / 4Hz）',
      }));

      parts.push(this._toolBtn('truthTable', 'list', '真理値表', {
        title: '真理値表または現在のバス状態を表示',
      }));

      parts.push(this._toolBtn('verilog', 'save', 'Verilog', {
        title: 'Verilog HDL形式でエクスポート',
      }));
    } else if (mode === 'arkos') {
      const arkshUnlocked = unlocks.arksh;
      const arkshActive = arkshUnlocked && arkshOpen;
      parts.push(this._toolBtn('arksh', 'shell', 'arksh端末', {
        isOn: arkshActive,
        pressed: arkshActive,
        locked: !arkshUnlocked,
        title: arkshUnlocked
          ? 'arksh対話シェル端末を開閉'
          : 'arksh端末（第6章解放で使用可能）',
      }));
    }

    parts.push(this._toolBtn('presets', 'bookOpen', 'プリセット', {
      title: '実験プリセットを読み込む',
    }));

    parts.push(this._toolBtn('slots', 'folder', `保存 (${slotCount})`, {
      title: '名前付き実験スロットの管理',
    }));

    return parts.join('');
  }

  _toolBtn(action, icon, label, opts = {}) {
    const cls = ['lab-tool-btn'];
    if (opts.isOn) cls.push('is-on');
    if (opts.locked) cls.push('is-locked');
    const attrs = [
      'type="button"',
      `class="${cls.join(' ')}"`,
      `data-lab-action="${esc(action)}"`,
    ];
    if (typeof opts.pressed === 'boolean') {
      attrs.push(`aria-pressed="${opts.pressed ? 'true' : 'false'}"`);
    }
    if (opts.locked) {
      attrs.push('disabled');
      attrs.push('aria-disabled="true"');
    }
    if (opts.title) {
      attrs.push(`title="${esc(opts.title)}"`);
    }
    const lockIcon = opts.locked ? svgIcon('lock', 'xs') : '';
    return `<button ${attrs.join(' ')}>${svgIcon(icon, 'xs')}<span>${esc(label)}</span>${lockIcon}</button>`;
  }
}
