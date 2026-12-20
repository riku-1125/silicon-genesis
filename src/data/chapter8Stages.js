/**
 * SILICON GENESIS (v68) — Chapter 8: Mini-C Completion & UNIX Pipelines
 * ACT XVIII (Stages 75–77): C_FUNC_FRAME (Functions & Stack Frame) -> C_PTR_ARRAY (Pointers & Arrays) -> C_STRUCT_DEF (struct Offset Codegen)
 * ACT XIX   (Stages 78–80): PIPE_RING (struct pipe Ring Buffer) -> PIPE_RW_EOF (pipe_write/read & EOF) -> ARKSH_PIPE_WC (arksh `ls | wc`!)
 *
 * Continues directly from Chapter 7 (`cc` -> `ls`):
 * To build real OS tools (pipes, networking, threads) in Mini-C without hand-coding every byte,
 * the compiler gains the final 3 pillars of C — functions, pointers/arrays, and structs —
 * and immediately uses them to build UNIX `struct pipe` and run `ls | wc` on real 19,446-MOSFET ARK8_OS_HW!
 *
 * Unified RAM Map (Stages 75–80):
 *   0x00..0x7F (PC 0..63)  : Program / Mini-C compiled code / kernel helpers
 *   0xB0..0xCF (176..207)  : Data arrays, struct instances, and struct pipe ring buffer
 *   0xE0..0xEF (224..239)  : Hardware Stack (SP starts at 0xF0=240)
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
    throw new Error(`Chapter 8 program exceeded maxPc ${maxPc} (got ${pc})`);
  }
  const kernelLib = [];
  const rows = [];
  pc = 0;
  for (const item of items) {
    if (typeof item === 'string') continue;
    const raw = item.slot ? item.inst : item;
    const resolvedImm = typeof raw.imm === 'string' ? labels[raw.imm] : raw.imm;
    if (resolvedImm === undefined) {
      throw new Error(`Unknown label '${raw.imm}' at PC ${pc} in chapter8`);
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
      kernelLib.push({ addr: pc, part: finalInst, module: 'ch8_core' });
    }
    pc += 1;
  }
  return { kernelLib, rows, labels, length: pc };
}

function slot(slotId, label, placeholder, ins) {
  return { slot: { slotId, label, placeholder }, inst: ins };
}

function makeStage80Disk(nameA, nameB) {
  return {
    dirEntries: [
      { name: nameA, ino: 1 },
      { name: nameB, ino: 2 },
    ],
    inodes: [
      { ino: 0, size: 0, block: -1 },
      { ino: 1, size: 4, block: 0 },
      { ino: 2, size: 4, block: 1 },
    ],
    dataBlocks: [
      [0x61, 0x62, 0x63, 0x64],
      [0x78, 0x79, 0x7a, 0x21],
    ],
  };
}

// =========================================================================
// STAGE 75 — C_FUNC_FRAME: fn double_plus(x) { return x + x + 1; }
//   Input: RAM[0xB0] = x (32 -> 65 'A', alt 33 -> 67 'C')
// =========================================================================
const PROG_75_CLEAN = buildProgram([
  inst('LOAD', 0, 0, 0xb0),                                     // 0: R0 = x
  slot('line_1', '① 引数 x をスタックへ積む（PUSH R0）', 'PUSH R0', inst('PUSH', 0, 0, 0)),
  slot('line_2', '② 関数 double_plus を呼ぶ（CALL）', 'CALL fn_dp', inst('CALL', 0, 0, 'fn_dp')),
  inst('STOR', 0, 0, 240),                                      // 3: CRT = 戻り値
  inst('HALT', 0, 0, 0),                                        // 4: halt

  'fn_dp',
  inst('POP', 3, 0, 0),                                         // 5: R3 = retAddr
  slot('line_3', '③ 引数 x を R1 へ取り出す（POP R1）', 'POP R1', inst('POP', 1, 0, 0)),
  inst('PUSH', 0, 3, 0),                                        // 7: retAddr を戻す
  inst('LDI', 0, 0, 1),                                         // 8: R0 = 1
  inst('ADD', 0, 1, 0),                                         // 9: R0 = 1 + x
  inst('ADD', 0, 1, 0),                                         // 10: R0 = x + x + 1
  slot('line_4', '④ 呼出元へ戻る（RET）', 'RET', inst('RET', 0, 0, 0)),
]);

// =========================================================================
// STAGE 76 — C_PTR_ARRAY: for (i=0; p[i]!=0; i++) putc(p[i]);
//   Input: RAM[0xB0] = null-terminated string ("OK" / alt "HI")
// =========================================================================
const PROG_76 = buildProgram([
  inst('LDI', 1, 0, 0xb0),                                      // 0: R1 = p (base address)
  'loop',
  slot('line_1', '① ポインタ先の文字を読む（LDR R2, [R1]）', 'LDR R2, [R1]', inst('LDR', 2, 1, 0)),
  inst('JNZ', 2, 0, 'emit'),                                    // 2: if (*p != 0) emit
  inst('HALT', 0, 0, 0),                                        // 3: else halt
  'emit',
  slot('line_2', '② 文字を CRT[240] へ出力（STOR R2, 240）', 'STOR R2, 240', inst('STOR', 0, 2, 240)),
  slot('line_3', '③ ポインタを1バイト進める（ADDI R1, 1）', 'ADDI R1, 1', inst('ADDI', 1, 0, 1)),
  inst('LDI', 3, 0, 1),                                         // 6: R3 = 1 (always nonzero)
  slot('line_4', '④ ループ先頭へ戻る（JNZ R3, loop）', 'JNZ R3, loop', inst('JNZ', 3, 0, 'loop')),
]);

// =========================================================================
// STAGE 77 — C_STRUCT_DEF: struct pkt { char a; char b; char len; };
//   Output p.a, p.b via fixed offsets from base pointer R1 (0xB0)
//   Input: { 'O', 'K', 2 } -> "OK", alt { 'G', 'O', 2 } -> "GO"
// =========================================================================
const PROG_77 = buildProgram([
  inst('LDI', 1, 0, 0xb0),                                      // 0: R1 = &pkt
  slot('line_1', '① offset 0 のメンバ p.a を読む（LDR R2, [R1]）', 'LDR R2, [R1]', inst('LDR', 2, 1, 0)),
  inst('STOR', 0, 2, 240),                                      // 2: putc(p.a)
  slot('line_2', '② 構造体オフセットを +1 進める（ADDI R1, 1）', 'ADDI R1, 1', inst('ADDI', 1, 0, 1)),
  slot('line_3', '③ offset 1 のメンバ p.b を読む（LDR R2, [R1]）', 'LDR R2, [R1]', inst('LDR', 2, 1, 0)),
  slot('line_4', '④ p.b を CRT[240] へ出力（STOR R2, 240）', 'STOR R2, 240', inst('STOR', 0, 2, 240)),
  inst('HALT', 0, 0, 0),
]);

// =========================================================================
// STAGE 78 — PIPE_RING: struct pipe { head, tail, buf[4] }
//   Input: RAM[0xB0..0xB1] = 2 chars ("AB" / alt "XY")
//   Writes into ring buffer RAM[0xC0..0xC3], then reads back FIFO -> CRT
// =========================================================================
const PROG_78 = buildProgram([
  inst('LDI', 1, 0, 0xc0),                                      // 0: R1 = &q.buf[head]
  inst('LOAD', 2, 0, 0xb0),                                     // 1: ch0
  slot('line_1', '① リング先頭へ ch0 を書込む（STR R2, [R1]）', 'STR R2, [R1]', inst('STR', 2, 1, 0)),
  slot('line_2', '② head を1つ進める（ADDI R1, 1）', 'ADDI R1, 1', inst('ADDI', 1, 0, 1)),
  inst('LOAD', 2, 0, 0xb1),                                     // 4: ch1
  inst('STR', 2, 1, 0),                                         // 5: q.buf[1] = ch1
  // Read back in FIFO order from tail=0xC0
  inst('LDI', 1, 0, 0xc0),                                      // 6: R1 = &q.buf[tail]
  slot('line_3', '③ tail から ch0 を読出す（LDR R2, [R1]）', 'LDR R2, [R1]', inst('LDR', 2, 1, 0)),
  slot('line_4', '④ CRT[240] へ出力（STOR R2, 240）', 'STOR R2, 240', inst('STOR', 0, 2, 240)),
  inst('ADDI', 1, 0, 1),                                        // 9: tail++
  inst('LDR', 2, 1, 0),                                         // 10: ch1
  inst('STOR', 0, 2, 240),                                      // 11: putc(ch1)
  inst('HALT', 0, 0, 0),
]);

// =========================================================================
// STAGE 79 — PIPE_RW_EOF: stream RAM[0xB0] through pipe until EOF (0),
//   emit bytes + ASCII count ("HI2" / alt "ARK3")
// =========================================================================
const PROG_79 = buildProgram([
  inst('LDI', 1, 0, 0xb0),                                      // 0: R1 = src ptr
  inst('LDI', 3, 0, 0x30),                                      // 1: R3 = '0' (count)
  'rw_loop',
  slot('line_1', '① 次のバイトを読む（LDR R2, [R1]）', 'LDR R2, [R1]', inst('LDR', 2, 1, 0)),
  slot('line_2', '② EOF(0) でなければ出力へ（JNZ R2, emit）', 'JNZ R2, emit', inst('JNZ', 2, 0, 'emit')),
  slot('line_4', '④ EOF時に文字数を出力（STOR R3, 240）', 'STOR R3, 240', inst('STOR', 0, 3, 240)),
  inst('HALT', 0, 0, 0),                                        // 4: done
  'emit',
  inst('STOR', 0, 2, 240),                                      // 5: putc(ch)
  slot('line_3', '③ 読んだバイト数を +1（ADDI R3, 1）', 'ADDI R3, 1', inst('ADDI', 3, 0, 1)),
  inst('ADDI', 1, 0, 1),                                        // 7: ptr++
  inst('LDI', 0, 0, 1),                                         // 8: always nonzero
  inst('JNZ', 0, 0, 'rw_loop'),                                 // 9: loop
]);

// =========================================================================
// STAGE 80 — ARKSH_PIPE_WC (Chapter 8 Finale): `ls | wc`
//   Reads disk directory names from RAM[0xB0] (seeded by ls helper), streams
//   through struct pipe RAM[0xC0..], counts chars in wc, emits "<names>|<count>"
//   Primary: "log sos|7" / Alternate: "ark ok|6"
// =========================================================================
const PROG_80 = buildProgram([
  slot('line_1', '① ls 出力をパイプへ流す（CALL pipe_ls）', 'CALL pipe_ls', inst('CALL', 0, 0, 'pipe_ls')),
  slot('line_2', '② wc がパイプから読んで数える（CALL pipe_wc）', 'CALL pipe_wc', inst('CALL', 0, 0, 'pipe_wc')),
  inst('LDI', 0, 0, 124),                                       // 2: '|'
  slot('line_3', '③ 区切り文字 | を出力（STOR R0, 240）', 'STOR R0, 240', inst('STOR', 0, 0, 240)),
  slot('line_4', '④ 文字数カウントを出力（STOR R3, 240）', 'STOR R3, 240', inst('STOR', 0, 3, 240)),
  inst('HALT', 0, 0, 0),                                        // 5: halt

  // ls helper: copy RAM[0xB0..] into pipe buffer RAM[0xC0..]
  'pipe_ls',
  inst('LDI', 1, 0, 0xb0),
  inst('LDI', 2, 0, 0xc0),
  'ls_cp',
  inst('LDR', 0, 1, 0),
  inst('STR', 0, 2, 0),
  inst('JNZ', 0, 0, 'ls_next'),
  inst('RET', 0, 0, 0),
  'ls_next',
  inst('ADDI', 1, 0, 1),
  inst('ADDI', 2, 0, 1),
  inst('LDI', 0, 0, 1),
  inst('JNZ', 0, 0, 'ls_cp'),

  // wc helper: read pipe buffer RAM[0xC0..], emit to CRT, count chars into R3 ('0'+n)
  'pipe_wc',
  inst('LDI', 1, 0, 0xc0),
  inst('LDI', 3, 0, 0x30),
  'wc_lp',
  inst('LDR', 2, 1, 0),
  inst('JNZ', 2, 0, 'wc_emit'),
  inst('RET', 0, 0, 0),
  'wc_emit',
  inst('STOR', 0, 2, 240),
  inst('ADDI', 3, 0, 1),
  inst('ADDI', 1, 0, 1),
  inst('LDI', 0, 0, 1),
  inst('JNZ', 0, 0, 'wc_lp'),
]);

export const CHAPTER8_STAGES = [
  // STAGE 75 (ACT XVIII) — C_FUNC_FRAME
  {
    id: 'stage_75',
    number: 75,
    act: 18,
    chapter: 8,
    code: '75',
    kind: 'ark8_os_program',
    title: '再利用の壁・関数とスタックフレーム',
    revealedTitle: '関数呼出＆スタックフレーム（C_FUNC_FRAME）',
    scene: 'ark_network',
    storyBgm: 'story',
    widget: 'ark8_finale',
    mode: 'physics',
    incidentBrief: {
      where: 'ホライズン統合電算センター・ミニC開発室',
      trouble: '第7章のミニCにはまだ「関数」がなく、同じ処理を毎回コピペしていた！ まずは引数 x をスタックへ積んで CALL し、関数内で引数を取り出して計算し、RET で戻る【スタックフレーム】を完成させよ！',
      condition: 'fn double_plus(x) { return x + x + 1; } を実機実行し、RAM[0xB0] の 32 → 65("A")、別検証 33 → 67("C") を CRT[240] へ出力せよ！',
      shortRule: 'PUSH R0（引数保存）→ CALL fn_dp → POP R1（引数取得）→ RET（復帰）！',
      stakes: 'C言語が「大きなプログラム」を書けるようになる最初の扉──関数抽象',
    },
    inputs: ['CLK'],
    outputs: ['CRT'],
    allowedPrimitives: ['NAND', 'CONST_0', 'CONST_1'],
    allowedCustomChips: null,
    asmProgramSpec: {
      arch: 'ark8_os',
      goalTitle: '目標：関数 double_plus(x) = x+x+1 をスタックフレーム経由で実行せよ（32→"A" / 33→"C"）',
      targetCrt: 'A',
      altCrt: 'C',
      maxCycles: 200,
      initialRam: { 0xb0: 32 },
      altInitialRam: { 0xb0: 33 },
      kernelLib: PROG_75_CLEAN.kernelLib,
      rows: PROG_75_CLEAN.rows,
    },
    plainGoal: '引数保存（PUSH）→ 呼出（CALL）→ 引数取得（POP）→ 復帰（RET）の4スロットで【C_FUNC_FRAME】を完成させよう！',
    beginnerNote: '関数を呼ぶと戻り番地もスタックに積まれるので、関数側で retAddr を一時退避して引数を取り出し、最後に RET で元に戻ります。',
    introDialogue: [
      {
        speaker: 'ren',
        showIncident: true,
        text: '『主任！ ls が動いたおかげで、今度は「pipe を作って ls | wc を動かしたい」って要望が来たんだけど……今のミニC、関数もポインタも struct もないからコードがすぐ破綻しちゃうよ！』',
      },
      {
        speaker: 'kagari',
        visualCard: {
          tag: '第8章『ミニC拡張＆パイプ』開幕：関数フレーム',
          title: '📦 fn double_plus(x) → PUSH → CALL → POP → RET！',
          rule: '関数呼び出しの正体は「引数と戻り番地をスタックに積んで戻る」仕組みだ！',
          accent: '#7ee8ff',
        },
        text: 'なら先にミニCを本物へ育てよう！ 関数・ポインタ／配列・構造体の3つを揃えれば、そのCでそのまま UNIX パイプ（`struct pipe`）が書けるようになる。まずは【関数とスタックフレーム（C_FUNC_FRAME）】からだ！',
      },
    ],
    outroDialogue: [
      {
        speaker: 'mina',
        text: '32 → "A"（65）、33 → "C"（67）が関数経由で返ってきた！ 同じ処理を1回書けば何度でも呼べるんだね！',
      },
    ],
    hints: [
      '① 呼出前に引数を PUSH R0 でスタックへ積みます。',
      '② CALL fn_dp で戻り番地を積みつつ関数へ飛びます。',
      '③ 関数内で POP R1 して引数を取り出し、④ 最後に RET で戻ります。',
    ],
    tests: [],
    rewardChip: {
      id: 'C_FUNC_FRAME_PROG',
      name: 'C_FUNC_FRAME',
      color: '#1b6d7c',
      accent: '#7ee8ff',
      description: 'PUSH/CALL/POP/RET による実機関数スタックフレーム',
      isLabReward: true,
    },
    codexUnlock: ['c_func_frame'],
  },

  // STAGE 76 (ACT XVIII) — C_PTR_ARRAY
  {
    id: 'stage_76',
    number: 76,
    act: 18,
    chapter: 8,
    code: '76',
    kind: 'ark8_os_program',
    title: '連続メモリの走査・ポインタと配列',
    revealedTitle: 'ポインタ＆配列アクセス（C_PTR_ARRAY）',
    scene: 'ark_network',
    storyBgm: 'story',
    widget: 'ark8_finale',
    mode: 'physics',
    incidentBrief: {
      where: 'ホライズン統合電算センター・ミニC開発室',
      trouble: 'バッファや文字列を扱うには、番地を足しながら中身を読み書きする「ポインタ（`p[i]`）」が必須だ！ RAM[0xB0] のNULL終端文字列を間接ロード `LDR` で走査し、CRT[240] へ出力せよ！',
      condition: 'while (*p != 0) { putc(*p); p++; } を実機実行し、"OK"（別検証 "HI"）を表示せよ！',
      shortRule: 'LDR R2, [R1] → STOR R2, 240 → ADDI R1, 1 → JNZ R3, loop！',
      stakes: '配列・文字列・リングバッファすべてを支える間接アドレッシング',
    },
    inputs: ['CLK'],
    outputs: ['CRT'],
    allowedPrimitives: ['NAND', 'CONST_0', 'CONST_1'],
    allowedCustomChips: null,
    asmProgramSpec: {
      arch: 'ark8_os',
      goalTitle: '目標：ポインタ R1 を +1 しながら NULL 終端配列を CRT[240] へ出力せよ（"OK" / "HI"）',
      targetCrt: 'OK',
      altCrt: 'HI',
      maxCycles: 200,
      initialRam: asciiRam(0xb0, 'OK'),
      altInitialRam: asciiRam(0xb0, 'HI'),
      kernelLib: PROG_76.kernelLib,
      rows: PROG_76.rows,
    },
    plainGoal: 'LDR（間接読込）・STOR・ADDI（p++）・JNZ の4スロットで【C_PTR_ARRAY】を完成させよう！',
    beginnerNote: 'Cの `p[i]` は裏では「先頭番地 p + 添字 i の中身を LDR/STR する」だけのシンプルな仕組みです。',
    introDialogue: [
      {
        speaker: 'kagari',
        visualCard: {
          tag: 'ミニC拡張 第2段：ポインタ＆配列',
          title: '🧵 while (*p) { putc(*p); p++; } → LDR R2, [R1] / ADDI R1, 1',
          rule: 'ポインタの正体は「番地を格納したレジスタ」を1ずつ進めて間接アクセスすることだ！',
          accent: '#34d399',
        },
        text: '関数ができた次は【ポインタと配列（C_PTR_ARRAY）】だ！ 文字列やパイプのバッファを1バイトずつ順番に読む仕組みを組もう！',
      },
    ],
    outroDialogue: [
      {
        speaker: 'mina',
        text: '"OK" も "HI" もポインタだけで順番に出てきた！ これで任意の長さのバッファが扱えるね！',
      },
    ],
    hints: [
      '① LDR R2, [R1] でポインタが指す1バイトを読みます。',
      '② STOR R2, 240 で CRT へ出力します。',
      '③ ADDI R1, 1 でポインタを次へ進め、④ JNZ R3, loop で繰り返します。',
    ],
    tests: [],
    rewardChip: {
      id: 'C_PTR_ARRAY_PROG',
      name: 'C_PTR_ARRAY',
      color: '#185e4c',
      accent: '#34d399',
      description: 'LDR間接参照とアドレス加算によるポインタ／配列走査',
      isLabReward: true,
    },
    codexUnlock: ['c_ptr_array'],
  },

  // STAGE 77 (ACT XVIII) — C_STRUCT_DEF
  {
    id: 'stage_77',
    number: 77,
    act: 18,
    chapter: 8,
    code: '77',
    kind: 'ark8_os_program',
    title: 'データの設計図・構造体 struct',
    revealedTitle: '構造体オフセット展開（C_STRUCT_DEF）',
    scene: 'ark_network',
    storyBgm: 'story',
    widget: 'ark8_finale',
    mode: 'physics',
    incidentBrief: {
      where: 'ホライズン統合電算センター・ミニC開発室',
      trouble: 'OSのパイプやパケットは複数の値を1つにまとめた【構造体（struct）】で表現する！ 先頭番地 `R1` にオフセットを足して `p.a`（+0）と `p.b`（+1）を読み出せ！',
      condition: 'struct pkt { char a; char b; char len; } を実機で参照し、"OK"（別検証 "GO"）を出力せよ！',
      shortRule: 'LDR R2, [R1]（offset 0）→ ADDI R1, 1 → LDR R2, [R1]（offset 1）→ STOR R2, 240！',
      stakes: 'struct の正体──コンパイル時に「先頭番地 + 固定オフセット」へ展開される仕組み',
    },
    inputs: ['CLK'],
    outputs: ['CRT'],
    allowedPrimitives: ['NAND', 'CONST_0', 'CONST_1'],
    allowedCustomChips: null,
    asmProgramSpec: {
      arch: 'ark8_os',
      goalTitle: '目標：struct pkt の p.a (+0) と p.b (+1) をオフセット展開で出力せよ（"OK" / "GO"）',
      targetCrt: 'OK',
      altCrt: 'GO',
      maxCycles: 200,
      initialRam: { 0xb0: 79, 0xb1: 75, 0xb2: 2 },
      altInitialRam: { 0xb0: 71, 0xb1: 79, 0xb2: 2 },
      kernelLib: PROG_77.kernelLib,
      rows: PROG_77.rows,
    },
    plainGoal: 'ベースアドレス＋オフセットの4スロットで【C_STRUCT_DEF】を完成させよう！',
    beginnerNote: '`struct` は実行時に特別なハードウェアを使うわけではなく、コンパイラがフィールドのオフセット番号を自動で計算しているだけです。',
    introDialogue: [
      {
        speaker: 'kagari',
        visualCard: {
          tag: 'ミニC拡張 完結：構造体 struct',
          title: '🧱 p.a → *(p + 0) / p.b → *(p + 1) / p.len → *(p + 2)',
          rule: '構造体とは「バラバラの値を連続番地に並べて名前で呼ぶ」コンパイラの約束事だ！',
          accent: '#fbbf24',
        },
        text: '最後の拡張は【構造体（`struct`）】だ！ これが揃えば、いよいよ ACT XIX──拡張Cで **`struct pipe`** と **`ls | wc`** を組み上げられる！',
      },
    ],
    outroDialogue: [
      {
        speaker: 'ren',
        text: '『関数・ポインタ／配列・構造体──これでミニCの三大柱が揃ったぞ！ さあ UNIX パイプを作ろう！』',
      },
    ],
    hints: [
      '① LDR R2, [R1] で offset 0（p.a）を読み出します。',
      '② ADDI R1, 1 で構造体の先頭から offset 1（p.b）へ移動します。',
      '③ LDR R2, [R1] で p.b を読み、④ STOR R2, 240 で出力します。',
    ],
    tests: [],
    rewardChip: {
      id: 'C_STRUCT_DEF_PROG',
      name: 'C_STRUCT_DEF',
      color: '#6b4d16',
      accent: '#fbbf24',
      description: '固定オフセット展開による構造体メンバアクセス',
      isLabReward: true,
    },
    codexUnlock: ['c_struct_def'],
  },

  // STAGE 78 (ACT XIX) — PIPE_RING
  {
    id: 'stage_78',
    number: 78,
    act: 19,
    chapter: 8,
    code: '78',
    kind: 'ark8_os_program',
    title: 'プロセス間の通り道・リングバッファ',
    revealedTitle: 'パイプ用リングバッファ（PIPE_RING）',
    scene: 'ark_network',
    storyBgm: 'story',
    widget: 'ark8_finale',
    mode: 'physics',
    incidentBrief: {
      where: 'アーク7統合シェル開発室・IPC基盤',
      trouble: 'あるコマンドの出力を別のコマンドの入力へ渡すには、間に先入れ先出し（FIFO）の記憶領域【リングバッファ `struct pipe`】が要る！ 2バイトを `head` へ書き込み、`tail` から順番に読み出せ！',
      condition: 'RAM[0xB0..0xB1] の2文字をパイプ領域 RAM[0xC0..0xC1] 経由で FIFO 出力せよ！（"AB" / 別検証 "XY"）',
      shortRule: 'STR R2, [R1]（書込）→ ADDI R1, 1（head++）→ LDR R2, [R1]（読出）→ STOR R2, 240！',
      stakes: 'パイプ（`|`）の心臓部──生産者と消費者をつなぐ FIFO バッファ',
    },
    inputs: ['CLK'],
    outputs: ['CRT'],
    allowedPrimitives: ['NAND', 'CONST_0', 'CONST_1'],
    allowedCustomChips: null,
    asmProgramSpec: {
      arch: 'ark8_os',
      goalTitle: '目標：struct pipe のリングバッファへ書込→FIFO読出せよ（"AB" / "XY"）',
      targetCrt: 'AB',
      altCrt: 'XY',
      maxCycles: 200,
      initialRam: { 0xb0: 65, 0xb1: 66 },
      altInitialRam: { 0xb0: 88, 0xb1: 89 },
      kernelLib: PROG_78.kernelLib,
      rows: PROG_78.rows,
    },
    plainGoal: '書き込み側（head）と読み出し側（tail）を繋いで【PIPE_RING】を完成させよう！',
    beginnerNote: '同じバイトを直接CRTへ出すのではなく、一度パイプバッファ RAM[0xC0..] に溜めてから反対側が取り出すのが UNIX パイプの基本形です。',
    introDialogue: [
      {
        speaker: 'mina',
        showIncident: true,
        visualCard: {
          tag: 'ACT XIX『UNIXパイプライン』開幕',
          title: '🚰 生産者(ls) → [ head | buf[] | tail ] → 消費者(wc)',
          rule: 'パイプの正体はカーネル内に置かれた FIFO のリングバッファだ！',
          accent: '#38bdf8',
        },
        text: 'さあ、拡張Cで組んだ【`struct pipe`】のリングバッファを作ろう！ まずは書き込み端（`head`）から入れて、読み出し端（`tail`）から同じ順で取り出せれば成功だよ！',
      },
    ],
    outroDialogue: [
      {
        speaker: 'mina',
        text: 'パイプに入れた "AB" と "XY" が、そのまま先入れ先出し（FIFO）で出てきたよ！',
      },
    ],
    hints: [
      '① STR R2, [R1] で最初の文字をパイプバッファへ書きます。',
      '② ADDI R1, 1 で書き込み位置（head）を進めます。',
      '③ LDR R2, [R1] で tail 側から取り出し、④ STOR R2, 240 で出力します。',
    ],
    tests: [],
    rewardChip: {
      id: 'PIPE_RING_PROG',
      name: 'PIPE_RING',
      color: '#164e63',
      accent: '#38bdf8',
      description: 'FIFOリングバッファによるプロセス間通信パイプの核',
      isLabReward: true,
    },
    codexUnlock: ['unix_pipe'],
  },

  // STAGE 79 (ACT XIX) — PIPE_RW_EOF
  {
    id: 'stage_79',
    number: 79,
    act: 19,
    chapter: 8,
    code: '79',
    kind: 'ark8_os_program',
    title: '終わりの合図・pipe read/write & EOF',
    revealedTitle: 'パイプ EOF 制御＆計数（PIPE_RW_EOF）',
    scene: 'ark_network',
    storyBgm: 'story',
    widget: 'ark8_finale',
    mode: 'physics',
    incidentBrief: {
      where: 'アーク7統合シェル開発室・IPC基盤',
      trouble: '読み出し側は「もうデータは来ない（EOF）」という終端合図がなければ永遠に待ち続けてしまう！ NULL(0) を EOF として検知し、読んだ文字と合計バイト数を CRT へ出力せよ！',
      condition: 'RAM[0xB0] のストリームを EOF(0) まで読み、本文＋文字数を出力せよ！（"HI"→"HI2" / 別検証 "ARK"→"ARK3"）',
      shortRule: 'LDR R2, [R1] → JNZ R2, emit → ADDI R3, 1（文字数++）→ EOF時に STOR R3, 240！',
      stakes: 'ストリーム通信を安全に終了させる EOF（End Of File）の契約',
    },
    inputs: ['CLK'],
    outputs: ['CRT'],
    allowedPrimitives: ['NAND', 'CONST_0', 'CONST_1'],
    allowedCustomChips: null,
    asmProgramSpec: {
      arch: 'ark8_os',
      goalTitle: '目標：EOF(0) まで読んで文字数を数え、末尾に出力せよ（"HI2" / "ARK3"）',
      targetCrt: 'HI2',
      altCrt: 'ARK3',
      maxCycles: 260,
      initialRam: asciiRam(0xb0, 'HI'),
      altInitialRam: asciiRam(0xb0, 'ARK'),
      kernelLib: PROG_79.kernelLib,
      rows: PROG_79.rows,
    },
    plainGoal: 'ストリームの終端 EOF(0) を検知して文字数を返す【PIPE_RW_EOF】を完成させよう！',
    beginnerNote: 'カウント用レジスタ R3 は ASCII の "0"（0x30）から始めるので、1文字ごとに +1 すればそのまま画面に表示できます。',
    introDialogue: [
      {
        speaker: 'kagari',
        visualCard: {
          tag: 'UNIXパイプ 第2段：EOF とストリーム終了',
          title: 'EOF(0) を検知するまで read() → 文字数++ → 最後に件数を出力',
          rule: '書き込み側が閉じたら EOF を返す契約があって初めて、パイプラインは止まれる！',
          accent: '#a78bfa',
        },
        text: 'リングバッファはできたが、最後に「終わり（EOF）」を伝える仕組みが要る。EOF(0) まで読んで件数を数える【`PIPE_RW_EOF`】を作れば、いよいよ `ls | wc` が動くぞ！',
      },
    ],
    outroDialogue: [
      {
        speaker: 'ren',
        text: '『"HI2" も "ARK3" もピッタリ数え終わった！ 次がいよいよ最終統合──`ls | wc` だ！』',
      },
    ],
    hints: [
      '① LDR R2, [R1] で1バイト読みます。',
      '② JNZ R2, emit で EOF(0) でなければ出力＆カウントへ進みます。',
      '③ ADDI R3, 1 で文字数を増やし、④ EOF 時は STOR R3, 240 で件数を出力します。',
    ],
    tests: [],
    rewardChip: {
      id: 'PIPE_RW_EOF_PROG',
      name: 'PIPE_RW_EOF',
      color: '#4c1d95',
      accent: '#a78bfa',
      description: 'EOF終端検知とストリーム計数を備えたパイプ入出力',
      isLabReward: true,
    },
    codexUnlock: ['unix_pipe'],
  },

  // STAGE 80 (ACT XIX — Chapter 8 Finale!) — ARKSH_PIPE_WC
  {
    id: 'stage_80',
    number: 80,
    act: 19,
    chapter: 8,
    code: '80',
    kind: 'ark8_os_program',
    title: '組み合わせるUNIX・ls | wc 統合',
    revealedTitle: 'シェル・パイプライン（ARKSH_PIPE_WC）',
    scene: 'ark_network',
    storyBgm: 'finale',
    widget: 'ark8_finale',
    mode: 'physics',
    isChapter8Finale: true,
    incidentBrief: {
      where: 'ホライズン統合電算センター・最終統合コンソール',
      trouble: 'ついに最後の統合だ！ `ls` の出力を `struct pipe` へ流し込み、`wc` が EOF まで受け取って文字数を数え、`"<出力>|<文字数>"` の形で CRT へ表示せよ！',
      condition: '実機 ARK8_OS_HW 上で `pipe_ls` → `pipe_wc` を連結実行し、"log sos|7"（別検証 "ark ok|6"）を出力せよ！',
      shortRule: 'CALL pipe_ls → CALL pipe_wc → STOR R0, 240（"|"）→ STOR R3, 240（文字数）！',
      stakes: '「小さな道具をパイプで組み合わせる」UNIX哲学の完全実現',
    },
    inputs: ['CLK'],
    outputs: ['CRT'],
    allowedPrimitives: ['NAND', 'CONST_0', 'CONST_1'],
    allowedCustomChips: null,
    asmProgramSpec: {
      arch: 'ark8_os',
      goalTitle: '目標：arksh 上で `ls | wc` パイプラインを実行せよ（"log sos|7" / "ark ok|6"）',
      targetCrt: 'log sos|7',
      altCrt: 'ark ok|6',
      maxCycles: 480,
      initialRam: asciiRam(0xb0, 'log sos'),
      altInitialRam: asciiRam(0xb0, 'ark ok'),
      diskFs: makeStage80Disk('log', 'sos'),
      altDiskFs: makeStage80Disk('ark', 'ok'),
      kernelLib: PROG_80.kernelLib,
      rows: PROG_80.rows,
    },
    plainGoal: '`pipe_ls` と `pipe_wc` をパイプで繋ぎ、【ARKSH_PIPE_WC】を完成させよう！',
    beginnerNote: '4スロット埋めてテスト実行すると、`ls` の出力が実際にパイプバッファ RAM[0xC0..] を経由して `wc` へ渡され、文字数まで実機で算出されます！',
    introDialogue: [
      {
        speaker: 'ren',
        showIncident: true,
        text: '『……来たぞ！ 関数・ポインタ・構造体を備えたミニCと、FIFOリングバッファ＆EOFのパイプ！ これを繋げば、アーク7のシェル `arksh` でついに **`ls | wc`** が動く！！』',
      },
      {
        speaker: 'kagari',
        visualCard: {
          tag: '第8章 最終統合：ls | wc パイプライン',
          title: 'ls → [ struct pipe ] → wc → "log sos|7"',
          rule: '1つの仕事をする小さな道具を組み合わせる──これが UNIX の魔法だ！',
          accent: '#ff8cb0',
        },
        text: 'よし、最後の4命令を組み上げよう！ 君が1個の砂（MOSFET）から組み上げたこの計算機の上で、いま「組み合わせるUNIX」が完成する！',
      },
    ],
    outroDialogue: [
      {
        speaker: 'mina',
        text: 'やったぁ……！！ CRT に **"log sos|7"** と **"ark ok|6"** が光ったよ！！ `ls` の出力が本当にパイプを通って `wc` に数えられたんだ！！',
      },
      {
        speaker: 'kagari',
        text: '見事だ！ これで関数・ポインタ・構造体・パイプラインまで全部揃った。次は地上と他のシェルターを繋ぐ「ネットワーク編」でも、同じCとUNIXの上で堂々と戦えるぞ！',
      },
    ],
    hints: [
      '① CALL pipe_ls でディレクトリ一覧をパイプバッファへ書きます。',
      '② CALL pipe_wc でパイプから EOF まで読んで文字数を数えます。',
      '③ STOR R0, 240 で区切り記号 "|"、④ STOR R3, 240 で文字数を出力します。',
    ],
    tests: [],
    rewardChip: {
      id: 'ARKSH_PIPE_WC_PROG',
      name: 'ARKSH_PIPE_WC',
      color: '#831843',
      accent: '#ff8cb0',
      description: 'ls | wc を実機上で連結実行するUNIXパイプライン統合',
      isLabReward: true,
    },
    codexUnlock: ['unix_pipe'],
  },
];
