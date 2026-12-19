/**
 * SILICON GENESIS (v57) — Chapter 7 (True Grand Finale): Language Liberation — Self-Hosting Assembler & Mini-C
 * ACT XVI  (Stages 69–71): LEX_TOKEN (Lexer & atoi) -> ASM_SELF (Self-Hosting Assembler) -> EXPR_CALC (Stack Expression Evaluator)
 * ACT XVII (Stages 72–74): MINI_C_VAR (Mini-C Vars & putc) -> MINI_C_LOOP (Mini-C while & JNZ Codegen) -> ARK_CC_LS (arksh + cc -> ls!)
 *
 * Continues directly from Chapter 6 Ending (2095.01.14):
 * The inter-ARK UNIX network is alive, and shelters flood Horizon with requests for weather,
 * water, radiation, and medical programs. Hand-punching 16-bit instructions on ASM_ENC8 can
 * no longer keep up — the CPU must learn to compile human text and Mini-C into its own
 * real 16-bit machine code on UNMODIFIED 19,446-MOSFET ARK8_OS_HW!
 *
 * Unified RAM Map (Stages 69–74):
 *   0x00..0x7F (PC 0..63)  : Compiler / Lexer / Evaluator / Shell kernel
 *   0x80..0xAF (PC 64..87) : Freshly compiled 16-bit machine code output buffer!
 *   0xB0..0xC7 (176..199)  : Human-readable text / Mini-C source buffer
 *   0xC8..0xDF (200..223)  : Mini-C variable symbol table ('a'=97 -> 200: addr = ch + 103)
 *   0xE0..0xEF (224..239)  : Scratch & Hardware Stack (SP starts at 0xF0=240)
 */

function inst(op, rd = 0, rs = 0, imm = 0) {
  return { op, rd, rs, imm };
}

function idOf(op, rd = 0, rs = 0, imm = 0) {
  return `A8OS_${op}_${rd}_${rs}_${imm}`;
}

function asciiRam(baseAddr, text) {
  const out = {};
  for (let i = 0; i < text.length; i += 1) {
    out[baseAddr + i] = text.charCodeAt(i) & 0xff;
  }
  out[baseAddr + text.length] = 0;
  return out;
}

/**
 * Clean 2-pass symbolic assembler for Chapter 7 fixed/editable program specs.
 * Guarantees exact PC targets with zero off-by-one jump errors!
 */
function buildProgram(items, maxPc = 64) {
  const labels = {};
  let pc = 0;
  for (const item of items) {
    if (typeof item === 'string') {
      labels[item] = pc;
    } else {
      pc += 1;
    }
  }
  if (pc > maxPc) {
    throw new Error(`Chapter 7 program exceeded maxPc ${maxPc} (got ${pc})`);
  }
  const kernelLib = [];
  const rows = [];
  pc = 0;
  for (const item of items) {
    if (typeof item === 'string') continue;
    const raw = item.slot ? item.inst : item;
    const resolvedImm = typeof raw.imm === 'string' ? labels[raw.imm] : raw.imm;
    if (resolvedImm === undefined) {
      throw new Error(`Unknown label '${raw.imm}' at PC ${pc}`);
    }
    const finalInst = inst(raw.op, raw.rd, raw.rs, resolvedImm);
    if (item.slot) {
      rows.push({
        addr: pc,
        slotId: item.slot.slotId || `line_${pc}`,
        ideal: idOf(finalInst.op, finalInst.rd, finalInst.rs, finalInst.imm),
        label: item.slot.label,
        placeholder: item.slot.placeholder || `${finalInst.op}`,
      });
    } else {
      kernelLib.push({ addr: pc, part: finalInst, module: 'ch7_core' });
    }
    pc += 1;
  }
  return { kernelLib, rows, labels, length: pc };
}

function slot(slotId, label, placeholder, ins) {
  return { slot: { slotId, label, placeholder }, inst: ins };
}

function makeStage74Disk(nameA, nameB) {
  return {
    dirEntries: [
      { name: nameA, inodeId: 1 },
      { name: nameB, inodeId: 2 },
    ],
    inodes: [
      { id: 1, used: 1, type: 1, size: 4, blockAddr: 0x40 },
      { id: 2, used: 1, type: 1, size: 3, blockAddr: 0x50 },
    ],
    dataBlocks: [
      { addr: 0x40, text: 'ARK7' },
      { addr: 0x50, text: 'SOS' },
      // Mini-C `ls` source stored on disk at 0x70 (dir entry 0 at 0x00, entry 1 at 0x04)
      { addr: 0x70, text: 'D0;P32;D4;P10;\0' },
    ],
  };
}

// =========================================================================
// STAGE 69 PROGRAM — LEX_TOKEN (skip spaces + atoi)
// =========================================================================
const PROG_69 = buildProgram([
  inst('LDI', 1, 0, 176),      // R1 = 0xB0 (source string)
  inst('CALL', 0, 0, 'lex'),
  inst('STOR', 0, 0, 240),     // CRT[0xF0] <- R0
  inst('HALT', 0, 0, 0),
  'lex',
  slot('line_4', '① [空白スキップ] R1の指す1文字を R2 へ読込', 'LDR R2, [R1]', inst('LDR', 2, 1, 0)),
  slot('line_5', '② 空白(32)を引く（256-32=224）', 'ADDI R2, 224', inst('ADDI', 2, 0, 224)),
  slot('line_6', '③ 空白でなければ数値変換(atoi_init)へジャンプ', 'JNZ R2, 9', inst('JNZ', 2, 0, 'atoi_init')),
  slot('line_7', '④ 空白ならポインタ R1 を +1 進める', 'ADDI R1, 1', inst('ADDI', 1, 0, 1)),
  inst('JNZ', 1, 0, 'lex'),
  'atoi_init',
  inst('LDI', 0, 0, 0),        // acc = 0
  'atoi_loop',
  inst('LDR', 2, 1, 0),
  inst('JNZ', 2, 0, 'atoi_digit'),
  inst('RET', 0, 0, 0),
  'atoi_digit',
  slot('line_13', '⑤ [atoi] 文字"0"(48)を引いて数値0〜9へ（256-48=208）', 'ADDI R2, 208', inst('ADDI', 2, 0, 208)),
  inst('CALL', 0, 0, 'mul10'),
  slot('line_15', '⑥ 10倍した R0 に今の桁 R2 を加算！', 'ADD R0, R2', inst('ADD', 0, 2, 0)),
  inst('ADDI', 1, 0, 1),
  inst('JNZ', 1, 0, 'atoi_loop'),
  'mul10',
  inst('LDI', 3, 0, 0),
  inst('ADD', 3, 0, 0),
  inst('ADD', 0, 0, 0),
  inst('ADD', 0, 0, 0),
  inst('ADD', 0, 3, 0),
  inst('ADD', 0, 0, 0),
  inst('RET', 0, 0, 0),
]);

// =========================================================================
// STAGE 70 PROGRAM — ASM_SELF (Self-Hosting Assembler -> RAM[0x80] -> CALL 64!)
// =========================================================================
const PROG_70 = buildProgram([
  inst('LDI', 1, 0, 176),      // R1 = 0xB0 (source text)
  inst('LDI', 3, 0, 128),      // R3 = 0x80 (emit pointer = PC 64)
  inst('CALL', 0, 0, 'asm_loop'),
  slot('line_3', '⑥ 生成した機械語(0x80=PC 64番地)をそのまま実機実行！', 'CALL 64', inst('CALL', 0, 0, 64)),
  inst('HALT', 0, 0, 0),
  'asm_loop',
  inst('LDR', 2, 1, 0),
  inst('JNZ', 2, 0, 'asm_disp'),
  inst('RET', 0, 0, 0),
  'asm_disp',
  inst('ADDI', 1, 0, 1),
  // Check 'L'(76): -76 = 180
  inst('LDI', 0, 0, 0),
  inst('ADD', 0, 2, 0),
  inst('ADDI', 0, 0, 180),
  inst('JNZ', 0, 0, 'chk_p'),
  // 'L': atoi_semi -> emit [imm, 0x04 (LDI R1)]
  inst('CALL', 0, 0, 'atoi_semi'),
  slot('line_14', '① [L命令] 数値 R0 を機械語 LO バイトへ書込', 'STR R0, [R3]', inst('STR', 0, 3, 0)),
  inst('ADDI', 3, 0, 1),
  slot('line_16', '② [L命令] HI=4 (0x04: LDI R1) を用意', 'LDI R0, 4', inst('LDI', 0, 0, 4)),
  inst('STR', 0, 3, 0),
  inst('JNZ', 3, 0, 'asm_next'),
  'chk_p',
  // Check 'P'(80): -80 = 176
  inst('LDI', 0, 0, 0),
  inst('ADD', 0, 2, 0),
  inst('ADDI', 0, 0, 176),
  inst('JNZ', 0, 0, 'do_h'),
  inst('ADDI', 1, 0, 1),       // skip ';'
  slot('line_24', '③ [P命令] LO=240 (0xF0: CRTポート) を用意', 'LDI R0, 240', inst('LDI', 0, 0, 240)),
  inst('STR', 0, 3, 0),
  inst('ADDI', 3, 0, 1),
  slot('line_27', '④ [P命令] HI=81 (0x51: STOR R1) を用意', 'LDI R0, 81', inst('LDI', 0, 0, 81)),
  inst('STR', 0, 3, 0),
  inst('JNZ', 3, 0, 'asm_next'),
  'do_h',
  inst('ADDI', 1, 0, 1),       // skip ';'
  inst('LDI', 0, 0, 0),
  inst('STR', 0, 3, 0),
  inst('ADDI', 3, 0, 1),
  slot('line_34', '⑤ [H命令] HI=144 (0x90: RET) で終了命令を生成', 'LDI R0, 144', inst('LDI', 0, 0, 144)),
  inst('STR', 0, 3, 0),
  'asm_next',
  inst('ADDI', 3, 0, 1),
  inst('JNZ', 3, 0, 'asm_loop'),
  // atoi_semi: skips space, parses decimal until ';', consumes ';', preserves R3
  'atoi_semi',
  inst('LDR', 2, 1, 0),
  inst('ADDI', 2, 0, 224),
  inst('JNZ', 2, 0, 'as_zero'),
  inst('ADDI', 1, 0, 1),
  inst('JNZ', 1, 0, 'atoi_semi'),
  'as_zero',
  inst('LDI', 0, 0, 0),
  'as_loop',
  inst('LDR', 2, 1, 0),
  inst('ADDI', 2, 0, 197),     // -59 (';')
  inst('JNZ', 2, 0, 'as_dig'),
  inst('ADDI', 1, 0, 1),       // consume ';'
  inst('RET', 0, 0, 0),
  'as_dig',
  inst('LDR', 2, 1, 0),
  inst('ADDI', 2, 0, 208),     // -48 ('0')
  inst('PUSH', 0, 3, 0),
  inst('CALL', 0, 0, 'mul10'),
  inst('POP', 3, 0, 0),
  inst('ADD', 0, 2, 0),
  inst('ADDI', 1, 0, 1),
  inst('JNZ', 1, 0, 'as_loop'),
  'mul10',
  inst('LDI', 3, 0, 0),
  inst('ADD', 3, 0, 0),
  inst('ADD', 0, 0, 0),
  inst('ADD', 0, 0, 0),
  inst('ADD', 0, 3, 0),
  inst('ADD', 0, 0, 0),
  inst('RET', 0, 0, 0),
]);

// =========================================================================
// STAGE 71 PROGRAM — EXPR_CALC (Hardware Stack RPN Expression Evaluator)
// =========================================================================
const PROG_71 = buildProgram([
  inst('LDI', 1, 0, 176),      // R1 = 0xB0 (RPN expression)
  'ev_loop',
  inst('LDR', 2, 1, 0),
  inst('JNZ', 2, 0, 'chk_sp'),
  inst('POP', 0, 0, 0),
  slot('line_4', '⑥ [終端] 最終結果 R0 を CRT[240] へ出力！', 'STOR R0, [240]', inst('STOR', 0, 0, 240)),
  inst('HALT', 0, 0, 0),
  'chk_sp',
  inst('LDI', 0, 0, 0),
  inst('ADD', 0, 2, 0),
  inst('ADDI', 0, 0, 224),     // -32 (' ')
  inst('JNZ', 0, 0, 'chk_add'),
  inst('ADDI', 1, 0, 1),
  inst('JNZ', 1, 0, 'ev_loop'),
  'chk_add',
  inst('LDI', 0, 0, 0),
  inst('ADD', 0, 2, 0),
  inst('ADDI', 0, 0, 213),     // -43 ('+')
  inst('JNZ', 0, 0, 'chk_sub'),
  inst('ADDI', 1, 0, 1),
  slot('line_17', '② ["+"] 右辺をスタックから POP R2', 'POP R2', inst('POP', 2, 0, 0)),
  slot('line_18', '③ ["+"] 左辺をスタックから POP R0', 'POP R0', inst('POP', 0, 0, 0)),
  slot('line_19', '④ ["+"] 左辺 R0 に右辺 R2 を加算', 'ADD R0, R2', inst('ADD', 0, 2, 0)),
  'push_res',
  inst('PUSH', 0, 0, 0),
  inst('JNZ', 1, 0, 'ev_loop'),
  'chk_sub',
  inst('LDI', 0, 0, 0),
  inst('ADD', 0, 2, 0),
  inst('ADDI', 0, 0, 211),     // -45 ('-')
  inst('JNZ', 0, 0, 'chk_mul'),
  inst('ADDI', 1, 0, 1),
  inst('POP', 2, 0, 0),
  inst('POP', 0, 0, 0),
  slot('line_29', '⑤ ["-"] 左辺 R0 から右辺 R2 を減算', 'SUB R0, R2', inst('SUB', 0, 2, 0)),
  inst('JNZ', 1, 0, 'push_res'),
  'chk_mul',
  inst('LDI', 0, 0, 0),
  inst('ADD', 0, 2, 0),
  inst('ADDI', 0, 0, 214),     // -42 ('*')
  inst('JNZ', 0, 0, 'do_dig'),
  inst('ADDI', 1, 0, 1),
  inst('POP', 2, 0, 0),
  inst('POP', 3, 0, 0),
  inst('LDI', 0, 0, 0),
  'mul_lp',
  inst('ADD', 0, 3, 0),
  inst('ADDI', 2, 0, 255),
  inst('JNZ', 2, 0, 'mul_lp'),
  inst('JNZ', 1, 0, 'push_res'),
  'do_dig',
  inst('LDI', 0, 0, 0),
  inst('ADD', 0, 2, 0),
  inst('ADDI', 0, 0, 208),     // -48 ('0')
  inst('ADDI', 1, 0, 1),
  slot('line_48', '① [数値] 読んだ数字 R0 をスタックへ PUSH', 'PUSH R0', inst('PUSH', 0, 0, 0)),
  inst('JNZ', 1, 0, 'ev_loop'),
]);

// =========================================================================
// STAGE 72 PROGRAM — MINI_C_VAR (Variables a..z -> Symbol Table 0xD8 + Add + putc!)
// Supports:  a=65;  |  b=a+1;  |  p(b);
// Symbol table: addr(ch) = ch + 119 ('a'=97 -> 216=0xD8, 'b'=98 -> 217=0xD9)
// =========================================================================
const PROG_72_FINAL = buildProgram([
  inst('LDI', 1, 0, 192),      // R1 = 0xC0 (Mini-C source)
  inst('LDI', 3, 0, 160),      // R3 = 0xA0 (emit ptr = PC 80)
  inst('CALL', 0, 0, 'cc_loop'),
  slot('line_exec72', '⑥ コンパイルした機械語(0xA0=PC 80)を実行！', 'CALL 80', inst('CALL', 0, 0, 80)),
  inst('HALT', 0, 0, 0),
  // Helper: emit(R0) -> RAM[R3++] = R0
  'emit',
  inst('STR', 0, 3, 0),
  inst('ADDI', 3, 0, 1),
  inst('RET', 0, 0, 0),
  'cc_loop',
  inst('LDR', 2, 1, 0),
  inst('JNZ', 2, 0, 'cc_disp'),
  inst('LDI', 0, 0, 0),
  inst('CALL', 0, 0, 'emit'),
  inst('LDI', 0, 0, 144),      // HI = 0x90 (RET)
  inst('CALL', 0, 0, 'emit'),
  inst('RET', 0, 0, 0),
  'cc_disp',
  // Check 'p'(112): -112 = 144
  inst('LDI', 0, 0, 0),
  inst('ADD', 0, 2, 0),
  inst('ADDI', 0, 0, 144),
  inst('JNZ', 0, 0, 'cc_assign'),
  // p(v); -> LOAD R1,[sym(v)]; STOR R1,[240]
  inst('ADDI', 1, 0, 2),
  inst('LDR', 0, 1, 0),
  inst('ADDI', 0, 0, 119),     // sym(v) = v + 119
  inst('CALL', 0, 0, 'emit'),
  inst('LDI', 0, 0, 68),       // HI = 0x44 (LOAD R1)
  inst('CALL', 0, 0, 'emit'),
  slot('line_p_lo', '⑤ [p(v)] CRTポート 240 (0xF0) を LO へ用意', 'LDI R0, 240', inst('LDI', 0, 0, 240)),
  inst('CALL', 0, 0, 'emit'),
  inst('LDI', 0, 0, 81),       // HI = 0x51 (STOR R1)
  inst('CALL', 0, 0, 'emit'),
  inst('ADDI', 1, 0, 3),       // skip "v);"
  inst('JNZ', 3, 0, 'cc_loop'),
  'cc_assign',
  inst('STOR', 0, 2, 224),     // RAM[224] = lhs
  inst('ADDI', 1, 0, 2),       // skip "v="
  inst('LDR', 2, 1, 0),        // rhs[0]
  inst('ADDI', 1, 0, 1),
  inst('LDR', 0, 1, 0),        // rhs[1]
  inst('ADDI', 0, 0, 213),     // -43 ('+')
  inst('JNZ', 0, 0, 'cc_num'),
  inst('ADDI', 1, 0, 1),       // skip '+'
  inst('LDI', 0, 0, 0),
  inst('ADD', 0, 2, 0),
  slot('line_sym', '① [シンボル表] 変数 u の番地へ変換（u + 119 → 0xD8〜）', 'ADDI R0, 119', inst('ADDI', 0, 0, 119)),
  inst('CALL', 0, 0, 'emit'),
  slot('line_ld', '② [u+NUM] HI=64 (0x40: LOAD R0,[sym]) を用意', 'LDI R0, 64', inst('LDI', 0, 0, 64)),
  inst('CALL', 0, 0, 'emit'),
  inst('CALL', 0, 0, 'atoi_semi'),
  inst('CALL', 0, 0, 'emit'),
  slot('line_addi', '③ [u+NUM] HI=96 (0x60: ADDI R0, NUM) を用意', 'LDI R0, 96', inst('LDI', 0, 0, 96)),
  inst('CALL', 0, 0, 'emit'),
  inst('JNZ', 3, 0, 'cc_store_lhs'),
  'cc_num',
  inst('ADDI', 1, 0, 255),
  inst('CALL', 0, 0, 'atoi_semi'),
  inst('CALL', 0, 0, 'emit'),
  inst('LDI', 0, 0, 0),        // HI = 0x00 (LDI R0)
  inst('CALL', 0, 0, 'emit'),
  'cc_store_lhs',
  inst('LOAD', 0, 0, 224),
  inst('ADDI', 0, 0, 119),
  inst('CALL', 0, 0, 'emit'),
  slot('line_st', '④ [代入] HI=80 (0x50: STOR R0,[sym]) で変数へ書込生成', 'LDI R0, 80', inst('LDI', 0, 0, 80)),
  inst('CALL', 0, 0, 'emit'),
  inst('JNZ', 3, 0, 'cc_loop'),
  'atoi_semi',
  inst('LDI', 0, 0, 0),
  'as72_lp',
  inst('LDR', 2, 1, 0),
  inst('ADDI', 2, 0, 197),
  inst('JNZ', 2, 0, 'as72_dg'),
  inst('ADDI', 1, 0, 1),
  inst('RET', 0, 0, 0),
  'as72_dg',
  inst('LDR', 2, 1, 0),
  inst('ADDI', 2, 0, 208),
  inst('PUSH', 0, 3, 0),
  inst('LDI', 3, 0, 0),
  inst('ADD', 3, 0, 0),
  inst('ADD', 0, 0, 0),
  inst('ADD', 0, 0, 0),
  inst('ADD', 0, 3, 0),
  inst('ADD', 0, 0, 0),
  inst('POP', 3, 0, 0),
  inst('ADD', 0, 2, 0),
  inst('ADDI', 1, 0, 1),
  inst('JNZ', 1, 0, 'as72_lp'),
], 80);

// =========================================================================
// STAGE 73 PROGRAM — MINI_C_LOOP (while(n){ p(65); n--; } -> JNZ loopPC!)
// =========================================================================
const PROG_73 = buildProgram([
  inst('LDI', 1, 0, 204),      // R1 = 0xCC (Mini-C source)
  inst('LDI', 3, 0, 184),      // R3 = 0xB8 (emit ptr = PC 92)
  inst('CALL', 0, 0, 'wl_loop'),
  slot('line_exec', '⑥ 生成したループ機械語(0xB8=PC 92)を実機実行！', 'CALL 92', inst('CALL', 0, 0, 92)),
  inst('HALT', 0, 0, 0),
  // emit_b(R0): write LO byte; emit_hi(R0): write HI byte & RAM[225]++
  'emit_b',
  inst('STR', 0, 3, 0),
  inst('ADDI', 3, 0, 1),
  inst('RET', 0, 0, 0),
  'emit_hi',
  inst('STR', 0, 3, 0),
  inst('ADDI', 3, 0, 1),
  inst('LOAD', 0, 0, 225),
  inst('ADDI', 0, 0, 1),
  inst('STOR', 0, 0, 225),
  inst('RET', 0, 0, 0),
  'wl_loop',
  inst('LDR', 2, 1, 0),
  inst('JNZ', 2, 0, 'wl_disp'),
  inst('LDI', 0, 0, 0),
  inst('CALL', 0, 0, 'emit_b'),
  slot('line_ret', '⑤ [終端] HI=144 (0x90: RET) を生成', 'LDI R0, 144', inst('LDI', 0, 0, 144)),
  inst('CALL', 0, 0, 'emit_hi'),
  inst('RET', 0, 0, 0),
  'wl_disp',
  // 'w'(119): -119 = 137 -> "w(n){"
  inst('LDI', 0, 0, 0),
  inst('ADD', 0, 2, 0),
  inst('ADDI', 0, 0, 137),
  inst('JNZ', 0, 0, 'chk_close'),
  inst('LOAD', 0, 0, 225),
  slot('line_push_pc', '① [while先頭] 現在の生成PCをスタックへ退避！', 'PUSH R0', inst('PUSH', 0, 0, 0)),
  inst('ADDI', 1, 0, 5),       // skip "w(n){"
  inst('JNZ', 3, 0, 'wl_loop'),
  'chk_close',
  // '}'(125): -125 = 131 -> pop loopPC & emit JNZ R0, loopPC
  inst('LDI', 0, 0, 0),
  inst('ADD', 0, 2, 0),
  inst('ADDI', 0, 0, 131),
  inst('JNZ', 0, 0, 'chk_p'),
  inst('ADDI', 1, 0, 1),
  slot('line_pop_pc', '③ [while末尾] 退避したループ先頭PCを POP R0', 'POP R0', inst('POP', 0, 0, 0)),
  inst('CALL', 0, 0, 'emit_b'),
  slot('line_jnz', '④ [while末尾] HI=48 (0x30: JNZ R0, loopPC) を生成！', 'LDI R0, 48', inst('LDI', 0, 0, 48)),
  inst('CALL', 0, 0, 'emit_hi'),
  inst('JNZ', 3, 0, 'wl_loop'),
  'chk_p',
  // 'p'(112): -112 = 144 -> "p(NUM);"
  inst('LDI', 0, 0, 0),
  inst('ADD', 0, 2, 0),
  inst('ADDI', 0, 0, 144),
  inst('JNZ', 0, 0, 'chk_n'),
  inst('ADDI', 1, 0, 2),
  inst('CALL', 0, 0, 'atoi_rp'),
  inst('CALL', 0, 0, 'emit_b'),
  inst('LDI', 0, 0, 4),        // LDI R1
  inst('CALL', 0, 0, 'emit_hi'),
  inst('LDI', 0, 0, 240),
  inst('CALL', 0, 0, 'emit_b'),
  inst('LDI', 0, 0, 81),       // STOR R1, [240]
  inst('CALL', 0, 0, 'emit_hi'),
  inst('JNZ', 3, 0, 'wl_loop'),
  'chk_n',
  inst('ADDI', 1, 0, 1),
  inst('LDR', 0, 1, 0),
  inst('ADDI', 0, 0, 211),     // -45 ('-')
  inst('JNZ', 0, 0, 'do_n_eq'),
  inst('ADDI', 1, 0, 2),       // skip "-;"
  slot('line_dec', '② [n--;] 減算即値 255 (-1) を LO へ用意', 'LDI R0, 255', inst('LDI', 0, 0, 255)),
  inst('CALL', 0, 0, 'emit_b'),
  inst('LDI', 0, 0, 96),       // ADDI R0, 255
  inst('CALL', 0, 0, 'emit_hi'),
  inst('JNZ', 3, 0, 'wl_loop'),
  'do_n_eq',
  inst('ADDI', 1, 0, 1),       // skip '='
  inst('LDR', 0, 1, 0),
  inst('ADDI', 0, 0, 208),
  inst('CALL', 0, 0, 'emit_b'),
  inst('LDI', 0, 0, 0),        // LDI R0, NUM
  inst('CALL', 0, 0, 'emit_hi'),
  inst('ADDI', 1, 0, 2),       // skip "N;"
  inst('JNZ', 3, 0, 'wl_loop'),
  'atoi_rp',
  inst('LDI', 0, 0, 0),
  'arp_lp',
  inst('LDR', 2, 1, 0),
  inst('ADDI', 2, 0, 215),     // -41 (')')
  inst('JNZ', 2, 0, 'arp_dg'),
  inst('ADDI', 1, 0, 2),       // consume ');'
  inst('RET', 0, 0, 0),
  'arp_dg',
  inst('LDR', 2, 1, 0),
  inst('ADDI', 2, 0, 208),
  inst('PUSH', 0, 3, 0),
  inst('LDI', 3, 0, 0),
  inst('ADD', 3, 0, 0),
  inst('ADD', 0, 0, 0),
  inst('ADD', 0, 0, 0),
  inst('ADD', 0, 3, 0),
  inst('ADD', 0, 0, 0),
  inst('POP', 3, 0, 0),
  inst('ADD', 0, 2, 0),
  inst('ADDI', 1, 0, 1),
  inst('JNZ', 1, 0, 'arp_lp'),
], 92);

// =========================================================================
// STAGE 74 PROGRAM — ARK_CC_LS (GRAND FINALE: arksh + cc compiles `ls` from Disk -> executes `ls`!)
// =========================================================================
const PROG_74 = buildProgram([
  inst('CALL', 0, 0, 'sh_prompt'),
  'kb_drain',
  inst('LOAD', 0, 0, 241),
  inst('ADDI', 0, 0, 246),     // -10 ('\n')
  inst('JNZ', 0, 0, 'kb_drain'),
  // Load Mini-C `ls` source from DISK[0x70=112] -> RAM[0xC8=200]
  inst('LDI', 0, 0, 112),
  slot('line_dptr', '① [cc読込] ディスクポインタ 0xF8(248) を 0x70(lsソース)へセット', 'STOR R0, [248]', inst('STOR', 0, 0, 248)),
  inst('LDI', 1, 0, 200),
  'src_load',
  slot('line_dread', '② [cc読込] ディスクポート 0xF2(242) からソースを1文字読込', 'LOAD R2, [242]', inst('LOAD', 2, 0, 242)),
  inst('STR', 2, 1, 0),
  inst('ADDI', 1, 0, 1),
  inst('JNZ', 2, 0, 'src_load'),
  // Run on-board compiler `cc` (src=0xC8 -> emit=0xB0 = PC 88)
  inst('LDI', 1, 0, 200),
  inst('LDI', 3, 0, 176),      // 0xB0 = PC 88
  inst('CALL', 0, 0, 'cc_ls'),
  slot('line_exec_ls', '⑤ [ls実行] ccが生成した実機バイナリ(0xB0=PC 88)を実行！', 'CALL 88', inst('CALL', 0, 0, 88)),
  inst('CALL', 0, 0, 'sh_prompt'),
  inst('HALT', 0, 0, 0),
  'emit74',
  inst('STR', 0, 3, 0),
  inst('ADDI', 3, 0, 1),
  inst('RET', 0, 0, 0),
  'sh_prompt',
  inst('LDI', 1, 0, 36),       // '$'
  inst('STOR', 0, 1, 240),
  inst('LDI', 1, 0, 32),       // ' '
  inst('STOR', 0, 1, 240),
  inst('RET', 0, 0, 0),
  'print_dirent',
  inst('STOR', 0, 0, 248),     // DISK_PTR = entry offset (0 or 8)
  inst('LDI', 2, 0, 3),
  'pd_lp',
  inst('LOAD', 1, 0, 242),
  inst('JNZ', 1, 0, 'pd_out'),
  inst('RET', 0, 0, 0),
  'pd_out',
  slot('line_pd_crt', '⑥ [ls出力] 読んだファイル名文字 R1 を CRT[240] へ表示！', 'STOR R1, [240]', inst('STOR', 0, 1, 240)),
  inst('ADDI', 2, 0, 255),
  inst('JNZ', 2, 0, 'pd_lp'),
  inst('RET', 0, 0, 0),
  'cc_ls',
  inst('LDR', 2, 1, 0),
  inst('JNZ', 2, 0, 'cc_ls_disp'),
  inst('LDI', 0, 0, 0),
  inst('CALL', 0, 0, 'emit74'),
  inst('LDI', 0, 0, 144),
  inst('CALL', 0, 0, 'emit74'),
  inst('RET', 0, 0, 0),
  'cc_ls_disp',
  inst('ADDI', 1, 0, 1),
  inst('CALL', 0, 0, 'atoi_semi'),
  inst('ADDI', 2, 0, 188),     // -68 ('D')
  inst('JNZ', 2, 0, 'emit_p'),
  inst('CALL', 0, 0, 'emit74'),
  inst('LDI', 0, 0, 0),        // LDI R0, arg
  inst('CALL', 0, 0, 'emit74'),
  inst('LDI', 0, 0, 'print_dirent'),
  inst('CALL', 0, 0, 'emit74'),
  slot('line_emit_call', '③ [cc生成] HI=176 (0xB0: CALL) でディレクトリ表示呼出を生成！', 'LDI R0, 176', inst('LDI', 0, 0, 176)),
  inst('CALL', 0, 0, 'emit74'),
  inst('JNZ', 3, 0, 'cc_ls'),
  'emit_p',
  inst('CALL', 0, 0, 'emit74'),
  inst('LDI', 0, 0, 4),        // LDI R1, arg
  inst('CALL', 0, 0, 'emit74'),
  inst('LDI', 0, 0, 240),
  inst('CALL', 0, 0, 'emit74'),
  slot('line_emit_crt', '④ [cc生成] HI=81 (0x51: STOR R1,[240]) で文字出力を生成！', 'LDI R0, 81', inst('LDI', 0, 0, 81)),
  inst('CALL', 0, 0, 'emit74'),
  inst('JNZ', 3, 0, 'cc_ls'),
  'atoi_semi',
  inst('LDI', 0, 0, 0),
  inst('PUSH', 0, 2, 0),
  'as74_lp',
  inst('LDR', 2, 1, 0),
  inst('ADDI', 2, 0, 197),
  inst('JNZ', 2, 0, 'as74_dg'),
  inst('ADDI', 1, 0, 1),
  inst('POP', 2, 0, 0),
  inst('RET', 0, 0, 0),
  'as74_dg',
  inst('LDR', 2, 1, 0),
  inst('ADDI', 2, 0, 208),
  inst('PUSH', 0, 3, 0),
  inst('LDI', 3, 0, 0),
  inst('ADD', 3, 0, 0),
  inst('ADD', 0, 0, 0),
  inst('ADD', 0, 0, 0),
  inst('ADD', 0, 3, 0),
  inst('ADD', 0, 0, 0),
  inst('POP', 3, 0, 0),
  inst('ADD', 0, 2, 0),
  inst('ADDI', 1, 0, 1),
  inst('JNZ', 1, 0, 'as74_lp'),
], 88);

export const CHAPTER7_STAGES = [
  // =========================================================================
  // STAGE 69 (ACT XVI) — LEX_TOKEN
  // =========================================================================
  {
    id: 'stage_69',
    number: 69,
    act: 16,
    chapter: 7,
    code: '69',
    kind: 'ark8_os_program',
    title: '文字を数値へ・字句解析とatoi',
    revealedTitle: '字句解析＆数値変換器（LEX_TOKEN）',
    scene: 'ark_network',
    storyBgm: 'story',
    widget: 'ark8_finale',
    mode: 'physics',
    incidentBrief: {
      where: 'ホライズン統合電算センター・コンパイラ開発室',
      trouble: '全アークから気象・水質制御プログラムの要求が殺到し、物理ボタン(ASM_ENC8)での手打ちは限界に達した！ まずは人間が送ったテキスト "  65" から空白(32)をスキップし、ASCII数字列を本物の8ビット数値 65("A") へ変換する字句解析器(atoi)を組め！',
      condition: 'RAM[0xB0=176] の文字列から空白(32)を読み飛ばし、各数字文字から "0"(48) を引いて acc = acc*10 + digit で数値化、CRT[240]へ出力せよ！（"  65"→"A" ＆ 別検証 " 82"→"R"）',
      shortRule: '空白判定(ADDI 224)で読み飛ばし → 数字から48(ADDI 208)を引いて 10倍加算ループへ！',
      stakes: '人間が読めるテキストをCPUが理解する第一歩──字句解析(Lexer)を実機上で動かす',
    },
    inputs: ['CLK'],
    outputs: ['CRT'],
    allowedPrimitives: ['NAND', 'CONST_0', 'CONST_1'],
    allowedCustomChips: null,
    asmProgramSpec: {
      arch: 'ark8_os',
      goalTitle: '目標：RAM[0xB0] の空白付き数字テキストを数値化して CRT[240] へ出力せよ！（"  65"→"A" / " 82"→"R"）',
      targetCrt: 'A',
      altCrt: 'R',
      stringBaseAddr: 0xb0,
      maxCycles: 260,
      initialRam: asciiRam(0xb0, '  65'),
      altInitialRam: asciiRam(0xb0, ' 82'),
      kernelLib: PROG_69.kernelLib,
      rows: PROG_69.rows,
    },
    plainGoal: '空白をスキップしてASCII数字列（"  65" / " 82"）を本物の8ビット数値へ変換する字句解析器【LEX_TOKEN】を完成させよう！',
    beginnerNote:
      '8ビット補数では「−32」は ADDI 224（256−32）、「−48（文字 "0"）」は ADDI 208（256−48）で表せます！ 10倍は固定サブルーチンが担当するので、空白スキップと桁加算の6命令だけ組めばOKです！',
    introDialogue: [
      {
        speaker: 'ren',
        showIncident: true,
        text: '『……主任！ 全アーク網が開通して2週間、嬉しい悲鳴だよ！ 北方アーク5・沿岸アーク9・南方アーク2から、気象・水質・医療の制御プログラム要求が毎日何十本も届いてるんだ……でも物理ボタン(ASM_ENC8)で1行ずつ手打ちしてたら、もう手が回らない！！』',
      },
      {
        speaker: 'kagari',
        visualCard: {
          tag: '第7章『言葉の解放』開幕：字句解析＆atoi（動く図解）',
          title: '🔤 "  65" → 空白スキップ → ("6"-48)×10 + ("5"-48) ＝ 数値 65 ("A")！',
          anim: 'ch7_lex_token',
          rule: '人間が書いたテキストをCPU自身が読む──コンパイラの第1段階「字句解析(Lexer)」だ！',
          accent: '#7ee8ff',
        },
        text: 'そうだ──人間が機械語をボタンで打ち続ける時代を、ここで終わらせよう！ 機械語を生み出すプログラム（アセンブラとミニCコンパイラ）を、自分たちの CPU 上で動かすんだ。まずは第一歩、テキストから空白を飛ばして数字列を本物の数値へ変える【LEX_TOKEN（atoi）】を組もう！',
      },
    ],
    outroDialogue: [
      {
        speaker: 'mina',
        text: 'やった！！ テキストの "  65" が本物の数値 65 に変換されて "A"、別テストの " 82" も数値 82 になって "R" が CRT に灯ったよ！！',
      },
      {
        speaker: 'kagari',
        visualCard: {
          tag: 'モジュール図鑑へ登録：字句解析＆数値変換器',
          title: '🔤 LEX_TOKEN 稼働！ 次はテキストから機械語を吐き出すセルフホスト・アセンブラだ！',
          anim: 'ch7_lex_token',
          rule: '文字→数値ができた！ 次は "L 65;P;H;" から本物の16ビット機械語をRAMへ生成＆実行しよう！',
          accent: '#7ee8ff',
        },
        text: 'これで CPU が人間のテキストから数値を読み取れるようになった！ さあ次はいよいよ、テキスト命令から本物の16ビット機械語を RAM へ生成して実行する【セルフホスト・アセンブラ（ASM_SELF）】だ！',
      },
    ],
    hints: [
      '【空白スキップ(4〜7番地)】4: LDR R2, [R1] → 5: ADDI R2, 224（−32） → 6: JNZ R2, 9（空白でなければ9番地へ） → 7: ADDI R1, 1（空白をスキップ）！',
      '【数字変換(13番地)】ASCIIの "0" は 48 なので、256 − 48 = 208 を足す（ADDI R2, 208）と "6"(54)→6、"5"(53)→5 になります！',
      '【桁加算(15番地)】14番地の CALL で R0 が 10倍になった直後に、15: ADD R0, R2 を書けば acc = acc*10 + digit 完成！',
    ],
    tests: [],
    rewardChip: {
      id: 'LEX_TOKEN_PROG',
      name: 'LEX_TOKEN',
      color: '#1b6d7c',
      accent: '#7ee8ff',
      description: '空白スキップ＋ASCII数字→8ビット数値変換（atoi）を行う実機字句解析器',
      isLabReward: true,
    },
    codexUnlock: ['lexer_atoi'],
  },

  // =========================================================================
  // STAGE 70 (ACT XVI) — ASM_SELF
  // =========================================================================
  {
    id: 'stage_70',
    number: 70,
    act: 16,
    chapter: 7,
    code: '70',
    kind: 'ark8_os_program',
    title: 'セルフホスト・アセンブラ（機械語生成＆実行）',
    revealedTitle: 'セルフホスト・アセンブラ（ASM_SELF）',
    scene: 'ark_network',
    storyBgm: 'story',
    widget: 'ark8_finale',
    mode: 'physics',
    incidentBrief: {
      where: 'ホライズン統合電算センター・アセンブラ鍛造室',
      trouble: '物理パレット(ASM_ENC8)での手打ちから人類を解放せよ！ RAM[0xB0] のテキスト命令（L 65=代入 / P=CRT表示 / H=終了）をCPU自身が読み込み、本物の16ビット機械語（LO, HI 2バイト）を RAM[0x80]（PC 64番地）へ生成してそのまま CALL 64 で実行せよ！',
      condition: 'L(imm)→[imm, 4(LDI R1)]、P→[240, 81(STOR R1,[240])]、H→[0, 144(RET)] の実機機械語を RAM[0x80..] へ書き出し、CALL 64 で生成コードを実機実行せよ！（"L 65;P;H;"→"A" ＆ "L 75;P;L 33;P;H;"→"K!"）',
      shortRule: 'LDI R1(HI=4)・STOR R1,[240](LO=240,HI=81)・RET(HI=144) を RAM[0x80] へ生成し CALL 64 で実行！',
      stakes: 'テキストから本物の機械語を生み出す「セルフホスト・アセンブラ」を完成し、直打ち入力を堂々解禁する',
    },
    inputs: ['CLK'],
    outputs: ['CRT'],
    allowedPrimitives: ['NAND', 'CONST_0', 'CONST_1'],
    allowedCustomChips: null,
    asmProgramSpec: {
      arch: 'ark8_os',
      goalTitle: '目標：テキスト命令を本物の16bit機械語へ翻訳して RAM[0x80](PC64) へ生成＆実機実行せよ！（"A" / "K!"）',
      targetCrt: 'A',
      altCrt: 'K!',
      stringBaseAddr: 0xb0,
      maxCycles: 480,
      initialRam: asciiRam(0xb0, 'L 65;P;H;'),
      altInitialRam: asciiRam(0xb0, 'L 75;P;L 33;P;H;'),
      kernelLib: PROG_70.kernelLib,
      rows: PROG_70.rows,
    },
    plainGoal: 'テキスト命令（"L 65;P;H;"）から本物の16ビット機械語バイト列を RAM[0x80] へ生成し、そのまま CALL 64 で実機実行する【ASM_SELF】を完成させよう！',
    beginnerNote:
      'ARK8_OS_HW の16ビット命令は「1バイト目(LO)=即値 IMM」「2バイト目(HI)=(OP<<4)|(Rd<<2)|Rs」です！ LDI R1 は HI=0x04(4)、STOR R1,[240] は LO=240, HI=0x51(81)、RET は HI=0x90(144)！ クリアすると、本物のアセンブラを自作した証として「直打ち」モードが堂々解禁されます！',
    introDialogue: [
      {
        speaker: 'kai',
        showIncident: true,
        text: 'ついに来たぜ主任！！ テキストの "L 65;P;H;" を CPU 自身が読んで、本物の 16ビット機械語2バイトを RAM の 0x80（PC 64番地）へ書き出し、そのまま CALL 64 でジャンプして実行する──「プログラムがプログラムを産む」セルフホスト・アセンブラだ！！',
      },
      {
        speaker: 'kagari',
        visualCard: {
          tag: 'セルフホスト・アセンブラ（動く図解）',
          title: '⚙️ "L 65;P;H;" → RAM[0x80]: [65, 0x04, 240, 0x51, 0, 0x90] → CALL 64 実行！',
          anim: 'ch7_asm_self',
          rule: 'ノイマン型アーキテクチャの真骨頂！ データとして書いた2バイトが、次の瞬間に「命令」として動く！',
          accent: '#ffd166',
        },
        text: '第4章で統一RAM（ノイマン型）を作った理由が、いま最高の形で回収されるぞ！ テキストから生成したバイト列を RAM[0x80] へ書き込み、CALL 64 でそのまま実行する。これが動けば、物理ボタン手打ちの呪縛は完全に解ける！',
      },
    ],
    outroDialogue: [
      {
        speaker: 'hako',
        text: '『……奇跡の瞬間だ！！ RAM[0x80] に刻まれた [65, 4, 240, 81, 0, 144] を、実機 12,588 MOSFET がそのままフェッチして "A" を点灯、さらに2文字命令 "L 75;P;L 33;P;H;" も "K!" として完全実行！！ これでテキスト→機械語のアセンブラが実機上に誕生──全IDEで「直打ち」入力が堂々解禁されたぞ！！』',
      },
      {
        speaker: 'mina',
        visualCard: {
          tag: 'モジュール図鑑へ登録：セルフホスト・アセンブラ',
          title: '⚙️ ASM_SELF 完成＆アセンブリ「直打ち」解禁！',
          anim: 'ch7_asm_self',
          rule: '次は気象観測所からの悲鳴──数式 "8 9 * 3 +" をスタックで解く【EXPR_CALC】へ進もう！',
          accent: '#ffd166',
        },
        text: 'すごい……私たちが作ったコンピュータが、自分で機械語を生み出して自分で実行しちゃった！！ ──あ、気象観測所から「数式をそのまま計算させてくれ！」って緊急通信が入ってるよ！',
      },
    ],
    hints: [
      '【L命令(14,16番地)】14: STR R0, [R3]（即値LO書込） ／ 16: LDI R0, 4（0x04 = LDI R1）！',
      '【P命令(24,27番地)】24: LDI R0, 240（CRTポート 0xF0） ／ 27: LDI R0, 81（0x51 = STOR R1,[240]）！',
      '【H命令＆実行(34,3番地)】34: LDI R0, 144（0x90 = RET） ／ 3: CALL 64（0x80＝PC 64番地へジャンプ実行）！',
    ],
    tests: [],
    rewardChip: {
      id: 'ASM_SELF_PROG',
      name: 'ASM_SELF',
      color: '#8a5a18',
      accent: '#ffd166',
      description: 'テキスト命令から16ビット機械語をRAM[0x80]へ生成しCALL 64で実機実行するセルフホスト・アセンブラ',
      isLabReward: true,
    },
    codexUnlock: ['self_hosting_assembler'],
  },

  // =========================================================================
  // STAGE 71 (ACT XVI) — EXPR_CALC
  // =========================================================================
  {
    id: 'stage_71',
    number: 71,
    act: 16,
    chapter: 7,
    code: '71',
    kind: 'ark8_os_program',
    title: '数式を解く・ハードウェアスタック計算機',
    revealedTitle: 'スタック数式評価器（EXPR_CALC）',
    scene: 'ark_network',
    storyBgm: 'story',
    widget: 'ark8_finale',
    mode: 'physics',
    incidentBrief: {
      where: 'ホライズン統合電算センター・気象数式処理室',
      trouble: '気象観測所から「気圧と気温の計算式 "8 9 * 3 +" や "9 8 * 7 -" をレジスタ手計算なしでそのまま評価したい！」とSOS。第4章で作ったハードウェアスタック（PUSH / POP）をそのまま計算スタックとして使い、乗算・加算・減算の数式を評価して CRT へ出力せよ！',
      condition: '数値トークンは PUSH R0、"+" は POP×2→ADD→PUSH、"-" は POP×2→SUB→PUSH、"*" は乗算ループ→PUSH、終端で POP R0 して CRT[240] へ出力せよ！（"8 9 * 3 +"→75="K" ＆ "9 8 * 7 -"→65="A"）',
      shortRule: '数値は PUSH R0、"+" は POP R2 → POP R0 → ADD R0, R2、"-" は SUB R0, R2、最後に STOR R0,[240]！',
      stakes: 'コンパイラ中間表現（逆ポーランド／スタックマシン）を実機ハードウェアスタックで実証する',
    },
    inputs: ['CLK'],
    outputs: ['CRT'],
    allowedPrimitives: ['NAND', 'CONST_0', 'CONST_1'],
    allowedCustomChips: null,
    asmProgramSpec: {
      arch: 'ark8_os',
      goalTitle: '目標：ハードウェアスタックで逆ポーランド数式を評価し CRT[240] へ出力せよ！（"8 9 * 3 +"→"K" / "9 8 * 7 -"→"A"）',
      targetCrt: 'K',
      altCrt: 'A',
      stringBaseAddr: 0xb0,
      maxCycles: 480,
      initialRam: asciiRam(0xb0, '8 9 * 3 +'),
      altInitialRam: asciiRam(0xb0, '9 8 * 7 -'),
      kernelLib: PROG_71.kernelLib,
      rows: PROG_71.rows,
    },
    plainGoal: 'ハードウェアスタック（PUSH/POP）を使って逆ポーランド数式（"8 9 * 3 +" / "9 8 * 7 -"）を自動評価する【EXPR_CALC】を完成させよう！',
    beginnerNote:
      'スタックは「後入れ先出し」なので、"9 8 * 7 -" で "-" に来たとき、1回目の POP が右辺(7)、2回目の POP が左辺(72)になります！ これが現代の Java JVM や WebAssembly・Python 仮想マシンの心臓部「スタックマシン」そのものです！',
    introDialogue: [
      {
        speaker: 'ren',
        showIncident: true,
        text: '『アセンブラ最高だよ主任！！ でも気象観測所のスタッフから「"8×9+3" みたいな数式をいちいちレジスタ R0〜R3 に割り振って書くのは無理！」って泣きつかれてるんだ……数式をそのまま計算できないかな？』',
      },
      {
        speaker: 'kagari',
        visualCard: {
          tag: 'スタックマシンと逆ポーランド記法（動く図解）',
          title: '🧮 "8 9 * 3 +" ▶ PUSH 8 → PUSH 9 → POP×2(*) → PUSH 72 → +3 ＝ 75("K")！',
          anim: 'ch7_expr_calc',
          rule: '第4章で作ったハードウェアスタック(SP)があれば、どんなに長い数式もレジスタ不足なしで解ける！',
          accent: '#52e3b6',
        },
        text: 'ここで第4章のハードウェアスタック（PUSH / POP）が真価を発揮する！ 数字はスタックへ積み、演算子（+ / - / *）が来たら2個取り出して計算し、結果をまた積む。──これが現代の JVM や WebAssembly まで続く【スタックマシン】だ！',
      },
    ],
    outroDialogue: [
      {
        speaker: 'mina',
        text: 'すごいっ！！ "8 9 * 3 +" が 75("K")、"9 8 * 7 -" が 65("A") って一発で計算されたよ！ レジスタが4本しかなくても、スタックがあればどんな数式でも解けちゃうんだね！',
      },
      {
        speaker: 'kagari',
        visualCard: {
          tag: 'モジュール図鑑へ登録：スタック数式評価器',
          title: '🧮 EXPR_CALC 稼働！ いよいよ ACT XVII『高級言語ミニC』の誕生だ！',
          anim: 'ch7_expr_calc',
          rule: '次は医療班の要請──変数・代入・putc() を持つ【ミニCコンパイラ前半（MINI_C_VAR）】へ！',
          accent: '#52e3b6',
        },
        text: 'これで字句解析・機械語生成・数式評価の3大柱が揃った！ いよいよ最終アクト ACT XVII──人間の言葉【ミニC言語】を実機機械語へ翻訳するコンパイラの建造へ挑もう！',
      },
    ],
    hints: [
      '【数値PUSH】PUSH R0（読んだ数字0〜9をスタックへ積む）！',
      '【加算("+")】POP R2（右辺） → POP R0（左辺） → ADD R0, R2！',
      '【減算＆表示】SUB R0, R2（左辺−右辺） ／ 終端で STOR R0, [240]（CRT出力）！',
    ],
    tests: [],
    rewardChip: {
      id: 'EXPR_CALC_PROG',
      name: 'EXPR_CALC',
      color: '#187058',
      accent: '#52e3b6',
      description: 'ハードウェアスタック(PUSH/POP)で逆ポーランド数式を評価するスタック計算エンジン',
      isLabReward: true,
    },
    codexUnlock: ['stack_machine_rpn'],
  },

  // =========================================================================
  // STAGE 72 (ACT XVII) — MINI_C_VAR
  // =========================================================================
  {
    id: 'stage_72',
    number: 72,
    act: 17,
    chapter: 7,
    code: '72',
    kind: 'ark8_os_program',
    title: 'ミニC誕生・変数シンボル表とputcコンパイラ',
    revealedTitle: 'ミニCコンパイラ前半（MINI_C_VAR）',
    scene: 'ark_network',
    storyBgm: 'story',
    widget: 'ark8_finale',
    mode: 'physics',
    incidentBrief: {
      where: 'ホライズン統合電算センター・ミニCコンパイラ室',
      trouble: '医療班から「患者データごとに a=65; b=a+1; p(b); のように『変数名』で書いて画面へ出せる高級言語（ミニC）を作ってくれ！」と要請。変数名("a".."z")をシンボル表(RAM 0xD8=216番地〜)へ自動割当し、本物の機械語を RAM[0xA0](PC 80) へ生成して実行せよ！',
      condition: 'a=65; (LDI+STOR) / b=a+1; (LOAD+ADDI+STOR) / p(b); (LOAD R1+STOR R1,[240]) を RAM[0xA0](PC 80) へコンパイルして CALL 80 で実行せよ！（"a=65;b=a+1;p(b);"→"B" ＆ "a=80;b=a+2;p(b);p(a);"→"RP"）',
      shortRule: '変数番地=文字+119(0xD8基準)！ LOAD(64)・ADDI(96)・STOR(80)・CRT(240) を生成して CALL 80！',
      stakes: '人間が書いた変数付きCソースコードから、CPU自身が機械語バイナリを生み出して実行する',
    },
    inputs: ['CLK'],
    outputs: ['CRT'],
    allowedPrimitives: ['NAND', 'CONST_0', 'CONST_1'],
    allowedCustomChips: null,
    asmProgramSpec: {
      arch: 'ark8_os',
      goalTitle: '目標：ミニCソース("a=65;b=a+1;p(b);")を実機コンパイル＆実行せよ！（"B" / "RP"）',
      targetCrt: 'B',
      altCrt: 'RP',
      stringBaseAddr: 0xc0,
      maxCycles: 680,
      initialRam: asciiRam(0xc0, 'a=65;b=a+1;p(b);'),
      altInitialRam: asciiRam(0xc0, 'a=80;b=a+2;p(b);p(a);'),
      kernelLib: PROG_72_FINAL.kernelLib,
      rows: PROG_72_FINAL.rows,
    },
    plainGoal: '変数シンボル表（a→0xD8, b→0xD9）を使い、ミニCソースを本物の機械語へコンパイルして実行する【MINI_C_VAR】を完成させよう！',
    beginnerNote:
      '「変数」の正体はコンパイラが勝手に決める RAM 番地です！ ASCII の "a" は 97 なので +119 すると 216(0xD8)、"b"(98) は 217(0xD9) に自動割当されます！ 人間は番地を1つも覚えずに "b=a+1; p(b);" と書くだけで本物の機械語が生成されます！',
    introDialogue: [
      {
        speaker: 'mina',
        showIncident: true,
        text: '医療班の先生たちからSOSだよ！ 「RAMの216番地とか覚えられない！ 普通に "a=65; b=a+1; p(b);" って名前付きの変数で書いて画面に出せる言語を作ってほしい！」って！',
      },
      {
        speaker: 'kagari',
        visualCard: {
          tag: 'ミニCコンパイラ前半：シンボル表＆コード生成（動く図解）',
          title: '📜 "a=65;b=a+1;p(b);" → a=0xD8, b=0xD9 → 機械語生成＆CALL 80 → "B"！',
          anim: 'ch7_mini_c_var',
          rule: '「変数」とはコンパイラが自動で割り当てるRAM番地！ 人間は名前だけ書けばいい！',
          accent: '#9bb5ff',
        },
        text: 'ついに高級言語【ミニC】の誕生だ！ 変数名 "a" や "b" をシンボル表（文字コード + 119 → 0xD8, 0xD9）へ自動で対応づけ、LOAD / ADDI / STOR の機械語バイト列を RAM[0xA0] へ生成して CALL 80 で走らせよう！',
      },
    ],
    outroDialogue: [
      {
        speaker: 'kai',
        text: 'マジかよ！！ "a=65;b=a+1;p(b);" が一発で "B"、さらに "a=80;b=a+2;p(b);p(a);" も "RP" って出たぜ！！ もう人間が RAM 番地を手計算する時代は終わったんだな！！',
      },
      {
        speaker: 'kagari',
        visualCard: {
          tag: 'モジュール図鑑へ登録：ミニCコンパイラ前半',
          title: '📜 MINI_C_VAR 完成！ 次は制御構文 while ループの自動生成だ！',
          anim: 'ch7_mini_c_var',
          rule: '変数と出力ができた！ 次は "w(n){p(65);n-;}" を JNZ ループへ翻訳する【MINI_C_LOOP】へ！',
          accent: '#9bb5ff',
        },
        text: '見事だ！ あと1つ──同じ処理を繰り返す「while ループ」をコンパイルできるようになれば、ミニCは完全な高級言語になる。次は【MINI_C_LOOP】だ！',
      },
    ],
    hints: [
      '【シンボル表＆読込】① ADDI R0, 119（"a"=97 → 216=0xD8） ／ ② LDI R0, 64（0x40 = LOAD R0,[sym]）！',
      '【加算＆代入】③ LDI R0, 96（0x60 = ADDI R0, NUM） ／ ④ LDI R0, 80（0x50 = STOR R0,[sym]）！',
      '【出力＆実行】⑤ LDI R0, 240（CRTポート 0xF0） ／ ⑥ CALL 80（0xA0=PC 80番地のコンパイル結果を実行）！',
    ],
    tests: [],
    rewardChip: {
      id: 'MINI_C_VAR_PROG',
      name: 'MINI_C_VAR',
      color: '#4e52a8',
      accent: '#9bb5ff',
      description: '変数シンボル表(a..z→0xD8..)とputc()を実機機械語へ翻訳するミニCコンパイラ前半',
      isLabReward: true,
    },
    codexUnlock: ['mini_c_compiler'],
  },

  // =========================================================================
  // STAGE 73 (ACT XVII) — MINI_C_LOOP
  // =========================================================================
  {
    id: 'stage_73',
    number: 73,
    act: 17,
    chapter: 7,
    code: '73',
    kind: 'ark8_os_program',
    title: '制御構文・whileループとJNZ自動生成',
    revealedTitle: 'ミニC制御構文コンパイラ（MINI_C_LOOP）',
    scene: 'ark_network',
    storyBgm: 'story',
    widget: 'ark8_finale',
    mode: 'physics',
    incidentBrief: {
      where: 'ホライズン統合電算センター・ミニCコンパイラ室',
      trouble: '「変数だけじゃセンサーを繰り返し監視できない！ while(n){ p(65); n--; } のようにループを書けるようにしてくれ！」──コンパイラが "w(n){" でループ先頭PCをスタックへ退避し、"}" で先頭PCへ戻る JNZ R0, loopPC を自動生成せよ！',
      condition: '"n=3;w(n){p(65);n-;}" を RAM[0xA0](PC 80) へコンパイルして CALL 80 で実行し "AAA" を出力せよ！（別検証 "n=4;w(n){p(75);n-;}"→"KKKK"）',
      shortRule: 'w(n){ で現在PCを PUSH R0 → n-; で ADDI 255 → } で POP R0 して JNZ(HI=48) を自動生成！',
      stakes: 'コンパイラが制御フロー（ジャンプ先PC）を自動計算し、チューリング完全な高級言語ミニCを完成させる',
    },
    inputs: ['CLK'],
    outputs: ['CRT'],
    allowedPrimitives: ['NAND', 'CONST_0', 'CONST_1'],
    allowedCustomChips: null,
    asmProgramSpec: {
      arch: 'ark8_os',
      goalTitle: '目標：ミニCの while ループを JNZ 機械語へコンパイル＆実行せよ！（"AAA" / "KKKK"）',
      targetCrt: 'AAA',
      altCrt: 'KKKK',
      stringBaseAddr: 0xcc,
      maxCycles: 720,
      initialRam: { ...asciiRam(0xcc, 'n=3;w(n){p(65);n-;}'), 225: 92 },
      altInitialRam: { ...asciiRam(0xcc, 'n=4;w(n){p(75);n-;}'), 225: 92 },
      kernelLib: PROG_73.kernelLib,
      rows: PROG_73.rows,
    },
    plainGoal: 'while の先頭PCをスタックへ退避し、閉じカッコ "}" で JNZ 戻り分岐を自動生成する【MINI_C_LOOP】を完成させよう！',
    beginnerNote:
      '人間がジャンプ先の行番号を数える必要はもうありません！ コンパイラが RAM[225] に現在の生成PC（80から開始）を数えながら、"w(n){" で PUSH R0、"}" で POP R0 して JNZ(HI=0x30=48) を吐けば、何重ループでも自動で正確なジャンプ先が埋まります！',
    introDialogue: [
      {
        speaker: 'ren',
        showIncident: true,
        text: '『医療班が大喜びしてるよ！ ──あと最後のお願いだ！ センサー監視やファイル走査に必須の「while ループ」をミニCへ入れてくれ！ ジャンプ先の行番号を人間が数えなくて済むようにしたいんだ！』',
      },
      {
        speaker: 'kagari',
        visualCard: {
          tag: 'whileループと分岐ターゲット自動生成（動く図解）',
          title: '🔁 w(n){ [PUSH loopPC] → p(65); n-; → } [POP→JNZ loopPC] ▶ "AAA"！',
          anim: 'ch7_mini_c_loop',
          rule: 'コンパイル時スタックでループ先頭PCを覚えておき、"}" で JNZ R0, loopPC を自動生成！',
          accent: '#ff8cb0',
        },
        text: 'これが C コンパイラの魂──【制御構文のコード生成】だ！ "w(n){" を見たら現在の生成PCをスタックへ PUSH し、閉じカッコ "}" で POP して JNZ 命令（HI=48）のジャンプ先へ埋め込む。さあ、ミニC言語を完全体にしよう！',
      },
    ],
    outroDialogue: [
      {
        speaker: 'mina',
        text: '出たあああっ！！ "n=3;w(n){p(65);n-;}" が "AAA"、"n=4;w(n){p(75);n-;}" が "KKKK"！！ もう人間がジャンプ先番地を1回も数えずに、C言語でループが書けちゃったよ！！',
      },
      {
        speaker: 'kagari',
        visualCard: {
          tag: 'モジュール図鑑へ登録：ミニC制御構文コンパイラ',
          title: '🔁 MINI_C_LOOP 完成！ いよいよ真の最終戦──cc で本物の ls コマンドを産め！',
          anim: 'ch7_mini_c_loop',
          rule: '次が最終ステージ Stage 74！ ディスク上のミニCソースを cc でコンパイルし、arksh から本物の ls を実行せよ！',
          accent: '#ff8cb0',
        },
        text: '……ついに準備は整った。全アークから共有ディスクへ観測ファイルが次々届き、「もうファイル名を暗記できない、一覧表示する【ls】コマンドが欲しい！」と要請が来ている。──最後の仕上げだ、自作ミニCコンパイラ【cc】で本物の【ls】を生み出し、arksh から動かそう！！',
      },
    ],
    hints: [
      '【while先頭＆減算】① PUSH R0（現在生成PCを退避） ／ ② LDI R0, 255（n-- 用の −1 即値）！',
      '【while末尾】③ POP R0（ループ先頭PCを復元） ／ ④ LDI R0, 48（0x30 = JNZ R0, loopPC）！',
      '【終了＆実行】⑤ LDI R0, 144（0x90 = RET） ／ ⑥ CALL 92（0xB8=PC 92 の生成バイナリを実行）！',
    ],
    tests: [],
    rewardChip: {
      id: 'MINI_C_LOOP_PROG',
      name: 'MINI_C_LOOP',
      color: '#8f3a5b',
      accent: '#ff8cb0',
      description: 'whileループの先頭PCをスタック退避しJNZ戻り分岐を自動生成するミニC制御構文コンパイラ',
      isLabReward: true,
    },
    codexUnlock: ['mini_c_compiler'],
  },

  // =========================================================================
  // STAGE 74 (ACT XVII — TRUE GRAND FINALE!) — ARK_CC_LS: arksh + cc -> ls!
  // =========================================================================
  {
    id: 'stage_74',
    number: 74,
    act: 17,
    chapter: 7,
    code: '74',
    kind: 'ark8_os_program',
    isChapter7Finale: true,
    isGrandFinale: true,
    title: '真の大団円・ccでlsをコンパイルしarkshで動かせ',
    revealedTitle: 'オンボードCコンパイラ＆UNIX ls（ARK_CC_LS）',
    scene: 'ark_network',
    storyBgm: 'finale',
    widget: 'ark8_finale',
    mode: 'physics',
    incidentBrief: {
      where: 'ホライズン統合電算センター・全アークUNIX中枢端末',
      trouble: '共有ディスクに全アークの観測ファイルが増え続け、もう名前を暗記して cat できない！ 1973年の UNIX V4 と同じように、ディスク[0x70]のミニCソースを自作コンパイラ cc で実機バイナリ(0xB0=PC 88)へ翻訳し、arksh から本物の「ls」として実行してファイル一覧を表示せよ！',
      condition: 'arksh が KB から "ls\\n" を受け取ったら、DISK[0x70] のミニCソースを cc で RAM[0xB0](PC 88) へコンパイル → CALL 88 で生成した ls を実行し、ディスクのファイル一覧 "$ log sos\\n$ "（別ディスク "$ ark ok\\n$ "）を CRT へ映せ！',
      shortRule: 'DISK[0x70]からソース読込(0xF8/0xF2) → cc が CALL(176)＆CRT(81) を生成 → CALL 88 で ls 実機実行！',
      stakes: '砂(MOSFET)からCPU・OS・UNIX・そして自分の上で動くCコンパイラとlsコマンドまで──CS全史を完全走破する！',
    },
    inputs: ['CLK'],
    outputs: ['CRT'],
    allowedPrimitives: ['NAND', 'CONST_0', 'CONST_1'],
    allowedCustomChips: null,
    asmProgramSpec: {
      arch: 'ark8_os',
      goalTitle: '目標：arksh + cc でミニCソースから本物の「ls」を実機コンパイル＆実行せよ！（"$ log sos" / "$ ark ok"）',
      targetCrt: '$ log sos\n$ ',
      altCrt: '$ ark ok\n$ ',
      initialKeys: 'ls\n',
      altKeys: 'ls\n',
      diskFs: makeStage74Disk('log', 'sos'),
      altDiskFs: makeStage74Disk('ark', 'ok'),
      maxCycles: 820,
      kernelLib: PROG_74.kernelLib,
      rows: PROG_74.rows,
    },
    plainGoal: 'ディスクのミニCソースをオンボードコンパイラ cc で実機機械語へ翻訳し、arksh から本物の「ls」コマンドとして実行する【ARK_CC_LS】を完成させよう！',
    beginnerNote:
      'これが SILICON GENESIS 真の最終ステージです！ 1973年にデニス・リッチーとケン・トンプソンが C言語で UNIX コマンド群を書き直した歴史的瞬間そのままに、自作シリコン上で動く cc が本物の ls 機械語を生み出し、そのまま実行します！ クリアすると自由実験室の arksh にも本物の実機「ls」コマンドが解禁されます！',
    introDialogue: [
      {
        speaker: 'hako',
        showIncident: true,
        text: '『……ついに最後の一手だ、最高主任技師。共有ディスクには全アークのファイルが並び、「一覧を見る ls コマンドが欲しい」と声が届いている。だが今回はアセンブリで手書きしない──ディスク 0x70 のミニCソースを、君のオンボードコンパイラ【cc】で機械語へ翻訳し、arksh から本物の【ls】として起動するぞ！！』',
      },
      {
        speaker: 'kagari',
        visualCard: {
          tag: '真の大団円：1973年UNIX革命の再現（動く図解）',
          title: '🚀 arksh "ls" → DISK[0x70]ミニC → cc実機コンパイル → PC 72実行 → "$ log sos"！',
          anim: 'ch7_ark_cc_ls',
          rule: '砂→MOSFET→NAND→CPU→OS→UNIX→Cコンパイラ→ls！ 計算機科学の全階層がいま1本に繋がる！',
          accent: '#52e3b6',
        },
        text: '1973年、人類は C言語で UNIX とそのコマンド群（ls, cat, sh）を書き直し、現代のソフトウェア文明を開いた。──砂の1粒から始めたこの旅の最終章、最後の6命令を君の手で刻んでくれ！！',
      },
    ],
    outroDialogue: [
      {
        speaker: 'mina',
        text: '……映った！！ エメラルドの画面に【$ log sos】、そして次の【$ 】プロンプトが静かに灯ってる！！ 別ディスクの【$ ark ok】も完璧！！ しかもそれ、私たちの自作コンパイラ cc が今この場で機械語に翻訳した本物の ls なんでしょ……！？',
      },
      {
        speaker: 'kagari',
        visualCard: {
          tag: '全7章・完全制覇：SILICON GENESIS 完結！',
          title: '🏆 砂(MOSFET) → CPU → OS → UNIX → ミニCコンパイラ cc ＆ ls 完全稼働！！',
          anim: 'ch7_ark_cc_ls',
          rule: 'おめでとう！ 自由実験室の arksh にも本物の実機「ls」コマンドが解禁されたぞ！',
          accent: '#ffd166',
        },
        text: 'ああ……もう1つもブラックボックスは残っていない。砂から鍛造した MOSFET の上で、OS が走り、UNIX シェルが呼吸し、自分自身の C コンパイラが新しいコマンドを生み出している。──本当に、最高の旅だったな、最高主任技師！',
      },
    ],
    hints: [
      '【ディスク読込(①②)】① STOR R0, [248]（DISK_PTR 0xF8 へ 0x70 をセット） ／ ② LOAD R2, [242]（DISK 0xF2 から1文字読込）！',
      '【cc機械語生成(③④)】③ LDI R0, 176（0xB0 = CALL 命令の HI バイト） ／ ④ LDI R0, 81（0x51 = STOR R1,[240] の HI バイト）！',
      '【ls実行＆CRT出力(⑤⑥)】⑤ CALL 88（0xB0 = PC 88 番地に生成した ls バイナリを実行！） ／ ⑥ STOR R1, [240]（ファイル名文字を CRT へ出力）！',
    ],
    tests: [],
    rewardChip: {
      id: 'ARK_CC_LS_PROG',
      name: 'ARK_CC_LS',
      color: '#187058',
      accent: '#ffd166',
      description: 'オンボードミニCコンパイラ cc で ls を実機コンパイルし arksh から実行する自己完結UNIX環境',
      isLabReward: true,
    },
    codexUnlock: ['unix_v4_c_rewrite'],
  },
];
