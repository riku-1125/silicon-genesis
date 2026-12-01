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

import { sound } from '../audio/sound.js?v=44';

const W = 340;
const H = 126;
const STEP_PERIOD_SEC = 2.15;

const GOAL_SPECS = {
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

export class StoryDiagramPlayer {
  constructor() {
    this.canvas = null;
    this.ctx = null;
    this.kind = null;
    this.time = 0;
    this.stepIdx = 0;
    this.stepTimer = 0;
    this._raf = null;
    this._lastTs = 0;
    this._onClick = null;
  }

  mount(canvasEl, kind) {
    this.unmount();
    if (!canvasEl || !kind) return;
    this.canvas = canvasEl;
    this.ctx = canvasEl.getContext('2d');
    this.kind = kind;
    this.time = 0;
    this.stepIdx = 0;
    this.stepTimer = 0;

    this._onClick = (e) => {
      e.stopPropagation();
      e.preventDefault();
      this.stepIdx++;
      this.stepTimer = 0;
      sound.playSwitch(true);
    };
    this.canvas.addEventListener('click', this._onClick);

    this._lastTs = performance.now();
    const tick = (now) => {
      const dt = Math.min(0.05, Math.max(0, (now - this._lastTs) / 1000));
      this._lastTs = now;
      this.time += dt;
      this.stepTimer += dt;
      if (this.stepTimer >= STEP_PERIOD_SEC) {
        this.stepTimer = 0;
        this.stepIdx++;
      }
      this._render();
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
    this.canvas = null;
    this.ctx = null;
    this.kind = null;
    this._onClick = null;
  }

  _render() {
    if (!this.canvas || !this.ctx) return;
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cw = Math.max(1, Math.round((rect.width || W) * dpr));
    const ch = Math.max(1, Math.round((rect.height || H) * dpr));
    if (this.canvas.width !== cw || this.canvas.height !== ch) {
      this.canvas.width = cw;
      this.canvas.height = ch;
    }

    const ctx = this.ctx;
    ctx.save();
    ctx.scale(cw / W, ch / H);

    // Sleek dark blueprint chamber
    ctx.fillStyle = '#080f17';
    this._roundRect(ctx, 0, 0, W, H, 7);
    ctx.fill();

    // Subtle schematic grid dots
    ctx.fillStyle = 'rgba(130, 175, 215, 0.08)';
    for (let gx = 16; gx < W; gx += 20) {
      for (let gy = 14; gy < H - 18; gy += 18) {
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
      case 'not_branch':
        this._drawNotBranch(ctx);
        break;
      case 'and_invert':
        this._drawAndInvert(ctx);
        break;
      case 'or_demorgan':
        this._drawOrDemorgan(ctx);
        break;
      case 'xor_diff':
        this._drawXorDiff(ctx);
        break;
      case 'half_adder':
        this._drawHalfAdder(ctx);
        break;
      case 'full_adder':
        this._drawFullAdder(ctx);
        break;
      case 'ripple_4bit':
        this._drawRipple4Bit(ctx);
        break;
      case 'mux_rail':
        this._drawMuxRail(ctx);
        break;
      case 'data_bus_4bit':
        this._drawDataBus4Bit(ctx);
        break;
      case 'decoder_2to4':
        this._drawDecoder(ctx);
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
      case 'reg_4bit':
        this._drawReg4Bit(ctx);
        break;
      case 'alu_twos_comp':
        this._drawAluTwosComp(ctx);
        break;
      case 'pc_loop':
        this._drawPcLoop(ctx);
        break;
      case 'ark4_cpu':
        this._drawArk4Cpu(ctx);
        break;
      case 'zero_flag_4b':
        this._drawZeroFlag4B(ctx);
        break;
      case 'cond_branch_pc':
        this._drawCondBranchPc(ctx);
        break;
      case 'inst_decoder':
        this._drawInstDecoder(ctx);
        break;
      case 'ark4_von_neumann':
        this._drawArk4VonNeumann(ctx);
        break;
      case 'asm_enc':
        this._drawAsmEnc(ctx);
        break;
      case 'rom_4w':
        this._drawRom4W(ctx);
        break;
      case 'asm_program_flow':
        this._drawAsmProgramFlow(ctx);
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
    ctx.fillStyle = active ? '#ffffff' : '#dce8f5';
    ctx.font = 'bold 10.5px -apple-system, sans-serif';
    ctx.fillText(label, x + w / 2, sub ? y + h * 0.39 : y + h / 2, w - 6);
    if (sub) {
      ctx.fillStyle = accent;
      ctx.font = 'bold 8.5px monospace';
      ctx.fillText(sub, x + w / 2, y + h * 0.72, w - 6);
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

  _caption(ctx, text, stepIdx, totalSteps, accent = '#ffd166') {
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
  // SPOILER-FREE BLACK-BOX GOAL ANIMATION (Used in Stage Intros 01..17!)
  // =========================================================================
  _drawBlackBoxGoal(ctx, spec) {
    const step = spec.steps[this.stepIdx % spec.steps.length];
    const inCount = step.ins.length;
    const outCount = step.outs.length;

    // Left input pills & animated wires into central mystery box
    step.ins.forEach(([label, active], idx) => {
      const y = inCount === 1 ? 42 : inCount === 2 ? 22 + idx * 42 : 12 + idx * 30;
      const h = inCount === 3 ? 22 : 24;
      this._pill(ctx, 8, y, 92, h, label, Boolean(active), '#ffd166');
      this._wire(ctx, [[100, y + h / 2], [126, y + h / 2]], Boolean(active), '#ffd166');
    });

    // Central Black-Box Target Module
    this._chip(ctx, 126, 20, 92, 66, spec.boxTitle, spec.boxSub, spec.accent, true);

    // Right output wires & expected output pills
    step.outs.forEach(([label, active], idx) => {
      const y = outCount === 1 ? 42 : 22 + idx * 42;
      this._wire(ctx, [[218, y + 12], [238, y + 12]], Boolean(active), spec.accent);
      this._pill(ctx, 238, y, 94, 24, label, Boolean(active), spec.accent);
    });

    this._caption(ctx, step.msg, this.stepIdx, spec.steps.length, spec.accent);
  }

  // 00-A: MOSFET Transistor Electron Bridge
  _drawMosfet(ctx) {
    const on = this.stepIdx % 2 === 1;

    // P-type substrate
    ctx.fillStyle = '#241e38';
    this._roundRect(ctx, 56, 54, 228, 44, 6);
    ctx.fill();
    ctx.strokeStyle = '#735ea6';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = '#b49fe8';
    ctx.font = 'bold 8.5px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('P型シリコン土台（壁）', 170, 91);

    // Left & Right N-type pockets
    this._chip(ctx, 64, 56, 62, 26, 'N型', '電子の池', '#52e3b6', true);
    this._chip(ctx, 214, 56, 62, 26, 'N型', '電子の池', '#52e3b6', on);

    // Glass insulator & Metal gate
    this._chip(ctx, 118, 37, 104, 15, 'ガラスの壁（絶縁）', '', '#7cd4f5', false);
    this._chip(ctx, 134, 14, 72, 19, on ? '金属ひねり:1' : '金属ひねり:0', '', '#ffd166', on);

    // Input & Output pins
    this._wire(ctx, [[34, 69], [64, 69]], true, '#ffd166');
    this._pill(ctx, 8, 59, 28, 20, '1', true, '#ffd166');
    this._wire(ctx, [[276, 69], [304, 69]], on, '#52e3b6');
    this._pill(ctx, 304, 59, 30, 20, on ? '1' : '0', on, '#52e3b6');

    if (on) {
      // Glowing cyan electron bridge under the glass!
      ctx.fillStyle = 'rgba(82, 227, 182, 0.36)';
      this._roundRect(ctx, 126, 56, 88, 15, 4);
      ctx.fill();
      ctx.strokeStyle = '#6ff5ca';
      ctx.lineWidth = 1.3;
      ctx.stroke();

      // Electrostatic downward arrows cleanly between gate and bridge
      ctx.fillStyle = '#ffd166';
      ctx.font = 'bold 9.5px monospace';
      for (const ax of [146, 170, 194]) {
        ctx.fillText('↓', ax, 57 + Math.sin(this.time * 7 + ax) * 1.2);
      }
      // Flowing electrons
      for (let i = 0; i < 6; i++) {
        const p = (this.time * 0.65 + i / 6) % 1;
        const ex = 76 + p * 188;
        ctx.beginPath();
        ctx.arc(ex, 64, 2.8, 0, Math.PI * 2);
        ctx.fillStyle = '#b4ffea';
        ctx.fill();
      }
    } else {
      ctx.fillStyle = '#ff8a7a';
      ctx.font = 'bold 9.5px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('✖ 壁で遮断', 170, 68);
    }

    this._caption(
      ctx,
      on ? 'ひねり=1 ▶ 静電気で「電子の橋」が開通！ でぐち=1' : 'ひねり=0 ▶ 橋がなく壁で遮断！ でぐち=0',
      this.stepIdx,
      2,
      on ? '#52e3b6' : '#ffd166'
    );
  }

  // 00-B: Pull-Up Resistor Safe Drain
  _drawPullup(ctx) {
    const drain = this.stepIdx % 2 === 1;

    // Battery +5V at left-top, resistor, junction, lamp right, drain switch bottom -> GND
    this._pill(ctx, 12, 12, 76, 20, '🔋 でんち 5V', true, '#ffd166');
    this._wire(ctx, [[88, 22], [116, 22]], true, '#ffd166');
    this._chip(ctx, 116, 10, 84, 24, 'ていこう', '細い道', '#7cd4f5', true);

    // Center junction (200, 22 -> 200, 52)
    this._wire(ctx, [[200, 22], [220, 22], [220, 48]], !drain, drain ? '#ffd166' : '#52e3b6');

    // Right branch to output lamp
    this._wire(ctx, [[220, 48], [268, 48]], !drain, '#52e3b6');
    this._pill(ctx, 268, 34, 62, 28, drain ? '0.0V (0)' : '5.0V (1)', !drain, '#52e3b6');

    // Bottom drain switch (the Stage 00-A MOSFET transistor!) to GND
    this._wire(ctx, [[220, 48], [220, 62]], drain, '#ffd166');
    this._chip(
      ctx,
      168,
      62,
      104,
      26,
      drain ? 'じゃぐちTR(開)' : 'じゃぐちTR(閉)',
      '00-Aの部品 (ぬけ)',
      '#ffbe6b',
      drain
    );
    this._wire(ctx, [[220, 88], [220, 99]], drain, '#ffd166');

    // Earth label
    ctx.fillStyle = drain ? '#ffd166' : '#8aa2b8';
    ctx.font = 'bold 9.5px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('⏚ 地面(0V)', 234, 96);

    // Left explanatory badge
    ctx.fillStyle = drain ? '#ffd166' : '#8fffdc';
    ctx.font = 'bold 9.5px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(drain ? '細い道のおかげで' : '下のじゃぐちTRが閉じ', 14, 56);
    ctx.fillText(drain ? 'ショートせず安全に0へ！' : '電源5Vから抵抗越しに 1！', 14, 70);

    this._caption(
      ctx,
      drain ? 'ぬけ=1 ▶ 00-AのじゃぐちTRが開き、安全に地面へ逃げて 0！' : 'ぬけ=0 ▶ 電源5Vから抵抗越しに引っ張り上げられ 出力=1！',
      this.stepIdx,
      2,
      drain ? '#ffd166' : '#52e3b6'
    );
  }

  // 00-C: Physical Series NAND (Battery -> SW A -> SW B -> PULL[built-in +5V/R/GND] -> OUT)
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

    this._pill(ctx, 6, 42, 42, 22, '🔋 1', true, '#ffd166');
    this._wire(ctx, [[48, 53], [64, 53]], true, '#ffd166');

    this._pill(ctx, 72, 10, 44, 18, `A=${a}`, a === 1, '#ffd166');
    this._wire(ctx, [[94, 28], [94, 40]], a === 1, '#ffd166');
    this._chip(ctx, 64, 40, 58, 26, 'じゃぐち①', a ? '開通' : '閉', '#ffbe6b', passA);

    this._wire(ctx, [[122, 53], [140, 53]], passA, '#ffd166');

    this._pill(ctx, 148, 10, 44, 18, `B=${b}`, b === 1, '#ffd166');
    this._wire(ctx, [[170, 28], [170, 40]], b === 1, '#ffd166');
    this._chip(ctx, 140, 40, 58, 26, 'じゃぐち②', b ? '開通' : '閉', '#ffbe6b', passB);

    // Built-in +5V -> Resistor top rail and GND bottom rail of PULL (はいすい)!
    this._pill(ctx, 206, 6, 76, 17, '🔋内蔵5V+抵抗', true, '#7cd4f5');
    this._wire(ctx, [[244, 23], [244, 37]], true, passB ? '#ffd166' : '#52e3b6');

    this._wire(ctx, [[198, 53], [214, 53]], passB, '#ff7b6b');
    this._chip(ctx, 214, 37, 60, 32, 'はいすい', passB ? 'TR開→0V' : '内蔵5V→1', '#7cd4f5', out === 1);

    this._wire(ctx, [[244, 69], [244, 83]], passB, '#ff7b6b');
    ctx.fillStyle = passB ? '#ff9c8f' : '#7b92a8';
    ctx.font = 'bold 9px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('⏚ 地面(0V)', 244, 94);

    this._wire(ctx, [[274, 53], [288, 53]], out === 1, '#52e3b6');
    this._pill(ctx, 288, 41, 46, 24, `OUT=${out}`, out === 1, '#52e3b6');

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

  // 01: NOT via Branched NAND
  _drawNotBranch(ctx) {
    const inp = this.stepIdx % 2;
    const out = inp ? 0 : 1;

    this._pill(ctx, 16, 40, 56, 24, `IN = ${inp}`, inp === 1, '#ffd166');
    // Split junction at x=106
    this._wire(ctx, [[72, 52], [106, 52]], inp === 1, '#ffd166');
    this._wire(ctx, [[106, 52], [106, 36], [142, 36]], inp === 1, '#ffd166');
    this._wire(ctx, [[106, 52], [106, 68], [142, 68]], inp === 1, '#ffd166');

    // Junction dot
    ctx.fillStyle = inp ? '#ffd166' : '#5a7086';
    ctx.beginPath();
    ctx.arc(106, 52, 3.8, 0, Math.PI * 2);
    ctx.fill();

    this._chip(ctx, 142, 26, 74, 52, 'NAND', `${inp} & ${inp} → ${out}`, '#ffb84d', out === 1);
    this._wire(ctx, [[216, 52], [262, 52]], out === 1, '#52e3b6');
    this._pill(ctx, 262, 40, 62, 24, `OUT = ${out}`, out === 1, '#52e3b6');

    this._caption(
      ctx,
      inp
        ? 'IN=1 ▶ 両方「1」が入る → NANDは 0 に反転！'
        : 'IN=0 ▶ 両方「0」が入る → NANDは 1 に反転！',
      this.stepIdx,
      2,
      out ? '#52e3b6' : '#ffd166'
    );
  }

  // 02: AND = NAND -> NOT
  _drawAndInvert(ctx) {
    const cases = [
      [0, 0],
      [0, 1],
      [1, 0],
      [1, 1],
    ];
    const [a, b] = cases[this.stepIdx % 4];
    const nandOut = a && b ? 0 : 1;
    const out = nandOut ? 0 : 1;

    this._pill(ctx, 12, 24, 48, 22, `A=${a}`, a === 1, '#ffd166');
    this._pill(ctx, 12, 58, 48, 22, `B=${b}`, b === 1, '#ffd166');
    this._wire(ctx, [[60, 35], [92, 35]], a === 1, '#ffd166');
    this._wire(ctx, [[60, 69], [92, 69]], b === 1, '#ffd166');

    this._chip(ctx, 92, 24, 62, 56, 'NAND', `出力:${nandOut}`, '#ffb84d', nandOut === 1);
    this._wire(ctx, [[154, 52], [190, 52]], nandOut === 1, '#ffb84d');
    this._chip(ctx, 190, 32, 58, 40, 'NOT', `反転:${out}`, '#52e3b6', out === 1);
    this._wire(ctx, [[248, 52], [276, 52]], out === 1, '#52e3b6');
    this._pill(ctx, 276, 40, 52, 24, `OUT=${out}`, out === 1, '#52e3b6');

    this._caption(
      ctx,
      out
        ? 'A=1, B=1 ▶ NAND(0)をNOTで反転 → OUT=1（開錠！）'
        : `A=${a}, B=${b} ▶ NAND(1)をNOTで反転 → OUT=0（施錠）`,
      this.stepIdx,
      4,
      out ? '#52e3b6' : '#ffd166'
    );
  }

  // 03: OR via De Morgan (NOT + NOT -> NAND)
  _drawOrDemorgan(ctx) {
    const cases = [
      [0, 0],
      [0, 1],
      [1, 0],
      [1, 1],
    ];
    const [a, b] = cases[this.stepIdx % 4];
    const na = a ? 0 : 1;
    const nb = b ? 0 : 1;
    const out = a || b ? 1 : 0;

    this._pill(ctx, 8, 18, 44, 22, `A=${a}`, a === 1, '#ffd166');
    this._pill(ctx, 8, 62, 44, 22, `B=${b}`, b === 1, '#ffd166');
    this._wire(ctx, [[52, 29], [76, 29]], a === 1, '#ffd166');
    this._wire(ctx, [[52, 73], [76, 73]], b === 1, '#ffd166');

    this._chip(ctx, 76, 15, 52, 28, 'NOT', `→${na}`, '#52e3b6', na === 1);
    this._chip(ctx, 76, 59, 52, 28, 'NOT', `→${nb}`, '#52e3b6', nb === 1);

    this._wire(ctx, [[128, 29], [150, 29], [150, 42], [174, 42]], na === 1, '#7cd4f5');
    this._wire(ctx, [[128, 73], [150, 73], [150, 62], [174, 62]], nb === 1, '#7cd4f5');

    this._chip(ctx, 174, 28, 66, 48, 'NAND', `${na}&${nb}→${out}`, '#ffb84d', out === 1);
    this._wire(ctx, [[240, 52], [274, 52]], out === 1, '#52e3b6');
    this._pill(ctx, 274, 40, 56, 24, `OUT=${out}`, out === 1, '#52e3b6');

    this._caption(
      ctx,
      out === 0
        ? 'A=0, B=0 ▶ 反転後は両方1 → NANDで唯一 OUT=0！'
        : `A=${a}, B=${b} ▶ 反転後は(${na},${nb}) → NANDで OUT=1！`,
      this.stepIdx,
      4,
      out ? '#52e3b6' : '#ff8a7a'
    );
  }

  // 04: XOR = OR & NAND -> AND
  _drawXorDiff(ctx) {
    const cases = [
      [0, 0],
      [0, 1],
      [1, 0],
      [1, 1],
    ];
    const [a, b] = cases[this.stepIdx % 4];
    const orV = a || b ? 1 : 0;
    const nandV = a && b ? 0 : 1;
    const out = a ^ b;

    this._pill(ctx, 8, 18, 42, 22, `A=${a}`, a === 1, '#ffd166');
    this._pill(ctx, 8, 62, 42, 22, `B=${b}`, b === 1, '#ffd166');

    this._wire(ctx, [[50, 29], [86, 22]], a === 1, '#ffd166');
    this._wire(ctx, [[50, 29], [86, 62]], a === 1, '#ffd166');
    this._wire(ctx, [[50, 73], [86, 34]], b === 1, '#ffd166');
    this._wire(ctx, [[50, 73], [86, 76]], b === 1, '#ffd166');

    this._chip(ctx, 86, 12, 66, 30, 'OR', `片方1?→${orV}`, '#52e3b6', orV === 1);
    this._chip(ctx, 86, 54, 66, 30, 'NAND', `両方禁止→${nandV}`, '#ffb84d', nandV === 1);

    this._wire(ctx, [[152, 27], [174, 27], [174, 42], [194, 42]], orV === 1, '#52e3b6');
    this._wire(ctx, [[152, 69], [174, 69], [174, 58], [194, 58]], nandV === 1, '#ffb84d');

    this._chip(ctx, 194, 28, 56, 44, 'AND', `→${out}`, '#52e3b6', out === 1);
    this._wire(ctx, [[250, 50], [276, 50]], out === 1, '#52e3b6');
    this._pill(ctx, 276, 38, 54, 24, `OUT=${out}`, out === 1, '#52e3b6');

    this._caption(
      ctx,
      out
        ? `A=${a}, B=${b}（ちがう）▶ OR=1 かつ NAND=1 → 点灯(1)！`
        : a && b
          ? 'A=1, B=1（同じ）▶ NANDが0で除外 → 消灯(0)！'
          : 'A=0, B=0（同じ）▶ ORが0 → 消灯(0)',
      this.stepIdx,
      4,
      out ? '#52e3b6' : '#ffd166'
    );
  }

  // 05: Half Adder (Binary 1+1 = 10)
  _drawHalfAdder(ctx) {
    const cases = [
      [0, 0],
      [0, 1],
      [1, 0],
      [1, 1],
    ];
    const [a, b] = cases[this.stepIdx % 4];
    const sum = a ^ b;
    const carry = a & b;

    this._pill(ctx, 10, 18, 46, 22, `A = ${a}`, a === 1, '#ffd166');
    this._pill(ctx, 10, 62, 46, 22, `B = ${b}`, b === 1, '#ffd166');

    this._wire(ctx, [[56, 29], [108, 24]], a === 1, '#ffd166');
    this._wire(ctx, [[56, 29], [108, 64]], a === 1, '#ffd166');
    this._wire(ctx, [[56, 73], [108, 36]], b === 1, '#ffd166');
    this._wire(ctx, [[56, 73], [108, 76]], b === 1, '#ffd166');

    this._chip(ctx, 108, 14, 68, 30, 'XOR', '1の位', '#5ce0a8', sum === 1);
    this._chip(ctx, 108, 56, 68, 30, 'AND', 'くり上がり', '#ffd166', carry === 1);

    this._wire(ctx, [[176, 29], [218, 29]], sum === 1, '#5ce0a8');
    this._wire(ctx, [[176, 71], [218, 71]], carry === 1, '#ffd166');

    this._pill(ctx, 218, 17, 110, 24, `SUM(1の位): ${sum}`, sum === 1, '#5ce0a8');
    this._pill(ctx, 218, 59, 110, 24, `CARRY(2の位): ${carry}`, carry === 1, '#ffd166');

    this._caption(
      ctx,
      `2進数：${a} + ${b} = ${carry}${sum}（10進数で「${a + b}」）`,
      this.stepIdx,
      4,
      carry ? '#ffd166' : '#5ce0a8'
    );
  }

  // 06: Full Adder (2 Half Adders + OR)
  _drawFullAdder(ctx) {
    const cases = [
      [0, 1, 0],
      [1, 1, 0],
      [0, 1, 1],
      [1, 1, 1],
    ];
    const [a, b, cin] = cases[this.stepIdx % 4];
    const s1 = a ^ b;
    const c1 = a & b;
    const sum = s1 ^ cin;
    const c2 = s1 & cin;
    const cout = c1 | c2;

    this._pill(ctx, 6, 12, 42, 18, `A=${a}`, a === 1, '#ffd166');
    this._pill(ctx, 6, 34, 42, 18, `B=${b}`, b === 1, '#ffd166');
    this._pill(ctx, 6, 66, 42, 18, `CIN=${cin}`, cin === 1, '#7cd4f5');

    this._wire(ctx, [[48, 21], [68, 21]], a === 1, '#ffd166');
    this._wire(ctx, [[48, 43], [68, 43]], b === 1, '#ffd166');
    this._chip(ctx, 68, 12, 62, 38, 'H_ADD①', `s=${s1} c=${c1}`, '#5ce0a8', s1 || c1);

    this._wire(ctx, [[130, 23], [154, 23]], s1 === 1, '#5ce0a8');
    this._wire(ctx, [[48, 75], [140, 75], [140, 42], [154, 42]], cin === 1, '#7cd4f5');
    this._chip(ctx, 154, 14, 62, 38, 'H_ADD②', `S=${sum} c=${c2}`, '#5ce0a8', sum || c2);

    this._wire(ctx, [[216, 25], [272, 25]], sum === 1, '#5ce0a8');
    this._pill(ctx, 272, 14, 60, 22, `SUM=${sum}`, sum === 1, '#5ce0a8');

    // Carries to OR
    this._wire(ctx, [[130, 42], [136, 42], [136, 84], [206, 84]], c1 === 1, '#ffd166');
    this._wire(ctx, [[216, 44], [224, 44], [224, 60], [198, 60], [198, 74], [206, 74]], c2 === 1, '#ffd166');
    this._chip(ctx, 206, 64, 48, 28, 'OR', `→${cout}`, '#ffd166', cout === 1);
    this._wire(ctx, [[254, 78], [272, 78]], cout === 1, '#ffd166');
    this._pill(ctx, 272, 67, 60, 22, `COUT=${cout}`, cout === 1, '#ffd166');

    this._caption(
      ctx,
      `${a} + ${b} + くり上がり${cin} = ${a + b + cin}（2進数 ${cout}${sum}）`,
      this.stepIdx,
      4,
      cout ? '#ffd166' : '#5ce0a8'
    );
  }

  // 07: 4-Bit Ripple-Carry Adder (5 + 3 = 8 Carry Domino!)
  _drawRipple4Bit(ctx) {
    // Animate carry wave across 4 stages computing 5 (0101) + 3 (0011) = 8 (1000)
    const phase = this.stepIdx % 4;
    const labels = ['FA0 (1の位)', 'FA1 (2の位)', 'FA2 (4の位)', 'FA3 (8の位)'];
    const aBits = [1, 0, 1, 0]; // 5
    const bBits = [1, 1, 0, 0]; // 3
    const sums = [0, 0, 0, 1];  // 8
    const carries = [1, 1, 1, 0];

    for (let i = 0; i < 4; i++) {
      const x = 14 + i * 80;
      const reached = i <= phase;
      const isActive = i === phase;
      this._chip(
        ctx,
        x,
        28,
        66,
        44,
        labels[i].split(' ')[0],
        `${aBits[i]}+${bBits[i]}→S=${reached ? sums[i] : '?'}`,
        isActive ? '#ffd166' : '#5ce0a8',
        reached && (isActive || sums[i] === 1)
      );

      // Bit weight label above
      ctx.fillStyle = '#9db5cb';
      ctx.font = 'bold 9px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(['1の位', '2の位', '4の位', '8の位'][i], x + 33, 18);

      // Output pill below
      this._pill(ctx, x + 12, 78, 42, 18, `S${i}=${reached ? sums[i] : '-'}`, reached && sums[i] === 1, '#5ce0a8');

      // Carry baton wire to next FA!
      if (i < 3) {
        const carryActive = i < phase && carries[i] === 1;
        this._wire(ctx, [[x + 66, 50], [x + 80, 50]], carryActive, '#ffd166');
      }
    }

    this._caption(
      ctx,
      phase === 3
        ? '例：5(0101) + 3(0011) = 8(1000)！ くり上がりが波紋リレー！'
        : `くり上がりバトンリレー中… ${['1の位', '2の位', '4の位'][phase]} → 次の位へ！`,
      this.stepIdx,
      4,
      '#5ce0a8'
    );
  }

  // 08: MUX Railroad Switch
  _drawMuxRail(ctx) {
    const sel = this.stepIdx % 2;
    const d0 = 1;
    const d1 = 1;

    this._pill(ctx, 14, 18, 72, 22, '主タンク D0', sel === 0, '#52e3b6');
    this._pill(ctx, 14, 62, 72, 22, '予備井戸 D1', sel === 1, '#6ec3ff');

    // Tracks to switch point (170, 51)
    this._wire(ctx, [[86, 29], [142, 29], [176, 51]], sel === 0, '#52e3b6');
    this._wire(ctx, [[86, 73], [142, 73], [176, 51]], sel === 1, '#6ec3ff');

    // Switch box
    this._chip(ctx, 144, 34, 64, 34, 'MUX', `SEL = ${sel}`, sel ? '#6ec3ff' : '#52e3b6', true);

    // Output line
    this._wire(ctx, [[208, 51], [254, 51]], true, sel ? '#6ec3ff' : '#52e3b6');
    this._pill(ctx, 254, 39, 74, 24, sel === 0 ? 'OUT = D0' : 'OUT = D1', true, sel ? '#6ec3ff' : '#52e3b6');

    // SEL control arrow
    this._wire(ctx, [[176, 86], [176, 68]], sel === 1, '#ffd166');
    this._pill(ctx, 134, 82, 84, 18, `切替 SEL = ${sel}`, sel === 1, '#ffd166');

    this._caption(
      ctx,
      sel === 0
        ? 'SEL=0 ▶ ポイントが上へ切替 → D0 だけが通る！'
        : 'SEL=1 ▶ ポイントが下へ切替 → D1 だけが通る！',
      this.stepIdx,
      2,
      sel ? '#6ec3ff' : '#52e3b6'
    );
  }

  // 10: 2->4 Decoder
  _drawDecoder(ctx) {
    const num = this.stepIdx % 4;
    const a0 = num & 1;
    const a1 = (num >> 1) & 1;

    this._pill(ctx, 12, 24, 54, 22, `A0 = ${a0}`, a0 === 1, '#ffd166');
    this._pill(ctx, 12, 58, 54, 22, `A1 = ${a1}`, a1 === 1, '#ffd166');
    this._wire(ctx, [[66, 35], [108, 35]], a0 === 1, '#ffd166');
    this._wire(ctx, [[66, 69], [108, 69]], a1 === 1, '#ffd166');

    this._chip(ctx, 108, 20, 76, 64, '番号解読', `A0=${a0}, A1=${a1}`, '#6ec3ff', true);

    for (let i = 0; i < 4; i++) {
      const y = 16 + i * 22;
      const active = i === num;
      this._wire(ctx, [[184, 26 + i * 16], [220, y + 8], [244, y + 8]], active, '#52e3b6');
      this._pill(ctx, 244, y - 1, 84, 18, `Y${i} (${i}号室) ${active ? '💧' : '·'}`, active, '#52e3b6');
    }

    this._caption(
      ctx,
      `A0=${a0}, A1=${a1} (${num}番) ▶ 水耕栽培室 Y${num} だけピンポイントON！`,
      this.stepIdx,
      4,
      '#6ec3ff'
    );
  }

  // 11: SR Latch Cross-Coupled Feedback Loop
  _drawSrLatch(ctx) {
    const phases = [
      { s: 1, r: 0, q: 1, qn: 0, msg: '① S=1（地震発生!）▶ 輪っかへ「1」を注入！' },
      { s: 0, r: 0, q: 1, qn: 0, msg: '② S=0, R=0（離した!）▶ 信号が回り続け Q=1 を記憶！' },
      { s: 0, r: 1, q: 0, qn: 1, msg: '③ R=1（解除ボタン）▶ 輪っかが反転し Q=0 へ！' },
      { s: 0, r: 0, q: 0, qn: 1, msg: '④ S=0, R=0（離した!）▶ 解除状態 Q=0 を保持！' },
    ];
    const p = phases[this.stepIdx % 4];

    this._pill(ctx, 8, 16, 48, 22, `S = ${p.s}`, p.s === 1, '#ff8a7a');
    this._pill(ctx, 8, 66, 48, 22, `R = ${p.r}`, p.r === 1, '#7cd4f5');
    this._wire(ctx, [[56, 27], [116, 27]], p.s === 1, '#ff8a7a');
    this._wire(ctx, [[56, 77], [116, 77]], p.r === 1, '#7cd4f5');

    // Cross-coupled feedback X wires!
    // Q (top right 192,27) -> bottom left (116,67)
    this._wire(ctx, [[192, 27], [218, 27], [218, 46], [96, 58], [96, 67], [116, 67]], p.q === 1, '#c89bff');
    // QN (bottom right 192,77) -> top left (116,37)
    this._wire(ctx, [[192, 77], [218, 77], [218, 58], [96, 46], [96, 37], [116, 37]], p.qn === 1, '#7cd4f5');

    this._chip(ctx, 116, 14, 76, 28, 'NAND①', `Q = ${p.q}`, '#c89bff', p.q === 1);
    this._chip(ctx, 116, 62, 76, 28, 'NAND②', `QN = ${p.qn}`, '#7cd4f5', p.qn === 1);

    this._wire(ctx, [[218, 27], [268, 27]], p.q === 1, '#c89bff');
    this._wire(ctx, [[218, 77], [268, 77]], p.qn === 1, '#7cd4f5');
    this._pill(ctx, 268, 16, 62, 22, `記憶Q=${p.q}`, p.q === 1, '#c89bff');
    this._pill(ctx, 268, 66, 62, 22, `QN=${p.qn}`, p.qn === 1, '#7cd4f5');

    this._caption(ctx, p.msg, this.stepIdx, 4, p.q ? '#c89bff' : '#7cd4f5');
  }

  // 13: D Flip-Flop Master-Slave Airlock
  _drawDffAirlock(ctx) {
    const phases = [
      { d: 1, clk: 0, m: 1, q: 0, msg: '① CLK=0 ▶ 前室が開いて D=1 が待機（後室は密閉）' },
      { d: 1, clk: 1, m: 1, q: 1, msg: '② CLK 0→1 鼓動! ▶ 前室が閉じ、後室が開き Q=1 確定！' },
      { d: 0, clk: 1, m: 1, q: 1, msg: '③ CLK=1のまま D=0 ▶ 前室が閉じてるので Q=1 のまま！' },
    ];
    const p = phases[this.stepIdx % 3];
    const frontOpen = p.clk === 0;
    const backOpen = p.clk === 1;

    this._pill(ctx, 8, 22, 46, 22, `D = ${p.d}`, p.d === 1, '#ffd166');
    this._pill(ctx, 8, 64, 56, 22, `CLK=${p.clk}`, p.clk === 1, '#c89bff');

    this._wire(ctx, [[54, 33], [86, 33]], p.d === 1 && frontOpen, '#ffd166');
    this._chip(
      ctx,
      86,
      16,
      84,
      40,
      '前室 D_LAT',
      frontOpen ? `🚪開 (中:${p.m})` : `🔒閉 (中:${p.m})`,
      frontOpen ? '#52e3b6' : '#7c8fa3',
      frontOpen
    );

    this._wire(ctx, [[170, 36], [196, 36]], p.m === 1 && backOpen, '#c89bff');
    this._chip(
      ctx,
      196,
      16,
      84,
      40,
      '後室 D_LAT',
      backOpen ? `🚪開 (Q:${p.q})` : `🔒閉 (Q:${p.q})`,
      backOpen ? '#c89bff' : '#7c8fa3',
      backOpen
    );

    this._wire(ctx, [[280, 36], [296, 36]], p.q === 1, '#c89bff');
    this._pill(ctx, 296, 24, 38, 24, `Q=${p.q}`, p.q === 1, '#c89bff');

    // Clock line underneath
    this._wire(ctx, [[64, 75], [128, 75], [128, 56]], frontOpen, '#52e3b6');
    this._wire(ctx, [[64, 75], [238, 75], [238, 56]], backOpen, '#c89bff');
    ctx.fillStyle = '#9db5cb';
    ctx.font = 'bold 8.5px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('NOT(CLK)', 128, 86);
    ctx.fillText('CLK', 238, 86);

    this._caption(ctx, p.msg, this.stepIdx, 3, backOpen ? '#c89bff' : '#52e3b6');
  }

  // 15: ALU 2's Complement Subtraction Magic
  _drawAluTwosComp(ctx) {
    const sub = this.stepIdx % 2 === 1;
    this._pill(ctx, 8, 16, 62, 20, 'A = 7', true, '#ffd166');
    this._pill(ctx, 8, 46, 62, 20, 'B = 2', true, '#7cd4f5');
    this._pill(ctx, 8, 76, 62, 20, `SUB = ${sub ? 1 : 0}`, sub, '#ff8a7a');

    this._wire(ctx, [[70, 26], [180, 26]], true, '#ffd166');
    this._wire(ctx, [[70, 56], [94, 56]], true, '#7cd4f5');
    this._wire(ctx, [[70, 86], [124, 86], [124, 72]], sub, '#ff8a7a');
    this._wire(ctx, [[124, 86], [218, 86], [218, 70]], sub, '#ff8a7a');

    this._chip(ctx, 94, 42, 64, 30, 'XOR×4', sub ? '反転! 13' : 'そのまま 2', '#ff8a7a', sub);
    this._wire(ctx, [[158, 56], [180, 56]], true, sub ? '#ff8a7a' : '#7cd4f5');

    this._chip(ctx, 180, 16, 76, 54, 'ADD_4B', sub ? 'CIN=+1' : 'CIN=0', '#5ce0a8', true);
    this._wire(ctx, [[256, 43], [278, 43]], true, '#5ce0a8');
    this._pill(ctx, 278, 30, 54, 26, sub ? 'Y = 5' : 'Y = 9', true, sub ? '#ff8a7a' : '#5ce0a8');

    this._caption(
      ctx,
      sub
        ? 'SUB=1 ▶ B全反転(13)＋1 で 7+13+1=21 → 下4桁=5（7−2！）'
        : 'SUB=0 ▶ そのまま足し算 7 + 2 = 9！',
      this.stepIdx,
      2,
      sub ? '#ff8a7a' : '#5ce0a8'
    );
  }

  // 16: Program Counter +1 & JMP Loop
  _drawPcLoop(ctx) {
    const phases = [
      { pc: 0, next: 1, jmp: 0, msg: '① CLK拍動 ▶ 今の番地 0 に +1 して次は「1」へ！' },
      { pc: 1, next: 2, jmp: 0, msg: '② CLK拍動 ▶ 自動で +1 して「2」へ進む！' },
      { pc: 2, next: 10, jmp: 1, msg: '③ JMP=1 ▶ MUXがジャンプ先 J=10 を選択してワープ！' },
      { pc: 10, next: 11, jmp: 0, msg: '④ CLK拍動 ▶ 飛び先 10 から再び +1 で「11」へ！' },
    ];
    const p = phases[this.stepIdx % 4];

    this._chip(ctx, 14, 24, 72, 42, 'REG_4B', `現在: ${p.pc}番地`, '#c89bff', true);
    this._wire(ctx, [[86, 45], [116, 45]], true, '#c89bff');
    this._chip(ctx, 116, 24, 72, 42, 'ADD_4B', `+1 → ${(p.pc + 1) & 15}`, '#5ce0a8', p.jmp === 0);
    this._wire(ctx, [[188, 45], [218, 45]], p.jmp === 0, '#5ce0a8');
    this._chip(ctx, 218, 24, 72, 42, 'MUX_4B', p.jmp ? 'JMP→10!' : '通常(+1)', '#ff8a7a', true);

    // Feedback return wire from MUX back to REG
    this._wire(ctx, [[290, 45], [318, 45], [318, 86], [50, 86], [50, 66]], true, p.jmp ? '#ff8a7a' : '#ffd166');
    this._pill(ctx, 218, 72, 72, 18, `JMP = ${p.jmp}`, p.jmp === 1, '#ff8a7a');

    this._caption(ctx, p.msg, this.stepIdx, 4, p.jmp ? '#ff8a7a' : '#5ce0a8');
  }

  // 17: ARK-4 CPU 3-Chip Brain Loop
  _drawArk4Cpu(ctx) {
    const phases = [
      { acc: 0, cmd: 'LDI 5', res: 5, set: 1, msg: '① LDI 5 (SET=1) ▶ 数値5をそのままレジスタへ代入！' },
      { acc: 5, cmd: 'ADD 3', res: 8, set: 0, msg: '② ADD 3 (OP=0) ▶ ALUが 5+3=8 を計算して書き戻す！' },
      { acc: 8, cmd: 'SUB 2', res: 6, set: 0, msg: '③ SUB 2 (OP=1) ▶ ALUが 8−2=6 を計算して書き戻す！' },
    ];
    const p = phases[this.stepIdx % 3];

    this._chip(ctx, 16, 22, 78, 44, 'REG_4B', `ACC = ${p.acc}`, '#c89bff', true);
    this._wire(ctx, [[94, 44], [128, 44]], p.set === 0, '#c89bff');
    this._chip(ctx, 128, 22, 78, 44, 'ALU_4B', p.set ? '待機' : `${p.cmd}→${p.res}`, '#ff8a7a', p.set === 0);
    this._wire(ctx, [[206, 44], [238, 44]], p.set === 0, '#ff8a7a');
    this._chip(ctx, 238, 22, 78, 44, 'MUX_4B', p.set ? `直接→${p.res}` : `計算→${p.res}`, '#ffbe76', true);

    // Loop back into REG_4B!
    this._wire(ctx, [[316, 44], [328, 44], [328, 84], [55, 84], [55, 66]], true, '#ffbe76');
    this._pill(ctx, 128, 74, 96, 18, `命令: ${p.cmd}`, true, '#ffd166');

    this._caption(ctx, p.msg, this.stepIdx, 3, '#ffbe76');
  }

  // SHORT CIRCUIT vs RESISTOR SAFE DRAIN
  _drawShortSpark(ctx) {
    const safe = this.stepIdx % 2 === 1;
    this._pill(ctx, 12, 36, 72, 24, '🔋 でんち 5V', true, '#ffd166');
    this._wire(ctx, [[84, 48], [116, 48]], true, safe ? '#ffd166' : '#ff5c5c');

    this._chip(
      ctx,
      116,
      30,
      96,
      36,
      safe ? 'ていこう（細道）' : 'ただの太い導線',
      safe ? '電流を制限✔' : 'ブレーキ無し!',
      safe ? '#7cd4f5' : '#ff5c5c',
      true
    );

    this._wire(ctx, [[212, 48], [254, 48]], true, safe ? '#7cd4f5' : '#ff5c5c');
    this._pill(ctx, 254, 36, 74, 24, '⏚ 地面 0V', true, safe ? '#52e3b6' : '#ff5c5c');

    if (!safe) {
      // Animated short-circuit sparks!
      const cx = 164;
      const cy = 48;
      ctx.save();
      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2 + this.time * 10;
        const r1 = 16;
        const r2 = 25 + Math.sin(this.time * 24 + i) * 5;
        ctx.strokeStyle = i % 2 === 0 ? '#ff5252' : '#ffd166';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(ang) * r1, cy + Math.sin(ang) * r1);
        ctx.lineTo(cx + Math.cos(ang) * r2, cy + Math.sin(ang) * r2);
        ctx.stroke();
      }
      ctx.restore();
    }

    this._caption(
      ctx,
      safe
        ? '⭕ 抵抗を挟む ▶ 電流が適度に絞られ、火花が出ず安全！'
        : '💥 電池と地面を直結 ▶ 大電流が暴走してショート焼損！',
      this.stepIdx,
      2,
      safe ? '#52e3b6' : '#ff6b6b'
    );
  }

  // 09: 4-BIT DATA BUS (MUX_4B)
  _drawDataBus4Bit(ctx) {
    const sel = this.stepIdx % 2;
    this._pill(ctx, 10, 14, 86, 24, 'バスA: 0101 (5)', sel === 0, '#52e3b6');
    this._pill(ctx, 10, 62, 86, 24, 'バスB: 1100 (12)', sel === 1, '#6ec3ff');

    // 4 parallel bus traces from A and B
    for (let i = 0; i < 4; i++) {
      const dy = (i - 1.5) * 4;
      this._wire(ctx, [[96, 26 + dy], [136, 36 + dy]], sel === 0, '#52e3b6');
      this._wire(ctx, [[96, 74 + dy], [136, 58 + dy]], sel === 1, '#6ec3ff');
    }

    this._chip(ctx, 136, 22, 82, 52, 'MUX_4B', `4本一括 SEL=${sel}`, sel ? '#6ec3ff' : '#52e3b6', true);

    for (let i = 0; i < 4; i++) {
      const dy = (i - 1.5) * 5;
      this._wire(ctx, [[218, 48 + dy], [250, 48 + dy]], true, sel ? '#6ec3ff' : '#52e3b6');
    }

    this._pill(
      ctx,
      250,
      34,
      80,
      28,
      sel === 0 ? 'Y = 0101 (5)' : 'Y = 1100 (12)',
      true,
      sel ? '#6ec3ff' : '#52e3b6'
    );

    this._caption(
      ctx,
      sel === 0
        ? 'SEL=0 ▶ 4本の束（バスA＝5）を丸ごと一斉転送！'
        : 'SEL=1 ▶ 4本の束（バスB＝12）へ丸ごと一斉切替！',
      this.stepIdx,
      2,
      sel ? '#6ec3ff' : '#52e3b6'
    );
  }

  // 12: D-LATCH 1-BIT MEMORY VAULT
  _drawDLatchVault(ctx) {
    const phases = [
      { d: 1, we: 1, q: 1, msg: '① WE=1（保存カギ開）▶ D=1 を金庫へ書き込み Q=1！' },
      { d: 0, we: 0, q: 1, msg: '② WE=0（ロック中！）▶ 外のDが0に変わっても Q=1 を死守！' },
      { d: 0, we: 1, q: 0, msg: '③ WE=1（保存カギ開）▶ 新しい D=0 で金庫を Q=0 に上書き！' },
    ];
    const p = phases[this.stepIdx % 3];

    this._pill(ctx, 10, 18, 54, 22, `D = ${p.d}`, p.d === 1, '#ffd166');
    this._pill(ctx, 10, 62, 62, 22, `WE = ${p.we}`, p.we === 1, '#52e3b6');

    this._wire(ctx, [[64, 29], [102, 29]], p.d === 1, '#ffd166');
    this._wire(ctx, [[72, 73], [102, 54]], p.we === 1, '#52e3b6');

    this._chip(
      ctx,
      102,
      18,
      72,
      46,
      'AND門番',
      p.we ? '🔓 通過OK' : '🔒 遮断中',
      p.we ? '#52e3b6' : '#7c8fa3',
      p.we === 1
    );

    this._wire(ctx, [[174, 41], [198, 41]], p.we === 1, '#52e3b6');
    this._chip(ctx, 198, 18, 72, 46, 'SR_LAT', `金庫の中:${p.q}`, '#c89bff', p.q === 1);
    this._wire(ctx, [[270, 41], [286, 41]], p.q === 1, '#c89bff');
    this._pill(ctx, 286, 29, 46, 24, `Q=${p.q}`, p.q === 1, '#c89bff');

    this._caption(ctx, p.msg, this.stepIdx, 3, p.we ? '#52e3b6' : '#c89bff');
  }

  // 14: 4-BIT REGISTER (MUX_4B + D_FF×4)
  _drawReg4Bit(ctx) {
    const phases = [
      { d: 9, load: 1, q: 9, msg: '① LOAD=1, CLK↑ ▶ 新しい4桁「9 (1001)」を作業机へ保存！' },
      { d: 3, load: 0, q: 9, msg: '② LOAD=0, CLK↑ ▶ 自分のQ=9を自分へ戻して「9」をキープ！' },
      { d: 14, load: 1, q: 14, msg: '③ LOAD=1, CLK↑ ▶ 新しい4桁「14 (1110)」へ書き換え！' },
    ];
    const p = phases[this.stepIdx % 3];

    this._pill(ctx, 8, 22, 56, 22, `入力D=${p.d}`, p.load === 1, '#ffd166');
    this._pill(ctx, 8, 56, 62, 22, `LOAD=${p.load}`, p.load === 1, '#52e3b6');

    this._wire(ctx, [[64, 33], [98, 33]], p.load === 1, '#ffd166');
    this._wire(ctx, [[70, 67], [132, 67], [132, 58]], p.load === 1, '#52e3b6');

    this._chip(ctx, 98, 18, 68, 40, 'MUX_4B', p.load ? '新規D選択' : '保持Q選択', '#6ec3ff', true);
    this._wire(ctx, [[166, 38], [192, 38]], true, '#6ec3ff');
    this._chip(ctx, 192, 18, 72, 40, 'D_FF×4', `記憶Q = ${p.q}`, '#c89bff', true);

    // Feedback wire from D_FF back to MUX_4B when holding!
    this._wire(ctx, [[264, 38], [282, 38]], true, '#c89bff');
    this._wire(ctx, [[272, 38], [272, 86], [84, 86], [84, 46], [98, 46]], p.load === 0, '#c89bff');
    this._pill(ctx, 282, 26, 50, 24, `Q=${p.q}`, true, '#c89bff');

    this._caption(ctx, p.msg, this.stepIdx, 3, p.load ? '#52e3b6' : '#c89bff');
  }

  // 18: 4-BIT ZERO FLAG DETECTOR (OR×3 + NOT)
  _drawZeroFlag4B(ctx) {
    const phases = [
      { bits: '0100', any: 1, z: 0, msg: '① 入力 0100 (4) ▶ ORが「1あり」を検知 → NOTで反転し Z=0' },
      { bits: '0001', any: 1, z: 0, msg: '② 入力 0001 (1) ▶ 1本でも 1 があれば OR=1 → NOTで Z=0' },
      { bits: '0000', any: 0, z: 1, msg: '③ 入力 0000 (0!) ▶ 全ビット0で OR=0 → NOTが反転し Z=1（ゼロ検知！）' },
    ];
    const p = phases[this.stepIdx % 3];

    this._pill(ctx, 8, 32, 74, 26, `A0..3=${p.bits}`, p.any === 1, '#ffd166');
    this._wire(ctx, [[82, 45], [108, 45]], p.any === 1, '#ffd166');

    this._chip(ctx, 108, 24, 68, 42, 'OR×3', p.any ? '1本以上ON' : 'すべて0', '#ffb84d', p.any === 1);
    this._wire(ctx, [[176, 45], [198, 45]], p.any === 1, '#ffb84d');

    this._chip(ctx, 198, 24, 58, 42, 'NOT', `反転→${p.z}`, '#56ccf2', p.z === 1);
    this._wire(ctx, [[256, 45], [276, 45]], p.z === 1, '#52e3b6');

    this._pill(ctx, 276, 31, 56, 28, `Z = ${p.z}`, p.z === 1, '#52e3b6');
    this._caption(ctx, p.msg, this.stepIdx, 3, p.z ? '#52e3b6' : '#56ccf2');
  }

  // 19: CONDITIONAL BRANCH PROGRAM COUNTER (ZERO_4B + NOT + AND + PC_4B -> JNZ!)
  _drawCondBranchPc(ctx) {
    const phases = [
      { v: 2, z: 0, nz: 1, br: 1, jmp: 1, pc: '→10番!', msg: '① V=2(非0), BR=1 ▶ Z=0 → NOT=1 → AND=1！ J=10番地へ飛ぶ(JNZ)！' },
      { v: 0, z: 1, nz: 0, br: 1, jmp: 0, pc: '1→2(+1)', msg: '② V=0(ゼロ!), BR=1 ▶ Z=1 → NOT=0 → JMP=0！ 飛ばず次へ通過！' },
      { v: 2, z: 0, nz: 1, br: 0, jmp: 0, pc: '2→3(+1)', msg: '③ V=2, BR=0(通常命令) ▶ BR=0 なので JMP=0 → 通常+1 進行！' },
    ];
    const p = phases[this.stepIdx % 3];

    this._pill(ctx, 6, 14, 48, 20, `V = ${p.v}`, p.v !== 0, '#56ccf2');
    this._pill(ctx, 6, 46, 48, 20, `BR=${p.br}`, p.br === 1, '#ffd166');
    this._pill(ctx, 6, 78, 48, 20, 'J = 10', p.jmp === 1, '#52e3b6');

    this._wire(ctx, [[54, 24], [62, 24]], p.v !== 0, '#56ccf2');
    this._chip(ctx, 62, 10, 52, 28, 'ZERO_4B', `Z=${p.z}`, '#56ccf2', p.z === 1);

    this._wire(ctx, [[114, 24], [122, 24]], p.z === 1, '#56ccf2');
    this._chip(ctx, 122, 10, 34, 28, 'NOT', `!Z=${p.nz}`, '#c89bff', p.nz === 1);

    this._wire(ctx, [[156, 24], [166, 32]], p.nz === 1, '#c89bff');
    this._wire(ctx, [[54, 56], [160, 56], [160, 46], [166, 46]], p.br === 1, '#ffd166');
    this._chip(ctx, 166, 22, 42, 34, 'AND', `JMP=${p.jmp}`, '#ffb84d', p.jmp === 1);

    this._wire(ctx, [[208, 39], [218, 39]], p.jmp === 1, '#52e3b6');
    this._wire(ctx, [[54, 88], [212, 88], [212, 64], [218, 64]], p.jmp === 1, '#52e3b6');
    this._chip(ctx, 218, 20, 54, 56, 'PC_4B', p.jmp ? 'JNZ飛躍!' : '通常+1', '#ff8a7a', true);

    this._wire(ctx, [[272, 48], [280, 48]], true, p.jmp ? '#52e3b6' : '#ff8a7a');
    this._pill(ctx, 280, 34, 54, 28, p.pc, p.jmp === 1, '#52e3b6');

    this._caption(ctx, p.msg, this.stepIdx, 3, p.jmp ? '#52e3b6' : '#56ccf2');
  }

  // 20: INSTRUCTION DECODER (DEC2_4 + NOT)
  _drawInstDecoder(ctx) {
    const phases = [
      { code: '00', asm: 'LDI (代入)', op: 0, set: 1, we: 1, br: 0, msg: '① 00 (LDI) ▶ Y0=1 → SET=1, WE=1（数値をそのままACCへ保存！）' },
      { code: '01', asm: 'ADD (加算)', op: 0, set: 0, we: 1, br: 0, msg: '② 01 (ADD) ▶ Y1=1 → OP=0, WE=1（足し算してACCへ保存！）' },
      { code: '10', asm: 'SUB (減算)', op: 1, set: 0, we: 1, br: 0, msg: '③ 10 (SUB) ▶ Y2=1 → OP=1, WE=1（引き算してACCへ保存！）' },
      { code: '11', asm: 'JNZ (≠0飛)', op: 0, set: 0, we: 0, br: 1, msg: '④ 11 (JNZ) ▶ Y3=1 → BR=1, WE=NOT(Y3)=0（値を守り≠0なら飛ぶ！）' },
    ];
    const p = phases[this.stepIdx % 4];

    this._pill(ctx, 8, 24, 72, 24, `機械語 ${p.code}`, true, '#ffd166');
    this._pill(ctx, 8, 56, 72, 22, p.asm, true, '#56ccf2');
    this._wire(ctx, [[80, 36], [104, 46]], true, '#ffd166');

    this._chip(ctx, 104, 18, 68, 62, 'DEC2_4', '+ NOT(Y3)', '#56ccf2', true);

    const outs = [
      { lbl: `OP=${p.op} (減算)`, on: p.op === 1, y: 12, c: '#ff8a7a' },
      { lbl: `SET=${p.set} (代入)`, on: p.set === 1, y: 34, c: '#ffd166' },
      { lbl: `WE=${p.we} (書込)`, on: p.we === 1, y: 56, c: '#52e3b6' },
      { lbl: `BR=${p.br} (分岐)`, on: p.br === 1, y: 78, c: '#c89bff' },
    ];
    outs.forEach((o, i) => {
      this._wire(ctx, [[172, 28 + i * 14], [222, o.y + 9]], o.on, o.c);
      this._pill(ctx, 222, o.y, 108, 18, o.lbl, o.on, o.c);
    });

    this._caption(ctx, p.msg, this.stepIdx, 4, '#56ccf2');
  }

  // 21: COMPLETE VON NEUMANN COMPUTER (INST_DEC + ARK4_CPU + COND_PC)
  _drawArk4VonNeumann(ctx) {
    const phases = [
      { inst: '00:LDI 3', acc: 3, z: 0, jmp: false, pc: '0→1', msg: '① LDI 3 ▶ INST_DECが翻訳 → ARK4_CPUが ACC=3 保存 → PC=1へ！' },
      { inst: '11:JNZ 8', acc: 3, z: 0, jmp: true,  pc: '1→8!', msg: '② JNZ 8 ▶ ACC≠0 (Z=0) かつ BR=1！ COND_PC が 8番地へ自動ジャンプ！' },
      { inst: '10:SUB 3', acc: 0, z: 1, jmp: false, pc: '8→9', msg: '③ SUB 3 ▶ 3−3=0 で ACC=0！ ZERO_4B が Z=1（ゼロ！）を検知！' },
      { inst: '11:JNZ 1', acc: 0, z: 1, jmp: false, pc: '9→10', msg: '④ JNZ 1 ▶ Z=1 なのでジャンプ不発！ 通常+1でループ脱出！' },
    ];
    const p = phases[this.stepIdx % 4];

    this._pill(ctx, 8, 34, 68, 24, p.inst, true, '#ffd166');
    this._wire(ctx, [[76, 46], [96, 46]], true, '#ffd166');

    this._chip(ctx, 96, 22, 62, 48, 'INST_DEC', '命令翻訳', '#56ccf2', true);
    this._wire(ctx, [[158, 34], [178, 30]], true, '#56ccf2');
    this._wire(ctx, [[158, 56], [178, 68]], p.inst.startsWith('11'), '#c89bff');

    this._chip(ctx, 178, 12, 72, 36, 'ARK4_CPU', `ACC = ${p.acc}`, '#ffbe76', true);
    this._chip(ctx, 178, 54, 72, 36, 'COND_PC', `Z=${p.z} / PC:${p.pc}`, '#6fcf97', p.jmp);

    // Feedback wire from ARK4_CPU.ACC to COND_PC.V
    this._wire(ctx, [[250, 30], [264, 30], [264, 72], [250, 72]], p.z === 0, '#52e3b6');

    this._wire(ctx, [[250, 26], [276, 26]], true, '#ffbe76');
    this._wire(ctx, [[250, 72], [276, 72]], true, '#6fcf97');
    this._pill(ctx, 276, 14, 56, 22, `ACC=${p.acc}`, true, '#ffbe76');
    this._pill(ctx, 276, 60, 56, 22, `PC:${p.pc}`, p.jmp, '#6fcf97');

    this._caption(ctx, p.msg, this.stepIdx, 4, p.jmp ? '#52e3b6' : '#6fcf97');
  }

  // 22: ASM_ENC (4-to-2 Command Key Encoder)
  _drawAsmEnc(ctx) {
    const phases = [
      { k: 0, name: 'LDI', i1: 0, i0: 0, msg: '① LDI 押下 ▶ I1=0, I0=0 (00) ＋ KEY=1 を物理生成！' },
      { k: 1, name: 'ADD', i1: 0, i0: 1, msg: '② ADD 押下 ▶ I0=ADD OR JNZ が光り 01 ＋ KEY=1 を生成！' },
      { k: 2, name: 'SUB', i1: 1, i0: 0, msg: '③ SUB 押下 ▶ I1=SUB OR JNZ が光り 10 ＋ KEY=1 を生成！' },
      { k: 3, name: 'JNZ', i1: 1, i0: 1, msg: '④ JNZ 押下 ▶ I1・I0 の両ORが光り 11 ＋ KEY=1 を生成！' },
    ];
    const p = phases[this.stepIdx % 4];
    const keys = ['LDI', 'ADD', 'SUB', 'JNZ'];
    keys.forEach((lbl, idx) => {
      const on = p.k === idx;
      this._pill(ctx, 10, 10 + idx * 21, 56, 17, lbl, on, '#ffd166');
      this._wire(ctx, [[66, 18 + idx * 21], [118, 18 + idx * 21]], on, '#ffd166');
    });

    this._chip(ctx, 118, 12, 96, 76, 'ASM_ENC', 'OR×4 (4→2符号化)', '#ffd166', true);

    this._wire(ctx, [[214, 26], [250, 26]], p.i1 === 1, '#56ccf2');
    this._wire(ctx, [[214, 50], [250, 50]], p.i0 === 1, '#56ccf2');
    this._wire(ctx, [[214, 74], [250, 74]], true, '#52e3b6');

    this._pill(ctx, 250, 16, 80, 20, `I1 = ${p.i1}`, p.i1 === 1, '#56ccf2');
    this._pill(ctx, 250, 40, 80, 20, `I0 = ${p.i0}`, p.i0 === 1, '#56ccf2');
    this._pill(ctx, 250, 64, 80, 20, 'KEY = 1', true, '#52e3b6');

    this._caption(ctx, p.msg, this.stepIdx, 4, '#ffd166');
  }

  // 23: ROM_4W (4-Address Hardwired Program ROM: DEC2_4 + OR matrix)
  _drawRom4W(ctx) {
    const phases = [
      { addr: 0, a: '00', cmd: 'LDI 5', bits: '00:0101', msg: '① PC=0番地 ▶ DEC2_4 の Y0 が点灯 → OR網から LDI 5 (00:0101)！' },
      { addr: 1, a: '01', cmd: 'ADD 3', bits: '01:0011', msg: '② PC=1番地 ▶ DEC2_4 の Y1 が点灯 → OR網から ADD 3 (01:0011)！' },
      { addr: 2, a: '10', cmd: 'SUB 4', bits: '10:0100', msg: '③ PC=2番地 ▶ DEC2_4 の Y2 が点灯 → OR網から SUB 4 (10:0100)！' },
      { addr: 3, a: '11', cmd: 'JNZ 8', bits: '11:1000', msg: '④ PC=3番地 ▶ DEC2_4 の Y3 が点灯 → OR網から JNZ 8 (11:1000)！' },
    ];
    const p = phases[this.stepIdx % 4];

    this._pill(ctx, 8, 34, 62, 28, `番地 ${p.addr}\n(${p.a})`, true, '#ffd166');
    this._wire(ctx, [[70, 48], [94, 48]], true, '#ffd166');
    this._chip(ctx, 94, 18, 66, 60, 'DEC2_4', `Y${p.addr}=1`, '#56ccf2', true);

    for (let i = 0; i < 4; i++) {
      const active = p.addr === i;
      const y = 26 + i * 14;
      this._wire(ctx, [[160, y], [188, y]], active, '#52e3b6');
    }

    this._chip(ctx, 188, 18, 66, 60, 'OR配線網', '6bit読出', '#52e3b6', true);
    this._wire(ctx, [[254, 48], [272, 48]], true, '#6fcf97');
    this._pill(ctx, 272, 28, 62, 40, `${p.cmd}\n${p.bits}`, true, '#6fcf97');

    this._caption(ctx, p.msg, this.stepIdx, 4, '#52e3b6');
  }

  // 24..26: ASSEMBLY PROGRAM FLOW ON ARK4_SYS (Pure 4-line JNZ loop!)
  _drawAsmProgramFlow(ctx) {
    const phases = [
      { row: 0, line: '0番: LDI 2', bits: '00:0010', acc: 2, z: 0, msg: '① 0番地 [LDI 2] ▶ 機械語 00:0010 → ACC に 2 をセット！' },
      { row: 1, line: '1番: SUB 1', bits: '10:0001', acc: 1, z: 0, msg: '② 1番地 [SUB 1] ▶ 機械語 10:0001 → ACC=1（まだ Z=0 非ゼロ！）' },
      { row: 2, line: '2番: JNZ 1', bits: '11:0001', acc: 1, z: 0, msg: '③ 2番地 [JNZ 1] ▶ Z=0 (非ゼロ) なので 1番地へ戻りループ反復！' },
      { row: 3, line: '3番: LDI 15', bits: '00:1111', acc: 0, z: 1, msg: '④ ACC=0 (Z=1) で JNZ不発・通過 ▶ 3番地 [LDI 15] で大ハッチ全開！' },
    ];
    const p = phases[this.stepIdx % 4];
    const rows = ['0: LDI 2', '1: SUB 1', '2: JNZ 1', '3: LDI 15'];

    rows.forEach((txt, i) => {
      const active = p.row === i;
      this._pill(ctx, 10, 12 + i * 21, 92, 18, `${active ? '▶ ' : '  '}${txt}`, active, '#6fcf97');
    });

    this._wire(ctx, [[102, 48], [134, 48]], true, '#ffd166');
    this._chip(ctx, 134, 20, 86, 56, 'ARK4_SYS', `機械語 ${p.bits}`, '#56ccf2', true);

    this._wire(ctx, [[220, 34], [248, 30]], true, '#ffbe76');
    this._wire(ctx, [[220, 62], [248, 66]], p.z === 1, '#52e3b6');
    this._pill(ctx, 248, 18, 82, 24, `ACC = ${p.acc}`, true, '#ffbe76');
    this._pill(ctx, 248, 54, 82, 24, `ZERO Z=${p.z}`, p.z === 1, '#52e3b6');

    this._caption(ctx, p.msg, this.stepIdx, 4, '#6fcf97');
  }

  // =========================================================================
  // CHAPTER 5: OS KERNEL CORE LIVE DIAGRAMS (STAGES 55–62)
  // =========================================================================

  // 55: BOOT_LOADER — Disk 0xF2 -> RAM 0x40..0x5F -> CALL 32 -> CRT
  _drawCh5BootLoader(ctx) {
    const phases = [
      { dptr: 1, loaded: 0, jumped: false, crt: '...', msg: '① LOAD R2,[0xF2] ▶ 先頭1バイトからプログラム長(14B)を取得！' },
      { dptr: 8, loaded: 4, jumped: false, crt: '...', msg: '② LOAD [0xF2] → STR [R1] ループ ▶ ディスク機械語をRAM 0x40〜へ連続転送！' },
      { dptr: 15, loaded: 7, jumped: false, crt: '...', msg: '③ R2=0 到達 ▶ 全14バイトが揮発RAM 0x40..0x4D へ完全展開！' },
      { dptr: 15, loaded: 7, jumped: true, crt: 'OS!', msg: '④ CALL 32 (0x40) ▶ 読み込んだOS本体へ飛び、CRTに "OS!" を点灯！' },
    ];
    const p = phases[this.stepIdx % 4];

    this._chip(ctx, 8, 16, 76, 62, 'DISK 0xF2', `DPTR=${p.dptr}/15`, '#ffd166', !p.jumped);
    this._wire(ctx, [[84, 47], [116, 47]], !p.jumped, '#ffd166');

    // Target RAM slots filling byte-by-byte
    ctx.save();
    ctx.fillStyle = '#0e1b27';
    this._roundRect(ctx, 116, 12, 118, 72, 6);
    ctx.fill();
    ctx.strokeStyle = p.jumped ? '#52e3b6' : '#56ccf2';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = '#9be8ff';
    ctx.font = 'bold 8.5px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('RAM 0x40..0x4D (PC 32~)', 175, 23);

    for (let i = 0; i < 7; i++) {
      const filled = i < p.loaded;
      const col = i % 4;
      const row = Math.floor(i / 4);
      const bx = 123 + col * 26;
      const by = 30 + row * 24;
      ctx.fillStyle = filled ? (p.jumped ? 'rgba(42,148,108,0.85)' : 'rgba(34,104,138,0.85)') : '#172330';
      this._roundRect(ctx, bx, by, 23, 19, 3);
      ctx.fill();
      ctx.strokeStyle = filled ? (p.jumped ? '#7effcf' : '#7ee8ff') : '#324558';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = filled ? '#ecfff8' : '#5c748a';
      ctx.font = 'bold 8px monospace';
      ctx.fillText(filled ? `I${i}` : '--', bx + 11.5, by + 10);
    }
    ctx.restore();

    this._wire(ctx, [[234, 47], [262, 47]], p.jumped, '#52e3b6');
    this._pill(ctx, 262, 22, 70, 50, p.jumped ? `CALL 32!\nCRT "${p.crt}"` : 'WAIT\n展開中', p.jumped, '#52e3b6');

    this._caption(ctx, p.msg, this.stepIdx, 4, p.jumped ? '#52e3b6' : '#ffd166');
  }

  // 55b: STACK_ABI — Nested CALL, Calling Convention (PUSH/POP R1) & Safe Buffer Survival
  _drawCh5StackAbi(ctx) {
    const phases = [
      {
        stage: 0,
        fnTitle: 'outer()',
        fnSub: 'PUSH R1 → CALL',
        fnAccent: '#ffd166',
        spSlot: 2,
        slots: [
          { addr: 'EF', val: 'retM', role: 'main戻', cls: 'normal' },
          { addr: 'EE', val: "'A'", role: 'R1退避', cls: 'save' },
          { addr: 'ED', val: 'retO', role: 'out戻', cls: 'sp' },
          { addr: 'EC', val: '--', role: '空き', cls: 'dim' },
        ],
        buf: ['--', '--'],
        bufOk: false,
        msg: '① outer: PUSH R1 で \'A\' を 0xEE へ退避し、CALL inner でネスト呼出！',
      },
      {
        stage: 1,
        fnTitle: 'inner()',
        fnSub: 'R1←\'B\' 破壊!',
        fnAccent: '#ff7b82',
        spSlot: 3,
        slots: [
          { addr: 'EF', val: 'retM', role: 'main戻', cls: 'normal' },
          { addr: 'EE', val: "'A'", role: '保護中', cls: 'save' },
          { addr: 'ED', val: 'retO', role: 'out戻', cls: 'normal' },
          { addr: 'EC', val: "'B'", role: '一時枠', cls: 'clobber' },
        ],
        buf: ['--', '--'],
        bufOk: false,
        msg: '② inner が R1 を \'B\' で上書き破壊！ だが 0xEE に元の \'A\' が生き残る！',
      },
      {
        stage: 2,
        fnTitle: 'outer()',
        fnSub: 'POP R1 → STR',
        fnAccent: '#52e3b6',
        spSlot: 0,
        slots: [
          { addr: 'EF', val: 'retM', role: 'main戻', cls: 'sp' },
          { addr: 'EE', val: "'A'", role: '復元済', cls: 'dim' },
          { addr: 'ED', val: 'retO', role: '解放済', cls: 'dim' },
          { addr: 'EC', val: "'B'", role: '解放済', cls: 'dim' },
        ],
        buf: ["'B'", "'A'"],
        bufOk: true,
        msg: '③ POP R1 で \'A\' を復元し、呼出元の安全バッファ [0x60..0x61] へ "BA" 保存！',
      },
      {
        stage: 3,
        fnTitle: 'clobber()',
        fnSub: '0xEE ← \'!\'',
        fnAccent: '#ff7b82',
        spSlot: 0,
        slots: [
          { addr: 'EF', val: 'retC', role: 'main戻', cls: 'normal' },
          { addr: 'EE', val: "'!'", role: '上書!!', cls: 'clobber' },
          { addr: 'ED', val: 'retO', role: '旧枠', cls: 'dim' },
          { addr: 'EC', val: "'B'", role: '旧枠', cls: 'dim' },
        ],
        buf: ["'B'", "'A'"],
        bufOk: true,
        msg: '④ 後続関数が旧スタック 0xEE を \'!\' で上書きしても安全領域 "BA" は無傷！',
      },
    ];
    const p = phases[this.stepIdx % 4];

    // Left: Active Function Box
    this._chip(ctx, 8, 22, 74, 52, p.fnTitle, p.fnSub, p.fnAccent, true);
    this._wire(ctx, [[82, 48], [104, 48]], true, p.fnAccent);

    // Center: Hardware Stack (0xEF down to 0xEC)
    ctx.save();
    ctx.fillStyle = '#0d1924';
    this._roundRect(ctx, 104, 8, 126, 86, 6);
    ctx.fill();
    ctx.strokeStyle = p.stage === 3 ? '#ff7b82' : '#ffd166';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.fillStyle = '#ffe39b';
    ctx.font = 'bold 8px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('↓STACK (0xEF→0xEC)', 167, 18);

    p.slots.forEach((s, i) => {
      const y = 24 + i * 16.5;
      const isSp = p.spSlot === i;
      ctx.fillStyle =
        s.cls === 'clobber'
          ? 'rgba(156, 34, 46, 0.85)'
          : s.cls === 'save'
            ? 'rgba(20, 108, 78, 0.82)'
            : s.cls === 'sp'
              ? 'rgba(130, 88, 18, 0.82)'
              : '#142230';
      this._roundRect(ctx, 110, y, 114, 14, 3);
      ctx.fill();
      ctx.strokeStyle =
        s.cls === 'clobber'
          ? '#ff7b82'
          : s.cls === 'save'
            ? '#52e3b6'
            : isSp
              ? '#ffd166'
              : '#304559';
      ctx.lineWidth = isSp || s.cls === 'clobber' ? 1.3 : 0.9;
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = isSp ? '#ffd166' : '#8fb3cf';
      ctx.font = 'bold 7.5px monospace';
      ctx.fillText(`${isSp ? '▶' : ' '}0x${s.addr}`, 113, y + 7.2);

      ctx.textAlign = 'center';
      ctx.fillStyle = s.cls === 'dim' ? '#6b8399' : '#ffffff';
      ctx.font = 'bold 8.5px monospace';
      ctx.fillText(s.val, 168, y + 7.2);

      ctx.textAlign = 'right';
      ctx.fillStyle = s.cls === 'clobber' ? '#ffb8bd' : s.cls === 'save' ? '#9cffdc' : '#85a6c2';
      ctx.font = 'bold 7.5px monospace';
      ctx.fillText(s.role, 221, y + 7.2);
    });
    ctx.restore();

    // Right: Safe Caller Buffer [0x60..0x61]
    this._wire(ctx, [[230, 48], [250, 48]], p.bufOk, '#52e3b6');
    ctx.save();
    ctx.fillStyle = p.bufOk ? 'rgba(12, 54, 42, 0.92)' : '#0f1b27';
    this._roundRect(ctx, 250, 14, 82, 70, 6);
    ctx.fill();
    ctx.strokeStyle = p.bufOk ? '#52e3b6' : '#3a536b';
    ctx.lineWidth = p.bufOk ? 1.8 : 1.2;
    if (p.bufOk) {
      ctx.shadowColor = '#52e3b6';
      ctx.shadowBlur = 7;
    }
    ctx.stroke();
    ctx.shadowBlur = 0;

    ctx.textAlign = 'center';
    ctx.fillStyle = p.bufOk ? '#9effdd' : '#89a8c4';
    ctx.font = 'bold 8px monospace';
    ctx.fillText('安全領域 [R2]', 291, 25);

    for (let i = 0; i < 2; i++) {
      const bx = 257 + i * 36;
      ctx.fillStyle = p.bufOk ? 'rgba(22, 118, 84, 0.88)' : '#172534';
      this._roundRect(ctx, bx, 33, 32, 26, 4);
      ctx.fill();
      ctx.strokeStyle = p.bufOk ? '#7effcf' : '#334b61';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = '#9ac0db';
      ctx.font = 'bold 7px monospace';
      ctx.fillText(`0x6${i}`, bx + 16, 41);
      ctx.fillStyle = p.bufOk ? '#ffffff' : '#658099';
      ctx.font = 'bold 10px monospace';
      ctx.fillText(p.buf[i], bx + 16, 52);
    }

    ctx.fillStyle = p.bufOk ? '#7effcf' : '#718da6';
    ctx.font = 'bold 8px monospace';
    ctx.fillText(p.bufOk ? '✔ CRT "BA"' : '待機中', 291, 73);
    ctx.restore();

    this._caption(ctx, p.msg, this.stepIdx, 4, p.stage === 3 ? '#52e3b6' : p.fnAccent);
  }

  // 55c: MALLOC_STRDUP — Static Source vs User-Space Heap (malloc / strdup / OOM / free + reuse)
  _drawCh5MallocStrdup(ctx) {
    const phases = [
      {
        stage: 0,
        c0Used: true,
        c0Txt: 'OK\\0',
        c1Used: false,
        c1Txt: '????',
        badge: 'p1 = 0x71',
        accent: '#52e3b6',
        msg: '① strdup(0x50) ▶ malloc が CHUNK 0 [0x70]=1 を確保し "OK\\0" を複製！',
      },
      {
        stage: 1,
        c0Used: true,
        c0Txt: 'MK\\0',
        c1Used: false,
        c1Txt: '????',
        badge: '*p1 ← \'M\'',
        accent: '#ffd166',
        msg: '② ヒープ複製側 *p1 だけ \'M\' に改変 ▶ 静的 "OK" は無傷、独立保持！',
      },
      {
        stage: 2,
        c0Used: true,
        c0Txt: 'MK\\0',
        c1Used: true,
        c1Txt: 'USED',
        badge: 'OOM → 0 (!)',
        accent: '#ff7b82',
        msg: '③ 2区画とも満杯で3回目の malloc ▶ 0 (OOM "!") を返して安全拒否！',
      },
      {
        stage: 3,
        c0Used: true,
        c0Txt: 'REUSE!',
        c1Used: true,
        c1Txt: 'USED',
        badge: 'free→p4==p1',
        accent: '#52e3b6',
        msg: '④ free(p1) で [0x70]←0 解放 ▶ 次の malloc が 0x71 を再利用 ("R")！',
      },
    ];
    const p = phases[this.stepIdx % 4];

    // Left: Static source string [0x50..0x52]
    ctx.save();
    ctx.fillStyle = '#0f1f2e';
    this._roundRect(ctx, 8, 16, 82, 64, 6);
    ctx.fill();
    ctx.strokeStyle = '#7ee8ff';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#9be8ff';
    ctx.font = 'bold 8px monospace';
    ctx.fillText('静的 0x50..52', 49, 28);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 13px monospace';
    ctx.fillText('"OK\\0"', 49, 49);
    ctx.fillStyle = '#7effcf';
    ctx.font = 'bold 8px monospace';
    ctx.fillText('常に無傷!', 49, 68);
    ctx.restore();

    // Wire from Static to Heap
    this._wire(ctx, [[90, 48], [116, 48]], p.stage === 0 || p.stage === 1, p.accent);

    // Center-Right: Heap Pool (Chunk 0 @ 0x70 & Chunk 1 @ 0x80)
    const drawChunk = (y, title, hdrHex, used, payload, highlight, isReuse) => {
      ctx.save();
      ctx.fillStyle = used ? 'rgba(20, 68, 56, 0.82)' : '#121d28';
      if (highlight && p.stage === 1) ctx.fillStyle = 'rgba(104, 70, 18, 0.85)';
      if (p.stage === 2 && !highlight) ctx.fillStyle = 'rgba(104, 66, 18, 0.82)';
      this._roundRect(ctx, 116, y, 134, 38, 6);
      ctx.fill();
      ctx.strokeStyle = highlight ? p.accent : used ? '#ffd166' : '#3a5066';
      ctx.lineWidth = highlight ? 1.8 : 1.2;
      if (highlight) {
        ctx.shadowColor = p.accent;
        ctx.shadowBlur = 7;
      }
      ctx.stroke();
      ctx.shadowBlur = 0;

      // Header byte badge
      ctx.fillStyle = used ? (isReuse ? '#1f8a65' : '#9c6318') : '#1c3b36';
      this._roundRect(ctx, 122, y + 6, 42, 26, 4);
      ctx.fill();
      ctx.strokeStyle = used ? (isReuse ? '#7effcf' : '#ffd166') : '#52e3b6';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.fillStyle = '#dceeff';
      ctx.font = 'bold 7.5px monospace';
      ctx.fillText(hdrHex, 143, y + 15);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 8.5px monospace';
      ctx.fillText(used ? (isReuse ? '0→1' : 'USED') : 'FREE', 143, y + 26);

      // Payload preview
      ctx.textAlign = 'left';
      ctx.fillStyle = '#9ec0da';
      ctx.font = 'bold 7.5px monospace';
      ctx.fillText(title, 170, y + 14);
      ctx.fillStyle = used ? '#ffffff' : '#657e96';
      ctx.font = 'bold 10.5px monospace';
      ctx.fillText(payload, 170, y + 28);
      ctx.restore();
    };

    drawChunk(10, 'CHUNK 0 (0x71~)', '0x70', p.c0Used, p.c0Txt, p.stage !== 2, p.stage === 3);
    drawChunk(54, 'CHUNK 1 (0x81~)', '0x80', p.c1Used, p.c1Txt, p.stage === 2, false);

    // Right: Result / OOM / Reuse pill
    this._wire(ctx, [[250, 48], [268, 48]], true, p.accent);
    this._pill(
      ctx,
      268,
      20,
      64,
      56,
      `${p.badge}\nCRT\n${p.stage === 0 ? '"OK"' : p.stage === 1 ? 'OK:MK' : p.stage === 2 ? 'OK:MK:!' : 'OK:MK:!R'}`,
      true,
      p.accent
    );

    this._caption(ctx, p.msg, this.stepIdx, 4, p.accent);
  }

  // 56: KALLOC_MAP — 4-Slot Physical Bitmap Allocator ([0x60..0x63])
  _drawCh5KallocMap(ctx) {
    const phases = [
      { slots: [1, 0, 1, 0], focus: 1, act: 'kalloc()', out: 'SLOT 1', msg: '① 初期ビットマップ [1,0,1,0] ▶ 先頭から空き(0)を走査し SLOT 1 を確保！' },
      { slots: [1, 1, 1, 0], focus: 3, act: 'kalloc()', out: 'SLOT 3', msg: '② 次の kalloc() ▶ 0..2 は使用中(1)、空き SLOT 3 を発見し 1 に更新！' },
      { slots: [0, 1, 1, 1], focus: 0, act: 'kfree(0)', out: '0→FREE', msg: '③ kfree(0) ▶ 終了プロセスの SLOT 0 へ 0 を書き戻し再利用可能に！' },
      { slots: [1, 1, 1, 1], focus: 0, act: 'kalloc()', out: 'SLOT 0!', msg: '④ 再確保 kalloc() ▶ 解放された SLOT 0 を即座に再利用 → CRT "130"！' },
    ];
    const p = phases[this.stepIdx % 4];

    this._pill(ctx, 8, 28, 74, 34, `${p.act}\n→ ${p.out}`, true, p.act.startsWith('kfree') ? '#56ccf2' : '#52e3b6');
    this._wire(ctx, [[82, 45], [104, 45]], true, p.act.startsWith('kfree') ? '#56ccf2' : '#ffd166');

    // 4 physical memory slot tiles
    for (let i = 0; i < 4; i++) {
      const used = p.slots[i] === 1;
      const isFocus = p.focus === i;
      const x = 104 + i * 57;
      ctx.save();
      ctx.fillStyle = used ? 'rgba(130, 82, 20, 0.85)' : 'rgba(16, 86, 62, 0.88)';
      this._roundRect(ctx, x, 14, 52, 64, 6);
      ctx.fill();
      ctx.strokeStyle = isFocus ? '#ffffff' : used ? '#ffd166' : '#52e3b6';
      ctx.lineWidth = isFocus ? 2.2 : 1.3;
      if (isFocus) {
        ctx.shadowColor = used ? '#ffd166' : '#52e3b6';
        ctx.shadowBlur = 9;
      }
      ctx.stroke();
      ctx.shadowBlur = 0;

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#d4e8f8';
      ctx.font = 'bold 8.5px monospace';
      ctx.fillText(`SLOT ${i}`, x + 26, 26);
      ctx.fillStyle = used ? '#ffe39b' : '#96ffda';
      ctx.font = 'bold 11px monospace';
      ctx.fillText(used ? 'USED' : 'FREE', x + 26, 46);
      ctx.fillStyle = '#99b8d0';
      ctx.font = 'bold 8px monospace';
      ctx.fillText(`0x6${i}=${p.slots[i]}`, x + 26, 65);
      ctx.restore();
    }

    this._caption(ctx, p.msg, this.stepIdx, 4, p.act.startsWith('kfree') ? '#56ccf2' : '#52e3b6');
  }

  // 57: HEAP_SBRK — Heap ↑ (BRK) vs ↓ Stack (SP) Collision Guard
  _drawCh5HeapSbrk(ctx) {
    const phases = [
      { brk: 46, sp: 62, req: 6, status: 'ok', msg: '① 初期空間(LIMIT=64): BRK=46, SP=62 (空き16B) ▶ sbrk(+6) を要求！' },
      { brk: 52, sp: 62, req: 0, status: 'ok', msg: '② 46+6=52 <= SP(62) ▶ 安全なので許可！ BRK=52へ拡張し "H" を書込！' },
      { brk: 52, sp: 62, req: 14, status: 'oom', msg: '③ sbrk(+14) 要求 ▶ 52+14=66 > SP(62)！ 衝突を検知し OOM拒否("!")！' },
      { brk: 52, sp: 64, req: 0, status: 'safe', msg: '④ スタック無傷 ▶ POP で退避値 "S" を復元 → CRT "H!S" 安全完了！' },
    ];
    const p = phases[this.stepIdx % 4];

    const barX = 14;
    const barY = 26;
    const barW = 312;
    const barH = 38;
    const toX = (v) => barX + Math.round((v / 64) * barW);

    ctx.save();
    // Base 64B sandbox frame
    ctx.fillStyle = '#0e1925';
    this._roundRect(ctx, barX, barY, barW, barH, 6);
    ctx.fill();
    ctx.strokeStyle = p.status === 'oom' ? '#ff6b72' : '#56ccf2';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Code region 0..46
    const codeEnd = toX(46);
    ctx.fillStyle = 'rgba(54, 88, 122, 0.72)';
    ctx.fillRect(barX + 1, barY + 1, codeEnd - barX - 1, barH - 2);
    ctx.fillStyle = '#cce4fa';
    ctx.font = 'bold 9px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('USER CODE (0..45)', (barX + codeEnd) / 2, barY + barH / 2);

    // Heap region 46..brk
    const brkX = toX(p.brk);
    if (brkX > codeEnd) {
      ctx.fillStyle = 'rgba(42, 168, 120, 0.85)';
      ctx.fillRect(codeEnd, barY + 1, brkX - codeEnd, barH - 2);
      ctx.fillStyle = '#ecfff8';
      ctx.font = 'bold 8.5px monospace';
      ctx.fillText('HEAP↑', (codeEnd + brkX) / 2, barY + barH / 2);
    }

    // Requested OOM overlay
    if (p.status === 'oom') {
      const reqEnd = Math.min(barX + barW - 1, toX(Math.min(64, p.brk + p.req)));
      ctx.fillStyle = 'rgba(220, 48, 64, 0.52)';
      ctx.fillRect(brkX, barY + 2, reqEnd - brkX, barH - 4);
      ctx.strokeStyle = '#ff7b82';
      ctx.setLineDash([3, 2]);
      ctx.strokeRect(brkX, barY + 2, reqEnd - brkX, barH - 4);
      ctx.setLineDash([]);
    }

    // Stack region sp..64
    const spX = toX(p.sp);
    if (spX < barX + barW) {
      ctx.fillStyle = 'rgba(186, 128, 32, 0.82)';
      ctx.fillRect(spX, barY + 1, barX + barW - spX - 1, barH - 2);
      ctx.fillStyle = '#fff5d1';
      ctx.font = 'bold 8px monospace';
      ctx.fillText('↓SP', (spX + barX + barW) / 2, barY + barH / 2);
    }

    // Top markers for BRK & SP
    ctx.fillStyle = '#52e3b6';
    ctx.font = 'bold 9px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`BRK=${p.brk}`, brkX, 16);
    ctx.fillStyle = '#ffd166';
    ctx.fillText(`SP=${p.sp}`, Math.min(barX + barW - 18, spX), 76);

    // Status pill
    ctx.restore();
    this._pill(
      ctx,
      14,
      70,
      152,
      20,
      p.status === 'oom' ? '🛡 OOM拒否 (BRK+14 > SP!)' : p.status === 'safe' ? '✔ スタック無傷 "H!S"' : `空き領域: ${p.sp - p.brk}B`,
      true,
      p.status === 'oom' ? '#ff6b72' : '#52e3b6'
    );

    this._caption(ctx, p.msg, this.stepIdx, 4, p.status === 'oom' ? '#ff7b82' : '#52e3b6');
  }

  // 58: SYSCALL_MUX — Multi-Syscall Dispatcher (1=WRITE, 2=READ, 3=EXIT)
  _drawCh5SyscallMux(ctx) {
    const phases = [
      { num: 2, active: 1, detail: 'KB 0xF1 → R1', msg: '① R0=2 (SYS_READ) ▶ キーボード 0xF1 から1文字取得し R1 で返却！' },
      { num: 1, active: 0, detail: 'R1 → CRT 0xF0', msg: '② R0=1 (SYS_WRITE) ▶ R1 の文字を緑色 CRT 0xF0 へ代行出力し IRET！' },
      { num: 3, active: 2, detail: 'K=1 安全HALT', msg: '③ R0=3 (SYS_EXIT) ▶ 入力終了(0)を検知 → カーネルが安全に HALT！' },
    ];
    const p = phases[this.stepIdx % 3];

    this._pill(ctx, 8, 28, 72, 34, `USER K=0\nSYSCALL\nR0 = ${p.num}`, true, '#c89bff');
    this._wire(ctx, [[80, 45], [108, 45]], true, '#c89bff');

    this._chip(ctx, 108, 16, 76, 58, '0x08 MUX', 'R0 分岐判定', '#7ee8ff', true);

    const routes = [
      { lbl: '1: WRITE → CRT', y: 10, c: '#52e3b6' },
      { lbl: '2: READ ← KB', y: 36, c: '#ffd166' },
      { lbl: '3: EXIT → HALT', y: 62, c: '#ff8a7a' },
    ];
    routes.forEach((r, i) => {
      const on = p.active === i;
      this._wire(ctx, [[184, 28 + i * 17], [216, r.y + 11]], on, r.c);
      this._pill(ctx, 216, r.y, 116, 22, r.lbl, on, r.c);
    });

    this._caption(ctx, p.msg, this.stepIdx, 3, routes[p.active].c);
  }

  // 59: PCB_CTX_SW — PCB Context Switch + vDSO (POP R0; RET) Trampoline
  _drawCh5PcbCtx(ctx) {
    const phases = [
      { stage: 0, msg: '① Proc 0 ("A") が YIELD ▶ save_ctx が R0..R3・SP・EPC を PCB 0 へ退避！' },
      { stage: 1, msg: '② restore_ctx が PCB 1 の BASE=0xA4 を MMU へ設定し [EPC, R0] を積む！' },
      { stage: 2, msg: '③ SYSCALL 0 → IRET ▶ vDSO (POP R0; RET) で Proc 1 へ無傷復帰！' },
      { stage: 3, msg: '④ 交互に切替完了 ▶ レジスタもスタックも一切壊さず CRT "A1B2"！' },
    ];
    const p = phases[this.stepIdx % 4];

    const p0On = p.stage === 0 || p.stage === 3;
    const p1On = p.stage >= 1;
    this._chip(ctx, 8, 12, 86, 34, 'PCB 0 (A→B)', 'BASE:0x80', '#7ee8ff', p0On);
    this._chip(ctx, 8, 52, 86, 34, 'PCB 1 (1→2)', 'BASE:0xA4', '#ffd166', p1On);

    this._wire(ctx, [[94, 29], [122, 46]], p.stage === 0, '#7ee8ff');
    this._wire(ctx, [[94, 69], [122, 52]], p.stage >= 1, '#ffd166');

    this._chip(ctx, 122, 16, 92, 64, 'CTX SWITCH', p.stage === 0 ? 'save_ctx' : 'MMU+SP切替', '#c89bff', true);

    this._wire(ctx, [[214, 48], [238, 48]], p.stage >= 2, '#52e3b6');
    this._pill(ctx, 238, 18, 94, 58, p.stage >= 2 ? 'vDSO復帰\nPOP R0\nRET → K=0' : '退避・準備\n[EPC, R0]\nPUSH完了', p.stage >= 2, '#52e3b6');

    this._caption(ctx, p.msg, this.stepIdx, 4, p.stage >= 2 ? '#52e3b6' : '#c89bff');
  }

  // 60: RR_SCHED — Preemptive Timer IRQ Round-Robin Scheduler
  _drawCh5RrSched(ctx) {
    const phases = [
      { pid: 0, irq: false, crt: 'W', msg: '① Proc 0 (気象W) 実行中 ▶ 自ら譲らない無限ループでもタイマーが減算！' },
      { pid: 0, irq: true, crt: 'W', msg: '② TMR_IRQ 発火(0x04)！ ▶ ハードウェアが強制割込 → save_ctx → sched_next！' },
      { pid: 1, irq: false, crt: 'WP', msg: '③ sched_next (240−cur) ▶ Proc 1 (電力P) へ強制切替！ 電力制御も動く！' },
      { pid: 1, irq: true, crt: 'WPWPPP', msg: '④ 一定拍ごとに W ↔ P を自動交代 ▶ 1つのCPUで並列稼働 "WPWPPP"！' },
    ];
    const p = phases[this.stepIdx % 4];

    this._chip(ctx, 8, 18, 74, 56, 'TMR_IRQ', p.irq ? '⚡ IRQ=1!' : 'CNT 減算中', '#52e3b6', p.irq);
    this._wire(ctx, [[82, 46], [108, 46]], p.irq, '#52e3b6');

    this._chip(ctx, 108, 16, 90, 60, 'sched_next', '240 − cur_pcb', '#7ee8ff', true);

    this._wire(ctx, [[198, 32], [228, 26]], p.pid === 0, '#7ee8ff');
    this._wire(ctx, [[198, 60], [228, 66]], p.pid === 1, '#ffd166');

    this._pill(ctx, 228, 12, 104, 28, `P0: 気象 "W"${p.pid === 0 ? ' ◀RUN' : ''}`, p.pid === 0, '#7ee8ff');
    this._pill(ctx, 228, 52, 104, 28, `P1: 電力 "P"${p.pid === 1 ? ' ◀RUN' : ''}`, p.pid === 1, '#ffd166');

    this._caption(ctx, p.msg, this.stepIdx, 4, p.irq ? '#52e3b6' : '#7ee8ff');
  }

  // 61: FAULT_ISOLATE — Faulty Process Isolation (Kill Rogue, Keep Survivor Alive!)
  _drawCh5FaultIsolate(ctx) {
    const phases = [
      { rogueDead: false, fault: true, crt: 'ARB', msg: '① 磁気嵐で暴走した P1 が CRT 0xF0 へ不正攻撃("X") ▶ MMU+PRIVが物理遮断！' },
      { rogueDead: true, fault: true, crt: 'ARB!', msg: '② 0x0C FAULT処理 ▶ P1 を DEAD(0) にして SLOT1 を kfree、警告 "!" 出力！' },
      { rogueDead: true, fault: false, crt: 'ARB!K', msg: '③ HALTせず sched_next へ復帰 ▶ 無事な生命維持 P0 が完走 → "ARB!K"！' },
    ];
    const p = phases[this.stepIdx % 3];

    this._chip(ctx, 8, 12, 92, 32, 'P0 生命維持', 'READY/RUN', '#52e3b6', !p.fault);
    this._chip(
      ctx,
      8,
      52,
      92,
      32,
      p.rogueDead ? 'P1 隔離済' : 'P1 暴走攻撃!',
      p.rogueDead ? 'DEAD / FREE' : 'STOR [0xF0] X',
      '#ff7b82',
      !p.rogueDead
    );

    this._wire(ctx, [[100, 68], [134, 54]], p.fault, '#ff7b82');
    this._wire(ctx, [[100, 28], [134, 38]], !p.fault, '#52e3b6');

    this._chip(ctx, 134, 16, 94, 62, '0x0C 隔離盾', p.rogueDead ? 'kill + kfree' : 'SAFE=0 遮断', p.fault ? '#ff7b82' : '#52e3b6', true);

    this._wire(ctx, [[228, 47], [252, 47]], true, p.fault ? '#ff7b82' : '#52e3b6');
    this._pill(ctx, 252, 22, 80, 48, `CRT出力\n"${p.crt}"`, true, p.fault ? '#ffd166' : '#52e3b6');

    this._caption(ctx, p.msg, this.stepIdx, 3, p.fault ? '#ff7b82' : '#52e3b6');
  }

  // 62: ARK_KERNEL_CORE — Integrated 4-Pillar ARK-OS Microkernel
  _drawCh5KernelCore(ctx) {
    const phases = [
      { pillar: 0, msg: '① 起動＋確保 ▶ kalloc で Slot0 を確保し DISK 0xF2 から防衛アプリを展開！' },
      { pillar: 1, msg: '② 割込並列 ▶ TMR_IRQ と SYSCALL が2プロセスを自動交代しながら実行！' },
      { pillar: 2, msg: '③ 異常隔離 ▶ 暴走タスクを 0x0C で即殺＆kfree、シェルターは止まらない！' },
      { pillar: 3, msg: '④ 統合完結 ▶ 4本柱のマイクロカーネルが 12,588 MOSFET 上で完全稼働！' },
    ];
    const p = phases[this.stepIdx % 4];

    const pillars = [
      { x: 8, y: 10, t: 'DISK起動', s: '0xF2→RAM', c: '#ffd166' },
      { x: 8, y: 54, t: 'kalloc/free', s: 'Slot管理', c: '#52e3b6' },
      { x: 244, y: 10, t: 'RRマルチ', s: 'IRQ+SYS', c: '#7ee8ff' },
      { x: 244, y: 54, t: '異常隔離', s: '0x0C防衛', c: '#ff7b82' },
    ];

    pillars.forEach((pl, i) => {
      const on = p.pillar === 3 || p.pillar === i;
      this._chip(ctx, pl.x, pl.y, 88, 34, pl.t, pl.s, pl.c, on);
      if (i < 2) {
        this._wire(ctx, [[96, pl.y + 17], [122, 47]], on, pl.c);
      } else {
        this._wire(ctx, [[218, 47], [244, pl.y + 17]], on, pl.c);
      }
    });

    this._chip(ctx, 122, 16, 96, 62, 'ARK-OS', 'KERNEL CORE', '#c89bff', true);
    this._caption(ctx, p.msg, this.stepIdx, 4, p.pillar === 3 ? '#52e3b6' : pillars[p.pillar].c);
  }

  // =========================================================================
  // CHAPTER 6 LIVE DIAGRAMS (UNIX ENVIRONMENT ARK-OS, STAGES 63–68)
  // =========================================================================

  // 63: FORK_CLONE — RAM_BANK (0xFA) Bank1 Copy + MMU Dual-PA Isolation (VA 37 -> 0x65 vs 0xA5)
  _drawCh6ForkClone(ctx) {
    const phases = [
      { stage: 0, bank: 1, msg: '① RAM_BANK[0xFA]←1 ▶ Bank1親砂場(0x40..6F)を子砂場(0x80..AF)へ48B複製！' },
      { stage: 1, bank: 0, msg: '② RAM_BANK←0 ▶ 同じSYSCALLから 親R0=1 / 子R0=0 の異なる返り値で復帰！' },
      { stage: 2, bank: 1, msg: '③ 子が仮想番地 VA 37 を \'X\' へ書換 ▶ MMU変換で子物理 B1[0xA5] だけ変化！' },
      { stage: 3, bank: 1, msg: '④ 親の同じ VA 37 は B1[0x65]=\'A\' のまま無傷！ ▶ CRT "XRK7:ARK7" 実証！' },
    ];
    const p = phases[this.stepIdx % 4];
    const copied = p.stage >= 1;
    const mutated = p.stage >= 2;

    this._chip(
      ctx,
      8,
      12,
      84,
      36,
      '親 0x40 (R0=1)',
      'VA37→0x65 \'A\'',
      '#7ee8ff',
      p.stage === 0 || p.stage === 3
    );
    this._chip(
      ctx,
      8,
      54,
      84,
      36,
      '子 0x80 (R0=0)',
      mutated ? 'VA37→0xA5 \'X\'!' : copied ? 'VA37→0xA5 \'A\'' : '未複製(空)',
      mutated ? '#ffd166' : '#52e3b6',
      p.stage >= 1
    );

    this._wire(ctx, [[92, 30], [120, 44]], p.stage === 0 || p.stage === 3, '#7ee8ff');
    this._wire(ctx, [[92, 72], [120, 56]], p.stage >= 1, mutated ? '#ffd166' : '#52e3b6');

    this._chip(
      ctx,
      120,
      16,
      92,
      64,
      'RAM_BANK',
      p.stage === 0 ? '0xFA=1 複製中' : p.stage === 1 ? '0xFA=0 PCB更新' : 'MMU 物理分離',
      p.bank ? '#52e3b6' : '#c89bff',
      true
    );

    this._wire(ctx, [[212, 48], [238, 48]], p.stage >= 2, '#52e3b6');
    this._pill(
      ctx,
      238,
      14,
      94,
      68,
      p.stage === 0
        ? 'Bank 1 Copy\n0x40 → 0x80\n48 Bytes'
        : p.stage === 1
          ? 'fork() 返り値\n親: R0 = 1\n子: R0 = 0'
          : p.stage === 2
            ? '子 VA37=\'X\'\nB1[0xA5]←\'X\'\n親0x65は無傷!'
            : '✔ 物理分離!\n子 "XRK7"\n親 ":ARK7"',
      p.stage >= 2,
      p.stage === 3 ? '#52e3b6' : '#ffd166'
    );

    this._caption(ctx, p.msg, this.stepIdx, 4, p.stage === 3 ? '#52e3b6' : p.stage === 2 ? '#ffd166' : '#7ee8ff');
  }

  // 64: WAIT_IO — Blocking read(), WAIT_IO Queue & Delayed Key Wakeup
  _drawCh6WaitIo(ctx) {
    const phases = [
      { aState: 'WAIT_IO', bRun: false, kb: '空', crt: '', msg: '① Aが SYS_READ ▶ KB[0xF1]が空なので A を WAIT_IO(2) へ眠らせる！' },
      { aState: 'WAIT_IO', bRun: true, kb: '空', crt: 'B1', msg: '② AはCPUを占有せず停止 ▶ その間に B が稼働して "B1" を先行出力！' },
      { aState: 'READY!', bRun: false, kb: '\'K\'着!', crt: 'B1', msg: '③ 遅延キー \'K\',\'!\' 到着 ＋ TMR_IRQ ▶ KB読込→PCB0.r1配達→AをREADY(1)起床！' },
      { aState: 'RUN→EXIT', bRun: true, kb: '即返却!', crt: 'B1A:K!2', msg: '④ 2文字目\'!\'は即IRET返却 ▶ A完走後にBが"2"を出力 → "B1A:K!2"！' },
    ];
    const p = phases[this.stepIdx % 4];
    const stIdx = this.stepIdx % 4;

    this._chip(
      ctx,
      8,
      12,
      92,
      34,
      'Proc A (0x40)',
      p.aState,
      stIdx <= 1 ? '#c89bff' : '#52e3b6',
      stIdx === 0 || stIdx >= 2
    );
    this._chip(
      ctx,
      8,
      54,
      92,
      34,
      'Proc B (0x80)',
      p.bRun ? '▶ RUN 演算中' : '待機 (READY)',
      '#7ee8ff',
      p.bRun
    );

    this._wire(ctx, [[100, 29], [128, 42]], stIdx !== 1, stIdx >= 2 ? '#52e3b6' : '#c89bff');
    this._wire(ctx, [[100, 71], [128, 56]], p.bRun, '#7ee8ff');

    this._chip(
      ctx,
      128,
      16,
      86,
      64,
      'KB 0xF1',
      stIdx >= 2 ? `キー ${p.kb}` : 'キュー空 (0)',
      stIdx >= 2 ? '#ffd166' : '#88abc8',
      stIdx >= 2
    );

    this._wire(ctx, [[214, 48], [238, 48]], stIdx >= 1, stIdx >= 2 ? '#52e3b6' : '#7ee8ff');
    this._pill(
      ctx,
      238,
      18,
      94,
      58,
      stIdx === 0
        ? 'PCB0.state=2\nWAIT_IO\nCPUを譲る!'
        : stIdx === 1
          ? 'A睡眠中にB稼働\nCRT: "B1"'
          : stIdx === 2
            ? '⚡IRQ起床!\nPCB0.r1←\'K\'\nstate←1'
            : '✔ 高速復帰!\nCRT:\n"B1A:K!2"',
      stIdx >= 2,
      stIdx === 3 ? '#52e3b6' : stIdx === 2 ? '#ffd166' : '#7ee8ff'
    );

    this._caption(ctx, p.msg, this.stepIdx, 4, stIdx === 3 ? '#52e3b6' : stIdx === 2 ? '#ffd166' : '#c89bff');
  }

  // 65: EXEC_WAIT — fork() -> Child exec() from Disk -> Parent wait() Wakeup
  _drawCh6ExecWait(ctx) {
    const phases = [
      { stage: 0, msg: '① 親が "P" 出力→fork→SYS_WAIT ▶ 親PCB0.state←3 (WAIT_CHILD) で待機！' },
      { stage: 1, msg: '② 子が SYS_EXEC(0x80) ▶ DISK[0x80] の別バイナリを Bank1[0x80] へ上書展開！' },
      { stage: 2, msg: '③ 子PCB1の EPC←0, SP←44 を初期化 ▶ 同一PIDのまま新プログラム "EX!" 実行！' },
      { stage: 3, msg: '④ 子が SYS_EXIT ▶ 待機親PCB0.state←1 起床回収！親が ">OK" → "PEX!>OK"！' },
    ];
    const p = phases[this.stepIdx % 4];

    this._chip(
      ctx,
      8,
      12,
      92,
      34,
      '親 PCB0 (0x40)',
      p.stage === 3 ? 'READY ">OK"' : 'WAIT_CHILD(3)',
      p.stage === 3 ? '#52e3b6' : '#c89bff',
      p.stage === 0 || p.stage === 3
    );
    this._chip(
      ctx,
      8,
      54,
      92,
      34,
      '子 PCB1 (0x80)',
      p.stage === 0 ? 'fork直後' : p.stage === 1 ? 'exec展開中' : p.stage === 2 ? 'EPC=0 SP=44' : 'EXITED(0)',
      '#ffd166',
      p.stage === 1 || p.stage === 2
    );

    this._wire(ctx, [[100, 71], [126, 56]], p.stage === 1 || p.stage === 2, '#ffd166');
    this._wire(ctx, [[100, 29], [126, 40]], p.stage === 0 || p.stage === 3, '#52e3b6');

    this._chip(
      ctx,
      126,
      16,
      90,
      64,
      p.stage === 1 ? 'DISK 0x80' : 'SYS_EXEC',
      p.stage === 1 ? '18B→Bank1' : p.stage === 2 ? '同一PID置換' : p.stage === 3 ? '親を起床!' : 'WAIT登録',
      p.stage === 3 ? '#52e3b6' : '#7ee8ff',
      true
    );

    this._wire(ctx, [[216, 48], [240, 48]], p.stage >= 2, '#52e3b6');
    this._pill(
      ctx,
      240,
      18,
      92,
      58,
      p.stage === 0
        ? '親が子待ち\nCRT: "P"'
        : p.stage === 1
          ? 'RAM_BANK=1\nDisk→0x80\n置換コピー!'
          : p.stage === 2
            ? '新アプリ稼働\nCRT: "PEX!"'
            : '✔ 親回収!\nCRT:\n"PEX!>OK"',
      p.stage >= 2,
      p.stage === 3 ? '#52e3b6' : '#ffd166'
    );

    this._caption(ctx, p.msg, this.stepIdx, 4, p.stage === 3 ? '#52e3b6' : '#ffd166');
  }

  // 66: FS_INODE — open() Dir -> Inode -> Data Block -> FD Table
  _drawCh6FsInode(ctx) {
    const phases = [
      { step: 0, msg: '① Dir [0x00] 検索 ▶ "log" を発見し inodeId=#1 を取得！（未登録なら255返却）' },
      { step: 1, msg: '② Inode表 [0x20+id×4] ▶ #1 から size=4 と blockAddr=0x40 を読込！' },
      { step: 2, msg: '③ FD表 [208..] 登録 ▶ used=1, block=0x40, size=4, offset=0 に初期化！' },
      { step: 3, msg: '④ Data Block [0x40] ▶ "LOG1" 読出完了 ＆ "bad" は255拒否 → "LOG1:E"！' },
    ];
    const p = phases[this.stepIdx % 4];

    const boxes = [
      { x: 6, w: 72, t: 'Dir 0x00', s: 'log → #1', c: '#ffd166' },
      { x: 92, w: 74, t: 'Inode 0x20', s: '4B @0x40', c: '#7ee8ff' },
      { x: 180, w: 72, t: 'FD 0 表', s: 'off←0登録', c: '#c89bff' },
      { x: 266, w: 68, t: 'Blk 0x40', s: '"LOG1"', c: '#52e3b6' },
    ];

    boxes.forEach((b, i) => {
      const on = p.step === i || p.step === 3;
      this._chip(ctx, b.x, 20, b.w, 54, b.t, b.s, b.c, on);
      if (i < boxes.length - 1) {
        this._wire(ctx, [[b.x + b.w, 47], [boxes[i + 1].x, 47]], p.step >= i + 1, boxes[i + 1].c);
      }
    });

    this._caption(ctx, p.msg, this.stepIdx, 4, boxes[p.step].c);
  }

  // 67: FS_RW_CLOSE — Sequential read/write/close + Cold Reboot Persistence
  _drawCh6FsRwClose(ctx) {
    const phases = [
      { stage: 0, msg: '① read(fd)連続実行 ▶ block+offset を読込み offset: 0→1→2 進行（"AB"）！' },
      { stage: 1, msg: '② close(fd) ▶ fd.used←0 で解放！直後の read() は 255 エラー("!")で拒否！' },
      { stage: 2, msg: '③ write(fd,"OK") ▶ 不揮発 DISK[0x50] へ直接書戻し＆offset進行（"AB!W"）！' },
      { stage: 3, msg: '④ 🔌 電源断(RAM全消去)→再起動 ▶ DISK[0x50] から "OK" が蘇る永続化実証！' },
    ];
    const p = phases[this.stepIdx % 4];

    this._chip(
      ctx,
      8,
      16,
      92,
      62,
      'FD 0 (RAM0)',
      p.stage === 0 ? 'off: 0→1→2' : p.stage === 1 ? 'used←0 閉鎖!' : p.stage === 2 ? 'tag書込中' : '電源断→全消去',
      p.stage === 1 ? '#ff7b82' : p.stage === 3 ? '#88abc8' : '#7ee8ff',
      p.stage !== 3
    );

    this._wire(ctx, [[100, 47], [130, 47]], p.stage === 0 || p.stage === 2, p.stage === 2 ? '#ffd166' : '#7ee8ff');

    this._chip(
      ctx,
      130,
      16,
      94,
      62,
      'DISK 不揮発',
      p.stage >= 2 ? '0x50: "OK"!' : '0x40: "ABXY"',
      p.stage >= 2 ? '#52e3b6' : '#ffd166',
      true
    );

    this._wire(ctx, [[224, 47], [248, 47]], p.stage >= 2, '#52e3b6');
    this._pill(
      ctx,
      248,
      16,
      84,
      62,
      p.stage === 0
        ? '連続read\n"A" → "B"'
        : p.stage === 1
          ? 'close後read\n→ 255 "!"'
          : p.stage === 2
            ? 'Pass 1完了\n"AB!W"'
            : '🔌 再起動!\nDisk復元:\n"OK" ✔',
      p.stage === 3 || p.stage === 2,
      p.stage === 3 ? '#52e3b6' : p.stage === 1 ? '#ff7b82' : '#ffd166'
    );

    this._caption(ctx, p.msg, this.stepIdx, 4, p.stage === 3 ? '#52e3b6' : p.stage === 1 ? '#ff7b82' : '#ffd166');
  }

  // 68: ARKSH_CAT — GRAND FINALE: Interactive UNIX Shell `arksh` Running `cat log`
  _drawCh6ArkshCat(ctx) {
    const phases = [
      { stage: 0, msg: '① arksh(PID 0)起動 ▶ "$ " 表示 → キーボードから "cat log\\n" を読込！' },
      { stage: 1, msg: '② fork()＋wait() ▶ 親arkshが待機(3)する間に 子(PID 1)が Disk[0x80] cat をexec！' },
      { stage: 2, msg: '③ cat(PID 1)実行 ▶ open("log")→read/write→"ARK7\\n"出力→close(1)→exit！' },
      { stage: 3, msg: '④ 親arksh起床 ▶ 次の "$ " を表示！ 全8系統UNIX完全統合 "$ ARK7\\n$ "！' },
    ];
    const p = phases[this.stepIdx % 4];

    this._chip(
      ctx,
      8,
      12,
      90,
      34,
      'PID 0: arksh',
      p.stage === 0 ? 'read "cat log"' : p.stage === 3 ? '起床→"$ "' : 'WAIT_CHILD(3)',
      '#52e3b6',
      p.stage === 0 || p.stage === 3
    );
    this._chip(
      ctx,
      8,
      54,
      90,
      34,
      'PID 1: cat',
      p.stage === 0 ? '待機(0)' : p.stage === 1 ? 'exec 0x80!' : p.stage === 2 ? 'open/read/cls' : 'EXITED(0)',
      '#ffd166',
      p.stage === 1 || p.stage === 2
    );

    this._wire(ctx, [[98, 29], [126, 40]], p.stage === 0 || p.stage === 3, '#52e3b6');
    this._wire(ctx, [[98, 71], [126, 56]], p.stage === 1 || p.stage === 2, '#ffd166');

    this._chip(
      ctx,
      126,
      16,
      90,
      64,
      'ARK-OS',
      '8系統SYSCALL',
      '#7ee8ff',
      true
    );

    this._wire(ctx, [[216, 48], [238, 48]], true, '#52e3b6');
    this._pill(
      ctx,
      238,
      14,
      94,
      68,
      p.stage === 0
        ? '$ cat log\n(KB 0xF1)'
        : p.stage === 1
          ? 'fork → wait\nexec cat\n(Disk 0x80)'
          : p.stage === 2
            ? '$ ARK7\nFD1→CRT\nclose+exit'
            : '$ ARK7\n$ ▌\n🏆 UNIX完成!',
      p.stage >= 2,
      '#52e3b6'
    );

    this._caption(ctx, p.msg, this.stepIdx, 4, p.stage === 3 ? '#52e3b6' : p.stage === 1 ? '#ffd166' : '#7ee8ff');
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
      player._onClick = (e) => {
        e.stopPropagation();
        player.stepIdx++;
        player.stepTimer = 0;
        sound.playSwitch(true);
        player._render();
      };
      canvas.addEventListener('click', player._onClick);
      player._render();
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
          p.time += dt;
          p.stepTimer += dt;
          if (p.stepTimer >= STEP_PERIOD_SEC) {
            p.stepTimer = 0;
            p.stepIdx++;
          }
          p._render();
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
      p.canvas = null;
      p.ctx = null;
    }
    this.items = [];
  }
}
