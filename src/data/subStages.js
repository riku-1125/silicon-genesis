/**
 * SILICON GENESIS — Optional Hardware Sub-Missions (EX-1 .. EX-3)
 *
 * Unlocks after Stage 44 (MMIO_DEC) in Chapter 4 so players who want "zero black-box"
 * peripherals can forge the Keyboard ASCII Encoder, Bitmap Font ROM, and Text-VRAM CRT
 * Controller themselves on live Stage 00-C MOSFETs.
 *
 * Kept separate from main campaign `STAGES` (73 stages) so main progression, chapter
 * unlocks, and victory counts remain untouched.
 */

const SUB_CH4_CHIPS = [
  'NOT', 'AND', 'OR', 'XOR', 'HALF_ADDER', 'FULL_ADDER', 'ADD_4BIT',
  'MUX', 'MUX_4BIT', 'DEC_2TO4', 'SR_LATCH', 'D_LATCH', 'D_FF', 'REG_4BIT',
  'ALU_4BIT', 'PC_4BIT', 'ARK4_CORE', 'ZERO_4BIT', 'COND_PC', 'INST_DEC',
  'ARK4_SYS', 'ASM_ENC', 'ROM_4W',
  'MUX4_4B', 'RAM_4W', 'ADD_8B', 'REG_8B', 'XOR_4B', 'ALU_8B', 'MUX4_8B',
  'REGFILE_4', 'RAM4_8B', 'SRAM_16B', 'PC_8B', 'ASM_ENC8', 'INST_DEC8', 'ARK8_SYS',
  'MEM_BUS8', 'MMIO_DEC',
];

function crtCycle(label, data, we, col, r0, r1, rst, expPix, expCur, { clock = true } = {}) {
  if (!clock) {
    return {
      label,
      busDisplayInput: [data, we, col, r0, r1, rst, 0],
      busPhases: [[data, we, col, r0, r1, rst, 0]],
      busExpected: [expPix, expCur],
    };
  }
  return {
    label,
    busDisplayInput: [data, we, col, r0, r1, rst, 1],
    busPhases: [
      [data, we, col, r0, r1, rst, 0],
      [data, we, col, r0, r1, rst, 1],
      [data, 0, col, r0, r1, 0, 0],
    ],
    busExpected: [expPix, expCur],
  };
}

export const SUB_STAGES = [
  // =========================================================================
  // EX-1 — ASCII KEYBOARD ENCODER (KEY_ASCII)
  // =========================================================================
  {
    id: 'sub_key_ascii',
    number: 101,
    act: 10,
    chapter: 4,
    optional: true,
    unlockAfterStageId: 'stage_44',
    unlockHint: 'Stage 44「MMIO_DEC」クリアで解放',
    code: 'EX-1',
    busMode: true,
    title: '任意：物理キーをASCII番号へ',
    revealedTitle: 'ASCIIキーエンコーダ（KEY_ASCII）',
    scene: 'ark5_station',
    storyBgm: 'story',
    widget: 'data_bus',
    mode: 'combinational',
    incidentBrief: {
      where: 'ホライズン電算司令室・周辺機器分解ベンチ',
      trouble: '倉庫から持ち込んだ戦前キーボードは「キーを押すと8ビットのASCII番号が出る」ブラックボックスだった。キー接点（A / R / K / !）から本物のASCIIコード（65 / 82 / 75 / 33）を生み出す物理回路を自分の手で組め！',
      condition: 'K_A=65(0x41)、K_R=82(0x52)、K_K=75(0x4B)、K_BANG=33(0x21)、無入力=0 を ASCII[7:0] へ出力し、いずれかが押されたとき VALID=1 を出せ！',
      shortRule: '各ビットが1になるキー同士を OR で束ね、JOIN4×2＋JOIN8 で8ビットASCIIへまとめよ！',
      stakes: 'キーボードの中身をごまかしゼロで自作し、ASCIIコードの美しいビット構造を解明する',
    },
    inputs: ['K_A', 'K_R', 'K_K', 'K_BANG'],
    outputs: ['ASCII[7:0]', 'VALID'],
    pinHelp: {
      inputs: [
        'K_A: キー「A」接点（ASCII 65 = 0100_0001）',
        'K_R: キー「R」接点（ASCII 82 = 0101_0010）',
        'K_K: キー「K」接点（ASCII 75 = 0100_1011）',
        'K_BANG: キー「!」接点（ASCII 33 = 0010_0001）',
      ],
      outputs: [
        'ASCII[7:0]: 押されたキーの8ビットASCIIコード（無入力は 0）',
        'VALID: どれか1つでもキーが押されているとき 1',
      ],
    },
    allowedPrimitives: ['NAND', 'CONST_0', 'CONST_1'],
    allowedCustomChips: [...SUB_CH4_CHIPS],
    plainGoal: '4つの物理キー（A / R / K / !）の押下を本物の8ビットASCIIコード（65 / 82 / 75 / 33）と有効フラグ VALID に変換する【KEY_ASCII】を組もう！',
    beginnerNote:
      'ASCIIの2進数を見比べると驚きの規則が見えます！ bit7は常に0（7ビット符号）、英大文字 A・R・K は全部 bit6=1（0x40番台）、記号「!」は bit5=1（0x20番台）！ たった OR×6個（18 NAND）と JOIN4×2・JOIN8×1 で完成します！',
    introDialogue: [
      {
        speaker: 'mina',
        showIncident: true,
        text: 'ねぇ主任さん、さっき倉庫から持ってきた戦前キーボードの中身って、どうなってるの？ 「A」を押すだけで、どうしてちょうど 65（01000001）って電気信号が出てくるんだろう？',
      },
      {
        speaker: 'kagari',
        visualCard: {
          tag: '任意サブミッション EX-1：ASCIIの正体（動く図解）',
          title: '⌨️ A=65(0x41) / R=82(0x52) / K=75(0x4B) / !=33(0x21)',
          anim: 'goal_key_ascii',
          rule: '英大文字は bit6=1（+64）、記号は bit5=1（+32）、bit7は常に0！ ただの OR 配線表だ！',
          accent: '#ffd166',
        },
        text: 'いいところに気づいたな！ 中身は第2章で作った命令エンコーダ（ASM_ENC）とまったく同じ──キースイッチの接点から「1にしたいビット線」へ OR ゲートで束ねるだけだ。ブラックボックスのままにせず、代表4キーで本物の ASCII キーエンコーダを自作してみよう！',
      },
    ],
    outroDialogue: [
      {
        speaker: 'kai',
        text: 'うわっ、マジで OR 6個（MOSFET 36個）だけで「A=65」「R=82」「K=75」「!=33」がバッチリ出たぜ！！ ASCII って適当な番号じゃなくて、上位ビットで「英大文字」と「記号」が綺麗に分けられてたんだな！',
      },
      {
        speaker: 'kagari',
        visualCard: {
          tag: '任意チップ登録：ASCIIキーエンコーダ',
          title: '⌨️ KEY_ASCII（18 NAND＝MOSFET 36個）完成！',
          anim: 'key_ascii',
          rule: 'これでキーボード入力の仕組みは完全解明！ 次は「数値65をどうやって文字Aの形に光らせるか」だ！',
          accent: '#ffd166',
        },
        text: 'これでキーボードのブラックボックスは1つ解消されたぞ。次は数値の ASCII コードをドット絵の「文字の形」へ変える【FONT_ROM】へ挑んでみよう！',
      },
    ],
    hints: [
      '【各ビットの式】b0 = K_A|K_K|K_BANG、b1 = K_R|K_K、b2 = 0、b3 = K_K、b4 = K_R、b5 = K_BANG、b6 = K_A|K_R|K_K、b7 = 0！',
      '【束線】b0〜b3 を JOIN4 で下位 L[3:0] に、b4〜b7 を JOIN4 で上位 H[3:0] にまとめ、JOIN8(L, H) → ASCII[7:0] へ繋ごう！',
      '【VALID】b6 がすでに (K_A|K_R|K_K) なので、VALID は OR(b6, K_BANG) だけで全4キーの押下検知になります！',
    ],
    tests: [
      { label: '無入力 → ASCII=0, VALID=0', busInput: [0, 0, 0, 0], busExpected: [0, 0] },
      { label: 'キー A → ASCII=65 (0x41), VALID=1', busInput: [1, 0, 0, 0], busExpected: [65, 1] },
      { label: 'キー R → ASCII=82 (0x52), VALID=1', busInput: [0, 1, 0, 0], busExpected: [82, 1] },
      { label: 'キー K → ASCII=75 (0x4B), VALID=1', busInput: [0, 0, 1, 0], busExpected: [75, 1] },
      { label: 'キー ! → ASCII=33 (0x21), VALID=1', busInput: [0, 0, 0, 1], busExpected: [33, 1] },
    ],
    rewardChip: {
      id: 'KEY_ASCII',
      name: 'KEY_ASCII',
      shortName: 'KASC',
      titleJa: 'ASCIIキーエンコーダ',
      descJa: '物理キースイッチ（A/R/K/!）の押下を本物の8ビットASCIIコード（65/82/75/33）とVALID信号へ変換する自作キーボード回路。',
      color: '#8a5a18',
      accent: '#ffd166',
    },
    codexUnlock: ['ascii_encoding'],
  },

  // =========================================================================
  // EX-2 — BITMAP FONT ROM (FONT_ROM)
  // =========================================================================
  {
    id: 'sub_font_rom',
    number: 102,
    act: 10,
    chapter: 4,
    optional: true,
    unlockAfterStageId: 'stage_44',
    unlockHint: 'Stage 44「MMIO_DEC」クリアで解放',
    code: 'EX-2',
    busMode: true,
    title: '任意：文字を光らせるフォントROM',
    revealedTitle: 'ビットマップ・フォントROM（FONT_ROM）',
    scene: 'ark5_station',
    storyBgm: 'story',
    widget: 'data_bus',
    mode: 'combinational',
    incidentBrief: {
      where: 'ホライズン電算司令室・CRT光学分解ベンチ',
      trouble: '数字の 65 を送るだけで、なぜCRT画面に「A」の形が浮かぶのか？ 文字の正体は、4×4マスのドット絵パターンを記憶した【フォントROM】だ！ 文字番号(C0,C1)と走査行(R0,R1)から、その1行の4ドット発光パターン PIX[3:0] を出力せよ！',
      condition: 'C=00(空白):全行0 / C=01(A):行0=6(.##.),行1=9(#..#),行2=15(####),行3=9(#..#) / C=10(R):14,9,14,9 / C=11(K):9,12,12,9 を出力せよ！',
      shortRule: '文字ごとに MUX4_4B で4行のドット絵を選び、最後の MUX4_4B で4文字(空白/A/R/K)を切り替えよ！',
      stakes: '「数値 → 文字の見た目」を変換するフォントROMを自作し、次ステージの自作CRT表示へ繋ぐ',
    },
    inputs: ['C0', 'C1', 'R0', 'R1'],
    outputs: ['PIX[3:0]'],
    pinHelp: {
      inputs: [
        'C0, C1: 文字番号（00=空白, 01=A[65の下2bit], 10=R[82の下2bit], 11=K[75の下2bit]）',
        'R0, R1: 走査する行番号（00=0行目 〜 11=3行目）',
      ],
      outputs: [
        'PIX[3:0]: その文字・その行の4ドット発光パターン（bit3が左端、bit0が右端。例: 6=0110=.##.）',
      ],
    },
    allowedPrimitives: ['NAND', 'CONST_0', 'CONST_1'],
    allowedCustomChips: [...SUB_CH4_CHIPS, 'KEY_ASCII'],
    plainGoal: '文字番号 (C1,C0) と行番号 (R1,R0) に応じて、「空白 / A / R / K」の4×4ドット絵の1行分 PIX[3:0] を返す【FONT_ROM】を完成させよう！',
    beginnerNote:
      '実は A(65=0x41)・R(82=0x52)・K(75=0x4B)・空白(32=0x20) は、下2ビットがちょうど 01 / 10 / 11 / 00 に分かれています！ A用・R用・K用の MUX4_4B（各4行のドット絵を選択）を3つ並べ、最後の MUX4_4B で文字 (C0,C1) を選べば完成です！ 盤面が広ければ「初期配置を使う」からドット定数ブロック付きで始められます。',
    introDialogue: [
      {
        speaker: 'mina',
        showIncident: true,
        text: '文字が数値（ASCII）なのはわかったけど……画面の電子ビームは数字なんて読めないよね？ 65 って数字が、どうやって「A」っていう形に変わるの？',
      },
      {
        speaker: 'kagari',
        visualCard: {
          tag: '任意サブミッション EX-2：ドット絵フォントROM（動く図解）',
          title: '🔤 C=(空白/A/R/K) × ROW=(0〜3行) → PIX[3:0]（4ドット発光）',
          anim: 'goal_font_rom',
          rule: 'A: .##. / #..# / #### / #..# — 文字の形はただの 0 と 1 の2次元ドット表（ROM）だ！',
          accent: '#52e3b6',
        },
        text: '答えは【ビットマップ・フォントROM】だ！ 文字の形を 4×4 マスの点（ドット）に分解し、「A の 0行目は 0110（.##.）、2行目は 1111（####）」という固定パターンを MUX4_4B の羅列で焼き込む。さあ、文字の形の正体を自分の手で組んでみよう！',
      },
    ],
    outroDialogue: [
      {
        speaker: 'mina',
        text: 'すごいっ！！ R0・R1 を 0→1→2→3 って進めるだけで、PIX に「.##. → #..# → #### → #..#」って A の形が1行ずつ浮かび上がってくる！！ 文字って本当にドット絵のROMだったんだね！',
      },
      {
        speaker: 'kagari',
        visualCard: {
          tag: '任意チップ登録：ビットマップ・フォントROM',
          title: '🔤 FONT_ROM（384 NAND＝MOSFET 768個）完成！',
          anim: 'font_rom',
          rule: '次は最終サブミッション EX-3！ SRAM_16B（VRAM）と FONT_ROM を繋ぎ、本物の文字画面CRTを自作しよう！',
          accent: '#52e3b6',
        },
        text: '見事だ！ これで「数値 → ドット絵」の変換器が完成した。いよいよラストの EX-3──この【FONT_ROM】と【SRAM_16B】を組み合わせて、CPU から書いた文字を画面へ映す【CRT_CORE】を自作しよう！',
      },
    ],
    hints: [
      '【構成】定数ドット行 JOIN4×6（0=0000, 6=0110, 9=1001, 12=1100, 14=1110, 15=1111）と MUX4_4B×4 だけで組めます！（「初期配置を使う」で6個のドット定数を置いた状態から始められます）',
      '【各文字のMUX4_4B（S0=R0, S1=R1）】A用=(6, 9, 15, 9) ／ R用=(14, 9, 14, 9) ／ K用=(9, 12, 12, 9)。空白は定数 0(0000) をそのまま使います！',
      '【最終MUX4_4B（S0=C0, S1=C1）】D0=0(空白), D1=A用出力, D2=R用出力, D3=K用出力 → PIX[3:0] へ繋げば全16パターン完全合格！',
    ],
    tests: [
      // Space (C=00)
      { label: '空白(00) 行0 → 0000 (....)', busInput: [0, 0, 0, 0], busExpected: [0] },
      { label: '空白(00) 行2 → 0000 (....)', busInput: [0, 0, 0, 1], busExpected: [0] },
      // 'A' (C=01)
      { label: '文字 A(01) 行0 → 0110 (.##.)', busInput: [1, 0, 0, 0], busExpected: [6] },
      { label: '文字 A(01) 行1 → 1001 (#..#)', busInput: [1, 0, 1, 0], busExpected: [9] },
      { label: '文字 A(01) 行2 → 1111 (####)', busInput: [1, 0, 0, 1], busExpected: [15] },
      { label: '文字 A(01) 行3 → 1001 (#..#)', busInput: [1, 0, 1, 1], busExpected: [9] },
      // 'R' (C=10)
      { label: '文字 R(10) 行0 → 1110 (###.)', busInput: [0, 1, 0, 0], busExpected: [14] },
      { label: '文字 R(10) 行1 → 1001 (#..#)', busInput: [0, 1, 1, 0], busExpected: [9] },
      { label: '文字 R(10) 行2 → 1110 (###.)', busInput: [0, 1, 0, 1], busExpected: [14] },
      { label: '文字 R(10) 行3 → 1001 (#..#)', busInput: [0, 1, 1, 1], busExpected: [9] },
      // 'K' (C=11)
      { label: '文字 K(11) 行0 → 1001 (#..#)', busInput: [1, 1, 0, 0], busExpected: [9] },
      { label: '文字 K(11) 行1 → 1100 (##..)', busInput: [1, 1, 1, 0], busExpected: [12] },
      { label: '文字 K(11) 行2 → 1100 (##..)', busInput: [1, 1, 0, 1], busExpected: [12] },
      { label: '文字 K(11) 行3 → 1001 (#..#)', busInput: [1, 1, 1, 1], busExpected: [9] },
    ],
    rewardChip: {
      id: 'FONT_ROM',
      name: 'FONT_ROM',
      shortName: 'FONT',
      titleJa: 'ビットマップ・フォントROM',
      descJa: '文字番号(空白/A/R/K)と行番号(0〜3)から4×4ドット絵の1行分ピクセル列を出力する自作フォントROM。',
      color: '#187058',
      accent: '#52e3b6',
    },
    codexUnlock: ['font_rom_vram_crt'],
  },

  // =========================================================================
  // EX-3 — TEXT VRAM + CRT DISPLAY CONTROLLER (CRT_CORE)
  // =========================================================================
  {
    id: 'sub_crt_core',
    number: 103,
    act: 10,
    chapter: 4,
    optional: true,
    unlockAfterStageId: 'sub_font_rom',
    unlockHint: 'EX-2「FONT_ROM」クリアで解放',
    code: 'EX-3',
    busMode: true,
    title: '任意：VRAM＆自作CRT表示コア',
    revealedTitle: 'テキストVRAM＆CRT表示コア（CRT_CORE）',
    scene: 'ark5_station',
    storyBgm: 'story',
    widget: 'data_bus',
    mode: 'sequential',
    hasClock: true,
    incidentBrief: {
      where: 'ホライズン電算司令室・自作エメラルドCRT工作台',
      trouble: '倉庫の戦前CRTを卒業し、完全自作シリコンの文字画面を完成させよ！ WE=1 で ASCII 文字 DATA[7:0] をカーソル位置の VRAM（SRAM_16B）へ書き込んでカーソルを +1 進め、WE=0 のあいだは指定列 COL[3:0]・行 (R0,R1) のドット絵 PIX[3:0] を FONT_ROM から出力せよ！',
      condition: 'RST=1でCUR←0、WE=1でVRAM[CUR]←DATA＆CUR+1、WE=0でVRAM[COL]の文字をFONT_ROMで引きPIX[3:0]へ出力せよ！',
      shortRule: 'PC_8B(HALT=NOT(WE))でカーソル管理、MUX4_4BでCOL/CUR切替 → SRAM_16B → 下2bitをFONT_ROMへ！',
      stakes: 'VRAM＋カーソル＋フォントROMを統合し、CPUの 0xF0 出力を文字画面へ映す仕組みを100%自作で完結させる',
    },
    inputs: ['DATA[7:0]', 'WE', 'COL[3:0]', 'R0', 'R1', 'RST', 'CLK'],
    outputs: ['PIX[3:0]', 'CUR[3:0]'],
    pinHelp: {
      inputs: [
        'DATA[7:0]: CPUから 0xF0 経由で送られるASCII文字（65=A, 82=R, 75=K, 32=空白）',
        'WE: 書込許可（1でVRAM[CUR]へ書き込み、CLKでカーソルが+1進む）',
        'COL[3:0]: 画面の何文字目（0〜15）を読み出して表示するか',
        'R0, R1: その文字の何行目（0〜3行目）を走査するか',
        'RST / CLK: カーソル0リセット と クロック',
      ],
      outputs: [
        'PIX[3:0]: 表示中の文字（COL）・行（R0,R1）の4ドット発光パターン',
        'CUR[3:0]: 現在の書き込みカーソル位置（0〜15）',
      ],
    },
    allowedPrimitives: ['NAND', 'CONST_0', 'CONST_1'],
    allowedCustomChips: [...SUB_CH4_CHIPS, 'KEY_ASCII', 'FONT_ROM'],
    plainGoal: 'PC_8B（カーソル）・SRAM_16B（16文字VRAM）・FONT_ROM（ドット絵変換）を繋いで、完全自作の文字画面コントローラ【CRT_CORE】を完成させよう！',
    beginnerNote:
      'たった7チップで本物のビデオコントローラが完成します！ PC_8B の HALT に NOT(WE) を繋ぐと「WE=1 のときだけカーソル+1」になるのがミソ。VRAMの番地 A[3:0] は MUX4_4B（S0=WE）で「読出時は COL / 書込時は CUR」に切り替え、SRAM_16B の出力下位2ビットを FONT_ROM へ直結しよう！',
    introDialogue: [
      {
        speaker: 'kai',
        showIncident: true,
        text: 'よっしゃ主任！ キーボードの ASCII 変換（KEY_ASCII）も、文字をドット絵に変える FONT_ROM も自前で組めたぞ！ あとは「送られてきた文字を覚えておいて画面へ映す心臓部」を作れば、戦前CRTのブラックボックスも完全卒業だぜ！',
      },
      {
        speaker: 'kagari',
        visualCard: {
          tag: '任意サブミッション EX-3：VRAM＋CRT表示コア（動く図解）',
          title: '📺 DATA→SRAM_16B(VRAM) ＋ PC_8B(カーソル) → FONT_ROM → PIX[3:0]！',
          anim: 'goal_crt_core',
          rule: 'WE=1でVRAM[CUR]へ書込＆CUR++ ／ WE=0でVRAM[COL]を読み出し、FONT_ROMでドット発光！',
          accent: '#7ee8ff',
        },
        text: '構成は驚くほど美しい──第3章で作った【PC_8B】をカーソルカウンタに、【SRAM_16B】を16文字分のビデオメモリ（VRAM）に使い、読み出したASCIIコードの下位2ビットをそのまま【FONT_ROM】へ流し込むだけだ！ たった7チップで、砂から文字画面までの全経路が1本のシリコンで繋がるぞ！',
      },
    ],
    outroDialogue: [
      {
        speaker: 'hako',
        text: '『……オールグリーン！！ 0番地へ「A(65)」、1番地へ「R(82)」、2番地へ「K(75)」が自作VRAMへ順番に刻まれ、COLとROWの走査に合わせて自作FONT_ROMから1ドット残らず完璧に発光したぞ！！ これで戦前CRTもキーボードもブラックボックスゼロ──真の100%自作コンピュータだ！！』',
      },
      {
        speaker: 'mina',
        visualCard: {
          tag: '任意チップ登録：テキストVRAM＆CRT表示コア',
          title: '📺 CRT_CORE（5,712 NAND＝MOSFET 11,424個）完成！',
          anim: 'crt_core',
          rule: 'おめでとう！ 第4〜6章と自由実験室のモニターに「自作CRT稼働」バッジが灯るようになったよ！',
          accent: '#7ee8ff',
        },
        text: 'やったあああ！！ 砂の1粒から、トランジスタ、CPU、OS、UNIXシェル、そして文字を映す画面とキーボードの中身まで……もう1つも「ごまかし」がない、ぜんぶ私たちの手で組んだコンピュータになったよ！！',
      },
    ],
    hints: [
      '【カーソル(PC_8B)】NOT(WE) → PC_8B.HALT、CONST_0 → PC_8B.BR、RST → PC_8B.RST、CLK → PC_8B.CLK。PC_8B.PC → SPLIT8 → L[3:0] を CUR[3:0] へ出力！',
      '【VRAM(SRAM_16B)】MUX4_4B で D0=COL[3:0]、D1=CUR[3:0]、S0=WE、S1=CONST_0 とし、出力 Y を SRAM_16B.A へ！ D=DATA[7:0]、WE=WE、CLK=CLK を繋ごう！',
      '【ドット出力(FONT_ROM)】SRAM_16B.Q → SPLIT8 → L[3:0] → SPLIT4 と分け、0番ピン→FONT_ROM.C0、1番ピン→FONT_ROM.C1、R0→R0、R1→R1、FONT_ROM.PIX → PIX[3:0] で完成！',
    ],
    tests: [
      crtCycle('① RST=1 でカーソル CUR=0 へリセット', 0, 0, 0, 0, 0, 1, 0, 0),
      crtCycle('② "A"(65) を VRAM[0] 書込 → CUR=1', 65, 1, 0, 0, 0, 0, 6, 1),
      crtCycle('③ "R"(82) を VRAM[1] 書込 → CUR=2', 82, 1, 1, 0, 0, 0, 14, 2),
      crtCycle('④ "K"(75) を VRAM[2] 書込 → CUR=3', 75, 1, 2, 0, 0, 0, 9, 3),
      crtCycle('⑤ COL=0("A") 行0 を走査 → 0110 (.##.)', 0, 0, 0, 0, 0, 0, 6, 3, { clock: false }),
      crtCycle('⑥ COL=0("A") 行2 を走査 → 1111 (####)', 0, 0, 0, 0, 1, 0, 15, 3, { clock: false }),
      crtCycle('⑦ COL=1("R") 行0 を走査 → 1110 (###.)', 0, 0, 1, 0, 0, 0, 14, 3, { clock: false }),
      crtCycle('⑧ COL=2("K") 行1 を走査 → 1100 (##..)', 0, 0, 2, 1, 0, 0, 12, 3, { clock: false }),
      crtCycle('⑨ COL=3(未書込=空白) 行0 → 0000 (....)', 0, 0, 3, 0, 0, 0, 0, 3, { clock: false }),
    ],
    rewardChip: {
      id: 'CRT_CORE',
      name: 'CRT_CORE',
      shortName: 'CRT',
      titleJa: 'テキストVRAM＆CRT表示コア',
      descJa: '16文字VRAM(SRAM_16B)・カーソル(PC_8B)・FONT_ROMを統合し、ASCII文字を4×4ドット画面へ走査出力する自作CRTコントローラ。',
      color: '#1b6d7c',
      accent: '#7ee8ff',
    },
    codexUnlock: ['font_rom_vram_crt'],
  },
];
