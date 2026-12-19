/**
 * SILICON GENESIS — Chapter 4 ARK-8 OS-Ready PC Hardware Console (`ARK8_OS_HW`)
 *
 * Powers Stages 53–54 (`stage.kind === 'ark8_os_program'`) with:
 *   1. Live Glowing Emerald Phosphor ASCII CRT Screen (`0xF0` MMIO) with scanlines
 *      & blinking cursor displaying real output ("ARK5:SOS", "A5!", etc.).
 *   2. Live OS Hardware Strip: Privilege Ring (`🛡️ K-MODE` vs `👤 U-MODE`),
 *      `PC`, `SP`, `EPC`, `MMU (BASE/LIMIT)`, `TMR` countdown, and `TRAP` badge
 *      (`NONE / IRQ / SYSCALL / MMU_FAULT / PRIV_FAULT`).
 *   3. Hardware Inspector Chain: `[🔍 MMU] ▸ [🔍 PRIV] ▸ [🔍 CPU (6294N · 12.6kFET)]`
 *      plus Verilog-2001 Silicon Blueprint Export (`romArch: 'ark8_os'`).
 *   4. Live JTAG-probed `R0..R3` registers + tabbed Unified 256B RAM monitor
 *      (Stack `0xE0..0xEF`, User Sandbox `0x40..0x5F`, Radio Data `0x60..0x6F`).
 *   5. Interactive `ark8_os.asm` row editor (marking locked Boot/Init rows with 🔒
 *      and vector dividers on Stage 54) + direct raw text (`⌨ 直打ち`) mode +
 *      mobile-first 16-Opcode Composer (`LDI..IRET`, contextual `Rd`/`Rs`, DIP switches).
 */

import {
  ARK8_OS_OPCODES,
  ARK8_OS_OP_ORDER,
  MMIO_PORTS,
  TRAP_CAUSE,
  TRAP_CAUSE_NAMES,
  makeArk8OsInstruction,
  resolveArk8OsSlot,
  formatArk8OsProgramText,
  assembleArk8OsProgramText,
  buildArk8OsRowMap,
  compileArk8OsHardware,
  probeArk8OsInstructionDecode,
  resetArk8OsHardware,
  getRamWriterAtStep,
  runArk8OsProgram,
  evaluateArk8OsStage,
} from '../engine/osHwRunner.js?v=59';
import { svgIcon } from './icons.js?v=59';

const CLEAR_ARM_MSG = 'もう一度「消去?」を押すと編集可能な命令をクリアします';

const SECTION_EMOJI_ICON_MAP = [
  ['\u{1F512}', 'lock'],
  ['\u270F\uFE0F', 'code'],
  ['\u270F', 'code'],
  ['\u26A1', 'bolt'],
  ['\u{1F4DE}', 'radio'],
  ['\u{1F6E1}\uFE0F', 'shield'],
  ['\u{1F6E1}', 'shield'],
  ['\u{1F4BE}', 'save'],
  ['\u{1F9EC}', 'branch'],
  ['\u2328\uFE0F', 'keyboard'],
  ['\u2328', 'keyboard'],
  ['\u{1F514}', 'activity'],
  ['\u23F3', 'clock'],
  ['\u{1F4BF}', 'disk'],
  ['\u{1F4C2}', 'folder'],
  ['\u{1F4D6}', 'book'],
];

function stripSectionEmoji(str) {
  const raw = String(str ?? '').trim();
  for (const [emo, icon] of SECTION_EMOJI_ICON_MAP) {
    if (raw.startsWith(emo)) {
      return { icon, title: raw.slice(emo.length).trim() };
    }
  }
  const stripped = raw.replace(/^(?:[\p{Extended_Pictographic}\u2600-\u27bf\u2300-\u23ff\ufe0f\u200d]+\s*)+/gu, '').trim();
  return { icon: null, title: stripped };
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function fmtHex2(n) {
  return `0x${((Number(n) || 0) & 0xff).toString(16).toUpperCase().padStart(2, '0')}`;
}

function fmtImmHint(op, imm) {
  const v = (Number(imm) || 0) & 0xff;
  const hex = fmtHex2(v);
  if (op === 'STOR' || op === 'LOAD') {
    if (v === MMIO_PORTS.CRT) return `${hex} CRT`;
    if (v === MMIO_PORTS.KEYBOARD) return `${hex} KB`;
    if (v === MMIO_PORTS.DISK) return `${hex} DISK`;
    if (v === MMIO_PORTS.TIMER) return `${hex} TMR`;
    if (v === MMIO_PORTS.MMU_BASE) return `${hex} BASE`;
    if (v === MMIO_PORTS.MMU_LIMIT) return `${hex} LIM`;
    if (v === MMIO_PORTS.SP_REG) return `${hex} SP`;
    if (v === MMIO_PORTS.EPC_REG) return `${hex} EPC`;
    if (v === MMIO_PORTS.DISK_PTR) return `${hex} DPTR`;
    if (v === MMIO_PORTS.TRAP_CAUSE) return `${hex} CAUSE`;
    if (v === (MMIO_PORTS.RAM_BANK ?? 0xfa)) return `${hex} BANK`;
    return hex;
  }
  if (op === 'LDI' && v >= 33 && v <= 126) {
    return `${hex} '${String.fromCharCode(v)}'`;
  }
  return hex;
}

const MMIO_QUICK_PRESETS = [
  { addr: MMIO_PORTS.CRT, label: 'CRT', hex: 'F0', forLoad: false, forStor: true },
  { addr: MMIO_PORTS.KEYBOARD, label: 'KB', hex: 'F1', forLoad: true, forStor: false },
  { addr: MMIO_PORTS.DISK, label: 'DISK', hex: 'F2', forLoad: true, forStor: true },
  { addr: MMIO_PORTS.TIMER, label: 'TMR', hex: 'F3', forLoad: true, forStor: true },
  { addr: MMIO_PORTS.MMU_BASE, label: 'BASE', hex: 'F4', forLoad: true, forStor: true },
  { addr: MMIO_PORTS.MMU_LIMIT, label: 'LIM', hex: 'F5', forLoad: true, forStor: true },
  { addr: MMIO_PORTS.SP_REG, label: 'SP', hex: 'F6', forLoad: true, forStor: true },
  { addr: MMIO_PORTS.EPC_REG, label: 'EPC', hex: 'F7', forLoad: true, forStor: false },
  { addr: MMIO_PORTS.DISK_PTR, label: 'DPTR', hex: 'F8', forLoad: true, forStor: true },
  { addr: MMIO_PORTS.TRAP_CAUSE, label: 'CAUSE', hex: 'F9', forLoad: true, forStor: false },
  { addr: MMIO_PORTS.RAM_BANK ?? 0xfa, label: 'BANK', hex: 'FA', forLoad: true, forStor: true, bankedOnly: true },
];

function summarizeOsDecode(dec, part) {
  if (!part) return '待機中';
  if (part.op === 'IRQ') return 'ハードウェア周期タイマー割込 → EPC退避・K=1・0x04へ強制ジャンプ';
  if (part.op === 'FAULT') return 'MMU保護フェッチ違反 → K=1・0x0C FAULTベクタへ強制隔離';
  if (!dec) return '制御信号出力中';
  if (dec.halt) return 'PRIV=1, HALT=1（K=1で安全停止／U=0実行は特権違反トラップ）';
  if (dec.iret) return 'PRIV=1, IRET=1（K←0へ降格し PC←EPC へ復帰／U=0は特権違反）';
  if (dec.sys) return 'SYS=1（EPC←PC+1, K←1, PC←0x08 カーネル窓口へ安全昇格）';
  if (dec.call) return `CALL=1, SP-1（戻り番地PC+1をスタック退避し ${part.imm}番地へ呼出）`;
  if (dec.ret) return 'RET=1, SP+1（スタックから戻り番地をPCへ復元し復帰）';
  if (dec.da1 && dec.memWe) return `PUSH: SP-1, MEM_WE=1（MEM[SP-1] ← R${part.rs}）`;
  if (dec.da1 && dec.regWe) return `POP: SP+1, REG_WE=1（R${part.rd} ← MEM[SP]）`;
  if (dec.da0 && dec.memWe) return `STR: DA=R${part.rs}, MEM_WE=1（MEM[R${part.rs}] ← R${part.rd}）`;
  if (dec.da0 && dec.regWe) return `LDR: DA=R${part.rs}, REG_WE=1（R${part.rd} ← MEM[R${part.rs}]）`;
  if (dec.br) return `BR=1（R${part.rd}≠0 なら ${part.imm}番地へジャンプ）`;
  if (dec.memWe) return `MEM_WE=1（MEM[${fmtImmHint('STOR', part.imm)}] ← R${part.rs}）`;
  if (dec.wd1 && dec.regWe) return `WD=MEM, REG_WE=1（R${part.rd} ← MEM[${fmtImmHint('LOAD', part.imm)}]）`;
  if (dec.wd0 && dec.regWe) return `WD=IMM, REG_WE=1（R${part.rd} ← ${part.imm} [${fmtImmHint('LDI', part.imm)}]）`;
  if (dec.aluB && dec.regWe) return `ALU_B=IMM, REG_WE=1（R${part.rd} ← R${part.rd} + ${part.imm}）`;
  if (dec.sub && dec.regWe) return `SUB=1, REG_WE=1（R${part.rd} ← R${part.rd} − R${part.rs}）`;
  if (dec.regWe) return `ALU(ADD), REG_WE=1（R${part.rd} ← R${part.rd} + R${part.rs}）`;
  return '制御信号出力中';
}

function getTrapDisplay(trapCauseName, trapEvent = null) {
  const active = trapEvent || (trapCauseName && trapCauseName !== 'NONE' ? trapCauseName : 'NONE');
  if (active === 'IRQ') return { label: 'IRQ', tone: 'tone-irq' };
  if (active === 'SYSCALL') return { label: 'SYSCALL', tone: 'tone-syscall' };
  if (active === 'MMU_FAULT' || active === 'PRIV_FAULT' || active === 'FAULT') {
    return { label: active === 'PRIV_FAULT' ? 'PRIV_FAULT' : 'FAULT', tone: 'tone-fault' };
  }
  return { label: 'NONE', tone: 'tone-none' };
}

function getVectorSectionMeta(stage, addr) {
  const customHeader = stage?.asmProgramSpec?.sectionHeaders?.[addr];
  if (customHeader && customHeader.title) {
    const parsed = stripSectionEmoji(customHeader.title);
    return {
      icon: parsed.icon || (customHeader.cls === 'vec-edit' ? 'code' : customHeader.cls === 'vec-fault' ? 'shield' : customHeader.cls === 'vec-irq' ? 'bolt' : 'lock'),
      title: parsed.title,
      cls: customHeader.cls || 'vec-locked',
    };
  }
  if (stage?.id !== 'stage_54') return null;
  if (addr === 0) return { icon: 'lock', title: '0x00 BOOT（起動コード・固定）', cls: 'vec-locked' };
  if (addr === 4) return { icon: 'bolt', title: '0x04 IRQ ハンドラ（タイマー割込：R3加算→IRET）', cls: 'vec-irq' };
  if (addr === 8) return { icon: 'radio', title: '0x08 SYSCALL ハンドラ（R1をCRT出力→R2加算→IRET）', cls: 'vec-syscall' };
  if (addr === 12) return { icon: 'shield', title: '0x0C FAULT ハンドラ（警告 "!" をCRT出力→HALT）', cls: 'vec-fault' };
  if (addr === 16) return { icon: 'lock', title: '0x10 KERNEL INIT（MMU/タイマー設定→IRET・固定）', cls: 'vec-locked' };
  return null;
}

export class Ark8OsIdePanel {
  constructor(containerEl, paletteHostEl, callbacks = {}) {
    this.container = containerEl;
    this.paletteHost = paletteHostEl;
    this.cb = callbacks;

    this.stage = null;
    this.customChips = {};
    this.slots = {};
    this.selectedAddr = 0;
    this.editorMode = 'visual'; // 'visual' | 'text'
    this.activeViewTab = 'main'; // 'main' | 'state' | 'ram'
    this.memTab = 'stack'; // 'stack' | 'sandbox' | 'data'
    this.memBankView = 0; // 0 = Bank 0 (Kernel), 1 = Bank 1 (User) when bankedRam=true
    this.rawText = '';
    this.textErrors = [];

    this._hw = null;
    this._initState = null;
    this.asmTrace = [];
    this.ramWriteLog = [];
    this.lastEvalResult = null;
    this.selectedBlameAddr = null;
    this.selectedBlameBank = 0;
    this._blamePlacement = 'ram';
    this.fetchDetailsOpen = false;
    this.asmState = this._makeIdleState();
    this.statusMsg = '';
    this.statusTone = 'info';
    this._clearArmed = false;
    this._clearArmTimer = null;
  }

  _makeIdleState() {
    const spec = this.stage?.asmProgramSpec || {};
    const banked = Boolean(spec.bankedRam);
    const ram = new Array(256).fill(0);
    const initialRam = spec.initialRam || {};
    for (const [k, v] of Object.entries(initialRam)) {
      const idx = Number(k);
      if (idx >= 0 && idx < 256) ram[idx] = Number(v) & 0xff;
    }
    const ram1 = new Array(256).fill(0);
    return {
      pc: 0,
      pcNext: 0,
      sp: 0xf0,
      spBefore: 0xf0,
      epc: 0,
      kMode: 1,
      kModeBefore: 1,
      base: 0,
      limit: 0,
      bankedRam: banked,
      ramBank: 0,
      ramBankBefore: 0,
      ramBankRaw: 0,
      tmrCnt: 0,
      tmrPeriod: 0,
      irqPin: 0,
      trap: 0,
      trapCause: TRAP_CAUSE.NONE,
      trapCauseName: 'NONE',
      trapEvent: null,
      blockedAttack: false,
      blockedCount: 0,
      irqCount: 0,
      faultCount: 0,
      halt: 0,
      regs: [0, 0, 0, 0],
      regsBefore: [0, 0, 0, 0],
      changedRegs: [],
      changedSp: false,
      changedPc: false,
      crtAppended: '',
      physFetchAddr: 0,
      crtText: '',
      diskPtr: 0,
      disk: new Array(banked ? 256 : 48).fill(0),
      kbLen: typeof spec.initialKeys === 'string'
        ? spec.initialKeys.length
        : Array.isArray(spec.initialKeys)
          ? spec.initialKeys.length
          : 0,
      kbQueue: typeof spec.initialKeys === 'string'
        ? spec.initialKeys.split('').map((c) => c.charCodeAt(0) & 0xff)
        : Array.isArray(spec.initialKeys)
          ? spec.initialKeys.map((c) => (typeof c === 'string' ? c.charCodeAt(0) : Number(c)) & 0xff)
          : [],
      scheduledKeysRemaining: Array.isArray(spec.scheduledKeys) ? [...spec.scheduledKeys] : [],
      ram,
      ramBefore: [...ram],
      ram0: [...ram],
      ram0Before: [...ram],
      ram1,
      ram1Before: [...ram1],
      memWrite: null,
      jumped: false,
      unstable: false,
      stepIdx: -1,
      part: null,
      dec: null,
      label: '',
    };
  }

  _getDefaultMemTab(stage) {
    const spec = stage?.asmProgramSpec || {};
    const preset = spec.memInspectorPreset;
    if (spec.bankedRam) {
      if (preset === 'fork_clone') return 'b1_p0';
      return 'b0_ctrl';
    }
    if (preset === 'disk_boot') return 'sandbox';
    if (preset === 'stack_abi') return 'stack';
    if (preset === 'malloc_strdup') return 'data';
    if (preset === 'kalloc') return 'data';
    if (preset === 'heap_stack') return 'sandbox';
    if (preset === 'syscall') return 'sandbox';
    if (preset === 'pcb_mt') return 'data';
    return stage?.id === 'stage_53' ? 'data' : 'stack';
  }

  getDraftSlots() {
    const out = {};
    for (const [k, v] of Object.entries(this.slots || {})) {
      out[k] = v && typeof v === 'object' ? JSON.parse(JSON.stringify(v)) : (v ?? null);
    }
    return out;
  }

  loadPreset(slots, stageOverride = null) {
    const baseStage = stageOverride || this.stage;
    if (!baseStage) return;
    const nextSlots = slots && typeof slots === 'object' ? slots : {};
    if (stageOverride) {
      this.setStage(stageOverride, nextSlots, this.customChips);
    } else {
      this._disarmClear();
      this.slots = {};
      const rows = this.stage?.asmProgramSpec?.rows || [];
      for (const r of rows) {
        if (!r.locked) {
          const resolved = resolveArk8OsSlot(nextSlots[r.slotId]);
          this.slots[r.slotId] = resolved ? resolved.id : null;
        }
      }
      const firstFilled = rows.find((r) => !r.locked && this.slots[r.slotId]);
      const firstEditable = rows.find((r) => !r.locked);
      this.selectedAddr = firstFilled ? firstFilled.addr : firstEditable ? firstEditable.addr : 0;
      this.rawText = formatArk8OsProgramText(this.stage, this.slots);
      this.textErrors = [];
      this._refreshInitHardwareState();
      this._resetExecution();
    }
    this.statusMsg = 'プリセットを読み込みました。「自由実行」または「1拍実行」で動かそう。';
    this.statusTone = 'info';
    this.cb.onSlotsChange?.(this.getDraftSlots());
    this.render();
    this.renderComposer();
    this._notifyLiveState();
  }

  runFree() {
    if (!this.stage) return { ok: false, error: 'ステージ未読込', trace: [], final: null, stepCount: 0, crtText: '' };
    this._disarmClear();

    if (this.editorMode === 'text' && this.textErrors.length > 0) {
      this.statusMsg = `構文エラー: ${this.textErrors[0].message}`;
      this.statusTone = 'err';
      this.cb.onSound?.('error');
      this.render();
      return { ok: false, error: this.textErrors[0].message, trace: [], final: null, stepCount: 0, crtText: '' };
    }

    let run;
    try {
      run = runArk8OsProgram(
        this.stage,
        this.slots,
        this.customChips,
        this._hw ? { hw: this._hw } : {}
      );
    } catch (err) {
      this.statusMsg = `実機コンパイルエラー: ${err?.message || err}`;
      this.statusTone = 'err';
      this.cb.onSound?.('error');
      this.render();
      return { ok: false, error: err?.message || String(err), trace: [], final: null, stepCount: 0, crtText: '' };
    }

    if (!run.trace || run.trace.length === 0) {
      this.statusMsg = '命令がまだありません。下の16命令キーで書き込んでから実行しよう。';
      this.statusTone = 'warn';
      this.cb.onSound?.('error');
      this.render();
      return { ok: false, error: '命令がありません', trace: [], final: null, stepCount: 0, crtText: '' };
    }

    this.asmTrace = run.trace;
    this.ramWriteLog = run.ramWriteLog || [];
    this.lastEvalResult = null;
    const lastIdx = this.asmTrace.length - 1;
    this.asmState = this._traceEntryToState(this.asmTrace[lastIdx], lastIdx);
    const crtPrev = (this.asmState.crtText || '').replace(/\n/g, '↵');
    const haltTag = this.asmState.halt ? ' · HALT' : '';
    this.statusMsg = `自由実行完了（${this.asmTrace.length}拍）：CRT="${crtPrev || '(空)'}" · SP=${fmtHex2(this.asmState.sp)}${haltTag}`;
    this.statusTone = this.asmState.unstable ? 'err' : 'info';
    this.cb.onSound?.('clock');
    this.render();
    this._notifyLiveState();
    return {
      ok: true,
      trace: this.asmTrace,
      final: this.asmState,
      stepCount: this.asmTrace.length,
      unstable: Boolean(this.asmState.unstable),
      crtText: this.asmState.crtText || '',
    };
  }

  setStage(stage, savedSlots = null, customChips = null, opts = {}) {
    this.stage = stage;
    if (customChips) this.customChips = customChips;
    if (opts && Object.prototype.hasOwnProperty.call(opts, 'allowTextMode')) {
      this.allowTextMode = Boolean(opts.allowTextMode);
    }
    this.editorMode = 'visual';
    this.activeViewTab = 'main';
    const isBanked = Boolean(stage?.asmProgramSpec?.bankedRam);
    this.memBankView = isBanked && stage?.asmProgramSpec?.memInspectorPreset === 'fork_clone' ? 1 : 0;
    this.memTab = this._getDefaultMemTab(stage);
    this.selectedBlameAddr = null;
    this.selectedBlameBank = 0;
    this._blamePlacement = 'ram';
    this.ramWriteLog = [];
    this.lastEvalResult = null;
    this.textErrors = [];
    this.statusMsg = '';
    this.statusTone = 'info';
    this._disarmClear();

    this.slots = {};
    const rows = stage?.asmProgramSpec?.rows || [];
    for (const r of rows) {
      if (!r.locked) {
        const resolved = resolveArk8OsSlot(savedSlots?.[r.slotId]);
        this.slots[r.slotId] = resolved ? resolved.id : null;
      }
    }

    try {
      this._hw = compileArk8OsHardware(this.customChips);
      this._refreshInitHardwareState();
    } catch {
      this._hw = null;
      this._initState = null;
    }

    const firstEmpty = rows.find((r) => !r.locked && !this.slots[r.slotId]);
    const firstEditable = rows.find((r) => !r.locked);
    this.selectedAddr = firstEmpty ? firstEmpty.addr : firstEditable ? firstEditable.addr : 0;

    this.rawText = formatArk8OsProgramText(this.stage, this.slots);
    this._resetExecution();
    this.render();
    this.renderComposer();
    this._notifyLiveState();
  }

  _refreshInitHardwareState() {
    if (!this._hw || !this.stage) {
      this._initState = null;
      return;
    }
    try {
      const spec = this.stage.asmProgramSpec || {};
      const rowMap = buildArk8OsRowMap(this.stage, this.slots);
      const { state } = resetArk8OsHardware(this._hw, {
        rowMap,
        bankedRam: Boolean(spec.bankedRam),
        kernelLib: spec.kernelLib || null,
        initialRam: spec.initialRam || null,
        initialUserRam: spec.initialUserRam || null,
        userProgram: spec.userProgram || null,
        userPrograms: spec.userPrograms || null,
        diskProgram: spec.diskProgram || null,
        diskFs: spec.diskFs || null,
        initialDisk: spec.initialDisk || null,
        initialKeys: spec.initialKeys || null,
        scheduledKeys: spec.scheduledKeys || null,
        bootRom: spec.bootRom || null,
        bootEn: Boolean(spec.bootEn),
      });
      this._initState = state;
    } catch {
      this._initState = null;
    }
  }

  _resetExecution() {
    this.asmTrace = [];
    this.ramWriteLog = [];
    this.lastEvalResult = null;
    this.asmState = this._makeIdleState();
    if (this._initState) {
      const init = this._initState;
      const ram0 = init.ram0 || init.ram || this.asmState.ram0;
      const ram1 = init.ram1 || this.asmState.ram1;
      this.asmState.regs = [...(init.regs || [0, 0, 0, 0])];
      this.asmState.regsBefore = [...(init.regs || [0, 0, 0, 0])];
      this.asmState.ram = [...ram0];
      this.asmState.ramBefore = [...ram0];
      this.asmState.ram0 = [...ram0];
      this.asmState.ram0Before = [...ram0];
      this.asmState.ram1 = [...ram1];
      this.asmState.ram1Before = [...ram1];
      this.asmState.pc = init.pc ?? 0;
      this.asmState.pcNext = init.pc ?? 0;
      this.asmState.sp = init.sp ?? 0xf0;
      this.asmState.spBefore = init.sp ?? 0xf0;
      this.asmState.epc = init.epc ?? 0;
      this.asmState.kMode = init.kMode ?? 1;
      this.asmState.kModeBefore = init.kMode ?? 1;
      this.asmState.base = init.base ?? 0;
      this.asmState.limit = init.limit ?? 0;
      this.asmState.bankedRam = Boolean(init.bankedRam ?? this.stage?.asmProgramSpec?.bankedRam);
      this.asmState.ramBank = init.ramBank ?? 0;
      this.asmState.ramBankBefore = init.ramBank ?? 0;
      this.asmState.ramBankRaw = init.ramBankRaw ?? 0;
      this.asmState.tmrCnt = init.tmrCnt ?? 0;
      this.asmState.tmrPeriod = init.tmrPeriod ?? 0;
      this.asmState.irqPin = init.irqPin ?? 0;
      this.asmState.trap = init.trap ?? 0;
      this.asmState.trapCause = init.trapCause ?? TRAP_CAUSE.NONE;
      this.asmState.trapCauseName = init.trapCauseName || 'NONE';
      this.asmState.crtText = init.crtText || '';
      this.asmState.diskPtr = init.diskPtr ?? 0;
      this.asmState.disk = Array.isArray(init.disk) ? [...init.disk] : new Array(this.asmState.bankedRam ? 256 : 48).fill(0);
      this.asmState.kbLen = init.kbLen ?? this.asmState.kbLen;
      this.asmState.kbQueue = Array.isArray(init.kbQueue) ? [...init.kbQueue] : this.asmState.kbQueue;
      this.asmState.scheduledKeysRemaining = Array.isArray(init.scheduledKeysRemaining)
        ? [...init.scheduledKeysRemaining]
        : this.asmState.scheduledKeysRemaining;
      this.asmState.halt = init.halt ?? 0;
    }
  }

  _disarmClear() {
    this._clearArmed = false;
    if (this._clearArmTimer) {
      clearTimeout(this._clearArmTimer);
      this._clearArmTimer = null;
    }
    if (this.statusMsg === CLEAR_ARM_MSG) {
      this.statusMsg = '';
      this.statusTone = 'info';
      const banner = this.container?.querySelector('.asm-live-banner');
      if (banner) banner.remove();
    }
    const btn = this.container?.querySelector('#btn-asm-clear');
    if (btn && btn.classList.contains('armed')) {
      btn.classList.remove('armed');
      btn.innerHTML = svgIcon('x', 'xs');
      btn.title = '編集可能な命令をクリア';
    }
  }

  _hasAnyInstruction() {
    return Object.values(this.slots || {}).some(Boolean);
  }

  clearAll() {
    if (!this.stage) return;
    this._disarmClear();
    for (const k of Object.keys(this.slots)) {
      this.slots[k] = null;
    }
    const firstEditable = (this.stage.asmProgramSpec?.rows || []).find((r) => !r.locked);
    this.selectedAddr = firstEditable ? firstEditable.addr : 0;
    this.rawText = formatArk8OsProgramText(this.stage, this.slots);
    this.textErrors = [];
    this._refreshInitHardwareState();
    this._resetExecution();
    this.statusMsg = '編集エリアをクリアしました。16命令コンポーザーでOSプログラムを書き込もう！';
    this.statusTone = 'info';
    this.cb.onSlotsChange?.({ ...this.slots });
    this.render();
    this.renderComposer();
    this._notifyLiveState();
  }

  setAwaitingFinalClock() {
    // ARK8_OS_HW terminates cleanly via HALT instruction in Kernel mode
  }

  _traceEntryToState(entry, idx) {
    const p = entry.part || { op: 'NOP', name: '---', hex16: '0x0000' };
    const after = entry.after || {};
    const before = entry.before || {};
    const pcAfter = entry.pcAfter ?? after.pc ?? 0;
    const modeTag = before.kMode === 0 ? 'U' : 'K';
    const extraTags = [];
    if (entry.crtAppended) extraTags.push(`CRT+"${entry.crtAppended}"`);
    if (entry.blockedAttack) extraTags.push('攻撃遮断');
    else if (entry.trapEvent) extraTags.push(`${entry.trapEvent}`);
    if (entry.haltFlag) extraTags.push('HALT');

    let blockedCount = 0;
    let irqCount = 0;
    let faultCount = 0;
    for (let i = 0; i <= idx && i < this.asmTrace.length; i++) {
      const te = this.asmTrace[i];
      if (te?.blockedAttack) blockedCount++;
      if (te?.trapEvent === 'IRQ') irqCount++;
      if (te?.trapEvent === 'MMU_FAULT' || te?.trapEvent === 'PRIV_FAULT') faultCount++;
    }

    const changedRegs = Array.isArray(entry.changedRegs)
      ? [...entry.changedRegs]
      : [0, 1, 2, 3].filter((r) => (after.regs?.[r] ?? 0) !== (before.regs?.[r] ?? 0));
    const label = `[${modeTag}] ${entry.pcBefore}番: ${p.name} → PC=${pcAfter}${extraTags.length ? ` (${extraTags.join(' / ')})` : ''}`;
    const ram0After = after.ram0 || after.ram || new Array(256).fill(0);
    const ram0Before = before.ram0 || before.ram || new Array(256).fill(0);
    const ram1After = after.ram1 || new Array(256).fill(0);
    const ram1Before = before.ram1 || new Array(256).fill(0);
    const isBanked = Boolean(after.bankedRam ?? this.stage?.asmProgramSpec?.bankedRam);
    return {
      pc: entry.pcBefore ?? 0,
      pcNext: pcAfter,
      sp: after.sp ?? 0xf0,
      spBefore: before.sp ?? 0xf0,
      epc: after.epc ?? 0,
      kMode: after.kMode ?? 1,
      kModeBefore: before.kMode ?? 1,
      base: after.base ?? 0,
      limit: after.limit ?? 0,
      bankedRam: isBanked,
      ramBank: after.ramBank ?? 0,
      ramBankBefore: before.ramBank ?? 0,
      ramBankRaw: after.ramBankRaw ?? 0,
      tmrCnt: after.tmrCnt ?? 0,
      tmrPeriod: after.tmrPeriod ?? 0,
      irqPin: after.irqPin ?? 0,
      trap: after.trap ?? 0,
      trapCause: after.trapCause ?? TRAP_CAUSE.NONE,
      trapCauseName: after.trapCauseName || TRAP_CAUSE_NAMES[after.trapCause] || 'NONE',
      trapEvent: entry.trapEvent || null,
      blockedAttack: Boolean(entry.blockedAttack),
      blockedCount,
      irqCount,
      faultCount,
      halt: entry.haltFlag ? 1 : after.halt ?? 0,
      regs: [...(after.regs || [0, 0, 0, 0])],
      regsBefore: [...(before.regs || [0, 0, 0, 0])],
      changedRegs,
      changedSp: entry.changedSp !== undefined ? Boolean(entry.changedSp) : (after.sp ?? 0xf0) !== (before.sp ?? 0xf0),
      changedPc: entry.changedPc !== undefined ? Boolean(entry.changedPc) : pcAfter !== (entry.pcBefore ?? 0),
      crtAppended: entry.crtAppended || '',
      physFetchAddr: entry.physFetchAddr ?? (((entry.pcBefore ?? 0) << 1) & 0xff),
      crtText: after.crtText ?? '',
      diskPtr: after.diskPtr ?? 0,
      disk: Array.isArray(after.disk)
        ? [...after.disk]
        : this._initState?.disk
          ? [...this._initState.disk]
          : new Array(isBanked ? 256 : 48).fill(0),
      kbLen: after.kbLen ?? 0,
      kbQueue: Array.isArray(after.kbQueue) ? [...after.kbQueue] : [],
      scheduledKeysRemaining: Array.isArray(after.scheduledKeysRemaining) ? [...after.scheduledKeysRemaining] : [],
      ram: [...ram0After],
      ramBefore: [...ram0Before],
      ram0: [...ram0After],
      ram0Before: [...ram0Before],
      ram1: [...ram1After],
      ram1Before: [...ram1Before],
      memWrite: entry.memWrite || null,
      jumped: Boolean(entry.jumped),
      unstable: Boolean(entry.unstable),
      stepIdx: idx,
      part: p,
      dec: entry.dec || null,
      label,
    };
  }

  setTraceStep(stepIdx) {
    if (Array.isArray(this.asmTrace) && this.asmTrace[stepIdx]) {
      this.asmState = this._traceEntryToState(this.asmTrace[stepIdx], stepIdx);
      this.statusMsg = `実行 ${stepIdx + 1}/${this.asmTrace.length}拍目：${this.asmState.label}`;
      this.statusTone = this.asmState.unstable
        ? 'err'
        : this.asmState.blockedAttack
          ? 'warn'
          : 'ok';
      this.render();
      this._notifyLiveState();
    }
  }

  evaluateAssembly() {
    if (!this.stage) return { passed: false, results: [], error: 'ステージ未読込' };
    this._disarmClear();

    const rows = this.stage.asmProgramSpec?.rows || [];
    const placedCount = rows.filter((r) => {
      const part = r.locked ? resolveArk8OsSlot(r.fixedPart) : resolveArk8OsSlot(this.slots[r.slotId]);
      return Boolean(part);
    }).length;

    if (this.editorMode === 'text' && this.textErrors.length > 0) {
      return {
        passed: false,
        error: `アセンブル構文エラー（${this.textErrors[0].message}）を修正してから実行してください。`,
        results: [],
        trace: [],
        passedCount: 0,
        totalCount: rows.filter((r) => !r.locked).length,
        metrics: { nandCount: 0, swCount: 0, pullCount: 0, nodeCount: placedCount, wireCount: 0, depth: 0 },
      };
    }

    let res;
    try {
      res = evaluateArk8OsStage(this.stage, this.slots, this.customChips);
    } catch (err) {
      return {
        passed: false,
        error: `ARK8_OS_HW 実機コンパイルエラー: ${err?.message || err}`,
        results: [],
        trace: [],
        passedCount: 0,
        totalCount: 1,
        metrics: { nandCount: 0, swCount: 0, pullCount: 0, nodeCount: placedCount, wireCount: 0, depth: 0 },
      };
    }

    this.asmTrace = res.trace || [];
    this.ramWriteLog = res.run?.ramWriteLog || [];
    this.lastEvalResult = res;
    if (this.asmTrace.length > 0) {
      this.asmState = this._traceEntryToState(this.asmTrace[0], 0);
    } else {
      this._resetExecution();
      this.lastEvalResult = res;
    }

    const targetCrt = this.stage.asmProgramSpec?.targetCrt || '';
    const results = this.asmTrace.map((entry, idx) => {
      const isLast = idx === this.asmTrace.length - 1;
      const modeTag = entry.before?.kMode === 0 ? 'U' : 'K';
      const crtNow = entry.after?.crtText || '';
      const trapTag = entry.blockedAttack
        ? ' [BLOCK]'
        : entry.trapEvent
          ? ` [${entry.trapEvent}]`
          : '';
      const stepPassed = !entry.unstable && (!isLast || res.passed);
      return {
        index: idx,
        label: `[${modeTag}] ${entry.pcBefore}番: ${entry.part?.name || '---'} → SP=${fmtHex2(entry.after?.sp ?? 0xf0)} CRT="${crtNow}"${trapTag}`,
        input: [idx],
        expected: [isLast ? targetCrt || 'OK' : crtNow || '…'],
        actual: [crtNow || '(空)'],
        passed: stepPassed,
        unstable: Boolean(entry.unstable),
      };
    });

    const swStats = res.run?.hw?.siliconStats || this._getSiliconCounts();
    const metrics = {
      nandCount: swStats.nandCount || 6294,
      swCount: swStats.swCount || 12588,
      pullCount: swStats.pullCount || 6294,
      nodeCount: placedCount,
      wireCount: 0,
      depth: 0,
    };

    const passedCount = results.filter((r) => r.passed).length;
    this.render();
    this._notifyLiveState();

    return {
      passed: Boolean(res.passed),
      error: res.passed ? null : res.message,
      results,
      trace: this.asmTrace,
      passedCount,
      totalCount: Math.max(1, results.length),
      metrics,
    };
  }

  stepOnce() {
    if (!this.stage) return;
    this._disarmClear();

    if (this.editorMode === 'text' && this.textErrors.length > 0) {
      this.statusMsg = `構文エラー: ${this.textErrors[0].message}`;
      this.statusTone = 'err';
      this.cb.onSound?.('error');
      this.render();
      return;
    }

    if (!this.asmTrace || this.asmTrace.length === 0) {
      let run;
      try {
        run = runArk8OsProgram(
          this.stage,
          this.slots,
          this.customChips,
          this._hw ? { hw: this._hw } : {}
        );
      } catch (err) {
        this.statusMsg = `実機コンパイルエラー: ${err?.message || err}`;
        this.statusTone = 'err';
        this.cb.onSound?.('error');
        this.render();
        return;
      }
      if (!run.trace || run.trace.length === 0) {
        this.statusMsg = '命令がまだありません！ 下の16命令キーで書き込んでから実行しよう。';
        this.statusTone = 'warn';
        this.cb.onSound?.('error');
        this.render();
        return;
      }
      this.asmTrace = run.trace;
      this.ramWriteLog = run.ramWriteLog || [];
      this.asmState = this._traceEntryToState(this.asmTrace[0], 0);
      this.statusMsg = `1/${this.asmTrace.length}拍目：${this.asmState.label}`;
      this.statusTone = this.asmState.unstable ? 'err' : this.asmState.blockedAttack ? 'warn' : 'ok';
      this.cb.onSound?.('clock');
      this.render();
      this._notifyLiveState();
      return;
    }

    const nextIdx = (this.asmState.stepIdx ?? -1) + 1;
    if (nextIdx >= this.asmTrace.length) {
      this._refreshInitHardwareState();
      this._resetExecution();
      this.statusMsg = '実機 ARK8_OS_HW をハードウェアRST（K=1, PC=0, SP=0xF0, CRT消去）しました。';
      this.statusTone = 'info';
      this.cb.onSound?.('switch');
    } else {
      this.asmState = this._traceEntryToState(this.asmTrace[nextIdx], nextIdx);
      const doneTag = this.asmState.halt ? '（HALT安全停止）' : '';
      this.statusMsg = `${nextIdx + 1}/${this.asmTrace.length}拍目：${this.asmState.label}${doneTag}`;
      this.statusTone = this.asmState.unstable ? 'err' : this.asmState.blockedAttack ? 'warn' : 'ok';
      this.cb.onSound?.('clock');
    }

    this.render();
    this._notifyLiveState();
  }

  resetPc() {
    this._disarmClear();
    this._refreshInitHardwareState();
    this._resetExecution();
    this.statusMsg = '実機 ARK8_OS_HW をハードウェアRST（K=1, PC=0, SP=0xF0, CRT消去）しました。';
    this.statusTone = 'info';
    this.cb.onSound?.('switch');
    this.render();
    this._notifyLiveState();
  }

  _getRowByAddr(addr) {
    return (this.stage?.asmProgramSpec?.rows || []).find((r) => r.addr === addr) || null;
  }

  _getRowPart(row) {
    if (!row) return null;
    if (row.locked) return resolveArk8OsSlot(row.fixedPart);
    return resolveArk8OsSlot(this.slots[row.slotId]);
  }

  _getCurrentSelectedPart() {
    return this._getRowPart(this._getRowByAddr(this.selectedAddr));
  }

  _setInstructionAt(addr, op, rd = 0, rs = 0, imm = 0) {
    const row = this._getRowByAddr(addr);
    if (!row || row.locked) return;
    this._disarmClear();

    if (!op) {
      this.slots[row.slotId] = null;
    } else {
      const part = makeArk8OsInstruction(op, rd, rs, imm);
      this.slots[row.slotId] = part ? part.id : null;
    }
    this.rawText = formatArk8OsProgramText(this.stage, this.slots);
    this.textErrors = [];
    this._refreshInitHardwareState();
    this._resetExecution();

    if (op) {
      const p = makeArk8OsInstruction(op, rd, rs, imm);
      this.statusMsg = `${addr}番地(${fmtHex2(addr)})を [${p.name}]（16bit ${p.hex16}）に更新しました`;
      this.statusTone = 'info';
    } else {
      this.statusMsg = `${addr}番地(${fmtHex2(addr)})を空欄にしました`;
      this.statusTone = 'info';
    }

    this.cb.onSlotsChange?.({ ...this.slots });
    this.render();
    this.renderComposer();
    this._notifyLiveState();
  }

  _selectNextEditableAddr() {
    const editable = (this.stage?.asmProgramSpec?.rows || []).filter((r) => !r.locked);
    if (editable.length === 0) return;
    this._disarmClear();
    const idx = editable.findIndex((r) => r.addr === this.selectedAddr);
    const next = editable[(idx + 1) % editable.length];
    this.selectedAddr = next.addr;
    this.cb.onSound?.('switch');
    this.render();
    this.renderComposer();
  }

  _computeHudTag(st) {
    const spec = this.stage?.asmProgramSpec;
    const preset = spec?.memInspectorPreset;
    const meta = spec?.kernelMeta || {};
    if (!preset) return '';
    if (preset === 'disk_boot') {
      const exp = meta.diskLenExpected || (st.disk?.[0] ? st.disk[0] + 1 : 15);
      return `DSK:${st.diskPtr ?? 0}/${exp}`;
    }
    if (preset === 'stack_abi') {
      return `SP:${st.sp ?? 240}`;
    }
    if (preset === 'malloc_strdup') {
      const chunks = meta.chunks || [
        { headerAddr: 0x70 },
        { headerAddr: 0x80 },
      ];
      const used = chunks.filter((c) => (st.ram?.[c.headerAddr] ?? 0) !== 0).length;
      return `HEAP:${used}/${chunks.length}`;
    }
    if (preset === 'kalloc') {
      const start = meta.bitmapStartAddr ?? 96;
      const cnt = meta.bitmapCount ?? 4;
      let used = 0;
      for (let i = 0; i < cnt; i++) if (st.ram?.[start + i]) used++;
      return `MEM:${used}/${cnt}`;
    }
    if (preset === 'heap_stack') {
      const brk = st.ram?.[meta.brkAddr ?? 96] ?? (meta.initialBrk ?? 46);
      return `BRK:${brk}`;
    }
    if (preset === 'syscall') {
      return `KB:${st.kbLen ?? 0}`;
    }
    if (preset === 'pcb_mt') {
      const curPcb = st.ram?.[meta.curPcbAddr ?? 96] ?? 0;
      const pid = curPcb === meta.pcb1Addr ? 'P1' : 'P0';
      if ((st.faultCount ?? 0) > 0) return `${pid} FLT:${st.faultCount}`;
      if ((st.irqCount ?? 0) > 0) return `${pid} IRQ:${st.irqCount}`;
      if (meta.showDiskPtr && (st.diskPtr ?? 0) < 29) return `DSK:${st.diskPtr ?? 0}/29`;
      return pid;
    }
    if (preset === 'fork_clone') {
      const pCh = st.ram1?.[meta.parentPa ?? 0x65] ?? 0;
      const cCh = st.ram1?.[meta.childPa ?? 0xa5] ?? 0;
      if (pCh >= 33 && cCh >= 33 && pCh !== cCh) {
        return `FORK ${String.fromCharCode(pCh)}/${String.fromCharCode(cCh)}`;
      }
      return 'FORK';
    }
    if (preset === 'wait_io') {
      const p0State = st.ram0?.[meta.pcb0Addr ?? 216] ?? 1;
      const stLbl = p0State === 2 ? 'WAIT' : p0State === 0 ? 'EXIT' : 'RUN';
      return `${stLbl} KB:${st.kbLen ?? 0}`;
    }
    if (preset === 'exec_wait') {
      const p0State = st.ram0?.[meta.pcb0Addr ?? 220] ?? 1;
      return p0State === 3 ? 'EXEC/WAIT' : 'EXEC';
    }
    if (preset === 'fs_inode') {
      return `FS D:${fmtHex2(st.diskPtr ?? 0).slice(2)}`;
    }
    if (preset === 'fs_rw_close') {
      const used = (st.ram0?.[meta.fdTableAddr ?? 208] ?? 0) !== 0;
      const off = st.ram0?.[(meta.fdTableAddr ?? 208) + 3] ?? 0;
      return `FS ${used ? `FD:${off}` : 'CLS'}`;
    }
    if (preset === 'arksh_finale') {
      const cur = st.ram0?.[meta.curPcbAddr ?? 237] ?? 230;
      return cur === (meta.pcb1Addr ?? 234) ? 'cat' : 'arksh';
    }
    return '';
  }

  _notifyLiveState() {
    if (!this.stage) return;
    const st = this.asmState || {};
    const crt = st.crtText || '';
    const lastChar = crt.length > 0 ? crt.charCodeAt(crt.length - 1) & 0xff : 0;
    const bits = [];
    for (let b = 0; b < 8; b++) bits.push((lastChar >> b) & 1);
    this.cb.onLiveState?.({
      inputs: [st.pc ?? 0],
      outputs: bits,
      unstable: Boolean(st.unstable),
      osTelemetry: {
        crtText: crt,
        kMode: st.kMode ?? 1,
        pc: st.pc ?? 0,
        sp: st.sp ?? 0xf0,
        trapCause: st.trapCauseName || 'NONE',
        irqCount: st.irqCount ?? 0,
        faultCount: st.faultCount ?? 0,
        diskPtr: st.diskPtr ?? 0,
        bankedRam: Boolean(this.stage?.asmProgramSpec?.bankedRam),
        ramBank: st.ramBank ?? 0,
        hudTag: this._computeHudTag(st),
      },
    });
  }

  _getSiliconCounts() {
    const stats = this._hw?.siliconStats;
    const nandCount = stats?.nandCount ?? this._hw?.metrics?.nandCount ?? 6294;
    const swCount = stats?.swCount ?? this._hw?.metrics?.swCount ?? nandCount * 2;
    const pullCount = stats?.pullCount ?? this._hw?.metrics?.pullCount ?? nandCount;
    return { nandCount, swCount, pullCount };
  }

  getExportPayload() {
    const rowMap = buildArk8OsRowMap(this.stage, this.slots);
    return {
      customChips: this._hw?.workingChips || this.customChips,
      romCircuit: null,
      romRows: rowMap,
      romArch: 'ark8_os',
      bankedRam: Boolean(this.stage?.asmProgramSpec?.bankedRam),
      stageTitle: this.stage ? `STAGE ${this.stage.code} ${this.stage.revealedTitle || this.stage.title}` : '',
    };
  }

  _getMemoryTabDefs(st) {
    const spec = this.stage?.asmProgramSpec || {};
    const preset = spec.memInspectorPreset;
    const meta = spec.kernelMeta || {};
    if (spec.bankedRam) {
      if (this.memBankView === 1) {
        return [
          { id: 'b1_p0', label: 'P0 40..7F', start: 0x40, length: 64, bank: 1 },
          { id: 'b1_p1', label: 'P1 80..BF', start: 0x80, length: 64, bank: 1 },
          { id: 'b1_hi', label: '上位 C0..EF', start: 0xc0, length: 48, bank: 1 },
        ];
      }
      return [
        { id: 'b0_ctrl', label: '制御 D0..EF', start: 0xd0, length: 32, bank: 0 },
        { id: 'b0_stk', label: 'スタック E0..EF', start: 0xe0, length: 16, bank: 0 },
        { id: 'b0_code', label: '命令 00..1F', start: 0x00, length: 32, bank: 0 },
      ];
    }
    if (preset === 'disk_boot') {
      const target = meta.diskBootTargetAddr ?? 0x40;
      return [
        { id: 'sandbox', label: `展開 ${fmtHex2(target).slice(2)}..${fmtHex2(target + 31).slice(2)}`, start: target, length: 32 },
        { id: 'stack', label: 'スタック E0..EF', start: 0xe0, length: 16 },
        { id: 'data', label: 'Boot 00..1F', start: 0x00, length: 32 },
      ];
    }
    if (preset === 'stack_abi') {
      const bufAddr = (st?.ram?.[meta.outBufPtrAddr ?? 81] || meta.safeBufAddr || meta.outBufAddr || 0x60) & 0xff;
      return [
        { id: 'stack', label: 'スタック E0..EF', start: 0xe0, length: 16 },
        { id: 'data', label: `安全領域 ${fmtHex2(bufAddr).slice(2)}..${fmtHex2((bufAddr + 15) & 0xff).slice(2)}`, start: bufAddr, length: 16 },
        { id: 'sandbox', label: '引数 50..5F', start: 0x50, length: 16 },
      ];
    }
    if (preset === 'malloc_strdup') {
      const hStart = meta.heapPoolStart ?? 0x70;
      const hLen = meta.heapPoolLength ?? 32;
      const sStart = meta.staticStrAddr ?? 0x50;
      return [
        { id: 'data', label: `ヒープ ${fmtHex2(hStart).slice(2)}..${fmtHex2((hStart + hLen - 1) & 0xff).slice(2)}`, start: hStart, length: hLen },
        { id: 'sandbox', label: `静的 ${fmtHex2(sStart).slice(2)}..${fmtHex2((sStart + 15) & 0xff).slice(2)}`, start: sStart, length: 16 },
        { id: 'stack', label: 'スタック E0..EF', start: 0xe0, length: 16 },
      ];
    }
    if (preset === 'kalloc') {
      const bStart = meta.bitmapStartAddr ?? 0x60;
      return [
        { id: 'data', label: `BMP ${fmtHex2(bStart).slice(2)}..${fmtHex2(bStart + 15).slice(2)}`, start: bStart, length: 16 },
        { id: 'stack', label: 'スタック E0..EF', start: 0xe0, length: 16 },
        { id: 'sandbox', label: 'コード 00..1F', start: 0x00, length: 32 },
      ];
    }
    if (preset === 'heap_stack') {
      const sBase = meta.sandboxBase ?? 0x80;
      const heapStart = (sBase + 32) & 0xff;
      return [
        { id: 'sandbox', label: `Heap/SP ${fmtHex2(heapStart).slice(2)}..${fmtHex2(heapStart + 31).slice(2)}`, start: heapStart, length: 32 },
        { id: 'data', label: 'BRK 60..6F', start: 0x60, length: 16 },
        { id: 'stack', label: 'カーネル E0..EF', start: 0xe0, length: 16 },
      ];
    }
    if (preset === 'syscall') {
      const sBase = meta.sandboxBase ?? 0x80;
      return [
        { id: 'sandbox', label: `砂箱 ${fmtHex2(sBase).slice(2)}..${fmtHex2(sBase + 31).slice(2)}`, start: sBase, length: 32 },
        { id: 'stack', label: 'スタック E0..EF', start: 0xe0, length: 16 },
        { id: 'data', label: 'カーネル 00..1F', start: 0x00, length: 32 },
      ];
    }
    if (preset === 'pcb_mt') {
      const pcbBase = meta.pcb0Addr ?? 96;
      const p0Base = st?.ram?.[(pcbBase + 1) & 0xff] || 128;
      const p1Base = st?.ram?.[((meta.pcb1Addr ?? (pcbBase + 8)) + 1) & 0xff] || 164;
      const pcbViewStart = Math.max(0, Math.min(224, pcbBase));
      return [
        { id: 'data', label: `PCB ${fmtHex2(pcbViewStart).slice(2)}..${fmtHex2(pcbViewStart + 31).slice(2)}`, start: pcbViewStart, length: 32 },
        { id: 'sandbox', label: `P0 ${fmtHex2(p0Base).slice(2)}..`, start: p0Base, length: 24 },
        { id: 'stack', label: `P1 ${fmtHex2(p1Base).slice(2)}..`, start: p1Base, length: 24 },
      ];
    }
    return [
      { id: 'stack', label: 'スタック E0..EF', start: 0xe0, length: 16 },
      { id: 'sandbox', label: '砂箱 40..5F', start: 0x40, length: 32 },
      { id: 'data', label: '電文 60..6F', start: spec.stringBaseAddr ?? 0x60, length: 16 },
    ];
  }

  _isRamWrittenNow(st, isStepping, addr, bank = 0) {
    if (!isStepping) return false;
    const a = addr & 0xff;
    const b = bank === 1 ? 1 : 0;
    const curArr = b === 1 ? st.ram1 : st.ram0 || st.ram;
    const prevArr = b === 1 ? st.ram1Before : st.ram0Before || st.ramBefore;
    return (
      (curArr?.[a] ?? 0) !== (prevArr?.[a] ?? 0) ||
      (st.memWrite?.region === 'RAM' && st.memWrite?.addr === a && (st.memWrite?.bank ?? 0) === b)
    );
  }

  _extractRamAsciiPreview(ram, startAddr, maxLen = 10) {
    let out = '';
    for (let i = 0; i < maxLen; i++) {
      const v = ram?.[(startAddr + i) & 0xff] ?? 0;
      if (v === 0) break;
      out += v >= 32 && v <= 126 ? String.fromCharCode(v) : '.';
    }
    return out;
  }

  _parseDiskMiniFs(disk) {
    const d = Array.isArray(disk) ? disk : [];
    const dirs = [];
    for (let i = 0; i < 8; i++) {
      const base = i * 4;
      const c0 = d[base] ?? 0;
      if (c0 === 0) break;
      const c1 = d[base + 1] ?? 0;
      const c2 = d[base + 2] ?? 0;
      const inodeId = d[base + 3] ?? 0;
      const name = [c0, c1, c2]
        .filter((c) => c >= 32 && c <= 126)
        .map((c) => String.fromCharCode(c))
        .join('');
      dirs.push({ idx: i, addr: base, name, inodeId });
    }
    const inodes = [];
    for (let id = 1; id < 8; id++) {
      const base = 0x20 + id * 4;
      const used = d[base] ?? 0;
      if (!used) continue;
      const type = d[base + 1] ?? 1;
      const size = d[base + 2] ?? 0;
      const blockAddr = d[base + 3] ?? 0;
      let text = '';
      if (type === 1 && size > 0) {
        for (let k = 0; k < Math.min(size, 16); k++) {
          const ch = d[(blockAddr + k) & 0xff] ?? 0;
          if (ch === 10) text += '↵';
          else if (ch >= 32 && ch <= 126) text += String.fromCharCode(ch);
          else if (ch === 0) text += '\\0';
          else text += '.';
        }
      }
      inodes.push({ id, addr: base, used, type, size, blockAddr, text });
    }
    return { dirs, inodes };
  }

  _decodeUnixProcState(stateVal, isCur) {
    if (stateVal === 0) return { label: 'EXITED', cls: 'dead' };
    if (stateVal === 2) return { label: 'WAIT_IO', cls: 'wait-io' };
    if (stateVal === 3) return { label: 'WAIT_CHILD', cls: 'wait-child' };
    if (isCur) return { label: 'RUN', cls: 'run' };
    return { label: 'READY', cls: 'ready' };
  }

  _renderWriteBlameBar(st, isStepping, showEmptyHint = false) {
    if (this.selectedBlameAddr === null || this.selectedBlameAddr === undefined) {
      if (!showEmptyHint) return '';
      return `<div class="os-blame-hint">${svgIcon('pin', 'xs')} セルをタップすると「最終書込命令（Write Blame）」と該当拍ジャンプを表示</div>`;
    }

    const isBanked = Boolean(this.stage?.asmProgramSpec?.bankedRam);
    const addr = this.selectedBlameAddr & 0xff;
    const bank = isBanked ? (this.selectedBlameBank === 1 ? 1 : 0) : 0;
    const bankPrefix = isBanked ? `B${bank} ` : '';
    const srcArr = bank === 1 ? st.ram1 : st.ram0 || st.ram;
    const curVal = srcArr?.[addr] ?? 0;
    const curAscii = curVal >= 32 && curVal <= 126 ? ` '${String.fromCharCode(curVal)}'` : '';
    const currentStepIdx = isStepping ? st.stepIdx : -1;
    const writer =
      currentStepIdx >= 0 ? getRamWriterAtStep(this.ramWriteLog, addr, currentStepIdx, bank) : null;

    if (writer) {
      const byteOff = (writer.pc << 1) & 0xff;
      const wAscii = writer.val >= 32 && writer.val <= 126 ? ` ('${String.fromCharCode(writer.val)}')` : '';
      const isHere = isStepping && st.stepIdx === writer.stepIdx;
      const instLabel = writer.name || writer.op || 'STOR';
      const modeTag = writer.kMode === 0 ? 'U' : 'K';
      return `
        <div class="os-blame-bar written" role="status" aria-live="polite">
          <div class="os-blame-text">
            ${svgIcon('pin', 'xs')} <b>[${bankPrefix}${fmtHex2(addr)}]</b> (${addr}) 最終書込: <b>#${writer.stepIdx + 1}拍</b> [${modeTag}] PC ${writer.pc} (${fmtHex2(byteOff)}) <code>${escapeHtml(instLabel)}</code> → <b>${fmtHex2(writer.val)}</b>${escapeHtml(wAscii)}
          </div>
          <div class="os-blame-actions">
            <button type="button" class="os-blame-jump-btn ${isHere ? 'here' : ''}" data-blame-jump="${writer.stepIdx}">
              ${isHere ? `${svgIcon('check', 'xs')} この拍を表示中` : `${svgIcon('play', 'xs')} その拍へジャンプ`}
            </button>
            <button type="button" class="os-blame-close" data-blame-close="1" aria-label="書込追跡を閉じる">${svgIcon('x', 'xs')}</button>
          </div>
        </div>
      `;
    }

    const nextWrite =
      Array.isArray(this.ramWriteLog) && this.ramWriteLog.length > 0
        ? this.ramWriteLog.find(
            (e) => e.addr === addr && (e.bank ?? 0) === bank && e.stepIdx > currentStepIdx
          ) || null
        : null;

    return `
      <div class="os-blame-bar virgin" role="status" aria-live="polite">
        <div class="os-blame-text">
          ${svgIcon('pin', 'xs')} <b>[${bankPrefix}${fmtHex2(addr)}]</b> (${addr}) 初期データ / 未書込（現在値 <b>${fmtHex2(curVal)}</b>${escapeHtml(curAscii)}）
        </div>
        <div class="os-blame-actions">
          ${
            nextWrite
              ? `<button type="button" class="os-blame-jump-btn future" data-blame-jump="${nextWrite.stepIdx}">${svgIcon('play', 'xs')} 書込(#${nextWrite.stepIdx + 1}拍)へ</button>`
              : ''
          }
          <button type="button" class="os-blame-close" data-blame-close="1" aria-label="書込追跡を閉じる">${svgIcon('x', 'xs')}</button>
        </div>
      </div>
    `;
  }

  _renderCycleDeltaBar(st, isStepping) {
    if (!isStepping) return '';
    const isBanked = Boolean(this.stage?.asmProgramSpec?.bankedRam);
    const chips = [];
    if (st.blockedAttack) {
      chips.push(`<span class="os-delta-chip fault">${svgIcon('shield', 'xs')} ${escapeHtml(st.trapEvent || 'FAULT')}遮断</span>`);
    } else if (st.trapEvent) {
      chips.push(`<span class="os-delta-chip trap">${svgIcon('bolt', 'xs')} ${escapeHtml(st.trapEvent)}</span>`);
    }
    if (st.kMode !== st.kModeBefore) {
      chips.push(`<span class="os-delta-chip ring">RING ${st.kModeBefore ? 'K' : 'U'}→${st.kMode ? 'K' : 'U'}</span>`);
    }
    if (isBanked && st.ramBank !== st.ramBankBefore) {
      chips.push(`<span class="os-delta-chip bank">BANK ${st.ramBankBefore ? 1 : 0}→${st.ramBank ? 1 : 0}</span>`);
    }
    const chRegs = Array.isArray(st.changedRegs) ? st.changedRegs : [];
    for (const r of chRegs) {
      const prev = st.regsBefore?.[r] ?? 0;
      const cur = st.regs?.[r] ?? 0;
      chips.push(`<span class="os-delta-chip reg">R${r} ${prev}→${cur}</span>`);
    }
    if (st.changedSp || st.sp !== st.spBefore) {
      chips.push(`<span class="os-delta-chip sp">SP ${st.spBefore}→${st.sp}</span>`);
    }
    if (st.memWrite) {
      if (st.memWrite.region === 'RAM') {
        const wVal = st.memWrite.val & 0xff;
        const wBank = st.memWrite.bank ?? 0;
        const wPrefix = isBanked ? `B${wBank}` : 'RAM';
        const wCh = wVal >= 32 && wVal <= 126 ? ` '${escapeHtml(String.fromCharCode(wVal))}'` : '';
        chips.push(
          `<button type="button" class="os-delta-chip mem os-ram-tap" data-ram-addr="${st.memWrite.addr}" data-ram-bank="${wBank}" data-blame-src="ram" title="タップして Write Blame を表示">${wPrefix}[${fmtHex2(st.memWrite.addr)}]←${fmtHex2(wVal)}${wCh}</button>`
        );
      } else {
        chips.push(`<span class="os-delta-chip mmio">MMIO[${fmtHex2(st.memWrite.addr)}]←${fmtHex2(st.memWrite.val)}</span>`);
      }
    }
    if (st.crtAppended) {
      const dispCrt = st.crtAppended === '\n' ? '\\n' : st.crtAppended;
      chips.push(`<span class="os-delta-chip crt">CRT+"${escapeHtml(dispCrt)}"</span>`);
    }
    if (st.halt) {
      chips.push(`<span class="os-delta-chip halt">${svgIcon('check', 'xs')} HALT</span>`);
    }
    if (chips.length === 0) {
      chips.push(`<span class="os-delta-chip pc">PC ${st.pc}→${st.pcNext}</span>`);
    }
    return `
      <div class="os-delta-bar" aria-label="1拍の変化サマリー">
        <span class="os-delta-lbl">今回変化</span>
        <div class="os-delta-chips">${chips.join('<span class="os-delta-dot" aria-hidden="true">·</span>')}</div>
      </div>
    `;
  }

  _renderFetchBoundaryStrip(st, isStepping, activeAddr, activePart, swCount) {
    const isBanked = Boolean(this.stage?.asmProgramSpec?.bankedRam);
    const loAddr = isStepping ? (st.physFetchAddr ?? ((activeAddr << 1) & 0xff)) : ((activeAddr << 1) & 0xff);
    const hiAddr = (loAddr + 1) & 0xff;
    const fetchArr = isBanked && isStepping && st.kModeBefore === 0 ? st.ram1 : st.ram0 || st.ram;
    const loVal = fetchArr?.[loAddr] ?? (activePart?.loByte ?? 0);
    const hiVal = fetchArr?.[hiAddr] ?? (activePart?.hiByte ?? 0);
    const execOp = activePart ? activePart.op : 'WAIT';
    const stats = this._hw?.siliconStats;
    const bankSw = stats?.bankRegSwCount ?? 566;
    const totalBoardSw = stats?.bankedBoardSwCount ?? 19446;
    const hwBoundaryDesc = isBanked
      ? `ARK8_OS_HW (${swCount.toLocaleString()}FET) / MMU / TMR / BUS / MMIO / REG×4 / RAM_BANK (REG_8B ${bankSw.toLocaleString()}FET · ボード計 ${totalBoardSw.toLocaleString()}FET) / SRAM_16B (9,156FET等価検証)`
      : `ARK8_OS_HW (${swCount.toLocaleString()}FET) / MMU / TMR / BUS / MMIO / REG×4 / SRAM_16B (9,156FET等価検証)`;
    const boardBoundaryDesc = isBanked
      ? '3拍フェッチ拍回し・2×256B バンクRAM (B0:Kernel / B1:User)・CRT/KB/Disk端末'
      : '3拍フェッチ拍回し・16バンクRAM配列・CRT/KB/Disk端末';
    const fetchBankTag = isBanked ? (isStepping && st.kModeBefore === 0 ? 'B1 ' : 'B0 ') : '';
    return `
      <details class="os-fetch-boundary" ${this.fetchDetailsOpen ? 'open' : ''}>
        <summary class="os-fetch-summary">
          <span class="os-fetch-sum-left">${svgIcon('bolt', 'xs')} 3拍フェッチ・実機境界${isBanked ? ` (${totalBoardSw.toLocaleString()}FET)` : ''}</span>
          <span class="os-fetch-sum-right">PC ${activeAddr} → ${fetchBankTag}${fmtHex2(loAddr)}/${fmtHex2(hiAddr)}</span>
        </summary>
        <div class="os-fetch-body">
          <div class="os-fetch-pipeline" aria-label="3拍マイクロサイクルパイプライン">
            <div class="os-fetch-phase t0">
              <strong>T0 FETCH_LO</strong>
              <span>MMU+BUS→IR_LO</span>
              <code>${fmtHex2(loAddr)}=${fmtHex2(loVal)}</code>
            </div>
            <span class="os-fetch-arrow" aria-hidden="true">▸</span>
            <div class="os-fetch-phase t1">
              <strong>T1 FETCH_HI</strong>
              <span>MMU+BUS→IR_HI</span>
              <code>${fmtHex2(hiAddr)}=${fmtHex2(hiVal)}</code>
            </div>
            <span class="os-fetch-arrow" aria-hidden="true">▸</span>
            <div class="os-fetch-phase t2">
              <strong>T2 EXEC</strong>
              <span>ARK8_OS_HW</span>
              <code>${escapeHtml(execOp)}</code>
            </div>
          </div>
          <div class="os-boundary-grid">
            <div class="os-boundary-row">
              <span class="os-bnd-tag hw">自作MOSFET実動</span>
              <span class="os-bnd-desc">${hwBoundaryDesc}</span>
            </div>
            <div class="os-boundary-row">
              <span class="os-bnd-tag brd">ボード制御</span>
              <span class="os-bnd-desc">${boardBoundaryDesc}</span>
            </div>
          </div>
        </div>
      </details>
    `;
  }

  _renderKernelTelemetryPanel(st, isStepping) {
    const spec = this.stage?.asmProgramSpec;
    const preset = spec?.memInspectorPreset;
    if (!preset) return '';
    const meta = spec.kernelMeta || {};
    const ram = st.ram || [];
    const ramBefore = st.ramBefore || [];
    const ktBlameHtml =
      this.selectedBlameAddr !== null && this._blamePlacement === 'kt'
        ? this._renderWriteBlameBar(st, isStepping, false)
        : '';

    if (preset === 'disk_boot') {
      const targetAddr = meta.diskBootTargetAddr ?? 0x40;
      const disk = st.disk || [];
      const payloadLen = disk[0] || (meta.diskLenExpected ? meta.diskLenExpected - 1 : 14);
      const totalBytes = payloadLen + 1;
      const dPtr = st.diskPtr ?? 0;
      const pct = Math.min(100, Math.round((dPtr / Math.max(1, totalBytes)) * 100));
      const diskCells = [];
      const showDiskN = Math.min(16, Math.max(totalBytes, 8));
      for (let i = 0; i < showDiskN; i++) {
        const b = disk[i] ?? 0;
        const isHead = i === dPtr;
        const isRead = i < dPtr;
        diskCells.push(
          `<span class="os-kt-byte ${isHead ? 'cur' : isRead ? 'done' : ''} ${i === 0 ? 'len-hdr' : ''}" title="DISK[${i}] = ${b} (${fmtHex2(b)})${i === 0 ? ' [バイト長]' : ''}">${b.toString(16).toUpperCase().padStart(2, '0')}</span>`
        );
      }
      const ramCells = [];
      const showRamN = Math.min(16, Math.max(payloadLen, 14));
      for (let i = 0; i < showRamN; i++) {
        const addr = (targetAddr + i) & 0xff;
        const val = ram[addr] ?? 0;
        const written = this._isRamWrittenNow(st, isStepping, addr);
        const sel = this.selectedBlameAddr === addr;
        ramCells.push(
          `<button type="button" class="os-kt-byte os-ram-tap ${written ? 'written' : val !== 0 ? 'loaded' : ''} ${sel ? 'blame-selected' : ''}" data-ram-addr="${addr}" data-blame-src="kt" title="RAM[${fmtHex2(addr)}] = ${fmtHex2(val)}（タップで書込追跡）">${val.toString(16).toUpperCase().padStart(2, '0')}</button>`
        );
      }
      return `
        <div class="os-kt-panel" aria-label="Diskブートローダ実機モニタ">
          <div class="os-kt-head">
            <span>${svgIcon('disk', 'xs')} DISK 0xF2 → RAM ${fmtHex2(targetAddr)} 展開モニタ</span>
            <span class="os-kt-pill ${dPtr >= totalBytes ? 'ok' : ''}">DPTR: ${dPtr}/${totalBytes}B (${pct}%)</span>
          </div>
          <div class="os-kt-bar-track"><div class="os-kt-bar-fill" style="width:${pct}%"></div></div>
          <div class="os-kt-row-lbl">DISK [0xF2]（先頭=サイズ${payloadLen}B / ▸DPTR=${dPtr}）</div>
          <div class="os-kt-byte-strip">${diskCells.join('')}</div>
          <div class="os-kt-row-lbl">展開先 RAM [${fmtHex2(targetAddr)}..${fmtHex2(targetAddr + showRamN - 1)}]（PC ${meta.diskBootTargetPc ?? 32}〜・タップで書込追跡）</div>
          <div class="os-kt-byte-strip">${ramCells.join('')}</div>
          ${ktBlameHtml}
        </div>
      `;
    }

    if (preset === 'stack_abi') {
      const bufAddr = (ram[meta.outBufPtrAddr ?? 81] || meta.safeBufAddr || meta.outBufAddr || 0x60) & 0xff;
      const savedSlotAddr = meta.savedSlotAddr ?? 238;
      const clobberChar = ram[meta.clobberCharAddr ?? 83] ?? 33;
      const savedVal = ram[savedSlotAddr] ?? 0;
      const isClobbered = clobberChar !== 0 && savedVal === clobberChar;
      const stackRoles = {
        0xef: 'main戻',
        0xee: isClobbered ? '!上書' : 'R1退避',
        0xed: 'out戻',
        0xec: 'inner枠',
        0xeb: '予備',
        0xea: '予備',
      };
      const stackCells = [];
      for (let addr = 0xea; addr <= 0xef; addr++) {
        const val = ram[addr] ?? 0;
        const ascii = val >= 32 && val <= 126 ? `'${String.fromCharCode(val)}'` : '';
        const isSp = st.sp === addr;
        const written = this._isRamWrittenNow(st, isStepping, addr);
        const sel = this.selectedBlameAddr === addr;
        const clobCell = addr === savedSlotAddr && isClobbered;
        const role = stackRoles[addr] || '';
        stackCells.push(`
          <button type="button"
            class="os-abi-cell os-ram-tap ${val !== 0 ? 'nonzero' : ''} ${isSp ? 'is-sp' : ''} ${clobCell ? 'clobbered' : ''} ${written ? 'written' : ''} ${sel ? 'blame-selected' : ''}"
            data-ram-addr="${addr}"
            data-blame-src="kt"
            title="RAM[${fmtHex2(addr)}] (${addr}) = ${fmtHex2(val)}${ascii ? ` ${ascii}` : ''} · ${role}（タップで書込追跡）">
            <span class="os-abi-addr">${isSp ? '▸SP' : fmtHex2(addr).slice(2)}</span>
            <strong class="os-abi-val">${val.toString(16).toUpperCase().padStart(2, '0')}${ascii ? `<em class="os-abi-ch">${escapeHtml(ascii.slice(1, -1))}</em>` : ''}</strong>
            <span class="os-abi-role">${escapeHtml(role)}</span>
          </button>
        `);
      }

      const bufRoles = ['[R2] inner', '[R2+1] R1', '[R2+2]', '[R2+3]'];
      const bufCells = [];
      for (let i = 0; i < 4; i++) {
        const addr = (bufAddr + i) & 0xff;
        const val = ram[addr] ?? 0;
        const ascii = val >= 32 && val <= 126 ? String.fromCharCode(val) : '';
        const written = this._isRamWrittenNow(st, isStepping, addr);
        const sel = this.selectedBlameAddr === addr;
        bufCells.push(`
          <button type="button"
            class="os-abi-cell safe os-ram-tap ${val !== 0 ? 'nonzero' : ''} ${written ? 'written' : ''} ${sel ? 'blame-selected' : ''}"
            data-ram-addr="${addr}"
            data-blame-src="kt"
            title="安全バッファ RAM[${fmtHex2(addr)}] (${addr}) = ${fmtHex2(val)}${ascii ? ` '${ascii}'` : ''}（タップで書込追跡）">
            <span class="os-abi-addr">${fmtHex2(addr)}</span>
            <strong class="os-abi-val">${val.toString(16).toUpperCase().padStart(2, '0')}${ascii ? `<em class="os-abi-ch">${escapeHtml(ascii)}</em>` : ''}</strong>
            <span class="os-abi-role">${escapeHtml(bufRoles[i])}</span>
          </button>
        `);
      }

      return `
        <div class="os-kt-panel" aria-label="呼出規約スタックと安全バッファモニタ">
          <div class="os-kt-head">
            <span>${svgIcon('layers', 'xs')} スタック ABI ＆ 呼出元安全バッファ</span>
            <span class="os-kt-pill ${isClobbered ? 'danger' : 'ok'}">${isClobbered ? `${svgIcon('alert', 'xs')} 0xEE上書('${escapeHtml(String.fromCharCode(clobberChar))}')` : `SP:${st.sp} (${fmtHex2(st.sp)})`}</span>
          </div>
          <div class="os-region-roles" aria-label="メモリ領域の役割">
            <span class="os-role-tag code">${svgIcon('fileText', 'xs')} コード 00..33</span>
            <span class="os-role-tag safe">${svgIcon('shield', 'xs')} 呼出元バッファ ${fmtHex2(bufAddr)}..</span>
            <span class="os-role-tag stk">${svgIcon('box', 'xs')} ↓スタック EF→E0</span>
          </div>
          <div class="os-kt-row-lbl">ハードウェアスタック [0xEA..0xEF]（${st.sp === 240 ? 'SP=0xF0 空' : `▸SP=${fmtHex2(st.sp)}`}・0xEEタップで上書犯人を追跡！）</div>
          <div class="os-abi-stack-grid">${stackCells.join('')}</div>
          <div class="os-kt-row-lbl">呼出元 安全バッファ [${fmtHex2(bufAddr)}..${fmtHex2((bufAddr + 3) & 0xff)}]（上書されずに生き残る領域）</div>
          <div class="os-abi-buf-grid">${bufCells.join('')}</div>
          ${ktBlameHtml}
        </div>
      `;
    }

    if (preset === 'malloc_strdup') {
      const staticAddr = meta.staticStrAddr ?? 0x50;
      const savedPtr = ram[meta.savedPtrAddr ?? 89] ?? 0;
      const chunks = Array.isArray(meta.chunks)
        ? meta.chunks
        : [
            { id: 0, headerAddr: 0x70, payloadAddr: 0x71, size: 15, label: 'CHUNK 0 (0x70)' },
            { id: 1, headerAddr: 0x80, payloadAddr: 0x81, size: 15, label: 'CHUNK 1 (0x80)' },
          ];
      const staticStr = this._extractRamAsciiPreview(ram, staticAddr, 6);
      const usedChunks = chunks.filter((c) => (ram[c.headerAddr] ?? 0) !== 0).length;

      const staticCells = [];
      for (let i = 0; i < 6; i++) {
        const addr = (staticAddr + i) & 0xff;
        const val = ram[addr] ?? 0;
        const disp = val === 0 ? '\\0' : val >= 32 && val <= 126 ? String.fromCharCode(val) : '.';
        const written = this._isRamWrittenNow(st, isStepping, addr);
        const sel = this.selectedBlameAddr === addr;
        staticCells.push(`
          <button type="button"
            class="os-heap-cell static os-ram-tap ${val !== 0 ? 'nonzero' : ''} ${written ? 'written' : ''} ${sel ? 'blame-selected' : ''}"
            data-ram-addr="${addr}"
            data-blame-src="kt"
            title="静的ソース RAM[${fmtHex2(addr)}] (${addr}) = ${fmtHex2(val)} (${disp})（タップで書込追跡）">
            <span class="os-heap-c-addr">${fmtHex2(addr).slice(2)}</span>
            <strong class="os-heap-c-val">${val.toString(16).toUpperCase().padStart(2, '0')}</strong>
            <span class="os-heap-c-ch">${escapeHtml(disp)}</span>
          </button>
        `);
      }

      const chunkCards = chunks
        .map((c) => {
          const hdrAddr = c.headerAddr & 0xff;
          const payAddr = c.payloadAddr & 0xff;
          const endAddr = (hdrAddr + (c.size ?? 15)) & 0xff;
          const hdrVal = ram[hdrAddr] ?? 0;
          const used = hdrVal !== 0;
          const hdrWritten = this._isRamWrittenNow(st, isStepping, hdrAddr);
          const hdrSel = this.selectedBlameAddr === hdrAddr;
          const payloadStr = this._extractRamAsciiPreview(ram, payAddr, 8);
          const isP1 = savedPtr === payAddr;

          const byteBtns = [];
          for (let i = 0; i < 8; i++) {
            const addr = (hdrAddr + i) & 0xff;
            const val = ram[addr] ?? 0;
            const isHdr = i === 0;
            const disp = isHdr
              ? used
                ? 'USE'
                : 'FRE'
              : val === 0
                ? '\\0'
                : val >= 32 && val <= 126
                  ? String.fromCharCode(val)
                  : '.';
            const written = this._isRamWrittenNow(st, isStepping, addr);
            const sel = this.selectedBlameAddr === addr;
            byteBtns.push(`
              <button type="button"
                class="os-heap-cell ${isHdr ? (used ? 'hdr-used' : 'hdr-free') : ''} os-ram-tap ${val !== 0 ? 'nonzero' : ''} ${written ? 'written' : ''} ${sel ? 'blame-selected' : ''}"
                data-ram-addr="${addr}"
                data-blame-src="kt"
                title="${isHdr ? 'チャンクヘッダ' : 'ペイロード'} RAM[${fmtHex2(addr)}] (${addr}) = ${fmtHex2(val)}（タップで書込追跡）">
                <span class="os-heap-c-addr">${isHdr ? 'HDR' : fmtHex2(addr).slice(2)}</span>
                <strong class="os-heap-c-val">${val.toString(16).toUpperCase().padStart(2, '0')}</strong>
                <span class="os-heap-c-ch">${escapeHtml(disp)}</span>
              </button>
            `);
          }

          return `
            <div class="os-heap-chunk ${used ? 'used' : 'free'} ${hdrWritten ? 'flash' : ''}">
              <div class="os-heap-chunk-head">
                <span class="os-heap-chunk-title">CHUNK ${c.id} (${fmtHex2(hdrAddr)}..${fmtHex2(endAddr)})${isP1 ? ' <em class="os-p1-tag">←p1</em>' : ''}</span>
                <div class="os-heap-chunk-meta">
                  <span class="os-heap-ascii">"${escapeHtml(payloadStr || '(空)')}"</span>
                  <button type="button" class="os-heap-hdr-badge ${used ? 'used' : 'free'} ${hdrSel ? 'blame-selected' : ''} os-ram-tap" data-ram-addr="${hdrAddr}" data-blame-src="kt" title="ヘッダ ${fmtHex2(hdrAddr)} の書込追跡">${used ? 'USED' : 'FREE'}</button>
                </div>
              </div>
              <div class="os-heap-chunk-bytes">${byteBtns.join('')}</div>
            </div>
          `;
        })
        .join('');

      return `
        <div class="os-kt-panel" aria-label="静的文字列とヒープチャンク実機モニタ">
          <div class="os-kt-head">
            <span>${svgIcon('memory', 'xs')} 静的ソース vs ヒープ (malloc / free / strdup)</span>
            <span class="os-kt-pill ${usedChunks === chunks.length ? 'danger' : 'ok'}">p1:${savedPtr ? fmtHex2(savedPtr) : '---'} · ${usedChunks}/${chunks.length}使用</span>
          </div>
          <div class="os-kt-row-lbl">${svgIcon('pin', 'xs')} 静的ソース [${fmtHex2(staticAddr)}..${fmtHex2(staticAddr + 5)}] ＝ "${escapeHtml(staticStr)}"（複製元・無傷保持）</div>
          <div class="os-heap-static-grid">${staticCells.join('')}</div>
          <div class="os-kt-row-lbl">${svgIcon('memory', 'xs')} ヒーププール（[0x70]/[0x71]タップで malloc→strdup→改変→free→再利用を追跡！）</div>
          <div class="os-heap-chunks">${chunkCards}</div>
          ${ktBlameHtml}
        </div>
      `;
    }

    if (preset === 'kalloc') {
      const start = meta.bitmapStartAddr ?? 96;
      const count = meta.bitmapCount ?? 4;
      const freeArg = ram[meta.freeArgAddr ?? 104] ?? 0;
      const names = meta.slotNames || ['SLOT 0', 'SLOT 1', 'SLOT 2', 'SLOT 3'];
      const slotCards = [];
      let usedCount = 0;
      for (let i = 0; i < count; i++) {
        const addr = (start + i) & 0xff;
        const val = ram[addr] ?? 0;
        const changed = this._isRamWrittenNow(st, isStepping, addr);
        const sel = this.selectedBlameAddr === addr;
        if (val !== 0) usedCount++;
        const shortName = String(names[i] || `SLOT ${i}`).split(' ')[0] + ' ' + i;
        slotCards.push(`
          <button type="button" class="os-slot-pill os-ram-tap ${val ? 'used' : 'free'} ${changed ? 'flash' : ''} ${sel ? 'blame-selected' : ''}" data-ram-addr="${addr}" data-blame-src="kt" title="${escapeHtml(names[i] || `SLOT ${i}`)} · RAM[${fmtHex2(addr)}]=${val}（タップで書込追跡）">
            <span class="os-slot-id">${escapeHtml(shortName)}</span>
            <strong class="os-slot-state">${val ? 'USED' : 'FREE'}</strong>
            <span class="os-slot-addr">${fmtHex2(addr)}=${val}</span>
          </button>
        `);
      }
      return `
        <div class="os-kt-panel" aria-label="物理メモリ4スロットビットマップ">
          <div class="os-kt-head">
            <span>${svgIcon('layers', 'xs')} 物理メモリ管理ビットマップ [${fmtHex2(start)}..${fmtHex2(start + count - 1)}]</span>
            <span class="os-kt-pill">使用 ${usedCount}/${count} · 解放引数: SLOT ${freeArg}</span>
          </div>
          <div class="os-slot-grid">${slotCards.join('')}</div>
          ${ktBlameHtml}
        </div>
      `;
    }

    if (preset === 'heap_stack') {
      const brkAddr = meta.brkAddr ?? 96;
      const initBrk = meta.initialBrk ?? 46;
      const limit = meta.sandboxLimit ?? 64;
      const brk = Math.min(limit, ram[brkAddr] ?? initBrk);
      const effSp = st.sp <= limit ? st.sp : limit;
      const freeBytes = Math.max(0, effSp - brk);
      const codePct = Math.round((initBrk / limit) * 100);
      const heapPct = Math.max(0, Math.round(((brk - initBrk) / limit) * 100));
      const stackPct = Math.max(0, Math.round(((limit - effSp) / limit) * 100));
      const freePct = Math.max(0, 100 - codePct - heapPct - stackPct);
      const oomNow = Boolean(st.crtText?.includes('!') || (isStepping && st.kMode !== 0 && st.pc >= 29 && st.pc <= 32));
      const brkSel = this.selectedBlameAddr === brkAddr;
      return `
        <div class="os-kt-panel" aria-label="ヒープ対スタック衝突ガードゲージ">
          <div class="os-kt-head">
            <span>${svgIcon('layers', 'xs')} 仮想空間 Heap↑ vs ↓Stack（LIMIT=${limit}B）</span>
            <span class="os-kt-pill ${oomNow ? 'danger' : 'ok'}">${oomNow ? `${svgIcon('shield', 'xs')} OOM衝突拒否!` : `空き ${freeBytes}B`}</span>
          </div>
          <div class="os-hs-gauge" title="CODE 0..${initBrk - 1} / HEAP ${initBrk}..${brk} / FREE ${freeBytes}B / STACK ${effSp}..${limit}">
            <div class="os-hs-seg code" style="width:${codePct}%">CODE</div>
            ${heapPct > 0 ? `<div class="os-hs-seg heap" style="width:${heapPct}%">HEAP↑</div>` : ''}
            ${freePct > 0 ? `<div class="os-hs-seg free" style="width:${freePct}%">${freeBytes}B</div>` : ''}
            ${stackPct > 0 ? `<div class="os-hs-seg stack" style="width:${stackPct}%">↓SP</div>` : ''}
          </div>
          <div class="os-hs-legend">
            <button type="button" class="os-hs-tag heap os-ram-tap ${brkSel ? 'blame-selected' : ''}" data-ram-addr="${brkAddr}" data-blame-src="kt" title="BRK保存先 RAM[${fmtHex2(brkAddr)}] の書込追跡">BRK[${brkAddr}]: <b>${brk}</b></button>
            <span class="os-hs-tag stack">SP[0xF6]: <b>${effSp}</b></span>
            <span class="os-hs-tag ${oomNow ? 'oom' : ''}">余裕: <b>${freeBytes}B</b></span>
          </div>
          ${ktBlameHtml}
        </div>
      `;
    }

    if (preset === 'syscall') {
      const initKeysStr = typeof spec.initialKeys === 'string' ? spec.initialKeys : '';
      const rem = st.kbLen ?? initKeysStr.length;
      const consumed = Math.max(0, initKeysStr.length - rem);
      const keyPills = initKeysStr
        .split('')
        .map((ch, idx) => {
          const cls = idx < consumed ? 'done' : idx === consumed ? 'next' : 'wait';
          return `<span class="os-kb-key ${cls}">${escapeHtml(ch)}</span>`;
        })
        .join('');
      const syscalls = meta.syscalls || [
        { num: 1, name: 'WRITE', desc: 'CRT' },
        { num: 2, name: 'READ', desc: 'KB' },
        { num: 3, name: 'EXIT', desc: 'HALT' },
      ];
      let activeSysNum = 0;
      if (isStepping) {
        if (st.trapEvent === 'SYSCALL') activeSysNum = st.regsBefore?.[0] ?? 0;
        else if (st.kModeBefore !== 0 && st.pc >= 8 && st.pc <= 11) activeSysNum = 1;
        else if (st.kModeBefore !== 0 && st.pc >= 16 && st.pc <= 19) activeSysNum = 2;
        else if (st.kModeBefore !== 0 && st.pc === 20) activeSysNum = 3;
      }
      const sysChips = syscalls
        .map((sc) => {
          const on = activeSysNum === sc.num;
          return `<span class="os-sys-chip ${on ? 'active' : ''}"><b>${sc.num}</b>:${escapeHtml(sc.name.replace(/^SYS_/, ''))}</span>`;
        })
        .join('');
      return `
        <div class="os-kt-panel" aria-label="キーボード0xF1とSYSCALL分岐モニタ">
          <div class="os-kt-head">
            <span>${svgIcon('keyboard', 'xs')} KB 0xF1 ＆ ${svgIcon('radio', 'xs')} SYSCALL 窓口</span>
            <span class="os-kt-pill ${rem === 0 ? 'ok' : ''}">残キー: ${rem}文字</span>
          </div>
          <div class="os-syscall-row">
            <div class="os-kb-strip" title="キーボード入力キュー (0xF1)">${keyPills || '<span class="dim">空</span>'}</div>
            <div class="os-sys-strip" title="SYSCALL番号 R0">${sysChips}</div>
          </div>
          ${ktBlameHtml}
        </div>
      `;
    }

    if (preset === 'pcb_mt') {
      const pcb0 = meta.pcb0Addr ?? 96;
      const pcb1 = meta.pcb1Addr ?? 104;
      const curPcb = ram[meta.curPcbAddr ?? 118] ?? pcb0;
      const labels = meta.procLabels || ['P0', 'P1'];
      const pcbs = [
        { idx: 0, addr: pcb0, name: labels[0] || 'P0' },
        { idx: 1, addr: pcb1, name: labels[1] || 'P1' },
      ];
      const pcbCardsHtml = pcbs
        .map(({ idx, addr, name }) => {
          const stateVal = ram[addr] ?? 0;
          const baseVal = ram[(addr + 1) & 0xff] ?? 0;
          const epcVal = ram[(addr + 2) & 0xff] ?? 0;
          const spVal = ram[(addr + 3) & 0xff] ?? 0;
          const isCur = curPcb === addr && stateVal !== 0;
          const stateText = stateVal === 0 ? 'DEAD' : isCur ? 'RUN' : 'READY';
          const stateCls = stateVal === 0 ? 'dead' : isCur ? 'run' : 'ready';
          const changed = isStepping && (ram[addr] !== ramBefore[addr] || ram[addr + 2] !== ramBefore[addr + 2]);
          const sel = this.selectedBlameAddr === addr;
          return `
            <button type="button" class="os-pcb-card os-ram-tap ${stateCls} ${changed ? 'flash' : ''} ${sel ? 'blame-selected' : ''}" data-ram-addr="${addr}" data-blame-src="kt" title="PCB${idx} 状態 @ RAM[${addr}]（タップで書込追跡）">
              <div class="os-pcb-top">
                <span class="os-pcb-name">${escapeHtml(name)}</span>
                <span class="os-pcb-state ${stateCls}">${stateText}</span>
              </div>
              <div class="os-pcb-meta">
                <span>BASE:<b>${fmtHex2(baseVal)}</b></span>
                <span>EPC:<b>${epcVal}</b></span>
                <span>SP:<b>${spVal}</b></span>
              </div>
            </button>
          `;
        })
        .join('');

      const extraPills = [];
      if (Array.isArray(meta.bitmapAddrs)) {
        meta.bitmapAddrs.forEach((bAddr, idx) => {
          const used = (ram[bAddr] ?? 0) !== 0;
          const chg = this._isRamWrittenNow(st, isStepping, bAddr);
          const sel = this.selectedBlameAddr === bAddr;
          extraPills.push(
            `<button type="button" class="os-mini-slot os-ram-tap ${used ? 'used' : 'free'} ${chg ? 'flash' : ''} ${sel ? 'blame-selected' : ''}" data-ram-addr="${bAddr}" data-blame-src="kt" title="物理スロット${idx} ビットマップ RAM[${bAddr}]=${ram[bAddr] ?? 0}（タップで書込追跡）">SLOT${idx}:${used ? 'USED' : 'FREE'}</button>`
          );
        });
      }
      if (meta.showDiskPtr) {
        const dp = st.diskPtr ?? 0;
        extraPills.push(
          `<span class="os-mini-slot disk ${dp >= 29 ? 'free' : 'used'}" title="Diskブートローダ読込ポインタ 0xF8">${svgIcon('disk', 'xs')} DPTR:${dp}/29</span>`
        );
      }

      return `
        <div class="os-kt-panel" aria-label="ライブPCBマルチタスクモニタ">
          <div class="os-kt-head">
            <span>${svgIcon('branch', 'xs')} PCB プロセス制御ブロック（実RAM直読）</span>
            <span class="os-kt-pill">IRQ:${st.irqCount ?? 0} · FLT:${st.faultCount ?? 0}</span>
          </div>
          <div class="os-pcb-grid">${pcbCardsHtml}</div>
          ${extraPills.length > 0 ? `<div class="os-pcb-extra">${extraPills.join('')}</div>` : ''}
          ${ktBlameHtml}
        </div>
      `;
    }

    // -------------------------------------------------------------------------
    // CHAPTER 6 LIVE UNIX TELEMETRY PRESETS (100% REAL st.ram0 / st.ram1 / st.disk)
    // -------------------------------------------------------------------------
    const ram0 = st.ram0 || ram;
    const ram0Before = st.ram0Before || ramBefore;
    const ram1 = st.ram1 || [];
    const disk = st.disk || [];

    if (preset === 'fork_clone') {
      const pcb0 = meta.pcb0Addr ?? 208;
      const pcb1 = meta.pcb1Addr ?? 216;
      const curPcb = ram0[meta.curPcbAddr ?? 224] ?? pcb0;
      const parentBase = meta.parentBase ?? 0x40;
      const childBase = meta.childBase ?? 0x80;
      const limit = meta.sandboxLimit ?? 48;
      const sharedVa = meta.sharedVa ?? 37;
      const parentPa = meta.parentPa ?? ((parentBase + sharedVa) & 0xff);
      const childPa = meta.childPa ?? ((childBase + sharedVa) & 0xff);
      const pVal = ram1[parentPa] ?? 0;
      const cVal = ram1[childPa] ?? 0;
      const pCh = pVal >= 32 && pVal <= 126 ? String.fromCharCode(pVal) : '.';
      const cCh = cVal >= 32 && cVal <= 126 ? String.fromCharCode(cVal) : '.';
      const pStr = this._extractRamAsciiPreview(ram1, (parentBase + 36) & 0xff, 6);
      const cStr = this._extractRamAsciiPreview(ram1, (childBase + 36) & 0xff, 6);
      const isolatedOk = pVal >= 33 && cVal >= 33 && pVal !== cVal;

      let clonedCount = 0;
      for (let i = 0; i < limit; i++) {
        if ((ram1[(childBase + i) & 0xff] ?? 0) !== 0) clonedCount++;
      }

      const renderBank1Slice = (baseAddr, otherBase, roleCls) => {
        const out = [];
        for (let off = 36; off <= 41; off++) {
          const addr = (baseAddr + off) & 0xff;
          const otherAddr = (otherBase + off) & 0xff;
          const val = ram1[addr] ?? 0;
          const otherVal = ram1[otherAddr] ?? 0;
          const disp = val === 0 ? '\\0' : val >= 32 && val <= 126 ? String.fromCharCode(val) : '.';
          const isShared = off === sharedVa;
          const isDiff = isShared && val !== 0 && otherVal !== 0 && val !== otherVal;
          const written = this._isRamWrittenNow(st, isStepping, addr, 1);
          const sel = this.selectedBlameAddr === addr && this.selectedBlameBank === 1;
          out.push(`
            <button type="button"
              class="os-heap-cell os-ram-tap ${roleCls} ${val !== 0 ? 'nonzero' : ''} ${isShared ? 'va-focus' : ''} ${isDiff ? 'pa-diff' : ''} ${written ? 'written' : ''} ${sel ? 'blame-selected' : ''}"
              data-ram-addr="${addr}"
              data-ram-bank="1"
              data-blame-src="kt"
              title="Bank 1 [${fmtHex2(addr)}] (VA ${off}) = ${fmtHex2(val)} (${disp})（タップで書込追跡）">
              <span class="os-heap-c-addr">${fmtHex2(addr).slice(2)}</span>
              <strong class="os-heap-c-val">${val.toString(16).toUpperCase().padStart(2, '0')}</strong>
              <span class="os-heap-c-ch">${escapeHtml(disp)}</span>
            </button>
          `);
        }
        return out.join('');
      };

      const labels = meta.procLabels || ['PID 0 (親 0x40)', 'PID 1 (子 0x80)'];
      const pcbCards = [
        { idx: 0, addr: pcb0, name: labels[0] || 'PID 0' },
        { idx: 1, addr: pcb1, name: labels[1] || 'PID 1' },
      ]
        .map(({ idx, addr, name }) => {
          const sVal = ram0[addr] ?? 0;
          const bVal = ram0[(addr + 1) & 0xff] ?? 0;
          const eVal = ram0[(addr + 2) & 0xff] ?? 0;
          const spVal = ram0[(addr + 3) & 0xff] ?? 0;
          const r0Addr = (addr + 4) & 0xff;
          const r0Val = ram0[r0Addr] ?? 0;
          const decState = this._decodeUnixProcState(sVal, curPcb === addr && sVal !== 0);
          const changed = isStepping && (ram0[addr] !== ram0Before[addr] || ram0[r0Addr] !== ram0Before[r0Addr]);
          const sel = this.selectedBlameAddr === r0Addr && this.selectedBlameBank === 0;
          return `
            <button type="button" class="os-pcb-card os-ram-tap ${decState.cls} ${changed ? 'flash' : ''} ${sel ? 'blame-selected' : ''}" data-ram-addr="${r0Addr}" data-ram-bank="0" data-blame-src="kt" title="PCB${idx}.r0 @ B0[${r0Addr}] = ${r0Val}（タップで書込追跡）">
              <div class="os-pcb-top">
                <span class="os-pcb-name">${escapeHtml(name)}</span>
                <span class="os-pcb-state ${decState.cls}">${decState.label}</span>
              </div>
              <div class="os-pcb-meta">
                <span>BASE:<b>${fmtHex2(bVal)}</b></span>
                <span>EPC:<b>${eVal}</b></span>
                <span>SP:<b>${spVal}</b></span>
                <span class="os-r0-pill ${r0Val === 1 ? 'parent' : r0Val === 0 ? 'child' : ''}">R0:<b>${r0Val}</b></span>
              </div>
            </button>
          `;
        })
        .join('');

      const pSel = this.selectedBlameAddr === parentPa && this.selectedBlameBank === 1;
      const cSel = this.selectedBlameAddr === childPa && this.selectedBlameBank === 1;
      return `
        <div class="os-kt-panel ch6-panel" aria-label="fork親子複製とMMU物理分離モニタ">
          <div class="os-kt-head">
            <span>${svgIcon('branch', 'xs')} fork() 親子複製 ＆ MMU 物理分離</span>
            <span class="os-kt-pill ${isolatedOk ? 'ok' : ''}">${isolatedOk ? `${svgIcon('check', 'xs')} VA37 物理分離実証!` : `子複製 ${clonedCount}/${limit}B · B${st.ramBank ? 1 : 0}`}</span>
          </div>
          <div class="os-mmu-dual-card" aria-label="MMU 同一仮想番地 37 の物理分離比較">
            <button type="button" class="os-mmu-pa-box parent os-ram-tap ${pSel ? 'blame-selected' : ''}" data-ram-addr="${parentPa}" data-ram-bank="1" data-blame-src="kt" title="親 B1[${fmtHex2(parentPa)}] (VA ${sharedVa}) を書込追跡！">
              <span class="os-mmu-pa-lbl">親 VA ${sharedVa} → B1[${fmtHex2(parentPa)}]</span>
              <strong class="os-mmu-pa-val">${fmtHex2(pVal)} '${escapeHtml(pCh)}'</strong>
              <span class="os-mmu-pa-str">"${escapeHtml(pStr || '(未設定)')}"</span>
            </button>
            <div class="os-mmu-vs-badge ${isolatedOk ? 'ok' : ''}">${isolatedOk ? '≠ 別PA!' : 'VA 37'}</div>
            <button type="button" class="os-mmu-pa-box child os-ram-tap ${cSel ? 'blame-selected' : ''}" data-ram-addr="${childPa}" data-ram-bank="1" data-blame-src="kt" title="子 B1[${fmtHex2(childPa)}] (VA ${sharedVa}) を書込追跡！">
              <span class="os-mmu-pa-lbl">子 VA ${sharedVa} → B1[${fmtHex2(childPa)}]</span>
              <strong class="os-mmu-pa-val">${fmtHex2(cVal)} '${escapeHtml(cCh)}'</strong>
              <span class="os-mmu-pa-str">"${escapeHtml(cStr || '(未複製)')}"</span>
            </button>
          </div>
          <div class="os-fork-side-grid">
            <div class="os-fork-col">
              <div class="os-kt-row-lbl">親 Bank 1 [0x64..0x69]（タップで追跡）</div>
              <div class="os-fork-bytes">${renderBank1Slice(parentBase, childBase, 'static')}</div>
            </div>
            <div class="os-fork-col">
              <div class="os-kt-row-lbl">子 Bank 1 [0xA4..0xA9]（タップで追跡）</div>
              <div class="os-fork-bytes">${renderBank1Slice(childBase, parentBase, 'child-cell')}</div>
            </div>
          </div>
          <div class="os-pcb-grid">${pcbCards}</div>
          ${ktBlameHtml}
        </div>
      `;
    }

    if (preset === 'wait_io') {
      const pcb0 = meta.pcb0Addr ?? 216;
      const pcb1 = meta.pcb1Addr ?? 224;
      const curPcb = ram0[meta.curPcbAddr ?? 232] ?? pcb0;
      const labels = meta.procLabels || ['PID 0 (Proc A)', 'PID 1 (Proc B)'];
      const pcbCards = [
        { idx: 0, addr: pcb0, name: labels[0] || 'PID 0' },
        { idx: 1, addr: pcb1, name: labels[1] || 'PID 1' },
      ]
        .map(({ idx, addr, name }) => {
          const sVal = ram0[addr] ?? 0;
          const bVal = ram0[(addr + 1) & 0xff] ?? 0;
          const eVal = ram0[(addr + 2) & 0xff] ?? 0;
          const r1Val = ram0[(addr + 5) & 0xff] ?? 0;
          const r1Ch = r1Val >= 32 && r1Val <= 126 ? ` '${String.fromCharCode(r1Val)}'` : '';
          const decState = this._decodeUnixProcState(sVal, curPcb === addr && sVal !== 0);
          const changed = isStepping && (ram0[addr] !== ram0Before[addr] || ram0[(addr + 5) & 0xff] !== ram0Before[(addr + 5) & 0xff]);
          const sel = this.selectedBlameAddr === addr && this.selectedBlameBank === 0;
          return `
            <button type="button" class="os-pcb-card os-ram-tap ${decState.cls} ${changed ? 'flash' : ''} ${sel ? 'blame-selected' : ''}" data-ram-addr="${addr}" data-ram-bank="0" data-blame-src="kt" title="PCB${idx}.state @ B0[${addr}]（タップで書込追跡）">
              <div class="os-pcb-top">
                <span class="os-pcb-name">${escapeHtml(name)}</span>
                <span class="os-pcb-state ${decState.cls}">${decState.label}</span>
              </div>
              <div class="os-pcb-meta">
                <span>BASE:<b>${fmtHex2(bVal)}</b></span>
                <span>EPC:<b>${eVal}</b></span>
                <span>R1:<b>${r1Val}${escapeHtml(r1Ch)}</b></span>
              </div>
            </button>
          `;
        })
        .join('');

      const schedAll = Array.isArray(spec.scheduledKeys) ? spec.scheduledKeys : [];
      const remSchedCount = Array.isArray(st.scheduledKeysRemaining) ? st.scheduledKeysRemaining.length : schedAll.length;
      const deliveredCount = Math.max(0, schedAll.length - remSchedCount);
      const queuedNow = Array.isArray(st.kbQueue) ? st.kbQueue : [];
      const consumedCount = Math.max(0, deliveredCount - queuedNow.length);

      const schedPills = schedAll
        .map((entry, idx) => {
          const ch = typeof entry.key === 'string' ? entry.key : String.fromCharCode(Number(entry.key) & 0xff);
          let cls = 'sched-wait';
          let tag = `@${entry.cycle}拍`;
          if (idx < consumedCount) {
            cls = 'done';
            tag = '済';
          } else if (idx < deliveredCount) {
            cls = 'next';
            tag = '到着!';
          }
          return `<span class="os-kb-key ${cls}" title="予定キー '${escapeHtml(ch)}' (${entry.cycle}拍目に 0xF1 へ物理到着)">'${escapeHtml(ch)}' <small>${tag}</small></span>`;
        })
        .join('');

      return `
        <div class="os-kt-panel ch6-panel" aria-label="WAIT_IO待機キューとキーボード遅延入力モニタ">
          <div class="os-kt-head">
            <span>${svgIcon('keyboard', 'xs')} WAIT_IO 待機キュー ＆ 遅延キーボード 0xF1</span>
            <span class="os-kt-pill ${st.irqPin ? 'danger' : (st.irqCount ?? 0) > 0 ? 'ok' : ''}">${svgIcon('clock', 'xs')} IRQ:${st.irqCount ?? 0} · KB:${st.kbLen ?? 0}</span>
          </div>
          <div class="os-pcb-grid">${pcbCards}</div>
          <div class="os-waitio-bar">
            <span class="os-waitio-lbl">遅延キー 0xF1:</span>
            <div class="os-kb-strip">${schedPills || '<span class="dim">なし</span>'}</div>
            <span class="os-mini-slot ${st.irqPin ? 'used' : 'free'}">TMR:${st.tmrPeriod ? `${st.tmrCnt}/${st.tmrPeriod}` : 'OFF'}</span>
          </div>
          ${ktBlameHtml}
        </div>
      `;
    }

    if (preset === 'exec_wait') {
      const pcb0 = meta.pcb0Addr ?? 220;
      const pcb1 = meta.pcb1Addr ?? 228;
      const curPcb = ram0[meta.curPcbAddr ?? 236] ?? pcb0;
      const labels = meta.procLabels || ['PID 0 (親 0x40)', 'PID 1 (子 0x80)'];
      const pcbCards = [
        { idx: 0, addr: pcb0, name: labels[0] || 'PID 0' },
        { idx: 1, addr: pcb1, name: labels[1] || 'PID 1' },
      ]
        .map(({ idx, addr, name }) => {
          const sVal = ram0[addr] ?? 0;
          const bVal = ram0[(addr + 1) & 0xff] ?? 0;
          const eVal = ram0[(addr + 2) & 0xff] ?? 0;
          const spVal = ram0[(addr + 3) & 0xff] ?? 0;
          const decState = this._decodeUnixProcState(sVal, curPcb === addr && sVal !== 0);
          const changed = isStepping && (ram0[addr] !== ram0Before[addr] || ram0[(addr + 2) & 0xff] !== ram0Before[(addr + 2) & 0xff] || ram0[(addr + 3) & 0xff] !== ram0Before[(addr + 3) & 0xff]);
          const sel = this.selectedBlameAddr === addr && this.selectedBlameBank === 0;
          return `
            <button type="button" class="os-pcb-card os-ram-tap ${decState.cls} ${changed ? 'flash' : ''} ${sel ? 'blame-selected' : ''}" data-ram-addr="${addr}" data-ram-bank="0" data-blame-src="kt" title="PCB${idx} @ B0[${addr}]（タップで書込追跡）">
              <div class="os-pcb-top">
                <span class="os-pcb-name">${escapeHtml(name)}</span>
                <span class="os-pcb-state ${decState.cls}">${decState.label}</span>
              </div>
              <div class="os-pcb-meta">
                <span>BASE:<b>${fmtHex2(bVal)}</b></span>
                <span>EPC:<b>${eVal}</b></span>
                <span class="${idx === 1 && spVal === 44 ? 'os-sp-clean' : ''}">SP:<b>${spVal}</b></span>
              </div>
            </button>
          `;
        })
        .join('');

      const binAddr = 0x80;
      const binLen = disk[binAddr] ?? 0;
      const dPtr = st.diskPtr ?? 0;
      const diskCells = [];
      for (let i = 0; i < 16; i++) {
        const a = (binAddr + i) & 0xff;
        const b = disk[a] ?? 0;
        const isHead = dPtr === a;
        const isRead = dPtr > binAddr && a < dPtr;
        diskCells.push(
          `<span class="os-kt-byte ${isHead ? 'cur' : isRead ? 'done' : ''} ${i === 0 ? 'len-hdr' : ''}" title="DISK[${fmtHex2(a)}] = ${fmtHex2(b)}${i === 0 ? ' [バイト長]' : ''}">${b.toString(16).toUpperCase().padStart(2, '0')}</span>`
        );
      }
      const childCells = [];
      for (let i = 0; i < 16; i++) {
        const a = (0x80 + i) & 0xff;
        const v = ram1[a] ?? 0;
        const written = this._isRamWrittenNow(st, isStepping, a, 1);
        const sel = this.selectedBlameAddr === a && this.selectedBlameBank === 1;
        childCells.push(
          `<button type="button" class="os-kt-byte os-ram-tap ${written ? 'written' : v !== 0 ? 'loaded' : ''} ${sel ? 'blame-selected' : ''}" data-ram-addr="${a}" data-ram-bank="1" data-blame-src="kt" title="子 Bank 1 [${fmtHex2(a)}] = ${fmtHex2(v)}（タップで書込追跡）">${v.toString(16).toUpperCase().padStart(2, '0')}</button>`
        );
      }

      return `
        <div class="os-kt-panel ch6-panel" aria-label="fork exec wait 置換モニタ">
          <div class="os-kt-head">
            <span>${svgIcon('disk', 'xs')} exec() バイナリ置換 ＆ 親 wait() 回収</span>
            <span class="os-kt-pill ${dPtr >= binAddr + binLen && binLen > 0 ? 'ok' : ''}">DPTR:${fmtHex2(dPtr)} · B${st.ramBank ? 1 : 0}</span>
          </div>
          <div class="os-pcb-grid">${pcbCards}</div>
          <div class="os-kt-row-lbl">DISK 実行バイナリ [0x80..0x8F]（先頭=${binLen}B / ▸DPTR=${fmtHex2(dPtr)}）</div>
          <div class="os-kt-byte-strip">${diskCells.join('')}</div>
          <div class="os-kt-row-lbl">展開先 子 Bank 1 [0x80..0x8F]（タップで書込追跡）</div>
          <div class="os-kt-byte-strip">${childCells.join('')}</div>
          ${ktBlameHtml}
        </div>
      `;
    }

    if (preset === 'fs_inode') {
      const fdBase = meta.fdTableAddr ?? 208;
      const fdCount = meta.fdCount ?? 2;
      const { dirs, inodes } = this._parseDiskMiniFs(disk);
      const dPtr = st.diskPtr ?? 0;

      const dirChips = dirs
        .map((d) => {
          const hit = dPtr >= d.addr && dPtr < d.addr + 4;
          return `<span class="os-fs-chip dir ${hit ? 'active' : ''}"><b>${escapeHtml(d.name)}</b>→#${d.inodeId}</span>`;
        })
        .join('');

      const inodeChips = inodes
        .map((ino) => {
          const hit = dPtr >= ino.addr && dPtr < ino.addr + 4;
          return `<span class="os-fs-chip ino ${hit ? 'active' : ''}"><b>#${ino.id}</b> ${ino.size}B@${fmtHex2(ino.blockAddr)}</span>`;
        })
        .join('');

      const blockChips = inodes
        .filter((ino) => ino.type === 1)
        .map((ino) => {
          const hit = dPtr >= ino.blockAddr && dPtr < ino.blockAddr + Math.max(1, ino.size);
          return `<span class="os-fs-chip blk ${hit ? 'active' : ''}">${fmtHex2(ino.blockAddr)}:"<b>${escapeHtml(ino.text)}</b>"</span>`;
        })
        .join('');

      const fdCards = [];
      for (let i = 0; i < fdCount; i++) {
        const a = (fdBase + i * 4) & 0xff;
        const used = ram0[a] ?? 0;
        const blk = ram0[(a + 1) & 0xff] ?? 0;
        const sz = ram0[(a + 2) & 0xff] ?? 0;
        const off = ram0[(a + 3) & 0xff] ?? 0;
        const chg = isStepping && [0, 1, 2, 3].some((k) => ram0[(a + k) & 0xff] !== ram0Before[(a + k) & 0xff]);
        const sel = this.selectedBlameAddr === a && this.selectedBlameBank === 0;
        fdCards.push(`
          <button type="button" class="os-fd-card os-ram-tap ${used ? 'open' : 'free'} ${chg ? 'flash' : ''} ${sel ? 'blame-selected' : ''}" data-ram-addr="${a}" data-ram-bank="0" data-blame-src="kt" title="FD ${i} @ B0[${a}..${a + 3}]（タップで書込追跡）">
            <div class="os-fd-top">
              <span class="os-fd-name">FD ${i} [${a}]</span>
              <span class="os-fd-badge ${used ? 'open' : 'free'}">${used ? 'OPEN' : 'FREE'}</span>
            </div>
            <div class="os-fd-meta">
              <span>blk:<b>${fmtHex2(blk)}</b></span>
              <span>sz:<b>${sz}</b></span>
              <span>off:<b>${off}</b></span>
            </div>
          </button>
        `);
      }

      return `
        <div class="os-kt-panel ch6-panel" aria-label="UNIXファイルシステム鎖モニタ">
          <div class="os-kt-head">
            <span>${svgIcon('folder', 'xs')} UNIX FS鎖: Dir → Inode → Block → FD表</span>
            <span class="os-kt-pill">DPTR:${fmtHex2(dPtr)}</span>
          </div>
          <div class="os-fs-chain">
            <div class="os-fs-row"><span class="os-fs-lbl">Dir [0x00]</span><div class="os-fs-chips">${dirChips || '<span class="dim">空</span>'}</div></div>
            <div class="os-fs-row"><span class="os-fs-lbl">Inode[0x20]</span><div class="os-fs-chips">${inodeChips || '<span class="dim">空</span>'}</div></div>
            <div class="os-fs-row"><span class="os-fs-lbl">Block[0x40]</span><div class="os-fs-chips">${blockChips || '<span class="dim">空</span>'}</div></div>
          </div>
          <div class="os-fd-grid">${fdCards.join('')}</div>
          ${ktBlameHtml}
        </div>
      `;
    }

    if (preset === 'fs_rw_close') {
      const fdBase = meta.fdTableAddr ?? 208;
      const fdUsed = ram0[fdBase] ?? 0;
      const fdBlk = ram0[(fdBase + 1) & 0xff] ?? 0;
      const fdSz = ram0[(fdBase + 2) & 0xff] ?? 0;
      const fdOff = ram0[(fdBase + 3) & 0xff] ?? 0;
      const dPtr = st.diskPtr ?? 0;
      const { inodes } = this._parseDiskMiniFs(disk);

      const rebootRun = this.lastEvalResult?.rebootRun || null;
      const rebootBannerHtml = rebootRun
        ? (() => {
            const rebootCrt = rebootRun?.final?.crtText ?? '';
            const ok = Boolean(this.lastEvalResult?.passed);
            return `
              <div class="os-reboot-banner ${ok ? 'ok' : 'warn'}" role="status">
                <span class="os-reboot-main">${svgIcon('plug', 'xs')} 電源断(RAM全消去) → 再起動 → Disk読出: "<b>${escapeHtml(rebootCrt || '(空)')}</b>" ${ok ? `${svgIcon('check', 'xs')} 永続化実証！` : `${svgIcon('alert', 'xs')} 未達`}</span>
              </div>
            `;
          })()
        : '';

      const blockCards = inodes
        .filter((ino) => ino.type === 1)
        .map((ino) => {
          const isOpenBlk = fdUsed !== 0 && fdBlk === ino.blockAddr;
          const byteCells = [];
          for (let k = 0; k < Math.max(2, ino.size); k++) {
            const addr = (ino.blockAddr + k) & 0xff;
            const v = disk[addr] ?? 0;
            const ch = v >= 32 && v <= 126 ? String.fromCharCode(v) : '.';
            const isCur = isOpenBlk && fdOff === k;
            const isDone = isOpenBlk && k < fdOff;
            byteCells.push(
              `<span class="os-fs-blk-byte ${isCur ? 'cur' : isDone ? 'done' : ''}" title="DISK[${fmtHex2(addr)}] = ${fmtHex2(v)} '${escapeHtml(ch)}'">${escapeHtml(ch)}</span>`
            );
          }
          return `
            <div class="os-fs-rw-blk ${isOpenBlk ? 'active' : ''}">
              <span class="os-fs-rw-lbl">#${ino.id} ${fmtHex2(ino.blockAddr)} (${ino.size}B)</span>
              <div class="os-fs-rw-bytes">${byteCells.join('')}</div>
            </div>
          `;
        })
        .join('');

      const offAddr = (fdBase + 3) & 0xff;
      const fdSel = this.selectedBlameAddr === fdBase && this.selectedBlameBank === 0;
      const offSel = this.selectedBlameAddr === offAddr && this.selectedBlameBank === 0;
      return `
        <div class="os-kt-panel ch6-panel" aria-label="FDカーソルと不揮発ディスク書込モニタ">
          <div class="os-kt-head">
            <span>${svgIcon('disk', 'xs')} FD 読込/書込カーソル ＆ 不揮発 Disk 書戻し</span>
            <span class="os-kt-pill ${fdUsed ? 'ok' : ''}">FD0:${fdUsed ? `OPEN off=${fdOff}` : 'CLOSED'} · DPTR:${fmtHex2(dPtr)}</span>
          </div>
          ${rebootBannerHtml}
          <div class="os-fs-rw-fdbar">
            <button type="button" class="os-fd-mini os-ram-tap ${fdUsed ? 'open' : 'free'} ${fdSel ? 'blame-selected' : ''}" data-ram-addr="${fdBase}" data-ram-bank="0" data-blame-src="kt" title="FD0.used @ B0[${fdBase}]（タップで書込追跡）">used:<b>${fdUsed ? '1(OPEN)' : '0(CLOSED)'}</b></button>
            <span class="os-fd-mini">blk:<b>${fmtHex2(fdBlk)}</b></span>
            <span class="os-fd-mini">sz:<b>${fdSz}</b></span>
            <button type="button" class="os-fd-mini cur os-ram-tap ${offSel ? 'blame-selected' : ''}" data-ram-addr="${offAddr}" data-ram-bank="0" data-blame-src="kt" title="FD0.offset @ B0[${offAddr}]（タップで書込追跡）">offset:<b>${fdOff}</b></button>
          </div>
          <div class="os-fs-rw-grid">${blockCards}</div>
          ${ktBlameHtml}
        </div>
      `;
    }

    if (preset === 'arksh_finale') {
      const pcb0 = meta.pcb0Addr ?? 230;
      const pcb1 = meta.pcb1Addr ?? 234;
      const curPcb = ram0[meta.curPcbAddr ?? 237] ?? pcb0;
      const fdUsedAddr = meta.fdUsedAddr ?? 233;
      const fdRemAddr = meta.fdRemAddr ?? 238;
      const fdUsed = ram0[fdUsedAddr] ?? 0;
      const fdRem = ram0[fdRemAddr] ?? 0;
      const dPtr = st.diskPtr ?? 0;

      const p0State = ram0[pcb0] ?? 0;
      const p0Epc = ram0[(pcb0 + 2) & 0xff] ?? 0;
      const p1State = ram0[pcb1] ?? 0;
      const p1Epc = ram0[(pcb1 + 2) & 0xff] ?? 0;
      const dec0 = this._decodeUnixProcState(p0State, curPcb === pcb0 && p0State !== 0);
      const dec1 = this._decodeUnixProcState(p1State, curPcb === pcb1 && p1State !== 0);

      const cmdStr = this._extractRamAsciiPreview(ram1, (0x40 + 52) & 0xff, 8).replace(/\n/g, '↵');
      const { dirs, inodes } = this._parseDiskMiniFs(disk);
      const fsSummary = dirs
        .map((d) => {
          const ino = inodes.find((x) => x.id === d.inodeId);
          if (!ino) return `<span class="os-fs-chip dir">${escapeHtml(d.name)}</span>`;
          const isExec = ino.type === 2;
          const active = fdUsed === ino.blockAddr || (isExec && dPtr >= ino.blockAddr && dPtr < ino.blockAddr + ino.size + 1);
          return `<span class="os-fs-chip ${isExec ? 'ino' : 'blk'} ${active ? 'active' : ''}"><b>${escapeHtml(d.name)}</b>:${isExec ? `${ino.size}B ${svgIcon('bolt', 'xs')}` : `"${escapeHtml(ino.text)}"`}</span>`;
        })
        .join('');

      const p0Sel = this.selectedBlameAddr === pcb0 && this.selectedBlameBank === 0;
      const p1Sel = this.selectedBlameAddr === pcb1 && this.selectedBlameBank === 0;
      const fdSel = this.selectedBlameAddr === fdUsedAddr && this.selectedBlameBank === 0;
      const initCmd = typeof spec.initialKeys === 'string' ? spec.initialKeys.replace(/\n/g, '↵') : 'cat log↵';

      return `
        <div class="os-kt-panel ch6-panel arksh-finale-panel" aria-label="UNIX arksh 最終統合ダッシュボード">
          <div class="os-kt-head">
            <span>${svgIcon('shell', 'xs')} UNIX 対話シェル arksh 統合モニタ</span>
            <span class="os-kt-pill ${st.halt ? 'ok' : ''}">B${st.ramBank ? 1 : 0} · KB:${st.kbLen ?? 0} · DPTR:${fmtHex2(dPtr)}</span>
          </div>
          <div class="os-pcb-grid">
            <button type="button" class="os-pcb-card os-ram-tap ${dec0.cls} ${p0Sel ? 'blame-selected' : ''}" data-ram-addr="${pcb0}" data-ram-bank="0" data-blame-src="kt" title="arksh PCB0 @ B0[${pcb0}]（タップで書込追跡）">
              <div class="os-pcb-top">
                <span class="os-pcb-name">PID 0: arksh (0x40)</span>
                <span class="os-pcb-state ${dec0.cls}">${dec0.label}</span>
              </div>
              <div class="os-pcb-meta">
                <span>EPC:<b>${p0Epc}</b></span>
                <span>cmd:<b>"${escapeHtml(cmdStr || initCmd)}"</b></span>
              </div>
            </button>
            <button type="button" class="os-pcb-card os-ram-tap ${dec1.cls} ${p1Sel ? 'blame-selected' : ''}" data-ram-addr="${pcb1}" data-ram-bank="0" data-blame-src="kt" title="cat PCB1 @ B0[${pcb1}]（タップで書込追跡）">
              <div class="os-pcb-top">
                <span class="os-pcb-name">PID 1: cat (0x80)</span>
                <span class="os-pcb-state ${dec1.cls}">${dec1.label}</span>
              </div>
              <div class="os-pcb-meta">
                <span>EPC:<b>${p1Epc}</b></span>
                <span>FD1:<b>${fdUsed ? `${fmtHex2(fdUsed)} 残${fdRem}B` : 'CLOSED'}</b></span>
              </div>
            </button>
          </div>
          <div class="os-arksh-fs-bar">
            <button type="button" class="os-fd-mini os-ram-tap ${fdUsed ? 'open' : 'free'} ${fdSel ? 'blame-selected' : ''}" data-ram-addr="${fdUsedAddr}" data-ram-bank="0" data-blame-src="kt" title="FD1.used @ B0[${fdUsedAddr}]（タップで書込追跡）">FD1:${fdUsed ? fmtHex2(fdUsed) : 'FREE'}</button>
            <div class="os-fs-chips">${fsSummary}</div>
          </div>
          ${ktBlameHtml}
        </div>
      `;
    }

    return '';
  }

  _renderMemoryProbeCells(st, isStepping) {
    const isBanked = Boolean(this.stage?.asmProgramSpec?.bankedRam);
    const tabDefs = this._getMemoryTabDefs(st);
    const activeDef = tabDefs.find((t) => t.id === this.memTab) || tabDefs[0];
    const start = activeDef.start;
    const length = activeDef.length;
    const activeBank = isBanked ? (activeDef.bank ?? this.memBankView ?? 0) : 0;
    const srcArr = isBanked && activeBank === 1 ? st.ram1 : st.ram0 || st.ram;

    const cells = [];
    for (let i = 0; i < length; i++) {
      const addr = (start + i) & 0xff;
      const val = srcArr?.[addr] ?? 0;
      const written = this._isRamWrittenNow(st, isStepping, addr, activeBank);
      const isSp = (this.memTab === 'stack' || this.memTab === 'b0_stk') && activeBank === 0 && addr === st.sp;
      const isSelected = this.selectedBlameAddr === addr && (!isBanked || this.selectedBlameBank === activeBank);
      const ascii = val >= 32 && val <= 126 ? String.fromCharCode(val) : '';
      const addrHex = addr.toString(16).toUpperCase().padStart(2, '0');
      const valHex = val.toString(16).toUpperCase().padStart(2, '0');
      const bankTitle = isBanked ? `Bank ${activeBank} ` : '';
      cells.push(`
        <button type="button"
          class="os-mem-cell os-ram-tap ${val !== 0 ? 'nonzero' : ''} ${isSp ? 'is-sp' : ''} ${written ? 'written' : ''} ${isSelected ? 'blame-selected' : ''}"
          data-ram-addr="${addr}"
          data-ram-bank="${activeBank}"
          data-blame-src="ram"
          aria-pressed="${isSelected ? 'true' : 'false'}"
          title="${bankTitle}RAM[0x${addrHex}] (${addr}) = ${val} (0x${valHex})${ascii ? ` '${ascii}'` : ''}${isSp ? ' ← SP' : ''}（タップで書込追跡）">
          <span class="os-mem-addr">${isSp ? 'SP' : addrHex}</span>
          <strong class="os-mem-val">${valHex}</strong>
          ${ascii ? `<span class="os-mem-ascii">${escapeHtml(ascii)}</span>` : ''}
        </button>
      `);
    }
    return cells.join('');
  }

  _renderHardwarePanelInnerHtml() {
    const st = this.asmState;
    const isStepping = st.stepIdx >= 0;
    const activeAddr = isStepping ? st.pc : this.selectedAddr;
    const activePart = isStepping ? st.part : this._getCurrentSelectedPart();
    const decode =
      isStepping && st.dec
        ? st.dec
        : activePart && ARK8_OS_OPCODES[activePart.op]
          ? probeArk8OsInstructionDecode(this._hw, activePart)
          : null;
    const modeLabel = isStepping
      ? `実行 ${st.stepIdx + 1}/${this.asmTrace.length}拍目`
      : '編集中プレビュー';

    const { nandCount, swCount, pullCount } = this._getSiliconCounts();
    const spec = this.stage?.asmProgramSpec || {};
    const isBanked = Boolean(spec.bankedRam);
    const isArksh = spec.memInspectorPreset === 'arksh_finale';
    const decSummary = summarizeOsDecode(decode, activePart);
    const targetCrt = spec.targetCrt || '';
    const crtText = st.crtText || '';
    const crtHit = Boolean(targetCrt && crtText === targetCrt);
    const targetCrtDisp = targetCrt.replace(/\n/g, '↵');
    const isKernel = st.kMode !== 0;
    const isBank1 = Boolean(st.ramBank);
    const bankChanged = isStepping && st.ramBank !== st.ramBankBefore;
    const trapDisp = getTrapDisplay(st.trapCauseName, st.trapEvent);
    const spChanged = isStepping && st.sp !== st.spBefore;
    const mmuLabel =
      st.base || st.limit
        ? `${fmtHex2(st.base)}/${fmtHex2(st.limit)}`
        : 'OFF';
    const tmrLabel =
      st.tmrPeriod > 0
        ? `${st.tmrCnt}/${st.tmrPeriod}`
        : 'OFF';

    const ctrlBit = (label, bit) =>
      `<span class="asm-wire-led ${bit ? 'on' : 'off'}">${label}:${bit ? 1 : 0}</span>`;

    const regsHtml = [0, 1, 2, 3]
      .map((i) => {
        const val = st.regs[i] ?? 0;
        const prev = st.regsBefore[i] ?? 0;
        const changed = isStepping && val !== prev;
        const hex = fmtHex2(val);
        const chTag = val >= 33 && val <= 126 ? ` '${String.fromCharCode(val)}'` : '';
        return `
          <div class="ark8-reg-cell ${changed ? 'changed' : ''}" title="R${i} = ${val} (${hex}${chTag})">
            <span class="ark8-reg-name">R${i}</span>
            <strong class="ark8-reg-val">${val}</strong>
            <span class="ark8-reg-hex">${hex}${escapeHtml(chTag)}</span>
          </div>
        `;
      })
      .join('');

    const opNameDisp = activePart ? activePart.name : '空欄';
    const opBadgeColor = activePart?.color || '#33465a';
    const wordHex = activePart ? activePart.hex16 : '0x0000';
    const swKStr = swCount >= 10000 ? `${(swCount / 1000).toFixed(1)}kFET` : `${swCount}FET`;
    const tab = this.activeViewTab || 'main';

    return `
      <div class="asm-hw-head">
        <div class="asm-hw-title-wrap">
          <span class="asm-hw-title">${svgIcon('monitor', 'xs')} ARK-8 OS対応PC実機</span>
        </div>
        <div class="asm-hw-controls">
          <button type="button" class="asm-mini-ctrl" id="btn-asm-reset" title="ハードウェアRST (K=1, PC=0, SP=0xF0, CRT消去)" aria-label="ハードウェアリセット">${svgIcon('refresh', 'xs')}</button>
          <button type="button" class="asm-step-btn" id="btn-asm-step">${svgIcon('bolt', 'xs')} 1拍実行</button>
        </div>
      </div>

      <div class="os-tab-panel ${tab === 'main' ? 'is-active' : 'hidden'}" data-os-panel="main">
        <div class="asm-hw-chain" aria-label="ARK-8 OS対応PC ハードウェア内部回路インスペクタ">
          <button type="button" class="asm-inspect-btn" data-inspect-chip="MMU_8B" title="自作 Base/Limit メモリ保護ユニット (MMU_8B) の内部回路を見る">${svgIcon('search', 'xs')} <span>MMU</span></button>
          <span class="asm-chain-arrow" aria-hidden="true">▸</span>
          <button type="button" class="asm-inspect-btn" data-inspect-chip="PRIV_CTRL" title="自作 K/U 特権リング制御器 (PRIV_CTRL) の内部回路を見る">${svgIcon('search', 'xs')} <span>PRIV</span></button>
          <span class="asm-chain-arrow" aria-hidden="true">▸</span>
          <button type="button" class="asm-inspect-btn cpu" id="btn-asm-inspect" data-inspect-chip="ARK8_OS_HW" title="自作 OS対応CPU (ARK8_OS_HW: ${nandCount} NAND = MOSFET ${swCount}個 ＋ 抵抗 ${pullCount}本)">
            ${svgIcon('search', 'xs')} <span>CPU (<span class="asm-cpu-nand-part">${nandCount}N · </span>${swKStr})</span>
          </button>
        </div>

        <div class="asm-hw-subtools">
          <button type="button" class="asm-subtool-btn blueprint" id="btn-asm-export-verilog" title="OS対応PC全MOSFET・抵抗ネットリストをVerilog HDL設計図として出力">
            ${svgIcon('save', 'xs')} 設計図(Verilog)
          </button>
          <button type="button" class="asm-subtool-btn" id="btn-os-open-isa" title="16命令ISA仕様とMMIOポート一覧を開く">
            ${svgIcon('book', 'xs')} 16命令表
          </button>
        </div>

        <!-- LIVE GLOWING EMERALD PHOSPHOR ASCII CRT SCREEN (MMIO 0xF0) -->
        <div class="os-crt-monitor ${isArksh ? 'unix-term' : ''}" role="region" aria-label="緑色蛍光ASCII CRTモニタ (MMIO 0xF0)">
          <div class="os-crt-head">
            <span>${svgIcon(isArksh ? 'shell' : 'terminal', 'xs')} ${isArksh ? 'ARK-OS UNIX TERMINAL · CRT 0xF0' : 'CRT 0xF0 · EMERALD PHOSPHOR'}${
              this.customChips?.CRT_CORE && !this.customChips.CRT_CORE.provisioned
                ? ' <span class="os-hw-forged-pill" title="EX-3 自作CRT_CORE (5,712 NAND) + FONT_ROM 換装済">自作CRT</span>'
                : ''
            }${
              this.customChips?.KEY_ASCII && !this.customChips.KEY_ASCII.provisioned
                ? ' <span class="os-hw-forged-pill kb" title="EX-1 自作KEY_ASCII (18 NAND) 換装済">自作KB</span>'
                : ''
            }</span>
            ${
              targetCrt
                ? `<span class="os-crt-target-pill ${crtHit ? 'hit' : ''}">${crtHit ? `${svgIcon('check', 'xs')} ` : '目標: '}"${escapeHtml(targetCrtDisp)}"</span>`
                : ''
            }
          </div>
          <div class="os-crt-screen">
            <div class="os-crt-line ${isArksh || crtText.includes('\n') ? 'multiline' : ''}">
              ${isArksh ? '' : '<span class="os-crt-prompt">ARK8-OS&gt;</span>'}
              <span class="os-crt-output ${crtText ? '' : 'empty'}">${
                crtText ? escapeHtml(crtText) : isArksh ? '$ STANDBY...' : 'STANDBY...'
              }<span class="os-crt-cursor" aria-hidden="true"></span></span>
            </div>
            <div class="os-crt-meta">
              <span>出力: ${crtText.length}文字${st.halt ? ' · HALT停止' : ''}</span>
              ${
                st.blockedCount > 0
                  ? `<span style="color:#ff9ea6;font-weight:900;">${svgIcon('shield', 'xs')} 不正攻撃遮断 ×${st.blockedCount}</span>`
                  : `<span>${isBanked ? 'MMIO 0xF0 · 2×256B BANK' : 'MMIO 0xF0'}</span>`
              }
            </div>
          </div>
        </div>

        <!-- LIVE OS HARDWARE STATUS STRIP -->
        <div class="os-hw-strip" aria-label="OS特権リング・MMU・スタック・トラップ状態">
          <span class="os-ring-badge ${isKernel ? 'kernel' : 'user'}" title="${isKernel ? 'カーネル特権モード (Ring 0 / K=1)' : 'ユーザー保護モード (Ring 3 / K=0)'}">
            ${svgIcon(isKernel ? 'shield' : 'terminal', 'xs')} ${isKernel ? 'K-MODE' : 'U-MODE'}
          </span>
          ${
            isBanked
              ? `<span class="os-bank-badge ${isBank1 ? 'bank1' : 'bank0'} ${bankChanged ? 'changed' : ''}" title="RAM_BANK [0xFA] 実REG_8B (0=Bank 0 カーネルRAM / 1=Bank 1 ユーザーRAM)">
                  ${svgIcon('branch', 'xs')} ${isBank1 ? 'BANK 1: USER' : 'BANK 0: KERNEL'}
                </span>`
              : ''
          }
          <span class="os-stat-pill">PC:<b>${isStepping ? `${st.pc}→${st.pcNext}` : st.pc}</b></span>
          <span class="os-stat-pill ${spChanged ? 'changed' : ''}" title="スタックポインタ SP (${st.sp})">SP:<b>${fmtHex2(st.sp)}</b></span>
          <span class="os-stat-pill" title="例外復帰先カウンタ EPC (${st.epc})">EPC:<b>${st.epc}</b></span>
          <span class="os-stat-pill mmu" title="MMU BASE / LIMIT">MMU:<b>${mmuLabel}</b></span>
          <span class="os-stat-pill tmr ${st.irqPin ? 'firing' : ''}" title="タイマー残拍 / 周期">TMR:<b>${tmrLabel}</b></span>
          <span class="os-trap-badge ${trapDisp.tone}" title="最新ハードウェアトラップ原因">TRAP:${trapDisp.label}</span>
        </div>

        <!-- 1-CYCLE DELTA FOCUS BAR (ONLY WHAT CHANGED ON THIS STEP!) -->
        ${this._renderCycleDeltaBar(st, isStepping)}
      </div>

      <div class="os-tab-panel ${tab === 'state' ? 'is-active' : 'hidden'}" data-os-panel="state">
        <!-- 3-PHASE FETCH (T0 FETCH_LO -> T1 FETCH_HI -> T2 EXEC) & ABSTRACTION BOUNDARY -->
        ${this._renderFetchBoundaryStrip(st, isStepping, activeAddr, activePart, swCount)}

        <!-- LIVE CHAPTER 5/6 KERNEL TELEMETRY PANEL (100% REAL RAM/DISK/KB STATE) -->
        ${this._renderKernelTelemetryPanel(st, isStepping)}

        <!-- 16-BIT INSTRUCTION & INST_DEC16 DECODE BRIDGE -->
        <div class="asm-bus-bridge ark8-bridge">
          <div class="asm-bus-source">
            <span class="asm-bus-mode">${svgIcon(isStepping ? 'bolt' : 'radio', 'xs')} ${escapeHtml(modeLabel)}</span>
            <span class="asm-bus-inst" style="background:${opBadgeColor}">${activeAddr}番: ${escapeHtml(opNameDisp)}</span>
            <span class="ark8-hex-pill" title="16bit機械語">${escapeHtml(wordHex)}</span>
          </div>
          ${
            decode
              ? `<div class="ark8-dec-strip">
                  ${ctrlBit('REG_WE', decode.regWe)}
                  ${ctrlBit('MEM_WE', decode.memWe)}
                  ${ctrlBit('CALL', decode.call)}
                  ${ctrlBit('RET', decode.ret)}
                  ${ctrlBit('SYS', decode.sys)}
                  ${ctrlBit('IRET', decode.iret)}
                  ${ctrlBit('PRIV', decode.priv)}
                </div>`
              : ''
          }
          <div class="ark8-dec-summary">${escapeHtml(decSummary)}</div>
        </div>

        <!-- LIVE REGFILE_4 (JTAG-PROBED DIRECTLY FROM ARK8_OS_HW MOSFETS) -->
        <div class="ark8-state-section">
          <div class="ark8-section-head">
            <span>${svgIcon('cpu', 'xs')} REGFILE_4（4本レジスタ）</span>
            <span class="ark8-pc-badges">
              ${st.halt ? `<span class="ark8-badge halt">HALT</span>` : `<span class="ark8-badge ${isKernel ? 'pc' : 'on'}">${isKernel ? 'K=1' : 'K=0'}</span>`}
            </span>
          </div>
          <div class="ark8-regs-grid">${regsHtml}</div>
        </div>
      </div>

      <div class="os-tab-panel ${tab === 'ram' ? 'is-active' : 'hidden'}" data-os-panel="ram">
        <!-- COMPACT UNIFIED 256B RAM / DUAL-BANK 2x256B RAM PROBE -->
        <div class="ark8-state-section">
          <div class="ark8-section-head">
            <span>${svgIcon('memory', 'xs')} ${isBanked ? `物理RAM 2×256B (B${this.memBankView})` : '統一RAM 256B'}</span>
            ${
              isBanked
                ? `<div class="os-bank-switcher" role="group" aria-label="表示バンク切替">
                    <button type="button" class="os-bank-sw-btn ${this.memBankView === 0 ? 'active bank0' : ''}" data-mem-bank="0">B0:Kernel</button>
                    <button type="button" class="os-bank-sw-btn ${this.memBankView === 1 ? 'active bank1' : ''}" data-mem-bank="1">B1:User</button>
                  </div>`
                : ''
            }
            <div class="os-mem-tabs" role="tablist" aria-label="RAM表示領域切替">
              ${this._getMemoryTabDefs(st)
                .map(
                  (tabDef) =>
                    `<button type="button" class="os-mem-tab ${this.memTab === tabDef.id ? 'active' : ''}" data-mem-tab="${tabDef.id}">${escapeHtml(tabDef.label)}</button>`
                )
                .join('')}
            </div>
          </div>
          <div class="os-mem-grid">${this._renderMemoryProbeCells(st, isStepping)}</div>
          ${this._blamePlacement === 'kt' && this.selectedBlameAddr !== null ? '' : this._renderWriteBlameBar(st, isStepping, true)}
        </div>
      </div>
    `;
  }

  _bindHardwarePanelEvents(panelEl) {
    if (!panelEl) return;
    panelEl.querySelector('#btn-asm-step')?.addEventListener('click', () => this.stepOnce());
    panelEl.querySelector('#btn-asm-reset')?.addEventListener('click', () => this.resetPc());
    panelEl.querySelector('#btn-asm-export-verilog')?.addEventListener('click', () => {
      this.cb.onSound?.('switch');
      this.cb.onExportSilicon?.(this.getExportPayload());
    });
    panelEl.querySelector('#btn-os-open-isa')?.addEventListener('click', () => {
      this.cb.onSound?.('switch');
      this.cb.onOpenSpec?.();
    });
    panelEl.querySelectorAll('[data-mem-bank]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextBank = Number(btn.dataset.memBank) === 1 ? 1 : 0;
        if (nextBank === this.memBankView) return;
        this.memBankView = nextBank;
        const defs = this._getMemoryTabDefs(this.asmState);
        this.memTab = defs[0]?.id || (nextBank === 1 ? 'b1_p0' : 'b0_ctrl');
        this.cb.onSound?.('switch');
        this._syncHardwarePanelInPlace();
      });
    });
    panelEl.querySelectorAll('[data-mem-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextTab = btn.dataset.memTab;
        if (!nextTab || nextTab === this.memTab) return;
        this.memTab = nextTab;
        this.cb.onSound?.('switch');
        this._syncHardwarePanelInPlace();
      });
    });
    panelEl.querySelectorAll('[data-ram-addr]').forEach((el) => {
      el.addEventListener('click', () => {
        const addr = Number(el.dataset.ramAddr);
        if (!Number.isInteger(addr) || addr < 0 || addr > 255) return;
        const bank = el.dataset.ramBank !== undefined ? (Number(el.dataset.ramBank) === 1 ? 1 : 0) : 0;
        this.selectedBlameAddr = addr;
        this.selectedBlameBank = bank;
        this._blamePlacement = el.dataset.blameSrc === 'kt' ? 'kt' : 'ram';
        if (this._blamePlacement === 'ram' && this.activeViewTab !== 'ram') {
          this._setActiveViewTab('ram');
        }
        this.cb.onSound?.('switch');
        this._syncHardwarePanelInPlace();
      });
    });
    panelEl.querySelectorAll('[data-blame-jump]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const targetIdx = Number(btn.dataset.blameJump);
        if (!Number.isInteger(targetIdx) || !this.asmTrace?.[targetIdx]) return;
        this.cb.onSound?.('clock');
        this.setTraceStep(targetIdx);
      });
    });
    panelEl.querySelectorAll('[data-blame-close]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.selectedBlameAddr = null;
        this.cb.onSound?.('switch');
        this._syncHardwarePanelInPlace();
      });
    });
    const fetchDetails = panelEl.querySelector('.os-fetch-boundary');
    if (fetchDetails) {
      fetchDetails.addEventListener('toggle', () => {
        this.fetchDetailsOpen = Boolean(fetchDetails.open);
      });
    }
    panelEl.querySelectorAll('[data-inspect-chip]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const chipId = btn.dataset.inspectChip || 'ARK8_OS_HW';
        this.cb.onSound?.('switch');
        this.cb.onInspectChip?.(chipId);
      });
    });
  }

  _setActiveViewTab(nextTab) {
    if (!['main', 'state', 'ram'].includes(nextTab)) return;
    this.activeViewTab = nextTab;
    if (!this.container) return;
    this.container.querySelectorAll('.os-view-tab[data-os-view-tab]').forEach((btn) => {
      const active = btn.dataset.osViewTab === nextTab;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    this.container.querySelectorAll('[data-os-panel]').forEach((panel) => {
      const show = panel.dataset.osPanel === nextTab;
      panel.classList.toggle('is-active', show);
      panel.classList.toggle('hidden', !show);
    });
  }

  _syncHardwarePanelInPlace() {
    const panelEl = this.container?.querySelector('.asm-hw-panel');
    if (!panelEl) return;
    panelEl.innerHTML = this._renderHardwarePanelInnerHtml();
    this._bindHardwarePanelEvents(panelEl);
  }

  _detectAddrFromTextareaCaret(textarea) {
    if (!textarea || !this.stage) return;
    const pos = textarea.selectionStart ?? 0;
    const lineIdx = textarea.value.slice(0, pos).split('\n').length - 1;
    const lineText = (textarea.value.split('\n')[lineIdx] || '').trim();
    const m = lineText.match(/^(?:0x([0-9a-fA-F]+)|(\d+))\s*:/);
    const rows = this.stage.asmProgramSpec?.rows || [];
    const candidate = m ? (m[1] ? parseInt(m[1], 16) : Number(m[2])) : lineIdx;
    const matchRow = rows.find((r) => r.addr === candidate);
    if (matchRow && !matchRow.locked) {
      this.selectedAddr = matchRow.addr;
    }
  }

  render() {
    if (!this.container || !this.stage) return;
    const spec = this.stage.asmProgramSpec;
    const rows = spec?.rows || [];
    const st = this.asmState;
    const isStepping = st.stepIdx >= 0;

    let editorContentHtml = '';
    if (this.editorMode === 'visual') {
      const lineItems = rows
        .map((r) => {
          const part = this._getRowPart(r);
          const isPcNow = isStepping && st.kModeBefore !== 0 && st.pc === r.addr;
          const isSelected = !r.locked && this.selectedAddr === r.addr;
          const opCls = part ? `op-${part.op.toLowerCase()}` : 'op-empty';
          const hex = part ? part.hex16 : '------';
          const commentText = r.label || (part ? part.comment : 'タップして16命令を書く');
          const operandText = part ? part.name.slice(part.op.length).trim() : '';
          const byteLo = (r.addr << 1) & 0xff;
          const byteHex = fmtHex2(byteLo);
          const byteHiHex = fmtHex2((byteLo + 1) & 0xff);
          const divider = getVectorSectionMeta(this.stage, r.addr);
          const dividerHtml = divider
            ? `<div class="os-vec-divider ${divider.cls}">${divider.icon ? `${svgIcon(divider.icon, 'xs')} ` : ''}<span>${escapeHtml(divider.title)}</span></div>`
            : '';

          return `
            ${dividerHtml}
            <button type="button"
              role="option"
              aria-selected="${isSelected ? 'true' : 'false'}"
              class="asm-code-row ark8-code-row os-code-row ${isSelected ? 'selected' : ''} ${isPcNow ? 'pc-active' : ''} ${r.locked ? 'locked' : ''} ${!part ? 'is-empty' : ''}"
              data-addr="${r.addr}"
              data-locked="${r.locked ? '1' : '0'}">
              <span class="asm-row-gutter os-dual-gutter" title="命令番号 PC ${r.addr} ／ 物理バイト番地 ${byteHex}..${byteHiHex}（1命令=2バイト）">
                ${r.locked ? `<span class="os-lock-icon" aria-label="固定行">${svgIcon('lock', 'xs')}</span>` : `<span class="asm-pc-arrow">${isPcNow ? svgIcon('play', 'xs') : isSelected ? '▸' : ''}</span>`}
                <span class="asm-addr-num">${r.addr}</span>
                <span class="os-byte-addr">${byteHex}</span>
              </span>
              <span class="asm-row-code ark8-row-code">
                ${
                  part
                    ? `<span class="asm-op-token ${opCls}">${escapeHtml(part.op)}</span>
                       ${operandText ? `<span class="asm-val-token">${escapeHtml(operandText)}</span>` : ''}`
                    : `<span class="asm-placeholder-token">---</span>`
                }
              </span>
              <span class="asm-row-bits ${part ? '' : 'empty'}" title="16bit機械語">${hex}</span>
              <span class="asm-row-comment">; ${escapeHtml(commentText)}</span>
            </button>
          `;
        })
        .join('');

      editorContentHtml = `<div class="asm-code-list" role="listbox" aria-label="ARK-8 OS 16命令アセンブリエディタ">${lineItems}</div>`;
    } else {
      const errBanner =
        this.textErrors.length > 0
          ? `<div class="asm-text-status err">! ${escapeHtml(this.textErrors[0].message)}</div>`
          : `<div class="asm-text-status ok">✓ アセンブルOK（16bit統一RAM機械語に変換完了 → 1拍実行またはテスト実行へ！）</div>`;

      const textExample =
        this.stage.chapter === 6
          ? '書式例: <code>STOR R0, [BANK]</code> / <code>LDR R0, [R1]</code> / <code>STR R0, [R2]</code> / <code>STOR R1, [DPTR]</code> / <code>LOAD R1, [DISK]</code>'
          : this.stage.chapter === 5
            ? '書式例: <code>LOAD R0, [DISK]</code> / <code>LOAD R2, [SP]</code> / <code>STOR R3, [BASE]</code> / <code>STR R2, [R1]</code> / <code>JNZ R2, 19</code>'
            : this.stage.id === 'stage_54'
              ? '書式例: <code>4: ADDI R3, 1</code> / <code>5: IRET</code> / <code>8: STOR R1, [0xF0]</code> / <code>12: LDI R0, \'!\'</code> / <code>14: HALT</code>'
              : '書式例: <code>0: LDI R1, 0x60</code> / <code>1: CALL 5</code> / <code>5: LDR R0, [R1]</code> / <code>8: STOR R0, [0xF0]</code> / <code>7: RET</code>';

      editorContentHtml = `
        <div class="asm-text-editor-wrap">
          <div class="asm-text-help">${textExample}</div>
          <textarea id="asm-raw-textarea" class="asm-raw-textarea" rows="${Math.max(8, rows.length + 1)}" spellcheck="false" autocomplete="off" autocapitalize="characters">${escapeHtml(this.rawText)}</textarea>
          ${errBanner}
        </div>
      `;
    }

    const toneIcon = this.statusTone === 'err' || this.statusTone === 'warn' ? 'alert' : this.statusTone === 'ok' ? 'check' : 'info';
    const statusBarHtml = this.statusMsg
      ? `<div class="asm-live-banner tone-${this.statusTone}">${svgIcon(toneIcon, 'xs')} <span>${escapeHtml(this.statusMsg)}</span></div>`
      : '';

    const addrMin = rows.length > 0 ? rows[0].addr : 0;
    const addrMax = rows.length > 0 ? rows[rows.length - 1].addr : 0;
    const kLibList = Array.isArray(spec?.kernelLib) ? spec.kernelLib : [];
    const kLibMods = [...new Set(kLibList.map((k) => k?.module).filter(Boolean))];
    const kLibBadgeHtml =
      kLibList.length > 0
        ? `<div class="os-klib-badge" title="これまでのステージで構築したカーネル基盤ルーチンが実RAM上に常駐稼働しています">
            <span class="os-klib-count">${svgIcon('layers', 'xs')} カーネル基盤 <b>${kLibList.length}命令</b> 稼働中</span>
            ${kLibMods.length > 0 ? `<span class="os-klib-mods">${escapeHtml(kLibMods.join(' · '))}</span>` : ''}
          </div>`
        : '';

    const tab = this.activeViewTab || 'main';
    this.container.innerHTML = `
      <div class="asm-ide-grid ark8-ide-grid os-ide-grid">
        <div class="os-view-tabs" role="tablist" aria-label="OS実機パネル切替">
          <button type="button" role="tab" class="os-view-tab ${tab === 'main' ? 'is-active' : ''}" data-os-view-tab="main" aria-selected="${tab === 'main' ? 'true' : 'false'}">${svgIcon('terminal', 'xs')} 実機・コード</button>
          <button type="button" role="tab" class="os-view-tab ${tab === 'state' ? 'is-active' : ''}" data-os-view-tab="state" aria-selected="${tab === 'state' ? 'true' : 'false'}">${svgIcon('activity', 'xs')} 状態・レジスタ</button>
          <button type="button" role="tab" class="os-view-tab ${tab === 'ram' ? 'is-active' : ''}" data-os-view-tab="ram" aria-selected="${tab === 'ram' ? 'true' : 'false'}">${svgIcon('memory', 'xs')} RAMメモリ</button>
        </div>

        <section class="asm-hw-panel ark8-hw-panel os-hw-panel">
          ${this._renderHardwarePanelInnerHtml()}
        </section>

        <section class="asm-editor-panel os-tab-panel ${tab === 'main' ? 'is-active' : 'hidden'}" data-os-panel="main">
          <div class="asm-editor-head">
            <div class="asm-editor-file">
              <span class="asm-file-dot"></span>
              <span class="asm-file-name">ark8_os.asm</span>
              <span class="asm-file-range" title="1命令=2バイト（PC×2 が物理RAM番地）">PC ${addrMin}〜${addrMax} · ${fmtHex2((addrMin << 1) & 0xff)}〜${fmtHex2(((addrMax << 1) + 1) & 0xff)}</span>
            </div>
            <div class="asm-editor-actions">
              ${
                this.allowTextMode
                  ? `<div class="asm-mode-toggle" role="group" aria-label="入力モード（Stage 70 ASM_SELF 解禁）">
                      <button type="button" class="asm-mode-btn ${this.editorMode === 'visual' ? 'active' : ''}" id="btn-asm-mode-visual" title="物理キーエンコーダ (ASM_ENC8) パレット入力">行入力</button>
                      <button type="button" class="asm-mode-btn ${this.editorMode === 'text' ? 'active' : ''}" id="btn-asm-mode-text" title="Stage 70 自作セルフホスト・アセンブラ(ASM_SELF)で解禁された直打ち入力">直打ち</button>
                    </div>`
                  : ''
              }
              <button type="button" class="asm-clear-btn ${this._clearArmed ? 'armed' : ''}" id="btn-asm-clear" title="${this._clearArmed ? 'もう1回押すと編集行を消去' : '編集可能な命令をクリア'}" aria-label="編集可能な命令をクリア">${this._clearArmed ? '消去?' : svgIcon('x', 'xs')}</button>
            </div>
          </div>
          <div class="asm-goal-strip">${svgIcon('target', 'xs')} <span>${escapeHtml(spec?.goalTitle || this.stage.plainGoal)}</span></div>
          ${kLibBadgeHtml}
          ${editorContentHtml}
          ${statusBarHtml}
        </section>
      </div>
    `;

    this._bindContainerEvents();
  }

  _bindContainerEvents() {
    this._bindHardwarePanelEvents(this.container.querySelector('.asm-hw-panel'));

    this.container.querySelectorAll('.os-view-tab[data-os-view-tab]').forEach((tabBtn) => {
      tabBtn.addEventListener('click', () => {
        const nextTab = tabBtn.dataset.osViewTab;
        if (!nextTab || nextTab === this.activeViewTab) return;
        this.cb.onSound?.('switch');
        this._setActiveViewTab(nextTab);
      });
    });

    this.container.querySelector('#btn-asm-clear')?.addEventListener('click', () => {
      if (!this._hasAnyInstruction()) {
        this.statusMsg = '消去する命令はありません（編集行はすでに空欄です）';
        this.statusTone = 'info';
        this.cb.onSound?.('switch');
        this.render();
        return;
      }
      if (!this._clearArmed) {
        this._clearArmed = true;
        this.statusMsg = CLEAR_ARM_MSG;
        this.statusTone = 'warn';
        this.cb.onSound?.('switch');
        clearTimeout(this._clearArmTimer);
        this._clearArmTimer = setTimeout(() => {
          if (this._clearArmed) this._disarmClear();
        }, 3200);
        this.render();
        return;
      }
      this.cb.onSound?.('switch');
      this.clearAll();
    });

    this.container.querySelectorAll('[data-editor-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextMode = btn.dataset.editorMode;
        if (nextMode === this.editorMode) return;
        this._disarmClear();
        this.cb.onSound?.('switch');
        if (nextMode === 'text' || this.textErrors.length === 0) {
          this.rawText = formatArk8OsProgramText(this.stage, this.slots);
          this.textErrors = [];
        }
        this.editorMode = nextMode;
        this.render();
        this.renderComposer();
      });
    });

    this.container.querySelectorAll('.asm-code-row').forEach((rowBtn) => {
      rowBtn.addEventListener('click', () => {
        this._disarmClear();
        const addr = Number(rowBtn.dataset.addr);
        if (rowBtn.dataset.locked === '1') {
          this.statusMsg = `${addr}番地はシステム固定コードです。空きベクタ行をタップして編集しよう！`;
          this.statusTone = 'info';
          this.cb.onSound?.('switch');
          this.render();
          return;
        }
        this.selectedAddr = addr;
        this.cb.onSound?.('switch');
        this.render();
        this.renderComposer();
      });
    });

    const textarea = this.container.querySelector('#asm-raw-textarea');
    if (textarea) {
      const syncCaretPreview = () => {
        const prevAddr = this.selectedAddr;
        this._detectAddrFromTextareaCaret(textarea);
        if (this.selectedAddr !== prevAddr) {
          this._syncHardwarePanelInPlace();
        }
      };
      textarea.addEventListener('click', syncCaretPreview);
      textarea.addEventListener('keyup', syncCaretPreview);
      textarea.addEventListener('input', () => {
        this._disarmClear();
        this.rawText = textarea.value;
        this._detectAddrFromTextareaCaret(textarea);
        const assembled = assembleArk8OsProgramText(this.rawText, this.stage);
        this.textErrors = assembled.errors;
        if (assembled.ok) {
          this.slots = assembled.slots;
          this._refreshInitHardwareState();
          this._resetExecution();
          this.cb.onSlotsChange?.({ ...this.slots });
          this._notifyLiveState();
          this._syncHardwarePanelInPlace();
        }
        const statusEl = this.container.querySelector('.asm-text-status');
        if (statusEl) {
          if (this.textErrors.length > 0) {
            statusEl.className = 'asm-text-status err';
            statusEl.textContent = `! ${this.textErrors[0].message}`;
          } else {
            statusEl.className = 'asm-text-status ok';
            statusEl.textContent = '✓ アセンブルOK（16bit統一RAM機械語に変換完了 → 1拍実行またはテスト実行へ！）';
          }
        }
      });
    }
  }

  renderComposer() {
    if (!this.paletteHost || !this.stage) return;

    if (this.editorMode === 'text') {
      this.paletteHost.innerHTML = `
        <div class="asm-composer-text-tip">
          <span>${svgIcon('keyboard', 'xs')} 直打ち中：<code>CALL 5</code> / <code>LDR R0, [R1]</code> / <code>STOR R0, [0xF0]</code> / <code>RET</code> / <code>IRET</code> / <code>HALT</code>（<code>'!'</code> や <code>0xF0</code> もOK）</span>
          <button type="button" class="asm-comp-help-btn" id="btn-asm-comp-isa">${svgIcon('book', 'xs')} 16命令表</button>
        </div>
      `;
      this.paletteHost.querySelector('#btn-asm-comp-isa')?.addEventListener('click', () => {
        this.cb.onSound?.('switch');
        this.cb.onOpenSpec?.();
      });
      return;
    }

    const curPart = this._getCurrentSelectedPart();
    const curOp = curPart?.op || null;
    const opDef = curOp ? ARK8_OS_OPCODES[curOp] : null;
    const curRd = curPart ? curPart.rd : 0;
    const curRs = curPart ? curPart.rs : 0;
    const curImm = curPart ? curPart.imm : 0;

    const opButtons = ARK8_OS_OP_ORDER.map((op, idx) => {
      const def = ARK8_OS_OPCODES[op];
      const active = curOp === op;
      const sep = idx === 8 ? '<span class="os-op-sep" aria-hidden="true"></span>' : '';
      return `
        ${sep}
        <button type="button"
          class="asm-op-btn ark8-op-btn ${active ? 'active' : ''}"
          data-asm-op="${op}"
          aria-pressed="${active ? 'true' : 'false'}"
          style="--op-color:${def.color}; --op-accent:${def.accent}">
          <span class="asm-op-btn-code">${op === 'SYSCALL' ? 'SYS' : op}</span>
          <span class="asm-op-btn-meta">${def.shortJa}</span>
        </button>
      `;
    }).join('');

    // Build Row 2 operands contextually based on selected opcode!
    let operandsHtml = '';
    if (!opDef) {
      operandsHtml = `<span class="ark8-comp-hint">上の16命令（右へスクロールで POP〜IRET）をタップして引数を設定</span>`;
    } else if (!opDef.usesRd && !opDef.usesRs && !opDef.usesImm) {
      const noArgText =
        curOp === 'HALT'
          ? 'HALT — 引数なし（特権：カーネルで安全停止／ユーザー実行は違反トラップ）'
          : curOp === 'RET'
            ? 'RET — 引数なし（スタックから戻り番地を取り出し PC へ復帰）'
            : 'IRET — 引数なし（特権：K←0へ降格し EPC 番地へ復帰）';
      operandsHtml = `<span class="ark8-comp-hint ok">${svgIcon('check', 'xs')} ${noArgText}</span>`;
    } else {
      const parts = [];
      if (opDef.usesRd) {
        const rdLbl =
          curOp === 'JNZ' ? '判定' : curOp === 'STR' ? '値Rd' : '先Rd';
        parts.push(`
          <div class="ark8-reg-picker" role="group" aria-label="${rdLbl}レジスタ選択">
            <span class="ark8-picker-lbl">${rdLbl}</span>
            ${[0, 1, 2, 3]
              .map(
                (r) =>
                  `<button type="button" class="ark8-reg-pill ${curRd === r ? 'active' : ''}" data-ark8-rd="${r}">R${r}</button>`
              )
              .join('')}
          </div>
        `);
      }
      if (opDef.usesRs) {
        const rsLbl =
          curOp === 'STOR'
            ? '元Rs'
            : curOp === 'PUSH'
              ? '値Rs'
              : curOp === 'LDR' || curOp === 'STR'
                ? '番地[Rs]'
                : '右Rs';
        parts.push(`
          <div class="ark8-reg-picker" role="group" aria-label="${rsLbl}レジスタ選択">
            <span class="ark8-picker-lbl">${rsLbl}</span>
            ${[0, 1, 2, 3]
              .map(
                (r) =>
                  `<button type="button" class="ark8-reg-pill rs ${curRs === r ? 'active' : ''}" data-ark8-rs="${r}">R${r}</button>`
              )
              .join('')}
          </div>
        `);
      }
      if (opDef.usesImm) {
        const maxVal = opDef.immMax || 255;
        const bitCount = maxVal > 127 ? 8 : maxVal > 15 ? 7 : 4;
        const immLbl =
          curOp === 'LOAD' || curOp === 'STOR'
            ? '番地'
            : curOp === 'JNZ' || curOp === 'CALL'
              ? '飛び先'
              : curOp === 'SYSCALL'
                ? '番号'
                : '即値';
        const dipSwitches = [];
        for (let b = bitCount - 1; b >= 0; b--) {
          const w = 1 << b;
          const isOn = Boolean((curImm >> b) & 1);
          dipSwitches.push(`
            <button type="button"
              class="asm-dip-sw ark8-dip-sw ${isOn ? 'on' : 'off'}"
              data-dip-bit="${b}"
              aria-pressed="${isOn ? 'true' : 'false'}"
              title="物理DIPスイッチ bit${b} (重み ${w})">
              <span class="asm-dip-led" aria-hidden="true"></span>
              <span class="asm-dip-w">${w}</span>
              <span class="asm-dip-v">${isOn ? '1' : '0'}</span>
            </button>
          `);
        }
        const isBankedStage = Boolean(this.stage?.asmProgramSpec?.bankedRam);
        const mmioChipsHtml =
          curOp === 'LOAD' || curOp === 'STOR'
            ? `<div class="os-mmio-presets" role="group" aria-label="MMIOポート早押し">
                ${MMIO_QUICK_PRESETS.filter(
                  (p) => (curOp === 'LOAD' ? p.forLoad : p.forStor) && (!p.bankedOnly || isBankedStage)
                )
                  .map(
                    (p) =>
                      `<button type="button" class="os-mmio-chip ${curImm === p.addr ? 'active' : ''}" data-mmio-addr="${p.addr}" title="${p.label} (0x${p.hex} / ${p.addr})">${p.label}</button>`
                  )
                  .join('')}
              </div>`
            : '';
        parts.push(`
          <div class="ark8-imm-group">
            <span class="ark8-picker-lbl">${immLbl}</span>
            <div class="asm-val-stepper">
              ${maxVal > 15 ? `<button type="button" class="asm-step-pm wide" data-asm-delta="-16" aria-label="16減らす">−16</button>` : ''}
              <button type="button" class="asm-step-pm" data-asm-delta="-1" aria-label="1減らす">−</button>
              <span class="asm-val-readout"><strong>${curImm}</strong></span>
              <button type="button" class="asm-step-pm" data-asm-delta="1" aria-label="1増やす">＋</button>
              ${maxVal > 15 ? `<button type="button" class="asm-step-pm wide" data-asm-delta="16" aria-label="16増やす">+16</button>` : ''}
            </div>
            <span class="os-imm-hex-tag">${escapeHtml(fmtImmHint(curOp, curImm))}</span>
            ${mmioChipsHtml}
            <div class="asm-dip-bank ark8-dip-bank" role="group" aria-label="${bitCount}bit物理DIPスイッチ">${dipSwitches.join('')}</div>
          </div>
        `);
      }
      operandsHtml = parts.join('');
    }

    this.paletteHost.innerHTML = `
      <div class="asm-composer ark8-composer os-composer">
        <div class="asm-comp-row asm-comp-ops ark8-comp-ops">
          <span class="asm-comp-addr-badge">${this.selectedAddr}番</span>
          ${opButtons}
          <button type="button" class="asm-comp-util" data-asm-act="clear" title="この行を消す" aria-label="この行を消す">${svgIcon('x', 'xs')}</button>
          <button type="button" class="asm-comp-util next-line" data-asm-act="next" title="次の編集行へ移動">次行↓</button>
        </div>
        <div class="asm-comp-row asm-comp-vals ark8-comp-vals">
          ${operandsHtml}
        </div>
      </div>
    `;

    // Keep currently active opcode scrolled smoothly into view on narrow phones
    const activeOpBtn = this.paletteHost.querySelector('.asm-op-btn.active');
    if (activeOpBtn && typeof activeOpBtn.scrollIntoView === 'function') {
      activeOpBtn.scrollIntoView({ behavior: 'auto', block: 'nearest', inline: 'nearest' });
    }

    this.paletteHost.querySelectorAll('[data-asm-op]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const op = btn.dataset.asmOp;
        this.cb.onSound?.('place');
        // Sensible default immediate when choosing STOR (0xF0 CRT) or LDI on empty row!
        let nextImm = curImm;
        if (!curOp && op === 'STOR') nextImm = MMIO_PORTS.CRT;
        this._setInstructionAt(this.selectedAddr, op, curRd, curRs, nextImm);
      });
    });

    this.paletteHost.querySelectorAll('[data-ark8-rd]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const rd = Number(btn.dataset.ark8Rd);
        this.cb.onSound?.('switch');
        this._setInstructionAt(this.selectedAddr, curOp || 'LDI', rd, curRs, curImm);
      });
    });

    this.paletteHost.querySelectorAll('[data-ark8-rs]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const rs = Number(btn.dataset.ark8Rs);
        this.cb.onSound?.('switch');
        this._setInstructionAt(this.selectedAddr, curOp || 'ADD', curRd, rs, curImm);
      });
    });

    this.paletteHost.querySelectorAll('[data-dip-bit]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const bitIdx = Number(btn.dataset.dipBit);
        const mod = (opDef?.immMax ?? 255) + 1;
        const nextImm = (curImm ^ (1 << bitIdx)) & (mod - 1);
        this.cb.onSound?.('switch');
        this._setInstructionAt(this.selectedAddr, curOp || 'LDI', curRd, curRs, nextImm);
      });
    });

    this.paletteHost.querySelectorAll('[data-mmio-addr]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextImm = Number(btn.dataset.mmioAddr) & 0xff;
        this.cb.onSound?.('switch');
        this._setInstructionAt(this.selectedAddr, curOp || 'LOAD', curRd, curRs, nextImm);
      });
    });

    this.paletteHost.querySelectorAll('[data-asm-delta]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const delta = Number(btn.dataset.asmDelta);
        const mod = (opDef?.immMax ?? 255) + 1;
        const nextImm = ((curImm + delta) % mod + mod) % mod;
        this.cb.onSound?.('switch');
        this._setInstructionAt(this.selectedAddr, curOp || 'LDI', curRd, curRs, nextImm);
      });
    });

    this.paletteHost.querySelector('[data-asm-act="clear"]')?.addEventListener('click', () => {
      this.cb.onSound?.('switch');
      this._setInstructionAt(this.selectedAddr, null, 0, 0, 0);
    });

    this.paletteHost.querySelector('[data-asm-act="next"]')?.addEventListener('click', () => {
      this._selectNextEditableAddr();
    });
  }
}
