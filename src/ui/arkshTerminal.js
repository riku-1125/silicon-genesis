/**
 * SILICON GENESIS — Real-Hardware `arksh` CRT Shell Drawer
 *
 * Zero JS-emulated filesystem or fake shell utilities: every command executes
 * directly on the real `ARK8_OS_HW` motherboard (6,294 NAND / 19,446 Board
 * MOSFETs) via `callbacks.onExecHw(kind, arg)`:
 *   - `cat log` / `cat sos`   -> Stage 68 real `arksh` + `cat` binary
 *   - `cat tag`               -> Stage 67 real `DISK[0x50]` reader
 *   - `write <2 ASCII chars>` -> Stage 67 real `DISK[0x50]` writer
 *   - `reboot`                -> Stage 67/68 real cold boot (RAM wiped, DISK kept)
 */

import { svgIcon } from './icons.js?v=59';

const QUICK_COMMANDS = ['cat log', 'cat sos', 'write OK', 'write HI', 'reboot', 'cat tag'];
const VALID_CAT_TARGETS = new Set(['log', 'sos', 'tag']);
const MAX_LINES = 200;
const MAX_HISTORY = 64;
const HW_SPEC_LABEL = '6,294 NAND / 19,446 Board MOSFETs';

function esc(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function unquote(text) {
  const s = String(text ?? '');
  if (s.length >= 2) {
    const first = s[0];
    const last = s[s.length - 1];
    if ((first === '"' && last === '"') || (first === "'" && last === "'")) {
      return s.slice(1, -1);
    }
  }
  return s;
}

function normalizeTagState(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return {};
  }
  if (typeof input.tag === 'string' && input.tag.length > 0) {
    return { tag: input.tag.slice(0, 2) };
  }
  return {};
}

function formatPc(pc) {
  const n = Number(pc);
  if (!Number.isFinite(n)) return '?';
  return `0x${Math.max(0, Math.floor(n)).toString(16).toUpperCase().padStart(2, '0')}`;
}

function formatCrtLines(crt) {
  const raw = String(crt ?? '').replace(/\r\n/g, '\n');
  if (!raw) return ['(empty CRT)'];
  const trimmed = raw.endsWith('\n') ? raw.slice(0, -1) : raw;
  return trimmed === '' ? ['(empty CRT)'] : trimmed.split('\n');
}

function formatTelemetry(prefix, stageLabel, res) {
  const parts = [`[${prefix}] ${stageLabel}`];
  if (Number.isFinite(Number(res?.cycles))) parts.push(`cycles=${Number(res.cycles)}`);
  if (res?.pc !== undefined) parts.push(`pc=${formatPc(res.pc)}`);
  if (typeof res?.halted === 'boolean') parts.push(`halt=${res.halted ? '1' : '0'}`);
  parts.push(HW_SPEC_LABEL);
  const base = parts.join(' | ');
  return res?.detail ? `${base} (${String(res.detail)})` : base;
}

export class ArkshTerminal {
  /**
   * @param {HTMLElement} hostEl
   * @param {object} [callbacks]
   * @param {(kind: 'cat'|'write'|'reboot', arg: string) => Promise<object>|object} [callbacks.onExecHw]
   * @param {() => string|{tag?: string}|null} [callbacks.getTagStatus]
   * @param {(state: {tag?: string}) => void} [callbacks.onFsChange]
   * @param {() => void} [callbacks.onRunRealBinary]
   * @param {() => void} [callbacks.onClose]
   */
  constructor(hostEl, callbacks = {}) {
    this.hostEl = hostEl || null;
    this.callbacks = callbacks && typeof callbacks === 'object' ? callbacks : {};
    this._tagState = {};
    this.lines = [];
    this.history = [];
    this.historyIdx = -1;
    this.historyDraft = '';
    this._open = false;
    this._mounted = false;
    this._busy = false;
    this._screenEl = null;
    this._inputEl = null;
    this._diskBadgeEl = null;
    this._hwNoteEl = null;

    this._onClick = (event) => {
      const target = event?.target;
      if (!target || typeof target.closest !== 'function') return;

      const chip = target.closest('button[data-arksh-cmd]');
      if (chip) {
        const cmd = chip.dataset?.arkshCmd || '';
        if (cmd) {
          void this.execCommand(cmd);
          this._focusInput();
        }
        return;
      }

      const actionBtn = target.closest('button[data-arksh-action]');
      if (!actionBtn) return;
      const action = actionBtn.dataset?.arkshAction;
      if (action === 'close') {
        this.close();
      } else if (action === 'run-real') {
        this.callbacks.onRunRealBinary?.();
      } else if (action === 'clear') {
        this.lines = [];
        this._renderScreen();
      }
    };

    this._onSubmit = (event) => {
      event?.preventDefault?.();
      const input = this._inputEl;
      if (!input) return;
      const raw = input.value;
      input.value = '';
      if (raw.trim()) {
        void this.execCommand(raw);
      }
      this._focusInput();
    };

    this._onKeyDown = (event) => {
      const input = this._inputEl;
      if (!input || event?.target !== input) return;

      if (event.key === 'Escape') {
        event.preventDefault?.();
        event.stopPropagation?.();
        this.close();
        return;
      }

      if (event.key === 'ArrowUp') {
        event.preventDefault?.();
        event.stopPropagation?.();
        if (this.history.length === 0) return;
        if (this.historyIdx === -1) {
          this.historyDraft = input.value;
          this.historyIdx = this.history.length - 1;
        } else if (this.historyIdx > 0) {
          this.historyIdx -= 1;
        }
        input.value = this.history[this.historyIdx] || '';
        this._moveCaretToEnd(input);
        return;
      }

      if (event.key === 'ArrowDown') {
        event.preventDefault?.();
        event.stopPropagation?.();
        if (this.historyIdx === -1) return;
        if (this.historyIdx < this.history.length - 1) {
          this.historyIdx += 1;
          input.value = this.history[this.historyIdx] || '';
        } else {
          this.historyIdx = -1;
          input.value = this.historyDraft;
        }
        this._moveCaretToEnd(input);
        return;
      }

      // Prevent global workbench shortcuts while typing commands in arksh.
      event.stopPropagation?.();
    };

    this._appendBootBanner();
  }

  /**
   * Mount the terminal drawer inside hostEl and optionally hydrate DISK[0x50] tag state.
   * @param {{tag?: string}|null} [tagOrState]
   */
  mount(tagOrState) {
    if (tagOrState !== undefined) {
      this.setFiles(tagOrState);
    }
    if (!this.hostEl) return;

    const hasRunReal = typeof this.callbacks.onRunRealBinary === 'function';
    const runRealHtml = hasRunReal
      ? `<button type="button" class="arksh-head-btn arksh-run-btn" data-arksh-action="run-real" title="実機ARK8_OS_HW上でcatバイナリを実行">${svgIcon('cpu', 'xs')}<span>実機cat実行</span></button>`
      : '';

    const chipsHtml = QUICK_COMMANDS
      .map((cmd) => `<button type="button" class="arksh-chip" data-arksh-cmd="${esc(cmd)}">${esc(cmd)}</button>`)
      .join('');

    this.hostEl.innerHTML = `<div class="arksh-term-drawer" role="dialog" aria-label="arksh 実機コマンド端末"><div class="arksh-term-head"><div class="arksh-term-title">${svgIcon('shell', 'xs')}<span>arksh</span><span class="arksh-disk-badge" aria-label="実機ステータス"></span></div><div class="arksh-head-actions">${runRealHtml}<button type="button" class="arksh-head-btn" data-arksh-action="clear" aria-label="ログを消去" title="ログを消去">消去</button><button type="button" class="arksh-head-btn arksh-close-btn" data-arksh-action="close" aria-label="arksh端末を閉じる" title="閉じる">${svgIcon('x', 'xs')}</button></div></div><div class="arksh-hw-note">実機: ARK8_OS_HW (19,446 MOSFET) ／ 外付け模擬: CRT 0xF0・KB 0xF1・DISK 0xF2（描画・入力・永続媒体はJS）</div><div class="arksh-term-screen" role="log" aria-live="polite" aria-label="arksh 端末出力"></div><div class="arksh-quick-chips" role="toolbar" aria-label="実機コマンド">${chipsHtml}</div></div>`;

    if (!this._mounted && typeof this.hostEl.addEventListener === 'function') {
      this.hostEl.addEventListener('click', this._onClick);
      this.hostEl.addEventListener('submit', this._onSubmit);
      this.hostEl.addEventListener('keydown', this._onKeyDown);
    }

    this._mounted = true;
    this._screenEl = this.hostEl.querySelector?.('.arksh-term-screen') || null;
    this._inputEl = this.hostEl.querySelector?.('.arksh-term-input') || null;
    this._diskBadgeEl = this.hostEl.querySelector?.('.arksh-disk-badge') || null;
    this._hwNoteEl = this.hostEl.querySelector?.('.arksh-hw-note') || null;
    this._chipsEl = this.hostEl.querySelector?.('.arksh-quick-chips') || null;

    this._renderHwNote();
    this._renderQuickChips();
    this._renderDiskBadge();
    this._renderScreen();
  }

  open() {
    if (!this._mounted) this.mount();
    this._open = true;
    if (this.hostEl) {
      this.hostEl.classList?.remove('hidden');
      this.hostEl.setAttribute?.('aria-hidden', 'false');
    }
    this._renderHwNote();
    this._renderQuickChips();
    this._renderDiskBadge();
    this._renderScreen();
    this._focusInput();
  }

  _renderQuickChips() {
    if (!this._chipsEl) return;
    const p = typeof this.callbacks.getPeripheralStatus === 'function'
      ? (this.callbacks.getPeripheralStatus() || {})
      : {};
    const cmds = p.ls ? ['ls', ...QUICK_COMMANDS] : QUICK_COMMANDS;
    this._chipsEl.innerHTML = cmds
      .map((cmd) => `<button type="button" class="arksh-chip ${cmd === 'ls' ? 'is-cc' : ''}" data-arksh-cmd="${esc(cmd)}">${esc(cmd)}</button>`)
      .join('');
  }

  _renderHwNote() {
    if (!this._hwNoteEl) return;
    const p = typeof this.callbacks.getPeripheralStatus === 'function'
      ? (this.callbacks.getPeripheralStatus() || {})
      : {};
    if (p.crt && p.kb) {
      this._hwNoteEl.textContent = '実機: ARK8_OS_HW (19,446 MOSFET) ＋ 自作CRT / 自作KB 換装済 ／ 永続媒体: DISK 0xF2';
    } else if (p.crt) {
      this._hwNoteEl.textContent = '実機: ARK8_OS_HW (19,446 MOSFET) ＋ 自作CRT 換装済 ／ 外付け模擬: KB 0xF1・DISK 0xF2';
    } else if (p.kb) {
      this._hwNoteEl.textContent = '実機: ARK8_OS_HW (19,446 MOSFET) ＋ 自作KB 換装済 ／ 外付け模擬: CRT 0xF0・DISK 0xF2';
    } else {
      this._hwNoteEl.textContent = '実機: ARK8_OS_HW (19,446 MOSFET) ／ 外付け模擬: CRT 0xF0・KB 0xF1・DISK 0xF2（描画・入力・永続媒体はJS）';
    }
  }

  close() {
    const wasOpen = this._open;
    this._open = false;
    if (this.hostEl) {
      this.hostEl.classList?.add('hidden');
      this.hostEl.setAttribute?.('aria-hidden', 'true');
    }
    if (wasOpen) {
      this.callbacks.onClose?.();
    }
  }

  isOpen() {
    return this._open;
  }

  /**
   * Backward-compatible setter tracking only real DISK[0x50] tag state.
   * @param {{tag?: string}|null} state
   */
  setFiles(state) {
    this._tagState = normalizeTagState(state);
    this._renderDiskBadge();
  }

  /**
   * Backward-compatible getter returning cloned real DISK[0x50] tag state.
   * @returns {{tag?: string}}
   */
  getFiles() {
    return { ...this._tagState };
  }

  /**
   * Execute a command against real `ARK8_OS_HW` via `callbacks.onExecHw(kind, arg)`.
   * No fake JS filesystem or emulated utilities exist.
   * @param {string} rawLine
   * @returns {Promise<string>}
   */
  async execCommand(rawLine) {
    const trimmed = String(rawLine ?? '').trim();
    if (!trimmed || this._busy) return '';

    if (this.history[this.history.length - 1] !== trimmed) {
      this.history.push(trimmed);
      if (this.history.length > MAX_HISTORY) {
        this.history.splice(0, this.history.length - MAX_HISTORY);
      }
    }
    this.historyIdx = -1;
    this.historyDraft = '';

    this._pushLine('cmd', `arksh$ ${trimmed}`);
    this._renderScreen();

    const firstSpace = trimmed.search(/\s/);
    const cmd = firstSpace === -1 ? trimmed : trimmed.slice(0, firstSpace);
    const rest = firstSpace === -1 ? '' : trimmed.slice(firstSpace + 1).trim();

    if (cmd === 'ls') {
      return this._runHwCommand('ls', '', {
        prefix: 'HW-LS',
        stageLabel: 'Stage 74',
        onSuccess: () => 'cc→ls compiled & ran on ARK8_OS_HW',
      });
    }

    if (cmd === 'cat') {
      const target = rest.split(/\s+/)[0].toLowerCase();
      if (!target) {
        return this._emitError('cat: usage: cat log | cat sos | cat tag');
      }
      if (!VALID_CAT_TARGETS.has(target)) {
        return this._emitError(`cat: '${target}': only 'log', 'sos' (Stage 68) and 'tag' (Stage 67 DISK[0x50]) exist on ARK8_OS_HW.`);
      }
      return this._runHwCommand('cat', target, {
        prefix: 'HW',
        stageLabel: target === 'tag' ? 'Stage 67' : 'Stage 68',
      });
    }

    if (cmd === 'write') {
      const rawVal = rest ? unquote(rest) : 'OK';
      if (!/^[\x20-\x7e]{2}$/.test(rawVal)) {
        return this._emitError('write: expected 2 printable ASCII chars (e.g. write HI or write OK)');
      }
      const text2 = rawVal.toUpperCase();
      return this._runHwCommand('write', text2, {
        prefix: 'HW DISK 0x50',
        stageLabel: 'Stage 67',
        onSuccess: (res) => {
          const savedTag = typeof res?.tag === 'string' && res.tag.length > 0
            ? res.tag.slice(0, 2)
            : text2;
          this._tagState = { tag: savedTag };
          this._renderDiskBadge();
          this.callbacks.onFsChange?.(this.getFiles());
          return `saved "${savedTag}"`;
        },
      });
    }

    if (cmd === 'reboot') {
      return this._runHwCommand('reboot', '', {
        prefix: 'HW REBOOT',
        stageLabel: this._tagState.tag ? 'Stage 67' : 'Stage 68',
        onSuccess: () => {
          this.history = [];
          this.historyIdx = -1;
          this.historyDraft = '';
          return 'volatile RAM wiped';
        },
      });
    }

    return this._emitError(`arksh: '${cmd}' is not built on ARK8_OS_HW yet (Ch.1-6). Type 'help'.`);
  }

  async _runHwCommand(kind, arg, opts) {
    if (typeof this.callbacks.onExecHw !== 'function') {
      return this._emitError('arksh: ARK8_OS_HW hardware bridge is not connected.');
    }

    this._busy = true;
    try {
      const res = await this.callbacks.onExecHw(kind, arg);
      if (!res || typeof res !== 'object') {
        return this._emitError(`arksh: ${kind} returned no hardware result.`);
      }
      if (res.ok === false) {
        const msg = String(res.error || `${kind}: execution failed on ARK8_OS_HW.`);
        this._pushLine('err', msg);
        if (Number.isFinite(Number(res.cycles)) || res.pc !== undefined) {
          this._pushLine('sys', formatTelemetry(opts.prefix, res.stage || opts.stageLabel, res));
        }
        this._renderDiskBadge();
        this._renderScreen();
        return msg;
      }

      const outLines = [];
      if (kind !== 'write' || (res.crt !== undefined && String(res.crt) !== '')) {
        const crtLines = formatCrtLines(res.crt);
        this._appendLines('out', crtLines);
        outLines.push(...crtLines);
      }

      const note = opts.onSuccess?.(res);
      const stageLabel = typeof res.stage === 'string' && res.stage ? res.stage : opts.stageLabel;
      const mergedRes = note && !res.detail ? { ...res, detail: note } : res;
      const hwLine = formatTelemetry(opts.prefix, stageLabel, mergedRes);
      this._pushLine('sys', hwLine);
      outLines.push(hwLine);

      this._renderDiskBadge();
      this._renderScreen();
      return outLines.join('\n');
    } catch (err) {
      return this._emitError(`arksh: hardware error: ${err?.message || String(err)}`);
    } finally {
      this._busy = false;
    }
  }

  _emitError(message) {
    this._pushLine('err', message);
    this._renderScreen();
    return message;
  }

  _appendLines(kind, list) {
    for (const line of list) {
      this._pushLine(kind, line);
    }
  }

  _appendBootBanner() {
    this._pushLine('banner', `ARK8_OS_HW REAL SHELL (${HW_SPEC_LABEL})`);
    this._pushLine('sys', "Every command runs real silicon. Type 'help' (or tap a chip).");
  }

  _pushLine(kind, text) {
    this.lines.push({ kind, text: String(text ?? '') });
    if (this.lines.length > MAX_LINES) {
      this.lines.splice(0, this.lines.length - MAX_LINES);
    }
  }

  _resolveBadgeText() {
    if (typeof this.callbacks.getTagStatus === 'function') {
      const status = this.callbacks.getTagStatus();
      if (typeof status === 'string' && status.trim()) return status.trim();
      if (status && typeof status === 'object' && typeof status.tag === 'string' && status.tag) {
        return `DISK[0x50]: "${status.tag.slice(0, 2)}"`;
      }
    }
    if (this._tagState.tag) {
      return `DISK[0x50]: "${this._tagState.tag}"`;
    }
    return 'ARK8_OS_HW · REAL';
  }

  _renderDiskBadge() {
    if (!this._diskBadgeEl) return;
    const text = this._resolveBadgeText();
    this._diskBadgeEl.innerHTML = `${svgIcon('disk', 'xs')}<span>${esc(text)}</span>`;
  }

  _renderScreen() {
    if (!this._screenEl) return;
    const html = this.lines
      .map((line) => {
        const text = line.text === '' ? '\u00A0' : esc(line.text);
        return `<div class="arksh-line is-${esc(line.kind)}">${text}</div>`;
      })
      .join('');
    this._screenEl.innerHTML = html;
    if (typeof this._screenEl.scrollHeight === 'number') {
      this._screenEl.scrollTop = this._screenEl.scrollHeight;
    }
  }

  _focusInput() {
    const input = this._inputEl;
    if (!input || typeof input.focus !== 'function') return;
    try {
      input.focus({ preventScroll: true });
    } catch {
      input.focus();
    }
  }

  _moveCaretToEnd(input) {
    if (typeof input.setSelectionRange !== 'function') return;
    const len = input.value.length;
    try {
      input.setSelectionRange(len, len);
    } catch {
      // Ignore if input type does not support selection ranges.
    }
  }
}
