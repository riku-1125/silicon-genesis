/**
 * SILICON GENESIS — 4-Mode Free Lab (`自由実験室`) Controller Methods
 *
 * Extracted from `src/main.js` for readability and maintainability.
 * Attached onto the app instance prototype via `Object.assign(App.prototype, freeLabMethods)`.
 * All state, DOM handles, and callbacks remain on `this` (zero behavior change).
 */

import { STAGES } from '../data/stages.js?v=71';
import {
  getPinWidth,
  getTotalPinBits,
  packBusVector,
  unpackBusVector,
  createEmptyCircuit,
  cloneCircuit,
} from '../engine/circuit.js';
import { compileCircuit } from '../engine/simulator.js';
import {
  persistSaveData,
  isChapter2Unlocked,
  isChapter3Unlocked,
  isChapter4Unlocked,
  isChapter6Unlocked,
  upsertLabSlot,
  deleteLabSlot,
} from '../state/storage.js?v=71';
import {
  SANDBOX_PIN_PROFILES,
  CIRCUIT_LAB_PRESETS,
  ARK4_LAB_PRESETS,
  ARK8_LAB_PRESETS,
  ARKOS_LAB_PRESETS,
  buildSandboxStageConfig,
} from '../data/sandboxPresets.js?v=71';
import { makeArk8OsInstruction, runArk8OsProgram } from '../engine/osHwRunner.js?v=71';
import { sound } from '../audio/sound.js?v=71';

export const freeLabMethods = {
  _initLabHosts() {
    const wbSection = this.dom.workbenchSection;
    if (!wbSection) return;
    let barHost = document.getElementById('lab-bar-host');
    if (!barHost) {
      barHost = document.createElement('div');
      barHost.id = 'lab-bar-host';
      barHost.className = 'lab-bar-host hidden';
      wbSection.prepend(barHost);
    }
    let termHost = document.getElementById('arksh-term-host');
    if (!termHost) {
      termHost = document.createElement('div');
      termHost.id = 'arksh-term-host';
      termHost.className = 'arksh-term-host hidden';
      wbSection.appendChild(termHost);
    }
    this.dom.labBarHost = barHost;
    this.dom.arkshTermHost = termHost;
  },

  _ensureLabState() {
    if (!this.save.labState || typeof this.save.labState !== 'object') {
      this.save.labState = {
        activeMode: 'circuit',
        pinProfileId: 'basic',
        customInputs: ['IN0', 'IN1', 'IN2', 'IN3', 'A', 'B', 'CLK'],
        customOutputs: ['OUT0', 'OUT1', 'OUT2', 'OUT3', 'Q'],
        arkshFs: null,
      };
    }
    if (!Array.isArray(this.save.labSlots)) {
      this.save.labSlots = [];
    }
    return this.save.labState;
  },

  _getLabUnlocks() {
    return {
      ark4: isChapter2Unlocked(this.save),
      ark8: isChapter3Unlocked(this.save),
      arkos: isChapter4Unlocked(this.save),
      arksh: isChapter6Unlocked(this.save),
    };
  },

  _getLabMode() {
    const lab = this._ensureLabState();
    const unlocks = this._getLabUnlocks();
    const mode = lab.activeMode || 'circuit';
    if (mode === 'ark4' && !unlocks.ark4) {
      lab.activeMode = 'circuit';
      return 'circuit';
    }
    if (mode === 'ark8' && !unlocks.ark8) {
      lab.activeMode = 'circuit';
      return 'circuit';
    }
    if (mode === 'arkos' && !unlocks.arkos) {
      lab.activeMode = 'circuit';
      return 'circuit';
    }
    return ['circuit', 'ark4', 'ark8', 'arkos'].includes(mode) ? mode : 'circuit';
  },

  _getDraftKey(stage = this.stage) {
    if (stage?.isSandbox) return `sandbox_${this._getLabMode()}`;
    return stage?.id || 'sandbox_circuit';
  },

  _buildCurrentSandboxStage(mode = this._getLabMode()) {
    const lab = this._ensureLabState();
    const unlocks = this._getLabUnlocks();
    if (mode === 'arkos') {
      const candidate = lab.arkosPreset || this._labArkosPresetId || 'hello_crt';
      const meta = ARKOS_LAB_PRESETS.find((p) => p.id === candidate);
      const safePreset =
        meta && (!meta.minChapter || meta.minChapter < 6 || unlocks.arksh) ? meta.id : 'hello_crt';
      this._labArkosPresetId = safePreset;
      return buildSandboxStageConfig('arkos', { arkosPreset: safePreset });
    }
    if (mode === 'circuit') {
      return buildSandboxStageConfig('circuit', {
        pinProfileId: lab.pinProfileId || 'basic',
        customInputs: lab.customInputs,
        customOutputs: lab.customOutputs,
      });
    }
    return buildSandboxStageConfig(mode);
  },

  _syncLabBar() {
    if (!this.labBar || !this.stage?.isSandbox) return;
    const lab = this._ensureLabState();
    const mode = this._getLabMode();
    const prof = SANDBOX_PIN_PROFILES[lab.pinProfileId] || SANDBOX_PIN_PROFILES.basic;
    const pinLabel = prof.id === 'custom'
      ? `カスタム (${(lab.customInputs || []).length}/${(lab.customOutputs || []).length})`
      : prof.id === 'bus4'
        ? '4bit束線'
        : prof.id === 'bus8'
          ? '8bit束線'
          : '基本';
    this.labBar.render({
      mode,
      unlocks: this._getLabUnlocks(),
      autoClkHz: this._labAutoClkHz,
      slotCount: (this.save.labSlots || []).length,
      arkshOpen: Boolean(this.arkshTerminal?.isOpen?.()),
      pinLabel,
    });
  },

  _syncSandboxStagePinsFromCircuit() {
    if (!this.stage?.isSandbox || this._getLabMode() !== 'circuit' || !this.circuit) return;
    const ins = Array.isArray(this.circuit.inputs) ? this.circuit.inputs : this.stage.inputs;
    const outs = Array.isArray(this.circuit.outputs) ? this.circuit.outputs : this.stage.outputs;
    const hasBus =
      Boolean(this.circuit.busMode) ||
      ins.some((p) => /\[\d+:\d+\]$/.test(p)) ||
      outs.some((p) => /\[\d+:\d+\]$/.test(p));
    this.stage = {
      ...this.stage,
      inputs: [...ins],
      outputs: [...outs],
      busMode: hasBus,
    };
    this.circuit.busMode = hasBus;
    this.inputBits = new Array(getTotalPinBits(ins)).fill(0);
    this.dom.btnClockPulse.classList.toggle('hidden', !ins.includes('CLK'));
    this.workbench.setContext({ stage: this.stage, inputBits: this.inputBits });
  },

  _switchLabMode(mode) {
    const unlocks = this._getLabUnlocks();
    if (mode === 'ark4' && !unlocks.ark4) {
      sound.playSwitch(false);
      this.showToast('第2章を解放するとARK-4モードが使えます');
      return;
    }
    if (mode === 'ark8' && !unlocks.ark8) {
      sound.playSwitch(false);
      this.showToast('第3章を解放するとARK-8モードが使えます');
      return;
    }
    if (mode === 'arkos' && !unlocks.arkos) {
      sound.playSwitch(false);
      this.showToast('第4章を解放するとOS・UNIXモードが使えます');
      return;
    }
    this._stopLabAutoClk();
    if (mode !== 'arkos' || !unlocks.arksh) {
      this.arkshTerminal?.close();
    }
    if (this._getLabMode() === 'circuit' && this.circuit) {
      this._saveDraft();
    }
    const lab = this._ensureLabState();
    lab.activeMode = mode;
    persistSaveData(this.save);
    sound.playSwitch(true);
    this.loadStage('sandbox', { autoIntro: false });
    requestAnimationFrame(() => this._fitActiveCanvas());
  },

  _cycleLabAutoClk() {
    if (!this.stage?.isSandbox || this._getLabMode() !== 'circuit') return;
    if (!this.stage.inputs.includes('CLK')) {
      this._stopLabAutoClk();
      sound.playSwitch(false);
      this.showToast('CLK端子がありません（ピン構成から追加できます）');
      return;
    }
    const nextHz = this._labAutoClkHz === 0 ? 1 : this._labAutoClkHz === 1 ? 4 : 0;
    this._stopLabAutoClk();
    this._labAutoClkHz = nextHz;
    if (nextHz > 0) {
      sound.playSwitch(true);
      this.pulseClock();
      this._labAutoClkTimer = setInterval(() => {
        if (!this.stage?.isSandbox || this._getLabMode() !== 'circuit' || document.hidden) {
          this._stopLabAutoClk();
          return;
        }
        if (!this.stage.inputs.includes('CLK')) {
          this._stopLabAutoClk();
          return;
        }
        this.pulseClock();
      }, Math.round(1000 / nextHz));
      this.showToast(`自動CLKを ${nextHz}Hz にしました`);
    } else {
      sound.playSwitch(false);
      this.showToast('自動CLKをOFFにしました');
    }
    this._syncLabBar();
  },

  _stopLabAutoClk() {
    if (this._labAutoClkTimer !== null) {
      clearInterval(this._labAutoClkTimer);
      this._labAutoClkTimer = null;
    }
    if (this._labAutoClkHz !== 0) {
      this._labAutoClkHz = 0;
      if (this.stage?.isSandbox) this._syncLabBar();
    }
  },

  _handleSandboxRunBtn() {
    const mode = this._getLabMode();
    if (mode === 'circuit') {
      if (this.stage.inputs.includes('CLK')) {
        this.pulseClock();
      } else {
        this._evaluateLive();
        this.showToast('CLK端子がありません（ピン構成から追加できます）');
      }
      return;
    }
    const ide = this._getActiveIde(this.stage);
    const res = ide?.runFree?.();
    if (res && !res.ok && res.error) {
      sound.playTestStep(0, false);
      this.showToast(`実行エラー: ${res.error}`);
    } else if (res?.unstable) {
      sound.playAlarm();
      this.showToast('発振を検出しました（配線・ループを確認してください）');
    } else {
      sound.playClockPulse();
      this.showToast(`自由実行完了（${res?.stepCount ?? 0}拍・合否判定なし）`);
    }
  },

  _openLabPinConfig() {
    const lab = this._ensureLabState();
    sound.playSwitch(true);
    this.modals.openLabPinConfigModal({
      profileId: lab.pinProfileId || 'basic',
      customInputs: lab.customInputs,
      customOutputs: lab.customOutputs,
      profiles: SANDBOX_PIN_PROFILES,
      onApply: ({ profileId, customInputs, customOutputs }) => {
        this._applyLabPinConfig({ profileId, customInputs, customOutputs });
      },
    });
  },

  _applyLabPinConfig({ profileId, customInputs, customOutputs }) {
    const lab = this._ensureLabState();
    this._pushUndo();
    lab.pinProfileId = profileId || 'basic';
    if (Array.isArray(customInputs) && customInputs.length > 0) {
      lab.customInputs = [...customInputs];
    }
    if (Array.isArray(customOutputs) && customOutputs.length > 0) {
      lab.customOutputs = [...customOutputs];
    }
    const nextStage = this._buildCurrentSandboxStage('circuit');
    const samePins =
      JSON.stringify(this.circuit?.inputs || []) === JSON.stringify(nextStage.inputs) &&
      JSON.stringify(this.circuit?.outputs || []) === JSON.stringify(nextStage.outputs);
    this.stage = nextStage;
    if (!this.stage.inputs.includes('CLK')) {
      this._stopLabAutoClk();
    }
    if (!samePins) {
      this.circuit = createEmptyCircuit(this.stage.inputs, this.stage.outputs, {
        busMode: Boolean(this.stage.busMode),
      });
    } else {
      this.circuit.busMode = Boolean(this.stage.busMode);
    }
    this.inputBits = new Array(getTotalPinBits(this.stage.inputs)).fill(0);
    this.dom.btnClockPulse.classList.toggle('hidden', !this.stage.inputs.includes('CLK'));
    this.workbench.clearSelection();
    this._saveDraft();
    this._rebuildSimulator({ reset: true });
    this.workbench.setContext({
      stage: this.stage,
      circuit: this.circuit,
      customChips: this.save.customChips,
      simulator: this.simulator,
      inputBits: this.inputBits,
      fit: true,
    });
    this._syncUndoBtn();
    this._syncLabBar();
    persistSaveData(this.save);
    this.showToast(
      samePins
        ? '端子構成を維持しました'
        : '端子構成を変更しました（↶ 戻すで前の回路へ戻れます）'
    );
  },

  _isCircuitSequential(circuit) {
    if (!circuit) return false;
    if ((circuit.inputs || []).includes('CLK')) return true;
    const seqRe = /(?:DFF|LATCH|REG_|PC_|SRAM|RAM|COUNTER|STACK|TMR_IRQ|IRQ_VEC|ARK4_|ARK8_)/i;
    if ((circuit.nodes || []).some((n) => seqRe.test(String(n.type || '')))) return true;
    const adj = new Map();
    for (const w of circuit.wires || []) {
      if (w.from?.kind === 'node' && w.to?.kind === 'node') {
        if (!adj.has(w.from.nodeId)) adj.set(w.from.nodeId, []);
        adj.get(w.from.nodeId).push(w.to.nodeId);
      }
    }
    const state = new Map();
    const hasCycle = (u) => {
      const s = state.get(u) || 0;
      if (s === 1) return true;
      if (s === 2) return false;
      state.set(u, 1);
      for (const v of adj.get(u) || []) {
        if (hasCycle(v)) return true;
      }
      state.set(u, 2);
      return false;
    };
    for (const id of adj.keys()) {
      if (hasCycle(id)) return true;
    }
    return false;
  },

  _formatLabPinCell(width, val) {
    if (width <= 1) return val ? '1' : '0';
    const mask = (1 << width) - 1;
    const v = (Number(val) || 0) & mask;
    return {
      bin: v.toString(2).padStart(width, '0'),
      hex: `0x${v.toString(16).toUpperCase().padStart(Math.ceil(width / 4), '0')}`,
      dec: v,
    };
  },

  _openLabTruthTable() {
    if (!this.circuit) return;
    sound.playSwitch(true);
    const inputs = this.stage?.inputs || this.circuit.inputs || [];
    const outputs = this.stage?.outputs || this.circuit.outputs || [];
    const totalInBits = getTotalPinBits(inputs);
    const isSeq = this._isCircuitSequential(this.circuit);
    const canEnumerate = !isSeq && totalInBits > 0 && totalInBits <= 6;

    if (canEnumerate) {
      let sim = null;
      try {
        sim = compileCircuit(this.circuit, this.save.customChips);
      } catch (err) {
        this.showToast(`真理値表エラー: ${err.message}`);
        return;
      }
      const inWidths = inputs.map((p) => getPinWidth(p));
      const outWidths = outputs.map((p) => getPinWidth(p));
      const totalRows = 1 << totalInBits;
      const rows = [];
      let unstableSeen = false;
      for (let mask = 0; mask < totalRows; mask++) {
        let shift = totalInBits;
        const inVals = inWidths.map((w) => {
          shift -= w;
          return (mask >> shift) & ((1 << w) - 1);
        });
        const flatIn = packBusVector(inputs, inVals);
        sim.reset();
        sim.evaluate(flatIn);
        if (sim.unstable) unstableSeen = true;
        const outVals = unpackBusVector(outputs, sim.getOutputs());
        rows.push({
          inputs: inVals.map((v, i) => this._formatLabPinCell(inWidths[i], v)),
          outputs: outVals.map((v, i) => this._formatLabPinCell(outWidths[i], v)),
        });
      }
      this.modals.openLabTruthTableModal({
        title: '真理値表（全パターン検証）',
        inputs,
        outputs,
        rows,
        isSequential: false,
        summary: unstableSeen
          ? `全${totalRows}パターンを評価しました（一部の行で発振を検出）`
          : `全${totalRows}入力パターンをシミュレーションしました。`,
      });
      return;
    }

    const inWidths = inputs.map((p) => getPinWidth(p));
    const outWidths = outputs.map((p) => getPinWidth(p));
    const curInVals = unpackBusVector(inputs, this.inputBits || []);
    const curOutVals = unpackBusVector(outputs, this.simulator ? this.simulator.getOutputs() : []);
    this.modals.openLabTruthTableModal({
      title: isSeq ? 'ライブ状態スナップショット（順序回路）' : 'ライブ入出力スナップショット',
      inputs,
      outputs,
      rows: [
        {
          label: 'LIVE',
          inputs: curInVals.map((v, i) => this._formatLabPinCell(inWidths[i], v)),
          outputs: curOutVals.map((v, i) => this._formatLabPinCell(outWidths[i], v)),
        },
      ],
      isSequential: true,
      summary: isSeq
        ? '順序回路（CLK/記憶/ループあり）のため、現在の入出力状態（bin / hex / dec）を表示しています。'
        : `入力合計が${totalInBits}ビットのため、現在のバス入出力（bin / hex / dec）を表示しています。`,
    });
  },

  _exportLabVerilog() {
    sound.playSwitch(true);
    const mode = this._getLabMode();
    if (mode !== 'circuit') {
      this._openSiliconExportModal();
      return;
    }
    this._openSiliconExportModal({
      customCircuit: cloneCircuit(this.circuit),
      customCircuitName: 'FREE_LAB_CIRCUIT',
      customInputs: [...(this.circuit?.inputs || [])],
      customOutputs: [...(this.circuit?.outputs || [])],
      romArch: 'custom',
      stageTitle: '自由実験室 (FREE LAB)',
    });
  },

  _openLabPresets() {
    const mode = this._getLabMode();
    const unlocks = this._getLabUnlocks();
    sound.playSwitch(true);
    let presets = [];
    if (mode === 'circuit') {
      presets = CIRCUIT_LAB_PRESETS.map((p) => {
        const missing = (p.requiresChips || []).filter((id) => !this.save.customChips?.[id]);
        return {
          ...p,
          locked: missing.length > 0,
          lockReason: missing.length > 0 ? `未作成: ${missing.join(', ')}` : '',
        };
      });
    } else if (mode === 'ark4') {
      presets = ARK4_LAB_PRESETS.map((p) => ({ ...p }));
    } else if (mode === 'ark8') {
      presets = ARK8_LAB_PRESETS.map((p) => ({ ...p }));
    } else if (mode === 'arkos') {
      presets = ARKOS_LAB_PRESETS.map((p) => {
        const locked = Boolean(p.minChapter >= 6 && !unlocks.arksh);
        return {
          ...p,
          locked,
          lockReason: locked ? '第6章解放で使用可能' : '',
        };
      });
    }
    this.modals.openLabPresetsModal({
      mode,
      presets,
      onSelect: (preset) => this._applyLabPreset(mode, preset),
    });
  },

  _applyLabPreset(mode, preset) {
    if (!preset) return;
    if (mode === 'circuit') {
      const lab = this._ensureLabState();
      this._pushUndo();
      let built = null;
      try {
        built = preset.buildCircuit();
      } catch (err) {
        this.showToast(`プリセット生成エラー: ${err.message}`);
        return;
      }
      lab.pinProfileId = preset.profileId || 'basic';
      this.stage = this._buildCurrentSandboxStage('circuit');
      this.circuit = cloneCircuit(built);
      this.circuit.busMode = Boolean(this.stage.busMode);
      this.inputBits = new Array(getTotalPinBits(this.stage.inputs)).fill(0);
      if (!this.stage.inputs.includes('CLK')) this._stopLabAutoClk();
      this.dom.btnClockPulse.classList.toggle('hidden', !this.stage.inputs.includes('CLK'));
      this.workbench.clearSelection();
      this._saveDraft();
      this._rebuildSimulator({ reset: true });
      this.workbench.setContext({
        stage: this.stage,
        circuit: this.circuit,
        customChips: this.save.customChips,
        simulator: this.simulator,
        inputBits: this.inputBits,
        fit: true,
      });
      this._syncUndoBtn();
      this._syncLabBar();
      persistSaveData(this.save);
      this.showToast(`プリセット「${preset.name}」を読み込みました`);
      return;
    }
    if (mode === 'ark4') {
      this.assemblyIde.loadPreset({ ...(preset.slots || {}) });
      this.showToast(`プリセット「${preset.name}」を読み込みました`);
      return;
    }
    if (mode === 'ark8') {
      const nextStage = buildSandboxStageConfig('ark8');
      if (preset.initialRam && nextStage.asmProgramSpec) {
        nextStage.asmProgramSpec = {
          ...nextStage.asmProgramSpec,
          initialRam: JSON.parse(JSON.stringify(preset.initialRam)),
        };
      }
      this.stage = nextStage;
      this.ark8Ide.loadPreset({ ...(preset.slots || {}) }, nextStage);
      this.showToast(`プリセット「${preset.name}」を読み込みました`);
      return;
    }
    if (mode === 'arkos') {
      const lab = this._ensureLabState();
      lab.arkosPreset = preset.id;
      this._labArkosPresetId = preset.id;
      this.stage = buildSandboxStageConfig('arkos', { arkosPreset: preset.id });
      this.ark8OsIde.loadPreset({ ...(preset.slots || {}) }, this.stage);
      persistSaveData(this.save);
      this.showToast(`プリセット「${preset.name}」を読み込みました`);
    }
  },

  _openLabSlots() {
    const mode = this._getLabMode();
    sound.playSwitch(true);
    this.modals.openLabSlotsModal({
      mode,
      slots: this.save.labSlots || [],
      currentName: '',
      onSave: (name) => {
        const id = `lab_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        let data = {};
        let meta = '';
        if (mode === 'circuit') {
          const lab = this._ensureLabState();
          data = {
            pinProfileId: lab.pinProfileId || 'basic',
            customInputs: [...(lab.customInputs || [])],
            customOutputs: [...(lab.customOutputs || [])],
            circuit: cloneCircuit(this.circuit),
          };
          meta = `${this.circuit?.nodes?.length || 0}部品 · ${this.circuit?.wires?.length || 0}配線`;
        } else {
          const slots = this._getActiveIde(this.stage)?.getDraftSlots?.() || {};
          const lineCount = Object.values(slots).filter(Boolean).length;
          data = {
            slots,
            arkosPreset: mode === 'arkos' ? this._labArkosPresetId : null,
          };
          meta = `${lineCount}行コード${mode === 'arkos' && this._labArkosPresetId ? ` · ${this._labArkosPresetId}` : ''}`;
        }
        upsertLabSlot(this.save, {
          id,
          name,
          mode,
          meta,
          data,
          updatedAt: Date.now(),
        });
        persistSaveData(this.save);
        this._syncLabBar();
        this.showToast(`実験「${name}」を保存しました`);
        return this.save.labSlots;
      },
      onLoad: (slot) => this._loadLabSlot(slot),
      onDuplicate: (slot) => {
        const dupId = `lab_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        upsertLabSlot(this.save, {
          ...slot,
          id: dupId,
          name: `${slot.name || '実験'} (複製)`,
          updatedAt: Date.now(),
        });
        persistSaveData(this.save);
        this._syncLabBar();
        this.showToast(`「${slot.name}」を複製しました`);
        return this.save.labSlots;
      },
      onDelete: (slotId) => {
        deleteLabSlot(this.save, slotId);
        persistSaveData(this.save);
        this._syncLabBar();
        this.showToast('スロットを削除しました');
        return this.save.labSlots;
      },
    });
  },

  _loadLabSlot(slot) {
    if (!slot || !slot.mode) return;
    const unlocks = this._getLabUnlocks();
    if (slot.mode === 'ark4' && !unlocks.ark4) {
      sound.playSwitch(false);
      this.showToast('第2章解放後に読み込めます');
      return;
    }
    if (slot.mode === 'ark8' && !unlocks.ark8) {
      sound.playSwitch(false);
      this.showToast('第3章解放後に読み込めます');
      return;
    }
    if (slot.mode === 'arkos' && !unlocks.arkos) {
      sound.playSwitch(false);
      this.showToast('第4章解放後に読み込めます');
      return;
    }
    this._stopLabAutoClk();
    const lab = this._ensureLabState();
    lab.activeMode = slot.mode;
    const d = slot.data || {};
    if (slot.mode === 'circuit') {
      lab.pinProfileId = d.pinProfileId || 'basic';
      if (Array.isArray(d.customInputs) && d.customInputs.length > 0) {
        lab.customInputs = [...d.customInputs];
      }
      if (Array.isArray(d.customOutputs) && d.customOutputs.length > 0) {
        lab.customOutputs = [...d.customOutputs];
      }
      if (d.circuit) {
        this.save.drafts.sandbox = cloneCircuit(d.circuit);
      }
      persistSaveData(this.save);
      this.loadStage('sandbox', { autoIntro: false });
    } else {
      if (slot.mode === 'arkos') {
        const presetId = d.arkosPreset || 'hello_crt';
        const presetMeta = ARKOS_LAB_PRESETS.find((p) => p.id === presetId);
        const safePreset =
          presetMeta && (!presetMeta.minChapter || presetMeta.minChapter < 6 || unlocks.arksh)
            ? presetMeta.id
            : 'hello_crt';
        lab.arkosPreset = safePreset;
        this._labArkosPresetId = safePreset;
      }
      this.save.physicsDrafts[`sandbox_${slot.mode}`] = d.slots
        ? JSON.parse(JSON.stringify(d.slots))
        : {};
      persistSaveData(this.save);
      this.loadStage('sandbox', { autoIntro: false });
    }
    this.showToast(`実験「${slot.name}」を読み込みました`);
  },

  _getSavedDiskTag() {
    const raw = this._ensureLabState().arkshFs?.tag;
    if (typeof raw !== 'string' || raw.length !== 2) return null;
    if (!/^[\x20-\x7e]{2}$/.test(raw)) return null;
    return raw;
  },

  _buildIdealOsSlots(stage) {
    const slots = {};
    for (const r of stage?.asmProgramSpec?.rows || []) {
      if (!r.locked && r.ideal) {
        slots[r.slotId] = r.ideal;
      }
    }
    return slots;
  },

  _execLabArkshHw(kind, arg = '') {
    try {
      const chips = this.save.customChips || {};
      const boardFetCount = (run) => run?.hw?.siliconStats?.bankedBoardSwCount ?? 19446;

      if (kind === 'ls') {
        const stage74 = STAGES.find((s) => s.id === 'stage_74');
        if (!stage74) {
          return { ok: false, crt: '', cycles: 0, pc: 0, halted: false, detail: '', error: 'stage_74 missing' };
        }
        const run = runArk8OsProgram(stage74, this._buildIdealOsSlots(stage74), chips, {
          fast: true,
          initialKeys: 'ls\n',
        });
        const ok = !run.unstable && Boolean(run.haltedNormally);
        const cycles = run.stats?.cycles ?? 0;
        return {
          ok,
          crt: run.final?.crtText ?? '',
          cycles,
          pc: run.final?.pc ?? 0,
          halted: Boolean(run.haltedNormally),
          stage: 'Stage 74',
          detail: `Stage 74 cc→ls 実機コンパイル＆実行 · ${cycles} cycles · ${boardFetCount(run)} MOSFET`,
          error: run.unstable ? 'Circuit oscillation detected' : undefined,
        };
      }

      if (kind === 'cat') {
        const target = String(arg || '').trim().toLowerCase();
        if (target === 'tag') {
          const savedTag = this._getSavedDiskTag();
          if (!savedTag) {
            return {
              ok: false,
              crt: '',
              cycles: 0,
              pc: 0,
              halted: false,
              detail: '',
              error: 'DISK[0x50] tag empty (run write OK first)',
            };
          }
          const stage67 = STAGES.find((s) => s.id === 'stage_67');
          const spec67 = stage67?.asmProgramSpec;
          if (!stage67 || !spec67) {
            return { ok: false, crt: '', cycles: 0, pc: 0, halted: false, detail: '', error: 'stage_67 missing' };
          }
          const diskFs = {
            ...spec67.diskFs,
            dataBlocks: [
              { addr: 0x40, text: 'ABXY' },
              { addr: 0x50, text: savedTag },
            ],
          };
          const run = runArk8OsProgram(stage67, this._buildIdealOsSlots(stage67), chips, {
            fast: true,
            diskFs,
            userPrograms: spec67.rebootUserPrograms,
          });
          const ok = !run.unstable && Boolean(run.haltedNormally);
          const cycles = run.stats?.cycles ?? 0;
          return {
            ok,
            crt: run.final?.crtText ?? '',
            cycles,
            pc: run.final?.pc ?? 0,
            halted: Boolean(run.haltedNormally),
            stage: 'Stage 67',
            tag: savedTag,
            detail: `Stage 67 DISK[0x50] · ${cycles} cycles · ${boardFetCount(run)} MOSFET`,
            error: run.unstable ? 'Circuit oscillation detected' : undefined,
          };
        }

        if (target === 'log' || target === 'sos') {
          const stage68 = STAGES.find((s) => s.id === 'stage_68');
          if (!stage68) {
            return { ok: false, crt: '', cycles: 0, pc: 0, halted: false, detail: '', error: 'stage_68 missing' };
          }
          const run = runArk8OsProgram(stage68, this._buildIdealOsSlots(stage68), chips, {
            fast: true,
            initialKeys: `cat ${target}\n`,
          });
          const ok = !run.unstable && Boolean(run.haltedNormally);
          const cycles = run.stats?.cycles ?? 0;
          return {
            ok,
            crt: run.final?.crtText ?? '',
            cycles,
            pc: run.final?.pc ?? 0,
            halted: Boolean(run.haltedNormally),
            stage: 'Stage 68',
            detail: `Stage 68 ARKSH_CAT · ${cycles} cycles · ${boardFetCount(run)} MOSFET`,
            error: run.unstable ? 'Circuit oscillation detected' : undefined,
          };
        }

        return {
          ok: false,
          crt: '',
          cycles: 0,
          pc: 0,
          halted: false,
          detail: '',
          error: `cat: unknown file "${target}" (available: log, sos, tag)`,
        };
      }

      if (kind === 'write') {
        const rawArg = String(arg ?? '').trim();
        const candidate = rawArg || 'OK';
        if (!/^[\x20-\x7e]{1,2}$/.test(candidate)) {
          return {
            ok: false,
            crt: '',
            cycles: 0,
            pc: 0,
            halted: false,
            detail: '',
            error: 'write: pass 1-2 printable ASCII chars (e.g. write HI)',
          };
        }
        const text2 = candidate.padEnd(2, ' ');
        const c0 = text2.charCodeAt(0) & 0xff;
        const c1 = text2.charCodeAt(1) & 0xff;
        const stage67 = STAGES.find((s) => s.id === 'stage_67');
        const spec67 = stage67?.asmProgramSpec;
        if (!stage67 || !spec67) {
          return { ok: false, crt: '', cycles: 0, pc: 0, halted: false, detail: '', error: 'stage_67 missing' };
        }
        const userPrograms = (spec67.userPrograms || []).map((p, idx) => {
          if (idx !== 0 || !Array.isArray(p.instructions)) return p;
          const instructions = p.instructions.map((ins, i) => {
            if (i === 27) return makeArk8OsInstruction('LDI', 1, 0, c0);
            if (i === 30) return makeArk8OsInstruction('LDI', 1, 0, c1);
            return ins;
          });
          return { ...p, instructions };
        });
        const run = runArk8OsProgram(stage67, this._buildIdealOsSlots(stage67), chips, {
          fast: true,
          userPrograms,
        });
        const ok = !run.unstable && Boolean(run.haltedNormally);
        const diskWrites = run.stats?.diskWriteCount ?? 0;
        const b0 = run.board?.disk?.[0x50] ?? 0;
        const b1 = run.board?.disk?.[0x51] ?? 0;
        const writtenTag = String.fromCharCode(b0, b1);
        if (ok && diskWrites >= 2 && /^[\x20-\x7e]{2}$/.test(writtenTag)) {
          this._ensureLabState().arkshFs = { tag: writtenTag };
          persistSaveData(this.save);
        }
        const cycles = run.stats?.cycles ?? 0;
        return {
          ok,
          crt: run.final?.crtText ?? '',
          cycles,
          pc: run.final?.pc ?? 0,
          halted: Boolean(run.haltedNormally),
          stage: 'Stage 67',
          tag: writtenTag,
          detail: `Stage 67 DISK[0x50]="${writtenTag}" (${diskWrites} writes) · ${cycles} cycles · ${boardFetCount(run)} MOSFET`,
          error: run.unstable ? 'Circuit oscillation detected' : undefined,
        };
      }

      if (kind === 'reboot') {
        const savedTag = this._getSavedDiskTag();
        if (savedTag) {
          const stage67 = STAGES.find((s) => s.id === 'stage_67');
          const spec67 = stage67?.asmProgramSpec;
          if (!stage67 || !spec67) {
            return { ok: false, crt: '', cycles: 0, pc: 0, halted: false, detail: '', error: 'stage_67 missing' };
          }
          const diskFs = {
            ...spec67.diskFs,
            dataBlocks: [
              { addr: 0x40, text: 'ABXY' },
              { addr: 0x50, text: savedTag },
            ],
          };
          const run = runArk8OsProgram(stage67, this._buildIdealOsSlots(stage67), chips, {
            fast: true,
            diskFs,
            userPrograms: spec67.rebootUserPrograms,
          });
          const ok = !run.unstable && Boolean(run.haltedNormally);
          const cycles = run.stats?.cycles ?? 0;
          return {
            ok,
            crt: run.final?.crtText ?? '',
            cycles,
            pc: run.final?.pc ?? 0,
            halted: Boolean(run.haltedNormally),
            stage: 'Stage 67',
            tag: savedTag,
            detail: `Stage 67 Cold Reboot (RAM wiped, DISK[0x50] survived) · ${cycles} cycles · ${boardFetCount(run)} MOSFET`,
            error: run.unstable ? 'Circuit oscillation detected' : undefined,
          };
        }

        const stage68 = STAGES.find((s) => s.id === 'stage_68');
        if (!stage68) {
          return { ok: false, crt: '', cycles: 0, pc: 0, halted: false, detail: '', error: 'stage_68 missing' };
        }
        const run = runArk8OsProgram(stage68, this._buildIdealOsSlots(stage68), chips, {
          fast: true,
          initialKeys: '',
        });
        const ok = !run.unstable && Boolean(run.haltedNormally);
        const cycles = run.stats?.cycles ?? 0;
        return {
          ok,
          crt: run.final?.crtText ?? '',
          cycles,
          pc: run.final?.pc ?? 0,
          halted: Boolean(run.haltedNormally),
          stage: 'Stage 68',
          detail: `Stage 68 Cold Boot (RAM wiped, DISK[0x50] empty) · ${cycles} cycles · ${boardFetCount(run)} MOSFET`,
          error: run.unstable ? 'Circuit oscillation detected' : undefined,
        };
      }

      return {
        ok: false,
        crt: '',
        cycles: 0,
        pc: 0,
        halted: false,
        detail: '',
        error: `unknown hw op: ${kind}`,
      };
    } catch (err) {
      return {
        ok: false,
        crt: '',
        cycles: 0,
        pc: 0,
        halted: false,
        detail: '',
        error: err?.message || String(err),
      };
    }
  },

  _toggleArkshTerminal() {
    if (!this.stage?.isSandbox || this._getLabMode() !== 'arkos') return;
    if (!this._getLabUnlocks().arksh) {
      sound.playSwitch(false);
      this.showToast('第6章解放後に arksh 端末が使えます');
      return;
    }
    if (!this.arkshTerminal) return;
    if (this.arkshTerminal.isOpen()) {
      this.arkshTerminal.close();
      sound.playSwitch(false);
    } else {
      const savedTag = this._getSavedDiskTag();
      const hwState = savedTag ? { tag: savedTag } : null;
      if (!this._labArkshMounted) {
        this.arkshTerminal.mount(hwState);
        this._labArkshMounted = true;
      } else {
        this.arkshTerminal.setFiles(hwState);
      }
      this.arkshTerminal.open();
      sound.playSwitch(true);
    }
    this._syncLabBar();
  },

  _runArkshRealBinary() {
    if (!this._getLabUnlocks().arksh) return;
    this.arkshTerminal?.close();
    const preset = ARKOS_LAB_PRESETS.find((p) => p.id === 'arksh_live');
    if (!preset) return;
    const lab = this._ensureLabState();
    lab.activeMode = 'arkos';
    lab.arkosPreset = 'arksh_live';
    this._labArkosPresetId = 'arksh_live';
    this.stage = buildSandboxStageConfig('arkos', { arkosPreset: 'arksh_live' });
    this.ark8OsIde.loadPreset({ ...(preset.slots || {}) }, this.stage);
    persistSaveData(this.save);
    this._syncLabBar();
    const res = this.ark8OsIde.runFree?.();
    if (res && res.ok) {
      sound.playClockPulse();
      this.showToast('arksh_live を ARK8_OS_HW 実機で実行しました');
    } else {
      this.showToast('arksh_live を実機エディタに読み込みました');
    }
  },
};
