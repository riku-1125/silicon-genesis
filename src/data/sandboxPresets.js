/**
 * SILICON GENESIS — Free Lab (`自由実験室`) Presets & Stage Config Builders
 *
 * Provides pin profiles, starter presets for all 4 Free Lab modes
 * (`circuit`, `ark4`, `ark8`, `arkos`), default `arksh` Mini-FS files,
 * and `buildSandboxStageConfig()` for seamless IDE/workbench switching.
 */

import { createEmptyCircuit, connectWire, getPinWidth } from '../engine/circuit.js';
import { CHAPTER6_STAGES } from './chapter6Stages.js';

const DEFAULT_CUSTOM_INPUTS = ['IN0', 'IN1', 'IN2', 'IN3', 'A', 'B', 'CLK'];
const DEFAULT_CUSTOM_OUTPUTS = ['OUT0', 'OUT1', 'OUT2', 'OUT3', 'Q'];

function cloneJson(value, fallback = null) {
  if (value === undefined || value === null) return fallback;
  try {
    return JSON.parse(JSON.stringify(value));
  } catch {
    return fallback;
  }
}

function makeWireBuilder(circuit) {
  let wid = 1;
  let current = circuit;
  return {
    wire(from, to) {
      current = connectWire(current, from, to, () => `lab_w_${wid++}`);
    },
    get() {
      return current;
    },
  };
}

const inp = (pin) => ({ kind: 'input', pin });
const out = (pin) => ({ kind: 'output', pin });
const np = (nodeId, pin) => ({ kind: 'node', nodeId, pin });

function stringToRamBytes(str, baseAddr = 0x60) {
  const ram = {};
  for (let i = 0; i < str.length; i++) {
    ram[baseAddr + i] = str.charCodeAt(i) & 0xff;
  }
  ram[baseAddr + str.length] = 0;
  return ram;
}

function buildIdealSlots(stageSpec) {
  const slots = {};
  const rows = stageSpec?.rows || [];
  for (const r of rows) {
    if (!r.locked && r.ideal) {
      slots[r.slotId] = r.ideal;
    }
  }
  return slots;
}

function makeEditableRows(count, labels = {}) {
  const rows = [];
  for (let i = 0; i < count; i++) {
    rows.push({
      addr: i,
      slotId: `line_${i}`,
      label: labels[i] || `${i}番地`,
      ideal: null,
    });
  }
  return rows;
}

export const SANDBOX_PIN_PROFILES = {
  basic: {
    id: 'basic',
    name: '基本 (1bit×6 + CLK)',
    inputs: [...DEFAULT_CUSTOM_INPUTS],
    outputs: [...DEFAULT_CUSTOM_OUTPUTS],
    busMode: false,
    hasClock: true,
    pinGroups: {
      inputs: [{ label: 'IN', indices: [0, 1, 2, 3] }],
      outputs: [{ label: 'OUT', indices: [0, 1, 2, 3] }],
    },
  },
  bus4: {
    id: 'bus4',
    name: '4ビット束線 (A/B/S)',
    inputs: ['A[3:0]', 'B[3:0]', 'CIN', 'CLK'],
    outputs: ['S[3:0]', 'COUT'],
    busMode: true,
    hasClock: true,
  },
  bus8: {
    id: 'bus8',
    name: '8ビット束線 (A/B/S)',
    inputs: ['A[7:0]', 'B[7:0]', 'CIN', 'CLK'],
    outputs: ['S[7:0]', 'COUT'],
    busMode: true,
    hasClock: true,
  },
  custom: {
    id: 'custom',
    name: 'カスタム端子',
    isCustom: true,
    inputs: [...DEFAULT_CUSTOM_INPUTS],
    outputs: [...DEFAULT_CUSTOM_OUTPUTS],
    busMode: false,
    hasClock: true,
  },
};

export const DEFAULT_ARKSH_FILES = {
  log: 'ARK7\n',
  sos: 'SOS ARK-2\n',
  readme: 'ARK-OS Free Lab Terminal.\nType help for commands.\n',
  notes: 'From MOSFETs to UNIX.\n',
};

export const CIRCUIT_LAB_PRESETS = [
  {
    id: 'mosfet_nand',
    name: 'MOSFET NAND回路',
    desc: '物理スイッチ(SW×2)・プルアップ(PULL)・電源(1)で組むA,B→QのNANDゲート。',
    profileId: 'basic',
    requiresChips: [],
    buildCircuit() {
      const profile = SANDBOX_PIN_PROFILES.basic;
      const base = createEmptyCircuit(profile.inputs, profile.outputs, { busMode: false });
      base.nodes.push(
        { id: 'vcc', type: 'CONST_1', x: 140, y: 120 },
        { id: 'sw1', type: 'SW', x: 270, y: 150 },
        { id: 'sw2', type: 'SW', x: 410, y: 170 },
        { id: 'pull', type: 'PULL', x: 550, y: 170 }
      );
      const b = makeWireBuilder(base);
      b.wire(np('vcc', 0), np('sw1', 0));
      b.wire(inp(4), np('sw1', 1)); // A -> sw1 gate
      b.wire(np('sw1', 0), np('sw2', 0));
      b.wire(inp(5), np('sw2', 1)); // B -> sw2 gate
      b.wire(np('sw2', 0), np('pull', 0));
      b.wire(np('pull', 0), out(4)); // Q
      return b.get();
    },
  },
  {
    id: 'sr_latch',
    name: 'SRラッチ（NAND×2）',
    desc: 'たすき掛けNAND2個で1ビットを記憶（IN0=/S, IN1=/R → OUT0=Q, OUT1=/Q）。',
    profileId: 'basic',
    requiresChips: [],
    buildCircuit() {
      const profile = SANDBOX_PIN_PROFILES.basic;
      const base = createEmptyCircuit(profile.inputs, profile.outputs, { busMode: false });
      base.nodes.push(
        { id: 'q', type: 'NAND', x: 320, y: 120 },
        { id: 'qn', type: 'NAND', x: 320, y: 260 }
      );
      const b = makeWireBuilder(base);
      b.wire(inp(0), np('q', 0));    // /S
      b.wire(np('qn', 0), np('q', 1));
      b.wire(inp(1), np('qn', 0));   // /R
      b.wire(np('q', 0), np('qn', 1));
      b.wire(np('q', 0), out(0));    // OUT0 = Q
      b.wire(np('qn', 0), out(1));   // OUT1 = /Q
      return b.get();
    },
  },
  {
    id: 'half_adder',
    name: '半加算器（純NAND×5）',
    desc: 'カスタムチップ不要。NAND5個だけでA+Bを計算（OUT0=和S, OUT1=桁上C）。',
    profileId: 'basic',
    requiresChips: [],
    buildCircuit() {
      const profile = SANDBOX_PIN_PROFILES.basic;
      const base = createEmptyCircuit(profile.inputs, profile.outputs, { busMode: false });
      base.nodes.push(
        { id: 'n1', type: 'NAND', x: 180, y: 190 },
        { id: 'n2', type: 'NAND', x: 340, y: 110 },
        { id: 'n3', type: 'NAND', x: 340, y: 260 },
        { id: 'sum', type: 'NAND', x: 510, y: 165 },
        { id: 'carry', type: 'NAND', x: 510, y: 310 }
      );
      const b = makeWireBuilder(base);
      b.wire(inp(4), np('n1', 0));
      b.wire(inp(5), np('n1', 1));
      b.wire(inp(4), np('n2', 0));
      b.wire(np('n1', 0), np('n2', 1));
      b.wire(np('n1', 0), np('n3', 0));
      b.wire(inp(5), np('n3', 1));
      b.wire(np('n2', 0), np('sum', 0));
      b.wire(np('n3', 0), np('sum', 1));
      b.wire(np('n1', 0), np('carry', 0));
      b.wire(np('n1', 0), np('carry', 1));
      b.wire(np('sum', 0), out(0));   // OUT0 = SUM
      b.wire(np('carry', 0), out(1)); // OUT1 = CARRY
      return b.get();
    },
  },
  {
    id: 'bus8_adder',
    name: '8ビット加算器（ADD_8B）',
    desc: '8ビット束線 A[7:0] + B[7:0] + CIN を計算して S[7:0] と COUT へ出力。',
    profileId: 'bus8',
    requiresChips: ['ADD_8B'],
    buildCircuit() {
      const profile = SANDBOX_PIN_PROFILES.bus8;
      const base = createEmptyCircuit(profile.inputs, profile.outputs, { busMode: true });
      base.nodes.push({ id: 'add8', type: 'ADD_8B', x: 340, y: 170 });
      const b = makeWireBuilder(base);
      b.wire(inp(0), np('add8', 0)); // A[7:0]
      b.wire(inp(1), np('add8', 1)); // B[7:0]
      b.wire(inp(2), np('add8', 2)); // CIN
      b.wire(np('add8', 0), out(0)); // S[7:0]
      b.wire(np('add8', 1), out(1)); // COUT
      return b.get();
    },
  },
];

export const ARK4_LAB_PRESETS = [
  {
    id: 'countdown',
    name: 'カウントダウン（3→0→15）',
    desc: 'LDI 3 → SUB 1 → JNZ 1 の純粋ループで0まで減らし、最後にACC=15を出力。',
    slots: {
      line_0: 'ASM_LDI_3',
      line_1: 'ASM_SUB_1',
      line_2: 'ASM_JNZ_1',
      line_3: 'ASM_LDI_15',
    },
  },
  {
    id: 'sum_loop',
    name: '足し算合成（5+4+3=12）',
    desc: 'LDI 5 に +4 と +3 を積み上げて12を作り、SUB 12 でZ=1（ゼロ確認）まで検証。',
    slots: {
      line_0: 'ASM_LDI_5',
      line_1: 'ASM_ADD_4',
      line_2: 'ASM_ADD_3',
      line_3: 'ASM_SUB_12',
    },
  },
  {
    id: 'toggle_pulse',
    name: '点滅パルス往復（15↔0）',
    desc: 'ACCを15→0へ切り替えてから1へ戻し、JNZで0番地へ戻る反復パルス動作。',
    slots: {
      line_0: 'ASM_LDI_15',
      line_1: 'ASM_SUB_15',
      line_2: 'ASM_ADD_1',
      line_3: 'ASM_JNZ_0',
    },
  },
];

export const ARK8_LAB_PRESETS = [
  {
    id: 'mul_loop',
    name: '汎用ループ乗算（12×5=60）',
    desc: 'RAM[0] × RAM[1] を4レジスタとJNZループで計算し、RAM[2]へ保存してHALT。',
    initialRam: { 0: 12, 1: 5 },
    slots: {
      line_0: 'A8_LOAD_0_0_0',
      line_1: 'A8_LOAD_1_0_1',
      line_2: 'A8_LDI_2_0_0',
      line_3: 'A8_LDI_3_0_1',
      line_4: 'A8_ADD_2_0_0',
      line_5: 'A8_SUB_1_3_0',
      line_6: 'A8_JNZ_1_0_4',
      line_7: 'A8_STOR_0_2_2',
      line_8: 'A8_HALT_0_0_0',
    },
  },
  {
    id: 'fib_8b',
    name: 'フィボナッチ数列（8bit）',
    desc: 'F(0)=0, F(1)=1 からループ加算でフィボナッチ数を進め、RAM[0..2]へ記録。',
    initialRam: { 0: 0, 1: 1, 2: 0 },
    slots: {
      line_0: 'A8_LDI_0_0_1',
      line_1: 'A8_LDI_1_0_1',
      line_2: 'A8_LDI_3_0_6',
      line_3: 'A8_LDI_2_0_0',
      line_4: 'A8_ADD_2_0_0',
      line_5: 'A8_ADD_2_1_0',
      line_6: 'A8_LDI_0_0_0',
      line_7: 'A8_ADD_0_1_0',
      line_8: 'A8_LDI_1_0_0',
      line_9: 'A8_ADD_1_2_0',
      line_10: 'A8_ADDI_3_0_255',
      line_11: 'A8_JNZ_3_0_3',
      line_12: 'A8_STOR_0_0_0',
      line_13: 'A8_STOR_0_1_1',
      line_14: 'A8_STOR_0_2_2',
      line_15: 'A8_HALT_0_0_0',
    },
  },
  {
    id: 'sram_rw',
    name: 'SRAM読み書きテスト',
    desc: '即値35と58をRAM[0]/[1]へ保存し、読み出して合計93をRAM[2]へ書込。',
    initialRam: {},
    slots: {
      line_0: 'A8_LDI_0_0_35',
      line_1: 'A8_STOR_0_0_0',
      line_2: 'A8_LDI_1_0_58',
      line_3: 'A8_STOR_0_1_1',
      line_4: 'A8_LOAD_2_0_0',
      line_5: 'A8_LOAD_3_0_1',
      line_6: 'A8_ADD_2_3_0',
      line_7: 'A8_STOR_0_2_2',
      line_8: 'A8_HALT_0_0_0',
    },
  },
];

const STAGE_63_REF = CHAPTER6_STAGES.find((s) => s.id === 'stage_63');
const STAGE_68_REF = CHAPTER6_STAGES.find((s) => s.id === 'stage_68');

export const ARKOS_LAB_PRESETS = [
  {
    id: 'hello_crt',
    name: 'Hello CRT（CALL/RET表示）',
    desc: '統一RAM[0x60]のNULL終端文字列をCALL/RETとLDRループでCRT[0xF0]へ出力。',
    minChapter: 4,
    bankedRam: false,
    maxCycles: 120,
    memInspectorPreset: 'data',
    initialRam: stringToRamBytes('HELLO,OS!', 0x60),
    initialKeys: '',
    diskFs: null,
    kernelLib: null,
    userPrograms: null,
    kernelMeta: null,
    sectionHeaders: null,
    rows: makeEditableRows(16, {
      0: '文字列先頭 0x60(96) を R1 へ',
      1: '表示サブルーチン(5番地)を CALL',
      2: '安全停止 HALT',
      5: 'R1の指す1文字を R0 へ LDR',
      6: '文字≠0なら 8番地へ JNZ',
      7: 'NULL終端で RET',
      8: 'CRT[240=0xF0] へ出力',
      9: 'ポインタ R1++',
      10: 'ループ用 R3 ← 1',
      11: '5番地へ戻る JNZ',
    }),
    slots: {
      line_0: 'A8OS_LDI_1_0_96',
      line_1: 'A8OS_CALL_0_0_5',
      line_2: 'A8OS_HALT_0_0_0',
      line_5: 'A8OS_LDR_0_1_0',
      line_6: 'A8OS_JNZ_0_0_8',
      line_7: 'A8OS_RET_0_0_0',
      line_8: 'A8OS_STOR_0_0_240',
      line_9: 'A8OS_ADDI_1_0_1',
      line_10: 'A8OS_LDI_3_0_1',
      line_11: 'A8OS_JNZ_3_0_5',
    },
  },
  {
    id: 'kb_echo',
    name: 'キーボード・エコー',
    desc: 'KB[0xF1]からキー入力を1文字ずつ読み出し、空(0)になるまでCRT[0xF0]へ出力。',
    minChapter: 4,
    bankedRam: false,
    maxCycles: 120,
    memInspectorPreset: 'data',
    initialRam: {},
    initialKeys: 'HI,ARK!\n',
    diskFs: null,
    kernelLib: null,
    userPrograms: null,
    kernelMeta: null,
    sectionHeaders: null,
    rows: makeEditableRows(12, {
      0: 'KB[241=0xF1] から1文字読込',
      1: '文字≠0なら 3番地へ JNZ',
      2: '入力終了で HALT',
      3: 'CRT[240=0xF0] へ出力',
      4: 'ループ用 R3 ← 1',
      5: '0番地へ戻る JNZ',
    }),
    slots: {
      line_0: 'A8OS_LOAD_0_0_241',
      line_1: 'A8OS_JNZ_0_0_3',
      line_2: 'A8OS_HALT_0_0_0',
      line_3: 'A8OS_STOR_0_0_240',
      line_4: 'A8OS_LDI_3_0_1',
      line_5: 'A8OS_JNZ_3_0_0',
    },
  },
  {
    id: 'fork_demo',
    name: 'UNIX fork() 親子複製',
    desc: 'Bank 0/1構成で親砂場0x40を子0x80へ複製。同一VA 37の分離を実機で観察。',
    minChapter: 6,
    bankedRam: true,
    maxCycles: STAGE_63_REF?.asmProgramSpec?.maxCycles ?? 650,
    memInspectorPreset: 'fork_clone',
    initialRam: cloneJson(STAGE_63_REF?.asmProgramSpec?.initialRam, {}),
    initialKeys: '',
    diskFs: null,
    kernelLib: cloneJson(STAGE_63_REF?.asmProgramSpec?.kernelLib, null),
    userPrograms: cloneJson(STAGE_63_REF?.asmProgramSpec?.userPrograms, null),
    kernelMeta: cloneJson(STAGE_63_REF?.asmProgramSpec?.kernelMeta, null),
    sectionHeaders: cloneJson(STAGE_63_REF?.asmProgramSpec?.sectionHeaders, null),
    rows: cloneJson(STAGE_63_REF?.asmProgramSpec?.rows, []),
    slots: buildIdealSlots(STAGE_63_REF?.asmProgramSpec),
  },
  {
    id: 'arksh_live',
    name: '対話シェル arksh 実機実行',
    desc: 'STAGE 68完全統合カーネルを実機起動。「$ cat log」→「$ ARK7\\n$ 」を完走。',
    minChapter: 6,
    bankedRam: true,
    maxCycles: STAGE_68_REF?.asmProgramSpec?.maxCycles ?? 900,
    memInspectorPreset: 'arksh_finale',
    initialRam: cloneJson(STAGE_68_REF?.asmProgramSpec?.initialRam, {}),
    initialKeys: STAGE_68_REF?.asmProgramSpec?.initialKeys ?? 'cat log\n',
    diskFs: cloneJson(STAGE_68_REF?.asmProgramSpec?.diskFs, null),
    kernelLib: cloneJson(STAGE_68_REF?.asmProgramSpec?.kernelLib, null),
    userPrograms: cloneJson(STAGE_68_REF?.asmProgramSpec?.userPrograms, null),
    kernelMeta: cloneJson(STAGE_68_REF?.asmProgramSpec?.kernelMeta, null),
    sectionHeaders: cloneJson(STAGE_68_REF?.asmProgramSpec?.sectionHeaders, null),
    rows: cloneJson(STAGE_68_REF?.asmProgramSpec?.rows, []),
    slots: buildIdealSlots(STAGE_68_REF?.asmProgramSpec),
  },
];

function resolveArkosPreset(arkosPreset) {
  if (arkosPreset && typeof arkosPreset === 'object' && arkosPreset.id && Array.isArray(arkosPreset.rows)) {
    return arkosPreset;
  }
  if (typeof arkosPreset === 'string') {
    const found = ARKOS_LAB_PRESETS.find((p) => p.id === arkosPreset);
    if (found) return found;
  }
  return ARKOS_LAB_PRESETS[0];
}

function hasBusPins(inputs = [], outputs = []) {
  return [...inputs, ...outputs].some((pin) => getPinWidth(pin) > 1);
}

/**
 * Builds a valid stage config object (`isSandbox: true`) for any Free Lab mode:
 *   - 'circuit': physical SW/PULL + NAND + CONST_0/1 + bus adapters + all custom chips
 *   - 'ark4':    Ch.2 ARK-4 assembly IDE (`kind: 'assembly_program'`)
 *   - 'ark8':    Ch.3 ARK-8 16-bit assembly IDE (`kind: 'ark8_program'`)
 *   - 'arkos':   Ch.4/Ch.6 ARK8_OS_HW IDE (`kind: 'ark8_os_program'`, `bankedRam: true`)
 */
export function buildSandboxStageConfig(
  mode = 'circuit',
  { pinProfileId = 'basic', customInputs, customOutputs, arkosPreset } = {}
) {
  if (mode === 'ark4') {
    return {
      id: 'sandbox',
      number: 99,
      act: 7,
      chapter: 2,
      code: 'LAB',
      kind: 'assembly_program',
      mode: 'physics',
      widget: 'ark4_finale',
      scene: 'shelter_hub',
      isSandbox: true,
      allowFreeEdit: true,
      title: '自由実験室 — ARK-4 アセンブリ',
      revealedTitle: 'ARK-4 自由プログラミング',
      inputs: ['CLK'],
      outputs: ['ACC'],
      allowedPrimitives: ['NAND', 'CONST_0', 'CONST_1'],
      allowedCustomChips: null,
      physicsParts: [],
      asmProgramSpec: {
        goalTitle: '自由実験モード：ARK-4（LDI / ADD / SUB / JNZ）で自由にプログラムを実行しよう！',
        targetAcc: null,
        maxCycles: 24,
        rows: makeEditableRows(8, {
          0: '0番地',
          1: '1番地',
          2: '2番地',
          3: '3番地',
          4: '4番地',
          5: '5番地',
          6: '6番地',
          7: '7番地',
        }),
      },
      plainGoal: '自作の ARK4_SYS 上で4命令アセンブリを自由に組んで、1拍ずつ動作を観察しよう。',
      beginnerNote: 'プリセットを読み込むか、0〜7番地へ好きな命令を入れて実行できます。',
      introDialogue: [],
      outroDialogue: [],
      hints: ['プリセットから「カウントダウン」や「足し算合成」を読み込んで改造してみよう！'],
      tests: [],
      rewardChip: null,
      codexUnlock: [],
    };
  }

  if (mode === 'ark8') {
    return {
      id: 'sandbox',
      number: 99,
      act: 9,
      chapter: 3,
      code: 'LAB',
      kind: 'ark8_program',
      mode: 'physics',
      widget: 'ark8_finale',
      scene: 'horizon_camp',
      isSandbox: true,
      allowFreeEdit: true,
      title: '自由実験室 — ARK-8 アセンブリ',
      revealedTitle: 'ARK-8 自由プログラミング',
      inputs: ['CLK'],
      outputs: ['RAM[2]'],
      allowedPrimitives: ['NAND', 'CONST_0', 'CONST_1'],
      allowedCustomChips: null,
      asmProgramSpec: {
        arch: 'ark8',
        goalTitle: '自由実験モード：ARK-8（R0〜R3 × 16B SRAM）で自由にプログラムを実行しよう！',
        initialRam: { 0: 12, 1: 5 },
        targetRam: {},
        maxCycles: 80,
        rows: makeEditableRows(16),
      },
      plainGoal: '自作の ARK8_SYS 上で16ビット命令と16バイトSRAMを自由に実験しよう。',
      beginnerNote: 'プリセットを切り替えると、汎用乗算ループやフィボナッチ数列もすぐ試せます。',
      introDialogue: [],
      outroDialogue: [],
      hints: ['プリセットから「汎用ループ乗算」や「フィボナッチ数列」を読み込んで試してみよう！'],
      tests: [],
      rewardChip: null,
      codexUnlock: [],
    };
  }

  if (mode === 'arkos') {
    const preset = resolveArkosPreset(arkosPreset);
    return {
      id: 'sandbox',
      number: 99,
      act: 15,
      chapter: 6,
      code: 'LAB',
      kind: 'ark8_os_program',
      mode: 'physics',
      bankedRam: true,
      widget: 'ark8_finale',
      scene: 'ark_network',
      isSandbox: true,
      allowFreeEdit: true,
      title: `自由実験室 — ARK-OS (${preset.name})`,
      revealedTitle: 'ARK-OS / UNIX 自由実験モード',
      inputs: ['CLK'],
      outputs: ['CRT'],
      allowedPrimitives: ['NAND', 'CONST_0', 'CONST_1'],
      allowedCustomChips: null,
      asmProgramSpec: {
        arch: 'ark8_os',
        preset: preset.id,
        bankedRam: Boolean(preset.bankedRam),
        goalTitle: `自由実験モード：${preset.name}`,
        maxCycles: preset.maxCycles ?? 160,
        memInspectorPreset: preset.memInspectorPreset || 'data',
        initialRam: cloneJson(preset.initialRam, {}),
        diskFs: preset.diskFs ? cloneJson(preset.diskFs, null) : null,
        diskData: preset.diskFs ? cloneJson(preset.diskFs, null) : null,
        initialKeys: typeof preset.initialKeys === 'string' ? preset.initialKeys : '',
        kbdInput: typeof preset.initialKeys === 'string' ? preset.initialKeys : '',
        kernelLib: preset.kernelLib ? cloneJson(preset.kernelLib, null) : null,
        userPrograms: preset.userPrograms ? cloneJson(preset.userPrograms, null) : null,
        kernelMeta: preset.kernelMeta ? cloneJson(preset.kernelMeta, null) : null,
        sectionHeaders: preset.sectionHeaders ? cloneJson(preset.sectionHeaders, null) : null,
        rows: cloneJson(preset.rows, makeEditableRows(16)),
      },
      plainGoal: preset.desc,
      beginnerNote: 'プリセットで Hello CRT / キーボード・エコー / fork() / arksh 実機実行を切り替えられます。',
      introDialogue: [],
      outroDialogue: [],
      hints: ['Ch.6到達後はツールバーの「arksh端末」で永続ミニFSシェルも触れます！'],
      tests: [],
      rewardChip: null,
      codexUnlock: [],
    };
  }

  // Default: 'circuit' mode
  const profile = SANDBOX_PIN_PROFILES[pinProfileId] || SANDBOX_PIN_PROFILES.basic;
  const inputs =
    profile.id === 'custom' && Array.isArray(customInputs) && customInputs.length > 0
      ? customInputs.map((p) => String(p).trim()).filter(Boolean)
      : [...profile.inputs];
  const outputs =
    profile.id === 'custom' && Array.isArray(customOutputs) && customOutputs.length > 0
      ? customOutputs.map((p) => String(p).trim()).filter(Boolean)
      : [...profile.outputs];
  const busMode = Boolean(profile.busMode || hasBusPins(inputs, outputs));

  const stage = {
    id: 'sandbox',
    number: 99,
    act: 5,
    code: 'LAB',
    title: '自由実験室（FREE LAB）',
    revealedTitle: '自由回路ワークベンチ',
    scene: 'shelter_hub',
    widget: 'ark4_finale',
    mode: 'sequential',
    hasClock: true,
    busMode,
    pinProfileId: profile.id,
    isSandbox: true,
    inputs,
    outputs,
    allowedPrimitives: ['NAND', 'SW', 'PULL', 'CONST_0', 'CONST_1'],
    allowedCustomChips: null,
    plainGoal: '物理スイッチ(SW/PULL)・NAND・自作チップ・4/8bit束線を自由に組み合わせて実験できるラボ。',
    beginnerNote: '左のスイッチと CLK パルス（または自動CLK）を操作して、信号の流れを観察しよう！',
    introDialogue: [
      {
        speaker: 'kagari',
        text: 'ここは自由実験室だ。これまでに君が作ったすべてのカスタムチップを使って、好きな回路を自由に試せるよ！',
      },
    ],
    outroDialogue: [],
    hints: ['プリセットやピン構成を切り替えて、物理MOSFETから8ビット束線まで自由に実験しよう！'],
    tests: [],
    rewardChip: null,
    codexUnlock: [],
  };

  if (profile.pinGroups) {
    stage.pinGroups = cloneJson(profile.pinGroups);
  }
  return stage;
}
