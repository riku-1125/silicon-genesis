/**
 * SILICON GENESIS — Black-Box Goal Diagram Specs (GOAL_SPECS)
 *
 * Pure declarative diagram metadata extracted from src/ui/storyDiagram.js.
 */
export const GOAL_SPECS = {
  goal_not: {
    boxTitle: '？ 逆転スイッチ',
    boxSub: '空気清浄・警報',
    accent: '#52e3b6',
    steps: [
      { ins: [['IN=0 (酸欠!)', 0]], outs: [['OUT=1 (警報!)', 1]], msg: '① IN=0（危険）のとき ▶ 逆転して OUT=1（警報ON）を出したい！' },
      { ins: [['IN=1 (正常)', 1]], outs: [['OUT=0 (静穏)', 0]], msg: '② IN=1（正常）のとき ▶ 逆転して OUT=0（静か）にしたい！' },
    ],
  },
  goal_and: {
    boxTitle: '？ 二重ロック',
    boxSub: '両方1で開錠',
    accent: '#52e3b6',
    steps: [
      { ins: [['鍵A = 0', 0], ['気圧B = 1', 1]], outs: [['OUT = 0 (施錠)', 0]], msg: '① 片方だけ 1 のとき ▶ まだ危険なので OUT=0（閉じたまま）' },
      { ins: [['鍵A = 1', 1], ['気圧B = 0', 0]], outs: [['OUT = 0 (施錠)', 0]], msg: '② もう片方だけ 1 ▶ やはり OUT=0（閉じたまま）' },
      { ins: [['鍵A = 1', 1], ['気圧B = 1', 1]], outs: [['OUT = 1 (開錠!)', 1]], msg: '③ AとBの両方が 1 のときだけ ▶ OUT=1（隔壁オープン！）' },
    ],
  },
  goal_or: {
    boxTitle: '？ 火災報知網',
    boxSub: '片方でも1で警報',
    accent: '#52e3b6',
    steps: [
      { ins: [['北A = 0', 0], ['南B = 0', 0]], outs: [['OUT = 0 (正常)', 0]], msg: '① 北も南も 0（煙なし）▶ このときだけ OUT=0（静か）' },
      { ins: [['北A = 1', 1], ['南B = 0', 0]], outs: [['OUT = 1 (警報!)', 1]], msg: '② 片方でも煙(1)を検知したら ▶ すぐ OUT=1（サイレン！）' },
      { ins: [['北A = 1', 1], ['南B = 1', 1]], outs: [['OUT = 1 (警報!)', 1]], msg: '③ 両方とも煙(1)のときも ▶ もちろん OUT=1（サイレン！）' },
    ],
  },
  goal_xor: {
    boxTitle: '？ 階段スイッチ',
    boxSub: '違うときだけ1',
    accent: '#52e3b6',
    steps: [
      { ins: [['上A = 0', 0], ['下B = 0', 0]], outs: [['OUT = 0 (消灯)', 0]], msg: '① 両方 0（同じ向き）▶ 階段の照明は OUT=0（消灯）' },
      { ins: [['上A = 1', 1], ['下B = 0', 0]], outs: [['OUT = 1 (点灯!)', 1]], msg: '② AとBが「ちがう値」のとき ▶ 階段の照明が OUT=1（点灯！）' },
      { ins: [['上A = 1', 1], ['下B = 1', 1]], outs: [['OUT = 0 (消灯)', 0]], msg: '③ 両方 1（同じ向き）▶ 下のスイッチで消せて OUT=0（消灯）！' },
    ],
  },
  goal_half_adder: {
    boxTitle: '？ 2進数の足し算',
    boxSub: 'A + B を計算',
    accent: '#5ce0a8',
    steps: [
      { ins: [['A = 0', 0], ['B = 0', 0]], outs: [['SUM(1の位)=0', 0], ['CARRY(2の位)=0', 0]], msg: '① 0 + 0 = 00（くり上がり 0、1の位 0）' },
      { ins: [['A = 1', 1], ['B = 0', 0]], outs: [['SUM(1の位)=1', 1], ['CARRY(2の位)=0', 0]], msg: '② 1 + 0 = 01（くり上がり 0、1の位 1）' },
      { ins: [['A = 1', 1], ['B = 1', 1]], outs: [['SUM(1の位)=0', 0], ['CARRY(2の位)=1', 1]], msg: '③ 1 + 1 = 10（2進数で「2」＝くり上がり 1、1の位 0！）' },
    ],
  },
  goal_full_adder: {
    boxTitle: '？ 3入力の足し算',
    boxSub: 'A + B + CIN',
    accent: '#5ce0a8',
    steps: [
      { ins: [['A = 1', 1], ['B = 0', 0], ['CIN = 1', 1]], outs: [['SUM(1の位)=0', 0], ['COUT(次へ)=1', 1]], msg: '① 1 + 0 + くり上がり1 = 2（COUT=1, SUM=0）' },
      { ins: [['A = 1', 1], ['B = 1', 1], ['CIN = 1', 1]], outs: [['SUM(1の位)=1', 1], ['COUT(次へ)=1', 1]], msg: '② 1 + 1 + くり上がり1 = 3（COUT=1, SUM=1）' },
    ],
  },
  goal_add4: {
    boxTitle: '？ 4ビット加算器',
    boxSub: 'A0..3 + B0..3',
    accent: '#5ce0a8',
    steps: [
      { ins: [['A = 5 (0101)', 1], ['B = 3 (0011)', 1], ['CIN = 0', 0]], outs: [['S = 8 (1000)', 1], ['COUT = 0', 0]], msg: '① 5 + 3 = 8 ▶ 下の位からくり上がりをバトンリレーして4桁計算！' },
      { ins: [['A = 9 (1001)', 1], ['B = 7 (0111)', 1], ['CIN = 0', 0]], outs: [['S = 0 (0000)', 0], ['COUT = 1 (+16)', 1]], msg: '② 9 + 7 = 16 ▶ 4桁を超えたぶんは COUT=1（16の位）へ！' },
      { ins: [['A = 6 (0110)', 1], ['B = 5 (0101)', 1], ['CIN = 1', 1]], outs: [['S = 12 (1100)', 1], ['COUT = 0', 0]], msg: '③ 6 + 5 + CIN(1) = 12 ▶ 下位からのくり上がりも一緒に加算！' },
    ],
  },
  // Chapter 3 Live Diagrams (GOAL + Module Encyclopedia)
  goal_mux4_4b: {
    boxTitle: 'MUX4_4B',
    boxSub: '4系統×4bit選択',
    accent: '#56ccf2',
    steps: [
      { ins: [['D0..3=[3,9,12,6]', 1], ['S = 00 (0番)', 0]], outs: [['Y = 3 (D0)', 1]], msg: '① S=00 ▶ 1回戦・決勝とも上側を選び D0=3 を出力！' },
      { ins: [['D0..3=[3,9,12,6]', 1], ['S = 10 (2番)', 1]], outs: [['Y = 12 (D2)', 1]], msg: '② S=10 ▶ 下グループの先頭 D2=12 をリボン束線で出力！' },
      { ins: [['D0..3=[3,9,12,6]', 1], ['S = 11 (3番)', 1]], outs: [['Y = 6 (D3)', 1]], msg: '③ S=11 ▶ MUX_4B×3 のトーナメントで D3=6 を出力！' },
    ],
  },
  mux4_4b: {
    boxTitle: 'MUX4_4B',
    boxSub: 'MUX_4B × 3',
    accent: '#56ccf2',
    steps: [
      { ins: [['D0..D3 (4bit束)', 1], ['S0,S1 = 01', 1]], outs: [['Y = D1', 1]], msg: '① S0で組内選択 → S1で上下選択！ 4系統を1本へ！' },
      { ins: [['D0..D3 (4bit束)', 1], ['S0,S1 = 11', 1]], outs: [['Y = D3', 1]], msg: '② RAM_4W の4つの記憶棚から指定番地を読み出す出口に活躍！' },
    ],
  },
  goal_ram_4w: {
    boxTitle: 'RAM_4W',
    boxSub: '4語×4bit SRAM',
    accent: '#52e3b6',
    steps: [
      { ins: [['番地 A = 0', 0], ['D=5, WE=1', 1]], outs: [['棚0 ← 5保存!', 1]], msg: '① A=0, WE=1, CLK↑ ▶ DEC2_4で選ばれた0番棚だけ「5」を保存！' },
      { ins: [['番地 A = 2', 1], ['D=12, WE=1', 1]], outs: [['棚2 ← 12保存!', 1]], msg: '② A=2, WE=1, CLK↑ ▶ 2番棚に「12」を保存（0番棚の5は無事！）' },
      { ins: [['番地 A = 0', 0], ['WE=0 (読出)', 0]], outs: [['Q = 5 (保持!)', 1]], msg: '③ A=0, WE=0 ▶ MUX4_4B で0番棚の「5」をいつでも読出可能！' },
    ],
  },
  ram_4w: {
    boxTitle: 'RAM_4W',
    boxSub: 'DEC+AND+REG+MUX4',
    accent: '#52e3b6',
    steps: [
      { ins: [['A=1, D=10', 1], ['WE=1, CLK↑', 1]], outs: [['棚1 ← 10', 1]], msg: '① DEC2_4×AND で選んだ棚だけ書込許可！ 電源ONのまま書き換え可能！' },
      { ins: [['A=1, WE=0', 0], ['読出モード', 1]], outs: [['Q = 10', 1]], msg: '② 固定配線の ROM_4W と対をなす、本物のスタティックRAM（SRAM）！' },
    ],
  },
  goal_add_8b: {
    boxTitle: 'ADD_8B',
    boxSub: 'ADD_4B × 2連結',
    accent: '#5ce0a8',
    steps: [
      { ins: [['A = 118 (ARK7)', 1], ['B = 124 (ARK3)', 1]], outs: [['S = 242人!', 1], ['COUT = 0', 0]], msg: '① 118 + 124 = 242 ▶ 下位COUT→上位CIN連結で1バイト加算！' },
      { ins: [['A = 200', 1], ['B = 56', 1]], outs: [['S = 0', 0], ['COUT = 1 (256)', 1]], msg: '② 200 + 56 = 256 ▶ 8bit上限を超えたら COUT=1 が立つ！' },
    ],
  },
  add_8b: {
    boxTitle: 'ADD_8B',
    boxSub: '0〜255 (1Byte)',
    accent: '#5ce0a8',
    steps: [
      { ins: [['A[7:0]=118', 1], ['B[7:0]=124', 1]], outs: [['S[7:0]=242', 1]], msg: '① SPLIT8→ADD_4B×2→JOIN8 で15の壁を破り1バイトの世界へ！' },
      { ins: [['A[7:0]=42', 1], ['B=0, CIN=1', 1]], outs: [['S[7:0]=43', 1]], msg: '② B=0, CIN=1 にすれば PC+1 インクリメンタにもそのまま活躍！' },
    ],
  },
  goal_reg_8b: {
    boxTitle: 'REG_8B',
    boxSub: 'RST付 1Byte記憶',
    accent: '#c89bff',
    steps: [
      { ins: [['D=242, LOAD=1', 1], ['RST=0, CLK↑', 0]], outs: [['Q = 242 保存', 1]], msg: '① RST=0, LOAD=1 ▶ 1バイト（242）を2つのREG_4Bへ保存！' },
      { ins: [['D=99, LOAD=0', 0], ['RST=0, CLK↑', 0]], outs: [['Q = 242 保持', 1]], msg: '② LOAD=0 ▶ 外部ノイズが来ても 242 をしっかり保持！' },
      { ins: [['D=99, LOAD=0', 0], ['RST=1, CLK↑', 1]], outs: [['Q = 0 (初期化!)', 0]], msg: '③ RST=1 ▶ MUXがアース0へ切替＋OR強制LOADで一瞬に 0 初期化！' },
    ],
  },
  reg_8b: {
    boxTitle: 'REG_8B',
    boxSub: 'MUX+OR+REG_4B×2',
    accent: '#c89bff',
    steps: [
      { ins: [['LOAD=1, RST=0', 1], ['D = 180', 1]], outs: [['Q = 180', 1]], msg: '① 通常動作：1バイト（0〜255）をクロック同期で記憶・保持！' },
      { ins: [['LOAD=0, RST=1', 1], ['電源ONリセット', 1]], outs: [['Q = 0', 0]], msg: '② ハードウェアRST：OS起動時に全レジスタとPCを0へ揃える原点！' },
    ],
  },
  goal_xor_4b: {
    boxTitle: 'XOR_4B',
    boxSub: '4bit条件反転',
    accent: '#ffb347',
    steps: [
      { ins: [['A = 0101 (5)', 1], ['INV = 0 (素通)', 0]], outs: [['Y = 0101 (5)', 1]], msg: '① INV=0 ▶ 4ビット束線をそのまま素通し！' },
      { ins: [['A = 0101 (5)', 1], ['INV = 1 (反転)', 1]], outs: [['Y = 1010 (10)', 1]], msg: '② INV=1 ▶ 4個のXORが一斉に0↔1反転（2の補数引き算の心臓！）' },
    ],
  },
  xor_4b: {
    boxTitle: 'XOR_4B',
    boxSub: 'XOR × 4',
    accent: '#ffb347',
    steps: [
      { ins: [['A[3:0]=12', 1], ['INV=1', 1]], outs: [['Y[3:0]=3 (~A)', 1]], msg: '① 2個並べて ADD_8B(CIN=SUB) へ繋げば完璧な8ビット減算器に！' },
    ],
  },
  goal_alu_8b: {
    boxTitle: 'ALU_8B',
    boxSub: '加減算 + Z/C/N',
    accent: '#ff8a7a',
    steps: [
      { ins: [['A=180, B=115', 1], ['SUB=1 (引算)', 1]], outs: [['Y=65', 1], ['Z=0 C=1 N=0', 1]], msg: '① 180−115=65 ▶ 余剰プラスなので C=1(A>=B), N=0(非負)！' },
      { ins: [['A=50, B=50', 1], ['SUB=1 (引算)', 1]], outs: [['Y=0', 0], ['Z=1 C=1 N=0', 1]], msg: '② 50−50=0 ▶ ゼロ検知 Z=1 が点灯！（A==B を一発判定！）' },
      { ins: [['A=30, B=80', 1], ['SUB=1 (引算)', 1]], outs: [['Y=206(-50)', 1], ['Z=0 C=0 N=1', 1]], msg: '③ 30−80=-50 ▶ bit7の符号フラグ N=1 が点灯し電力不足を検知！' },
    ],
  },
  alu_8b: {
    boxTitle: 'ALU_8B',
    boxSub: 'Z / C / N フラグ',
    accent: '#ff8a7a',
    steps: [
      { ins: [['A=180, B=115', 1], ['SUB=1', 1]], outs: [['Y=65', 1], ['Z0 C1 N0', 1]], msg: '① 8bit加減算と Z(ゼロ)・C(桁溢れ)・N(負符号) を同時出力！' },
      { ins: [['A=118, B=124', 1], ['SUB=0', 0]], outs: [['Y=242', 1], ['Z0 C0 N1', 1]], msg: '② すべての判断・大小比較を生む本格8bit演算コア！' },
    ],
  },
  mux4_8b: {
    boxTitle: 'MUX4_8B',
    boxSub: 'MUX4_4B × 2',
    accent: '#56ccf2',
    steps: [
      { ins: [['D0..3 (8bit束)', 1], ['S0,S1=11', 1]], outs: [['Y = D3 (242)', 1]], msg: '① 1バイト×4系統を自在切替！ S1=0なら2入力8bitMUXにもなる万能部品！' },
    ],
  },
  goal_regfile_4: {
    boxTitle: 'REGFILE_4',
    boxSub: 'R0〜R3 2ポート',
    accent: '#c89bff',
    steps: [
      { ins: [['WA=0, WD=22', 1], ['WE=1, CLK↑', 1]], outs: [['R0 ← 22保存', 1]], msg: '① R0 に被乗数 22、R1 に回数 11 を保存！' },
      { ins: [['RA=0, RB=1', 1], ['WE=0 (同時読)', 0]], outs: [['QA=22 (R0)', 1], ['QB=11 (R1)', 1]], msg: '② 2つの MUX4_8B で R0 と R1 を同時に読み出して ALU へ！' },
    ],
  },
  regfile_4: {
    boxTitle: 'REGFILE_4',
    boxSub: 'REG_8B×4 + MUX×2',
    accent: '#c89bff',
    steps: [
      { ins: [['RA=2, RB=0', 1], ['ADD R2, R0', 1]], outs: [['QA=R2', 1], ['QB=R0', 1]], msg: '① 4本の8bit作業机から両手で2値を同時読出！ 将来のUNIX ABI直結！' },
    ],
  },
  ram4_8b: {
    boxTitle: 'RAM4_8B',
    boxSub: 'RAM_4W × 2並列',
    accent: '#52e3b6',
    steps: [
      { ins: [['A=0, D=180', 1], ['WE=1, CLK↑', 1]], outs: [['Q = 180', 1]], msg: '① RAM_4W×2 を並列接続してビット幅を4bit→8bit（1バイト）へ拡張！' },
    ],
  },
  goal_sram_16b: {
    boxTitle: 'SRAM_16B',
    boxSub: 'RAM4_8B×4 階層',
    accent: '#52e3b6',
    steps: [
      { ins: [['A=0 (バンク0)', 0], ['D=22, WE=1', 1]], outs: [['RAM[0]←22', 1]], msg: '① 上位2bit=00でバンク0を選択 → RAM[0] へ 22 を書込！' },
      { ins: [['A=15 (バンク3)', 1], ['D=242, WE=1', 1]], outs: [['RAM[15]←242', 1]], msg: '② 上位2bit=11でバンク3を選択 → RAM[15] へ 242 を書込！' },
      { ins: [['A=0, WE=0', 0], ['バンク0読出', 1]], outs: [['Q = 22保持!', 1]], msg: '③ 4バンク階層タイリングで16バイト（0〜15番地）自在アクセス！' },
    ],
  },
  sram_16b: {
    boxTitle: 'SRAM_16B',
    boxSub: '16Byte 主記憶',
    accent: '#52e3b6',
    steps: [
      { ins: [['A[3:0]=2', 1], ['D=242, WE=1', 1]], outs: [['Q = 242', 1]], msg: '① 4,578 NAND（9,156 MOSFET）の階層タイリング主記憶SRAM！' },
    ],
  },
  pc_8b: {
    boxTitle: 'PC_8B',
    boxSub: 'RST/HALT/JNZ付',
    accent: '#56ccf2',
    steps: [
      { ins: [['V=11, BR=1', 1], ['J=4', 1]], outs: [['PC → 4番!', 1]], msg: '① V≠0 かつ BR=1 で J=4番地へJNZジャンプ！' },
      { ins: [['HALT=1', 1], ['RST=0', 0]], outs: [['PC 停止保持', 1]], msg: '② HALT=1 で安全停止、RST=1 で一瞬に 0番地へ復帰！' },
    ],
  },
  goal_asm_enc8: {
    boxTitle: 'ASM_ENC8',
    boxSub: 'ASM_ENC×2 + OR×3',
    accent: '#ffd166',
    steps: [
      { ins: [['前半: SUB 押下', 1], ['OP2 = 0', 0]], outs: [['OP = 010', 1], ['KEY = 1', 1]], msg: '① 前半4命令（LDI〜JNZ）は OP2=0、下位2bitを前半ASM_ENCが出力！' },
      { ins: [['後半: STOR 押下', 1], ['後半KEY=1!', 1]], outs: [['OP = 101', 1], ['KEY = 1', 1]], msg: '② 後半4命令（LOAD〜HALT）は後半ASM_ENCのKEYがそのままOP2=1になる！' },
    ],
  },
  asm_enc8: {
    boxTitle: 'ASM_ENC8',
    boxSub: '8→3 階層符号器',
    accent: '#ffd166',
    steps: [
      { ins: [['8命令キー', 1], ['LOAD=1', 1]], outs: [['OP=100, K=1', 1]], msg: '① たった5チップ（33 NAND）で8命令キーを3ビット機械語へ符号化！' },
    ],
  },
  goal_inst_dec8: {
    boxTitle: 'INST_DEC8',
    boxSub: '3→8 命令翻訳',
    accent: '#56ccf2',
    steps: [
      { ins: [['OP = 100', 1], ['LOAD 命令', 1]], outs: [['WD1=1 (SRAM)', 1], ['REG_WE=1', 1]], msg: '① 100 LOAD ▶ 書戻しをSRAM側へ切替＆REG_WE=1 で読込！' },
      { ins: [['OP = 101', 1], ['STOR 命令', 1]], outs: [['MEM_WE=1', 1], ['REG_WE=0', 0]], msg: '② 101 STOR ▶ レジスタ保護(REG_WE=0)のまま MEM_WE=1 でSRAM書込！' },
      { ins: [['OP = 111', 1], ['HALT 命令', 1]], outs: [['HALT=1', 1], ['WE=0 (停止)', 0]], msg: '③ 111 HALT ▶ 全書込を閉じて HALT=1 でCPUを安全停止！' },
    ],
  },
  inst_dec8: {
    boxTitle: 'INST_DEC8',
    boxSub: '8制御線自動切替',
    accent: '#56ccf2',
    steps: [
      { ins: [['OP0..2=101', 1], ['STOR', 1]], outs: [['MEM_WE=1', 1]], msg: '① 8種の機械語から ALU・レジスタ・SRAM・PC の8制御線を自動生成！' },
    ],
  },
  goal_ark8_sys: {
    boxTitle: 'ARK8_SYS',
    boxSub: '8bit Load/Store',
    accent: '#ffd166',
    steps: [
      { ins: [['LOAD R0,[0]', 1], ['SRAM[0]=180', 1]], outs: [['R0 ← 180', 1], ['PC=1', 1]], msg: '① SRAM から R0 へ 180 を読込！ 書戻しMUXが MEM 側を選択！' },
      { ins: [['SUB R0, R1', 1], ['R1=115', 1]], outs: [['R0 ← 65', 1], ['PC=2', 1]], msg: '② REGFILE から R0・R1 を同時読出 → ALU_8B で 65 を算出！' },
      { ins: [['STOR R0,[2]', 1], ['MEM_WE=1', 1]], outs: [['RAM[2]←65!', 1], ['PC=3', 1]], msg: '③ 計算結果 65 を SRAM[2] へ書戻し！ 14,806 MOSFET が一斉稼働！' },
    ],
  },
  ark8_sys: {
    boxTitle: 'ARK8_SYS',
    boxSub: '14,806 MOSFET',
    accent: '#ffd166',
    steps: [
      { ins: [['16bit命令', 1], ['R0..3 + SRAM', 1]], outs: [['QA / MEM / PC', 1]], msg: '① 9チップ統合・7,403 NAND（14,806 MOSFET）の本物の8bit計算機！' },
    ],
  },
  goal_ark8_mul: {
    boxTitle: 'HORIZON_OS',
    boxSub: '汎用ループ乗算',
    accent: '#52e3b6',
    steps: [
      { ins: [['RAM[0]=22', 1], ['RAM[1]=11', 1]], outs: [['R0=22, R1=11', 1], ['R2=0, R3=1', 1]], msg: '① LOAD で被乗数と回数を R0, R1 へ読込、R2=0・R3=1 で準備！' },
      { ins: [['ADD R2, R0', 1], ['SUB R1, R3', 1]], outs: [['R2=+22累積', 1], ['JNZ R1, 4!', 1]], msg: '② R1 が 0 になるまで 11回ループして 22 を足し込み続ける！' },
      { ins: [['STOR R2,[2]', 1], ['HALT', 1]], outs: [['RAM[2]=242!', 1], ['完了停止!', 1]], msg: '③ R2=242 を SRAM[2] へ書き込み HALT！ 15×6=90 も同じコードで解ける！' },
    ],
  },
  // Chapter 4 Live Diagrams (12 Stage Goals + 10 Module Encyclopedia)
  goal_mem_bus8: {
    boxTitle: 'MEM_BUS8',
    boxSub: '統一256Bメモリバス',
    accent: '#7ee8ff',
    steps: [
      { ins: [['PC=0x02, DSEL=0', 1], ['BOOT=1, WE=0', 1]], outs: [['ADDR=0x02', 1], ['ROM_EN=1, RAM_WE=0', 1]], msg: '① 起動時(BOOT=1)に 0x00〜0x0F を読出 ▶ Boot ROM が有効、書込禁止で保護！' },
      { ins: [['DA=0x60, DSEL=1', 1], ['WE=1 (RAM書込)', 1]], outs: [['ADDR=0x60', 1], ['RAM_WE=1!', 1]], msg: '② データ番地 0x60 へ書込 ▶ ROMでもMMIOでもないので RAM_WE=1 が通る！' },
      { ins: [['DA=0xF0, DSEL=1', 1], ['WE=1 (CRT書込)', 1]], outs: [['MMIO_EN=1!', 1], ['RAM_WE=0 (遮断)', 0]], msg: '③ 0xF0〜0xFF は周辺機器(MMIO)領域 ▶ MMIO_EN=1 になり RAM書込は自動遮断！' },
    ],
  },
  mem_bus8: {
    boxTitle: 'MEM_BUS8',
    boxSub: '命令・データ統一バス',
    accent: '#7ee8ff',
    steps: [
      { ins: [['DSEL=0 (PC読出)', 1], ['BOOT=1, 0x04', 1]], outs: [['ROM_EN=1', 1], ['RAM_WE=0', 0]], msg: '① ノイマン統一バス：PC と DA を MUX4_8B で切替え 256B 空間を共有！' },
      { ins: [['DSEL=1, DA=0xF0', 1], ['上位4bit=1111', 1]], outs: [['MMIO_EN=1', 1], ['RAM_WE=0', 0]], msg: '② 0xF0〜0xFF を MMIO 窓口に分離し、ROM/MMIO 領域への誤書込を物理保護！' },
    ],
  },
  goal_mmio_dec: {
    boxTitle: 'MMIO_DEC',
    boxSub: '0xF0〜F3 周辺選択',
    accent: '#52e3b6',
    steps: [
      { ins: [['ADDR=0xF0 (CRT)', 1], ['MMIO_EN=1, WE=1', 1]], outs: [['CRT_SEL=1!', 1], ['DEV_WE=1', 1]], msg: '① 0xF0 書込 ▶ CRT_SEL=1 ＆ DEV_WE=1 で緑色画面に1文字出力！' },
      { ins: [['ADDR=0xF3 (TMR)', 1], ['MMIO_EN=1, WE=1', 1]], outs: [['TMR_SEL=1!', 1], ['DEV_WE=1', 1]], msg: '② 0xF3 書込 ▶ TMR_SEL=1 でタイマー周期を設定（KB=0xF1, DSK=0xF2）！' },
      { ins: [['ADDR=0xF4 (MMU)', 1], ['b2=1 (上位枠)', 1]], outs: [['全SEL=0 (誤作動0!)', 0]], msg: '③ 0xF4〜0xFF は !(b2|b3) ガードで遮断 ▶ 制御ポートとの衝突（エイリアス）を完全防止！' },
    ],
  },
  mmio_dec: {
    boxTitle: 'MMIO_DEC',
    boxSub: 'DEC2_4 + 誤作動防止',
    accent: '#52e3b6',
    steps: [
      { ins: [['0xF0..0xF3', 1], ['MMIO_EN=1', 1]], outs: [['CRT/KB/DSK/TMR', 1]], msg: '① メモリ番地を周辺機器の選択線へ翻訳するメモリマップドI/O（MMIO）の心臓！' },
      { ins: [['0xF4..0xFF', 0], ['!(b2|b3)=0', 0]], outs: [['全SEL=0 保護', 0]], msg: '② たった 26 NAND（52 MOSFET）で 4周辺機器デコードと衝突防止を両立！' },
    ],
  },
  goal_stack_ptr: {
    boxTitle: 'STACK_PTR',
    boxSub: '降順スタックポインタ',
    accent: '#ffd166',
    steps: [
      { ins: [['RST=1, CLK↑', 1]], outs: [['SP=0xF0 (240)', 1]], msg: '① 初期化(RST=1) ▶ SP はスタック最上端 0xF0（240番地）へセット！' },
      { ins: [['PUSH=1, EN=1', 1], ['CLK↑', 1]], outs: [['EA=0xEF (書込先)', 1], ['SP → 0xEF (-1)', 1]], msg: '② PUSH/CALL ▶ SP を 1 下げて 0xEF へ戻り番地やレジスタを積む！' },
      { ins: [['POP=1, EN=1', 1], ['CLK↑', 1]], outs: [['EA=0xEF (読出先)', 1], ['SP → 0xF0 (+1)', 1]], msg: '③ POP/RET ▶ 今の SP(0xEF) から取り出しつつ SP を 0xF0 へ戻す！' },
    ],
  },
  stack_ptr: {
    boxTitle: 'STACK_PTR',
    boxSub: 'PUSH(-1) / POP(+1)',
    accent: '#ffd166',
    steps: [
      { ins: [['PUSH=1, EN=1', 1], ['SP=0xF0', 1]], outs: [['EA=0xEF, SP→0xEF', 1]], msg: '① フル降順スタック：PUSH/CALL は SP-1 へ積み、ネストした関数呼出を実現！' },
      { ins: [['EN=0 (トラップ!)', 0], ['SP凍結', 1]], outs: [['SP 変化なし(保護)', 1]], msg: '② 違反発生時は EN=0 で SP を凍結し、壊れた命令によるスタック破壊を防止！' },
    ],
  },
  goal_cmp_8b: {
    boxTitle: 'CMP_8B',
    boxSub: '8bit 符号なし大小比較',
    accent: '#ff8a7a',
    steps: [
      { ins: [['A = 32', 1], ['B = 32', 1]], outs: [['EQ=1, GE=1', 1], ['LT=0', 0]], msg: '① 32 vs 32 ▶ A−B=0 なので Z=1(EQ=1)、借りなし C=1(GE=1)！' },
      { ins: [['A = 12', 1], ['B = 32 (上限)', 1]], outs: [['LT=1 (範囲内!)', 1], ['EQ=0, GE=0', 0]], msg: '② 12 < 32 ▶ 引き算で借り(C=0)が発生 → LT=!C=1 で範囲内を確認！' },
      { ins: [['A = 40', 1], ['B = 32 (上限)', 1]], outs: [['GE=1 (上限超過!)', 1], ['LT=0', 0]], msg: '③ 40 >= 32 ▶ C=1 → GE=1 が点灯！ MMU の境界オーバー検知に直結！' },
    ],
  },
  cmp_8b: {
    boxTitle: 'CMP_8B',
    boxSub: 'ALU_8B(SUB) + NOT',
    accent: '#ff8a7a',
    steps: [
      { ins: [['A[7:0], B[7:0]', 1], ['SUB=1 固定', 1]], outs: [['EQ=Z, GE=C, LT=!C', 1]], msg: '① 自作 ALU_8B の減算フラグ(Z/C)に NOT を1個足すだけで 8bit 比較器が完成！' },
    ],
  },
  goal_tmr_irq: {
    boxTitle: 'TMR_IRQ',
    boxSub: '周期タイマー割込器',
    accent: '#52e3b6',
    steps: [
      { ins: [['PERIOD=4, LOAD=1', 1], ['CLK↑', 1]], outs: [['CNT=4', 1], ['IRQ=0', 0]], msg: '① 周期 4 をセット ▶ 毎拍 4 → 3 → 2 → 1 と自動カウントダウン！' },
      { ins: [['CNT=1 到達!', 1], ['LOAD=0', 0]], outs: [['IRQ=1 (強制割込!)', 1]], msg: '② CNT=1 になった瞬間に IRQ=1 が点灯 ▶ 無限ループでも CPU を OS へ戻す！' },
      { ins: [['次の CLK↑', 1], ['自動リロード', 1]], outs: [['CNT → 4 復帰', 1], ['IRQ=0', 0]], msg: '③ 次の拍で自動的に PERIOD(4) を再読込し、一定リズムで割込を刻み続ける！' },
    ],
  },
  tmr_irq: {
    boxTitle: 'TMR_IRQ',
    boxSub: 'プリエンプション時計',
    accent: '#52e3b6',
    steps: [
      { ins: [['CNT: 3→2→1', 1], ['CLK↑', 1]], outs: [['CNT=1で IRQ=1!', 1]], msg: '① プリエンプティブ・マルチタスクの心臓！ 暴走アプリからCPU時間を強制回収！' },
    ],
  },
  goal_mmu_8b: {
    boxTitle: 'MMU_8B',
    boxSub: 'Base/Limit 砂箱保護',
    accent: '#7ee8ff',
    steps: [
      { ins: [['K_MODE=1 (OS)', 1], ['VA=0xF0 (CRT)', 1]], outs: [['PA=0xF0 (直通)', 1], ['FAULT=0, MMIO=1', 1]], msg: '① カーネル(K=1) ▶ 仮想番地そのまま直通、MMIO も自由にアクセス可能！' },
      { ins: [['K_MODE=0, VA=0x05', 1], ['BASE=0x40, LIM=0x20', 1]], outs: [['PA=0x45 (翻訳!)', 1], ['FAULT=0 (安全)', 1]], msg: '② ユーザー(K=0)で範囲内(5<32) ▶ BASE+VA=0x45 の砂箱内へ自動翻訳！' },
      { ins: [['K_MODE=0, VA=0x30', 1], ['VA>=LIM (0x20!)', 1]], outs: [['FAULT=1 (違反遮断!)', 1]], msg: '③ 上限超過(48>=32)や桁溢れ加算 ▶ FAULT=1 を即点灯し OS 領域を物理死守！' },
    ],
  },
  mmu_8b: {
    boxTitle: 'MMU_8B',
    boxSub: 'BASE+VA & 境界監視',
    accent: '#7ee8ff',
    steps: [
      { ins: [['K=0, BASE=0x40', 1], ['VA=0x04 < 0x20', 1]], outs: [['PA=0x44, FAULT=0', 1]], msg: '① CMP_8B と ADD_8B でユーザー空間を物理隔離！ 桁溢れラップアラウンドも完全遮断！' },
      { ins: [['K=0, VA>=LIMIT', 1], ['または加算溢れ', 1]], outs: [['FAULT=1 発報!', 1]], msg: '② 821 NAND（1,642 MOSFET）で実現する本物のハードウェアメモリ保護機構！' },
    ],
  },
  goal_priv_ctrl: {
    boxTitle: 'PRIV_CTRL',
    boxSub: 'K/U 特権リング制御',
    accent: '#c89bff',
    steps: [
      { ins: [['RST=1 → IRET=1', 1], ['特権降格', 1]], outs: [['K_MODE: 1→0 (User)', 1], ['SAFE=1', 1]], msg: '① 起動時は K=1(OS)。IRET 実行で安全に K=0(ユーザーモード) へ降格！' },
      { ins: [['K=0, MMIO=1', 1], ['不正直叩き!', 1]], outs: [['FAULT=1, TRAP=1', 1], ['SAFE=0, K→1!', 1]], msg: '② ユーザーが MMIO や HALT/IRET を叩くと即 FAULT! SAFE=0 で書込遮断し OS へ昇格！' },
      { ins: [['K=0, SYSCALL=1', 1], ['正規依頼', 1]], outs: [['TRAP=1, K→1', 1], ['FAULT=0 (正常)', 1]], msg: '③ 正規の SYSCALL や タイマーIRQ でも安全に K=1 へ戻り OS が処理を引き継ぐ！' },
    ],
  },
  priv_ctrl: {
    boxTitle: 'PRIV_CTRL',
    boxSub: 'Ring 0(K) / Ring 3(U)',
    accent: '#c89bff',
    steps: [
      { ins: [['K=0 + PRIV/MMIO', 1]], outs: [['SAFE=0 (書込禁止)', 1], ['TRAP=1, K→1', 1]], msg: '① 1個の D_FF と 46 NAND で CPU 特権リング（カーネル/ユーザー保護）を物理実装！' },
    ],
  },
  goal_irq_vec: {
    boxTitle: 'IRQ_VEC',
    boxSub: '割込ベクタ & EPC',
    accent: '#ffb84d',
    steps: [
      { ins: [['IRQ=1 (PC=0x03)', 1]], outs: [['PC → 0x04 (IRQ)', 1], ['EPC ← 0x03', 1]], msg: '① タイマーIRQ ▶ 現在PCを EPC へ退避し、0x04番地(IRQハンドラ)へ自動ジャンプ！' },
      { ins: [['SYSCALL=1 (PC=0x05)', 1]], outs: [['PC → 0x08 (SYS)', 1], ['EPC ← 0x06 (PC+1)', 1]], msg: '② SYSCALL ▶ 次の命令 PC+1 を EPC へ退避し、0x08番地(OS窓口)へジャンプ！' },
      { ins: [['FAULT=1 (最優先!)', 1]], outs: [['PC → 0x0C (FAULT)', 1], ['EPC ← 違反PC', 1]], msg: '③ 違反FAULT ▶ 最優先で 0x0C番地へ強制退避！ IRET 時は EPC へ一発復帰！' },
    ],
  },
  irq_vec: {
    boxTitle: 'IRQ_VEC',
    boxSub: '0x04/0x08/0x0C + EPC',
    accent: '#ffb84d',
    steps: [
      { ins: [['FAULT>SYS>IRQ', 1], ['ASM_ENC 優先符号', 1]], outs: [['PC→ベクタ, EPC保存', 1]], msg: '① 自作 PC_8B・ASM_ENC・REG_8B を統合し、3系統のハードウェア例外ベクタを実現！' },
    ],
  },
  goal_inst_dec16: {
    boxTitle: 'INST_DEC16',
    boxSub: '16命令フル解読器',
    accent: '#56ccf2',
    steps: [
      { ins: [['OP=0xxx (0〜7)', 1], ['第3章 8命令', 1]], outs: [['INST_DEC8 直結!', 1], ['HALT→PRIV=1', 1]], msg: '① OP3=0 ▶ 第3章の INST_DEC8 を100%再利用！ 既存8命令がそのまま動く！' },
      { ins: [['OP=1011 (CALL)', 1], ['OP3=1 拡張枠', 1]], outs: [['STK=PUSH, CALL=1', 1], ['MEM_WE=1', 1]], msg: '② OP=8〜11 ▶ POP/RET/PUSH/CALL のスタック制御線を生成！' },
      { ins: [['OP=1110/1111', 1], ['SYSCALL / IRET', 1]], outs: [['SYS=1 / IRET=1', 1], ['IRET→PRIV=1', 1]], msg: '③ OP=12〜15 ▶ ポインタ LDR/STR と OS 特権命令 SYSCALL/IRET を全解読！' },
    ],
  },
  inst_dec16: {
    boxTitle: 'INST_DEC16',
    boxSub: 'INST_DEC8 + OS拡張',
    accent: '#56ccf2',
    steps: [
      { ins: [['OP[3:0] (16命令)', 1]], outs: [['CORE/MEM/STK/OS', 1]], msg: '① 第3章の予備ビット OP3 を解放し、113 NAND で OS 対応 16 命令 ISA を完成！' },
    ],
  },
  goal_ark8_os_hw: {
    boxTitle: 'ARK8_OS_HW',
    boxSub: 'OS対応PC CPU完成',
    accent: '#52e3b6',
    steps: [
      { ins: [['CALL/LDR/STR', 1], ['STACK + MMIO', 1]], outs: [['SP自動更新', 1], ['CRT 0xF0出力!', 1]], msg: '① スタック・ポインタ・MMIO を駆使して文字列を緑色 CRT 画面へ連続出力！' },
      { ins: [['User SYSCALL', 1], ['K=0 → K=1', 1]], outs: [['PC→0x08, EPC保存', 1], ['OS代行実行!', 1]], msg: '② ユーザー空間の SYSCALL を安全に捕捉し、カーネルが代理で画面出力！' },
      { ins: [['User 不正STOR', 1], ['MMU+PRIV 防衛!', 1]], outs: [['TRAP→0x0C', 1], ['書込物理遮断!', 1]], msg: '③ 暴走アプリの直接 MMIO 攻撃を SAFE=0 で物理遮断！ 12,588 MOSFET の真のOS対応CPU！' },
    ],
  },
  ark8_os_hw: {
    boxTitle: 'ARK8_OS_HW',
    boxSub: '6,294N / 12,588 FET',
    accent: '#52e3b6',
    steps: [
      { ins: [['16命令 + MMU + PRIV', 1], ['STACK + IRQ_VEC', 1]], outs: [['PA/PC/SP/EPC/K/TRAP', 1]], msg: '① 砂から積上げた全チップを結集した 12,588 MOSFET の OS 対応マイクロプロセッサ！' },
    ],
  },
  goal_ark5_crt: {
    boxTitle: 'ARK5_CRT',
    boxSub: 'CALL+LDR → CRT出力',
    accent: '#52e3b6',
    steps: [
      { ins: [['R1←0x60 (文字列)', 1], ['CALL 印刷関数', 1]], outs: [['SP-1 戻り番地保存', 1], ['LDR R0,[R1]', 1]], msg: '① 先頭番地を R1 に入れて CALL ▶ 戻り番地をスタックへ積み印刷関数へ！' },
      { ins: [['LDR R0,[R1]', 1], ['STOR R0,[0xF0]', 1]], outs: [['CRT: "ARK5:SOS"', 1], ['R1+1 ループ!', 1]], msg: '② 0終端まで 1文字ずつポインタ読出＆0xF0 書込 → 緑色CRTに救難符号が灯る！' },
      { ins: [['R0==0 終了', 1], ['RET → HALT', 1]], outs: [['SP+1 元の番地へ', 1], ['完全停止!', 1]], msg: '③ RET でスタックから戻り番地を復元し安全停止！ 別文字列 "HI,ARK7!" も汎用出力！' },
    ],
  },
  goal_guard_trap: {
    boxTitle: 'GUARD_TRAP',
    boxSub: '3大トラップ防衛テスト',
    accent: '#7ee8ff',
    steps: [
      { ins: [['User SYSCALL', 1], ['R0="A", "5"', 1]], outs: [['0x08: STOR [0xF0]', 1], ['IRET → CRT "A5"', 1]], msg: '① 0x08 SYSCALL窓口：ユーザーが渡した文字をカーネルが安全に CRT へ代行出力し IRET！' },
      { ins: [['TMR_IRQ 割込!', 1], ['暴走防止時計', 1]], outs: [['0x04: 割込処理', 1], ['IRET で無事復帰!', 1]], msg: '② 0x04 IRQ窓口：定期タイマー割込を受け止めて即 IRET、アプリ実行を止めずに復帰！' },
      { ins: [['User 不正STOR "X"', 1], ['MMU/PRIV 遮断!', 1]], outs: [['0x0C: CRT "!"', 1], ['HALT (隔離完了!)', 1]], msg: '③ 0x0C FAULT窓口："X" 攻撃を物理遮断した上で警告 "!" を出力し安全停止 → "A5!"！' },
    ],
  },
  goal_sr_latch: {
    boxTitle: '？ 記憶する警報灯',
    boxSub: '手を離しても保持',
    accent: '#c89bff',
    steps: [
      { ins: [['地震 S = 1', 1], ['解除 R = 0', 0]], outs: [['警報 Q = 1', 1]], msg: '① S=1（地震発生!）▶ 警報ランプ Q=1 が点灯！' },
      { ins: [['地震 S = 0', 0], ['解除 R = 0', 0]], outs: [['警報 Q = 1 (記憶!)', 1]], msg: '② 揺れが収まり S=0 に戻っても ▶ Q=1 をずっと覚え続ける！' },
      { ins: [['地震 S = 0', 0], ['解除 R = 1', 1]], outs: [['警報 Q = 0 (解除)', 0]], msg: '③ R=1（解除ボタン）を押したときだけ ▶ Q=0 に戻る！' },
    ],
  },
  goal_d_latch: {
    boxTitle: '？ ロック付き金庫',
    boxSub: 'WE=1のときだけ保存',
    accent: '#c89bff',
    steps: [
      { ins: [['D = 1', 1], ['保存 WE = 1', 1]], outs: [['金庫 Q = 1', 1]], msg: '① WE=1（保存ボタンON）▶ データ D=1 を金庫へ書き込む！' },
      { ins: [['D = 0 (ノイズ!)', 0], ['保存 WE = 0', 0]], outs: [['金庫 Q = 1 (死守!)', 1]], msg: '② WE=0（ロック中）▶ 外のDが0に変わっても Q=1 を死守！' },
    ],
  },
  goal_dff: {
    boxTitle: '？ 鼓動で1拍更新',
    boxSub: 'CLK 0→1 の一瞬だけ',
    accent: '#c89bff',
    steps: [
      { ins: [['D = 1', 1], ['CLK = 0 (準備)', 0]], outs: [['出力 Q = 0', 0]], msg: '① CLK=0 のあいだ ▶ まだ出口 Q は変わらない（扉の手前で待機）' },
      { ins: [['D = 1', 1], ['CLK 0→1 (鼓動!)', 1]], outs: [['出力 Q = 1 (更新!)', 1]], msg: '② CLK が 0→1 に立ち上がった一瞬だけ ▶ D=1 を Q へ取り込む！' },
      { ins: [['D = 0 (変化!)', 0], ['CLK = 1 (維持)', 1]], outs: [['出力 Q = 1 (不変!)', 1]], msg: '③ CLK=1 のまま D が変わっても ▶ 筒抜けにならず Q=1 を維持！' },
    ],
  },
  goal_reg4: {
    boxTitle: '？ 4ビット作業机',
    boxSub: 'LOAD=1で4桁保存',
    accent: '#c89bff',
    steps: [
      { ins: [['D = 9 (1001)', 1], ['LOAD = 1', 1], ['CLK ↑', 1]], outs: [['記憶 Q = 9', 1]], msg: '① LOAD=1 でクロックが鳴ると ▶ 新しい4桁「9」を作業机に保存！' },
      { ins: [['D = 3 (0011)', 0], ['LOAD = 0', 0], ['CLK ↑', 1]], outs: [['記憶 Q = 9 (保持!)', 1]], msg: '② LOAD=0 ならクロックが鳴っても ▶ 今の「9」を忘れずキープ！' },
    ],
  },
  goal_alu: {
    boxTitle: '？ 加減算ユニット',
    boxSub: 'SUBで足し算/引き算',
    accent: '#ff8a7a',
    steps: [
      { ins: [['A = 7', 1], ['B = 2', 1], ['SUB = 0 (加算)', 0]], outs: [['答え Y = 9', 1]], msg: '① SUB=0 のとき ▶ 足し算 A + B（7 + 2 = 9）を計算！' },
      { ins: [['A = 7', 1], ['B = 2', 1], ['SUB = 1 (減算!)', 1]], outs: [['答え Y = 5', 1]], msg: '② SUB=1 のとき ▶ 引き算 A − B（7 − 2 = 5）を1台で計算！' },
    ],
  },
  goal_pc: {
    boxTitle: '？ 手順カウンタ',
    boxSub: '毎拍+1 ＆ JMP',
    accent: '#ff8a7a',
    steps: [
      { ins: [['J = 0', 0], ['JMP = 0 (通常)', 0], ['CLK ↑', 1]], outs: [['番地 Q: 0→1→2', 1]], msg: '① JMP=0 のとき ▶ クロックごとに自動で「+1」ずつ進む！' },
      { ins: [['J = 10', 1], ['JMP = 1 (飛べ!)', 1], ['CLK ↑', 1]], outs: [['番地 Q → 10!', 1]], msg: '② JMP=1 のとき ▶ 指定されたジャンプ先 J=10 番地へワープ！' },
    ],
  },
  goal_ark4: {
    boxTitle: '？ ARK-4 CPUコア',
    boxSub: '命令を連続実行',
    accent: '#ffbe76',
    steps: [
      { ins: [['IMM = 5', 1], ['SET = 1 (LDI)', 1], ['CLK ↑', 1]], outs: [['ACC ← 5', 1]], msg: '① LDI 5 ▶ 数値 5 をアキュムレータ(ACC)へ初期セット！' },
      { ins: [['IMM = 3', 1], ['OP = 0 (ADD)', 0], ['CLK ↑', 1]], outs: [['ACC ← 8 (5+3)', 1]], msg: '② ADD 3 ▶ 今の ACC(5) に +3 を足して ACC=8 に更新！' },
      { ins: [['IMM = 2', 1], ['OP = 1 (SUB)', 1], ['CLK ↑', 1]], outs: [['ACC ← 6 (8−2)', 1]], msg: '③ SUB 2 ▶ 今の ACC(8) から −2 を引いて ACC=6 に更新！' },
    ],
  },
  goal_zero4: {
    boxTitle: '？ ゼロを見抜く目',
    boxSub: '0000 のときだけ 1',
    accent: '#56ccf2',
    steps: [
      { ins: [['A0..3 = 0100 (4)', 1]], outs: [['Z = 0 (非ゼロ)', 0]], msg: '① 4本のうち1本でも 1 があるとき ▶ まだゼロではないので Z=0' },
      { ins: [['A0..3 = 0000 (0!)', 0]], outs: [['Z = 1 (ゼロ一致!)', 1]], msg: '② 4本ぜんぶが 0（0000）になった瞬間だけ ▶ Z=1（ゼロ検知！）' },
    ],
  },
  goal_cond_pc: {
    boxTitle: '？ 条件分岐カウンタ',
    boxSub: '≠0のときだけ飛ぶ',
    accent: '#56ccf2',
    steps: [
      { ins: [['値 V = 3 (非0)', 1], ['BR = 1 (分岐)', 1], ['飛び先 J = 10', 1]], outs: [['PC → 10番地! (JNZ)', 1]], msg: '① BR=1 かつ V≠0（まだゼロじゃない！）の瞬間だけ ▶ 指定番地 J=10 へジャンプ！' },
      { ins: [['値 V = 0 (ゼロ!)', 0], ['BR = 1 (分岐)', 1], ['飛び先 J = 10', 1]], outs: [['PC: 1→2 (不発・通過!)', 0]], msg: '② V=0（ゼロ達成！）のときはジャンプ不発 ▶ 次の番地(+1)へ通過して脱出！' },
    ],
  },
  goal_inst_dec: {
    boxTitle: '？ 命令の翻訳機',
    boxSub: '2ビット→4制御線',
    accent: '#56ccf2',
    steps: [
      { ins: [['命令 00 (LDI)', 0]], outs: [['SET=1, WE=1', 1], ['OP=0, BR=0', 0]], msg: '① 命令 00 (LDI: 代入) ▶ SET=1, WE=1 を出して数値を直接保存！' },
      { ins: [['命令 01 (ADD)', 1]], outs: [['OP=0, WE=1', 1], ['SET=0, BR=0', 0]], msg: '② 命令 01 (ADD: 加算) ▶ OP=0, WE=1 を出して足し算結果を保存！' },
      { ins: [['命令 10 (SUB)', 1]], outs: [['OP=1, WE=1', 1], ['SET=0, BR=0', 0]], msg: '③ 命令 10 (SUB: 減算) ▶ OP=1, WE=1 を出して引き算結果を保存！' },
      { ins: [['命令 11 (JNZ)', 1]], outs: [['BR=1 (分岐!)', 1], ['WE=0 (値保持)', 0]], msg: '④ 命令 11 (JNZ: ≠0なら飛べ) ▶ WE=0 で値を守りつつ BR=1 で分岐判定！' },
    ],
  },
  goal_ark4_sys: {
    boxTitle: '？ ノイマン型自律PC',
    boxSub: '解読＋演算＋分岐',
    accent: '#6fcf97',
    steps: [
      { ins: [['命令 00:LDI', 1], ['IMM = 3', 1], ['CLK ↑', 1]], outs: [['ACC = 3', 1], ['次 PC = 1', 1]], msg: '① LDI 3 ▶ 命令を解読し ACC=3 を保存、次番地 PC=1 へ自動進行！' },
      { ins: [['命令 11:JNZ', 1], ['IMM = 8', 1], ['CLK ↑', 1]], outs: [['ACC = 3 (保持)', 1], ['PC → 8! (飛躍)', 1]], msg: '② JNZ 8 ▶ ACC≠0 (Z=0) を見抜いて PC が 8番地へ自動ジャンプ！' },
      { ins: [['命令 10:SUB', 1], ['IMM = 3', 1], ['CLK ↑', 1]], outs: [['ACC = 0! (Z=1)', 1], ['次 PC = 9', 1]], msg: '③ SUB 3 ▶ 3−3=0 を計算して ACC=0 に更新、次番地 PC=9 へ！' },
      { ins: [['命令 11:JNZ', 1], ['IMM = 1', 1], ['CLK ↑', 1]], outs: [['ACC = 0 (保持)', 0], ['PC → 10 (通過!)', 0]], msg: '④ JNZ 1 ▶ ACC=0 (Z=1) なのでジャンプ不発 → ループ脱出(+1)！' },
    ],
  },
  goal_asm_enc: {
    boxTitle: '？ 命令エンコーダ',
    boxSub: '4ボタン → 2bit+KEY',
    accent: '#ffd166',
    steps: [
      { ins: [['無入力 (0000)', 0]], outs: [['I = 00', 0], ['KEY = 0', 0]], msg: '① 何も押していないとき ▶ I=00、入力検知 KEY=0（待機）' },
      { ins: [['LDI 押下', 1]], outs: [['I = 00', 0], ['KEY = 1', 1]], msg: '② LDI キー押下 ▶ 機械語 00 と KEY=1 を出力（無入力と区別!）' },
      { ins: [['ADD 押下', 1]], outs: [['I = 01 (I0=1)', 1], ['KEY = 1', 1]], msg: '③ ADD キー押下 ▶ 機械語 01（I1=0, I0=1）＋ KEY=1 を出力！' },
      { ins: [['SUB 押下', 1]], outs: [['I = 10 (I1=1)', 1], ['KEY = 1', 1]], msg: '④ SUB キー押下 ▶ 機械語 10（I1=1, I0=0）＋ KEY=1 を出力！' },
      { ins: [['JNZ 押下', 1]], outs: [['I = 11 (両方1)', 1], ['KEY = 1', 1]], msg: '⑤ JNZ キー押下 ▶ 機械語 11（I1=1, I0=1）＋ KEY=1 を出力！' },
    ],
  },
  goal_rom_4w: {
    boxTitle: '？ 4番地配線ROM',
    boxSub: '番地A → 6bit命令',
    accent: '#52e3b6',
    steps: [
      { ins: [['番地 A = 00 (0番)', 0]], outs: [['I = 00 (LDI)', 0], ['IMM = 0101 (5)', 1]], msg: '① 0番地 ▶ LDI 5（機械語 00:0101）が自動で出力される！' },
      { ins: [['番地 A = 01 (1番)', 1]], outs: [['I = 01 (ADD)', 1], ['IMM = 0011 (3)', 1]], msg: '② 1番地 ▶ ADD 3（機械語 01:0011）が自動で出力される！' },
      { ins: [['番地 A = 10 (2番)', 1]], outs: [['I = 10 (SUB)', 1], ['IMM = 0100 (4)', 1]], msg: '③ 2番地 ▶ SUB 4（機械語 10:0100）が自動で出力される！' },
      { ins: [['番地 A = 11 (3番)', 1]], outs: [['I = 11 (JNZ)', 1], ['IMM = 1000 (8)', 1]], msg: '④ 3番地 ▶ JNZ 8（機械語 11:1000）が自動で出力される！' },
    ],
  },
};
