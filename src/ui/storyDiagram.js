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

import { sound } from '../audio/sound.js?v=59';

const W = 340;
const H = 126;
const HIRES_W = 360;
const HIRES_H = 168;
const STEP_PERIOD_SEC = 4.2;

// All 70+ diagrams now render natively on the spacious 360×168 motion canvas!
function isHiResDiagram() {
  return true;
}

function easeOutCubic(t) {
  const c = Math.max(0, Math.min(1, t));
  return 1 - (1 - c) ** 3;
}

function easeInOutQuad(t) {
  const c = Math.max(0, Math.min(1, t));
  return c < 0.5 ? 2 * c * c : 1 - (-2 * c + 2) ** 2 / 2;
}

function prefersReducedMotion() {
  try {
    return Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  } catch {
    return false;
  }
}

const SD_PLAY_SVG =
  '<svg class="sg-ico xs" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><polygon points="6 4 20 12 6 20 6 4"/></svg>';
const SD_PAUSE_SVG =
  '<svg class="sg-ico xs" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/></svg>';

function buildDiagramDeckDom(player, canvasEl) {
  const wrap = canvasEl.parentElement;
  if (!wrap) return null;
  wrap.classList.add('sd-upgraded');
  if (isHiResDiagram(player.kind)) {
    wrap.classList.add('sd-hires');
  }

  // Remove any previously attached deck on the same wrap (safety on re-mount)
  wrap.querySelector('.sd-deck')?.remove();

  const deck = document.createElement('div');
  deck.className = 'sd-deck';
  deck.innerHTML = `
    <div class="sd-progress-track" aria-hidden="true"><div class="sd-progress-fill"></div></div>
    <div class="sd-caption-row">
      <span class="sd-step-badge">1/1</span>
      <p class="sd-caption-text"></p>
    </div>
    <div class="sd-controls">
      <button type="button" class="sd-btn" data-sd-act="prev" aria-label="前のステップ">‹ 前</button>
      <div class="sd-dots" aria-hidden="true"></div>
      <button type="button" class="sd-btn sd-mode-btn" data-sd-act="auto" aria-label="ページ自動送り切替">→ 自動</button>
      <button type="button" class="sd-btn sd-play-btn" data-sd-act="toggle" aria-label="アニメーション一時停止">${SD_PAUSE_SVG}</button>
      <button type="button" class="sd-btn" data-sd-act="next" aria-label="次のステップ">次 ›</button>
    </div>
  `;
  wrap.appendChild(deck);

  const onDeckClick = (e) => {
    const btn = e.target.closest('[data-sd-act]');
    if (!btn) return;
    e.stopPropagation();
    e.preventDefault();
    const act = btn.dataset.sdAct;
    if (act === 'prev') {
      player.stepBy(-1, { lockPage: true });
    } else if (act === 'next') {
      player.stepBy(1, { lockPage: true });
    } else if (act === 'auto') {
      player.toggleAutoAdvance();
    } else if (act === 'toggle') {
      player.togglePlay();
    }
  };
  deck.addEventListener('click', onDeckClick);

  return {
    wrap,
    deck,
    fillEl: deck.querySelector('.sd-progress-fill'),
    badgeEl: deck.querySelector('.sd-step-badge'),
    textEl: deck.querySelector('.sd-caption-text'),
    dotsEl: deck.querySelector('.sd-dots'),
    autoBtn: deck.querySelector('[data-sd-act="auto"]'),
    toggleBtn: deck.querySelector('[data-sd-act="toggle"]'),
    onDeckClick,
    lastKey: '',
    lastDotsTotal: -1,
    lastPaused: null,
    lastAuto: null,
  };
}

function destroyDiagramDeckDom(deckRef) {
  if (!deckRef) return;
  deckRef.deck?.removeEventListener('click', deckRef.onDeckClick);
  deckRef.deck?.remove();
  deckRef.wrap?.classList.remove('sd-upgraded', 'sd-hires');
}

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
    this.totalSteps = 1;
    this.stepTimer = 0;
    this.paused = false;
    this.autoAdvance = true;
    this._deck = null;
    this._captionMeta = null;
    this._raf = null;
    this._lastTs = 0;
    this._onClick = null;
  }

  _phaseT(idleFallback = 0.65) {
    if (this.paused && this.stepTimer <= 0.001) return idleFallback;
    return Math.min(1, this.stepTimer / STEP_PERIOD_SEC);
  }

  _advanceTick(dt) {
    if (this.paused) return;
    this.time += dt;
    this.stepTimer += dt;
    if (this.stepTimer >= STEP_PERIOD_SEC) {
      this.stepTimer = 0;
      if (this.autoAdvance) {
        this.stepIdx++;
      }
    }
  }

  stepBy(delta, { lockPage = false } = {}) {
    const total = Math.max(1, this.totalSteps || 1);
    this.stepIdx = ((this.stepIdx + delta) % total + total) % total;
    this.stepTimer = 0;
    if (lockPage) this.autoAdvance = false;
    sound.playSwitch(delta >= 0);
    this._render();
    this._syncDeckProgress();
  }

  toggleAutoAdvance() {
    this.autoAdvance = !this.autoAdvance;
    if (this.autoAdvance) {
      this.paused = false;
    }
    sound.playSwitch(this.autoAdvance);
    this._syncDeckProgress();
  }

  togglePlay() {
    this.paused = !this.paused;
    sound.playSwitch(!this.paused);
    this._syncDeckProgress();
  }

  _syncDeckProgress() {
    const d = this._deck;
    if (!d) return;
    if (d.lastPaused !== this.paused) {
      d.lastPaused = this.paused;
      d.toggleBtn.innerHTML = this.paused ? SD_PLAY_SVG : SD_PAUSE_SVG;
      const label = this.paused
        ? this.autoAdvance
          ? '自動再生を再開'
          : 'このページのアニメを再生'
        : 'アニメーション一時停止';
      d.toggleBtn.setAttribute('aria-label', label);
      d.toggleBtn.setAttribute('title', label);
      d.toggleBtn.setAttribute('aria-pressed', String(!this.paused));
      d.toggleBtn.classList.toggle('is-paused', this.paused);
    }
    if (d.lastAuto !== this.autoAdvance && d.autoBtn) {
      d.lastAuto = this.autoAdvance;
      d.autoBtn.textContent = this.autoAdvance ? '→ 自動' : '↻ 固定';
      const modeLabel = this.autoAdvance
        ? 'ページ自動送り中（タップでこのページに固定）'
        : 'このページに固定中（タップでページ自動送り再開）';
      d.autoBtn.setAttribute('aria-label', modeLabel);
      d.autoBtn.setAttribute('title', modeLabel);
      d.autoBtn.setAttribute('aria-pressed', String(this.autoAdvance));
      d.autoBtn.classList.toggle('is-auto', this.autoAdvance);
      d.autoBtn.classList.toggle('is-loop', !this.autoAdvance);
      d.fillEl.classList.toggle('is-loop', !this.autoAdvance);
      // Refresh play button tooltip so it matches current autoAdvance mode
      const playLabel = this.paused
        ? this.autoAdvance
          ? '自動再生を再開'
          : 'このページのアニメを再生'
        : 'アニメーション一時停止';
      d.toggleBtn.setAttribute('aria-label', playLabel);
      d.toggleBtn.setAttribute('title', playLabel);
    }
    const pct = Math.min(100, (this.stepTimer / STEP_PERIOD_SEC) * 100);
    d.fillEl.style.width = `${pct.toFixed(1)}%`;
  }

  _syncDeckCaption() {
    const d = this._deck;
    const meta = this._captionMeta;
    if (!d || !meta) return;
    const cur = ((meta.stepIdx % meta.totalSteps) + meta.totalSteps) % meta.totalSteps;
    const key = `${cur}|${meta.totalSteps}|${meta.accent}|${meta.text}`;
    if (d.lastKey === key) return;
    d.lastKey = key;

    d.badgeEl.textContent = `${cur + 1} / ${meta.totalSteps}`;
    d.badgeEl.style.color = meta.accent;
    d.badgeEl.style.borderColor = meta.accent;
    d.fillEl.style.background = meta.accent;
    d.textEl.textContent = meta.text;

    if (d.lastDotsTotal !== meta.totalSteps) {
      d.lastDotsTotal = meta.totalSteps;
      d.dotsEl.innerHTML = Array.from({ length: meta.totalSteps })
        .map((_, i) => `<button type="button" class="sd-dot" data-sd-dot="${i}" aria-label="ステップ${i + 1}"></button>`)
        .join('');
      d.dotsEl.querySelectorAll('[data-sd-dot]').forEach((dotBtn) => {
        dotBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          const idx = Number(dotBtn.dataset.sdDot);
          if (Number.isNaN(idx)) return;
          this.stepIdx = idx;
          this.stepTimer = 0;
          this.autoAdvance = false;
          sound.playSwitch(true);
          this._render();
          this._syncDeckProgress();
        });
      });
    }
    d.dotsEl.querySelectorAll('.sd-dot').forEach((el, i) => {
      const on = i === cur;
      el.classList.toggle('active', on);
      el.style.background = on ? meta.accent : '';
    });
  }

  mount(canvasEl, kind) {
    this.unmount();
    if (!canvasEl || !kind) return;
    this.canvas = canvasEl;
    this.ctx = canvasEl.getContext('2d');
    this.kind = kind;
    this.time = 0;
    this.stepIdx = 0;
    this.totalSteps = 1;
    this.stepTimer = 0;
    const reduced = prefersReducedMotion();
    this.paused = reduced;
    this.autoAdvance = !reduced;
    this._captionMeta = null;
    this._deck = buildDiagramDeckDom(this, canvasEl);

    this._onClick = (e) => {
      e.stopPropagation();
      e.preventDefault();
      this.stepBy(1, { lockPage: true });
    };
    this.canvas.addEventListener('click', this._onClick);

    this._render();
    this._syncDeckProgress();

    this._lastTs = performance.now();
    const tick = (now) => {
      const dt = Math.min(0.05, Math.max(0, (now - this._lastTs) / 1000));
      this._lastTs = now;
      this._advanceTick(dt);
      this._render();
      this._syncDeckProgress();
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
    destroyDiagramDeckDom(this._deck);
    this._deck = null;
    this._captionMeta = null;
    this.canvas = null;
    this.ctx = null;
    this.kind = null;
    this._onClick = null;
  }

  _render() {
    if (!this.canvas || !this.ctx) return;
    const isHiRes = isHiResDiagram(this.kind);
    const vW = isHiRes ? HIRES_W : W;
    const vH = isHiRes ? HIRES_H : H;

    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cw = Math.max(1, Math.round((rect.width || vW) * dpr));
    const ch = Math.max(1, Math.round((rect.height || vH) * dpr));
    if (this.canvas.width !== cw || this.canvas.height !== ch) {
      this.canvas.width = cw;
      this.canvas.height = ch;
    }

    const ctx = this.ctx;
    ctx.save();

    // Fill entire dark blueprint chamber first (prevents letterbox seam)
    ctx.fillStyle = '#080f17';
    ctx.fillRect(0, 0, cw, ch);

    // Uniform contain-scaling so diagrams NEVER stretch horizontally on landscape/desktop!
    const scale = Math.min(cw / vW, ch / vH);
    const offsetX = (cw - vW * scale) / 2;
    const offsetY = (ch - vH * scale) / 2;
    ctx.translate(offsetX, offsetY);
    ctx.scale(scale, scale);

    // Subtle schematic grid dots
    ctx.fillStyle = 'rgba(130, 175, 215, 0.08)';
    for (let gx = 16; gx < vW; gx += 20) {
      for (let gy = 14; gy < vH - 4; gy += 18) {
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
      case 'goal_key_ascii':
      case 'key_ascii':
        this._drawSubKeyAscii(ctx);
        break;
      case 'goal_font_rom':
      case 'font_rom':
        this._drawSubFontRom(ctx);
        break;
      case 'goal_crt_core':
      case 'crt_core':
        this._drawSubCrtCore(ctx);
        break;
      case 'ch7_lex_token':
        this._drawCh7LexToken(ctx);
        break;
      case 'ch7_asm_self':
        this._drawCh7AsmSelf(ctx);
        break;
      case 'ch7_expr_calc':
        this._drawCh7ExprCalc(ctx);
        break;
      case 'ch7_mini_c_var':
        this._drawCh7MiniCVar(ctx);
        break;
      case 'ch7_mini_c_loop':
        this._drawCh7MiniCLoop(ctx);
        break;
      case 'ch7_ark_cc_ls':
        this._drawCh7ArkCcLs(ctx);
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
    const subLines = sub ? String(sub).split('\n') : [];
    const totalLines = 1 + subLines.length;
    ctx.fillStyle = active ? '#ffffff' : '#dce8f5';
    ctx.font = 'bold 10.5px -apple-system, sans-serif';
    if (!subLines.length) {
      ctx.fillText(label, x + w / 2, y + h / 2, w - 6);
    } else if (subLines.length === 1) {
      ctx.fillText(label, x + w / 2, y + h * 0.36, w - 6);
      ctx.fillStyle = accent;
      ctx.font = 'bold 9px monospace';
      ctx.fillText(subLines[0], x + w / 2, y + h * 0.70, w - 6);
    } else {
      const gap = Math.min(13, (h - 10) / totalLines);
      const topY = y + h / 2 - ((totalLines - 1) * gap) / 2;
      ctx.fillText(label, x + w / 2, topY, w - 6);
      ctx.fillStyle = accent;
      ctx.font = 'bold 8.8px monospace';
      subLines.forEach((line, idx) => {
        ctx.fillText(line, x + w / 2, topY + (idx + 1) * gap, w - 6);
      });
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

  _packet(ctx, pts, progress, label, color = '#ffd166', bg = '#152436', keepAtEnd = false) {
    const p = Math.max(0, Math.min(1, progress));
    if (pts.length < 2) return;
    if (!keepAtEnd && p >= 0.99) return;
    let totalLen = 0;
    const segs = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const dx = pts[i + 1][0] - pts[i][0];
      const dy = pts[i + 1][1] - pts[i][1];
      const len = Math.hypot(dx, dy);
      segs.push({ x0: pts[i][0], y0: pts[i][1], dx, dy, len });
      totalLen += len;
    }
    let dist = p * totalLen;
    let px = pts[pts.length - 1][0];
    let py = pts[pts.length - 1][1];
    for (const s of segs) {
      if (dist <= s.len) {
        const t = s.len > 0 ? dist / s.len : 0;
        px = s.x0 + s.dx * t;
        py = s.y0 + s.dy * t;
        break;
      }
      dist -= s.len;
    }

    const alpha = keepAtEnd
      ? 1
      : p < 0.08
        ? p / 0.08
        : p > 0.80
          ? Math.max(0, (0.99 - p) / 0.19)
          : 1;

    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.font = 'bold 10.5px ui-monospace, SFMono-Regular, Menlo, monospace';
    const tw = Math.max(20, ctx.measureText(String(label)).width + 12);
    const th = 19;
    ctx.shadowColor = color;
    ctx.shadowBlur = 11;
    ctx.fillStyle = bg;
    this._roundRect(ctx, px - tw / 2, py - th / 2, tw, th, 9.5);
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(label), px, py + 0.5);
    ctx.restore();
  }

  _easeMove(phaseT, start = 0.08, dur = 0.48) {
    return easeInOutQuad(Math.max(0, Math.min(1, (phaseT - start) / dur)));
  }

  _pulseFlash(phaseT, start = 0.56, dur = 0.34) {
    return phaseT >= start ? Math.max(0, 1 - (phaseT - start) / dur) : 0;
  }

  _box(ctx, x, y, w, h, r = 8, fill = '#0f1b27', stroke = 'rgba(255,255,255,0.16)', lw = 1.4, glow = '') {
    ctx.save();
    ctx.fillStyle = fill;
    this._roundRect(ctx, x, y, w, h, r);
    ctx.fill();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw;
    if (glow) {
      ctx.shadowColor = glow;
      ctx.shadowBlur = 10;
    }
    ctx.stroke();
    ctx.restore();
  }

  _badge(ctx, x, y, w, h, text, color = '#7ee8ff', bg = '#0f1c2a') {
    ctx.save();
    ctx.fillStyle = bg;
    const lines = String(text ?? '').split('\n');
    this._roundRect(ctx, x, y, w, h, lines.length > 1 ? 7 : h / 2);
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.font = 'bold 8.8px ui-monospace, Menlo, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (lines.length === 1) {
      ctx.fillText(lines[0], x + w / 2, y + h / 2 + 0.5, w - 8);
    } else {
      const gap = Math.min(13, (h - 6) / lines.length);
      const startY = y + h / 2 - ((lines.length - 1) * gap) / 2;
      lines.forEach((line, idx) => {
        ctx.fillText(line, x + w / 2, startY + idx * gap + 0.5, w - 8);
      });
    }
    ctx.restore();
  }

  _arrow(ctx, x1, y1, x2, y2, color = '#7ee8ff', lw = 1.8) {
    const ang = Math.atan2(y2 - y1, x2 - x1);
    const hl = 5.5;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = lw;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - hl * Math.cos(ang - 0.5), y2 - hl * Math.sin(ang - 0.5));
    ctx.lineTo(x2 - hl * Math.cos(ang + 0.5), y2 - hl * Math.sin(ang + 0.5));
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  _flashRect(ctx, x, y, w, h, r, strength, color = '#52e3b6') {
    if (strength <= 0.01) return;
    ctx.save();
    ctx.globalAlpha = Math.min(1, strength);
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.6;
    ctx.shadowColor = color;
    ctx.shadowBlur = 16;
    this._roundRect(ctx, x - 2, y - 2, w + 4, h + 4, r + 2);
    ctx.stroke();
    ctx.restore();
  }

  _caption(ctx, text, stepIdx, totalSteps, accent = '#ffd166') {
    this.totalSteps = Math.max(1, totalSteps || 1);
    if (this._deck) {
      this._captionMeta = { text, stepIdx, totalSteps: this.totalSteps, accent };
      this._syncDeckCaption();
      return;
    }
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
  // SPOILER-FREE BLACK-BOX GOAL ANIMATION (HI-RES 360×168 Motion Packet Flow)
  // Covers all 26+ Stage Goal & Ch.3–4 Module Encyclopedia diagrams!
  // =========================================================================
  _drawBlackBoxGoal(ctx, spec) {
    const step = spec.steps[this.stepIdx % spec.steps.length];
    const phaseT = this._phaseT(0.68);
    const inT = this._easeMove(phaseT, 0.04, 0.36);
    const outT = this._easeMove(phaseT, 0.54, 0.36);
    const boxFlash = this._pulseFlash(phaseT, 0.40, 0.24);
    const outFlash = this._pulseFlash(phaseT, 0.86, 0.22);
    const boxX = 135;
    const boxY = 38;
    const boxW = 90;
    const boxH = 92;

    // Input pills + wires + gliding signal packets into center box
    const inCount = step.ins.length;
    step.ins.forEach(([label, active], idx) => {
      const h = inCount === 3 ? 32 : 36;
      const gap = inCount === 1 ? 0 : inCount === 2 ? 22 : 12;
      const totalH = inCount * h + (inCount - 1) * gap;
      const y = (HIRES_H - totalH) / 2 + idx * (h + gap);
      const cy = y + h / 2;
      const targetY = boxY + 24 + ((idx + 0.5) / inCount) * (boxH - 48);
      this._pill(ctx, 8, y, 88, h, label, Boolean(active), '#ffd166');
      const pts = [[96, cy], [116, cy], [116, targetY], [boxX, targetY]];
      this._wire(ctx, pts, Boolean(active), '#ffd166');
      if (phaseT >= 0.04 && phaseT <= 0.42) {
        const tok = active ? '1' : '0';
        this._packet(
          ctx,
          [[96, cy], [116, cy], [116, targetY], [boxX - 10, targetY]],
          inT,
          tok,
          active ? '#ffd166' : '#7b93ab',
          active ? '#332812' : '#14202c'
        );
      }
    });

    // Central Black-Box Module with arrival pulse
    this._chip(ctx, boxX, boxY, boxW, boxH, spec.boxTitle, spec.boxSub, spec.accent, true);
    if (phaseT >= 0.36 && phaseT <= 0.62) {
      this._badge(ctx, boxX + 17, boxY - 22, 56, 17, '処理中…', spec.accent, '#0c1824');
    } else if (phaseT > 0.62) {
      this._badge(ctx, boxX + 17, boxY - 22, 56, 17, '出力完了', '#52e3b6', '#0c241d');
    }
    this._flashRect(ctx, boxX, boxY, boxW, boxH, 6, boxFlash, spec.accent);

    // Output wires + gliding output packets + expected output pills
    const outCount = step.outs.length;
    step.outs.forEach(([label, active], idx) => {
      const h = 38;
      const gap = outCount === 1 ? 0 : 22;
      const totalH = outCount * h + (outCount - 1) * gap;
      const y = (HIRES_H - totalH) / 2 + idx * (h + gap);
      const cy = y + h / 2;
      const srcY = boxY + 24 + ((idx + 0.5) / outCount) * (boxH - 48);
      const revealed = phaseT >= 0.72;
      const pts = [[boxX + boxW, srcY], [244, srcY], [244, cy], [264, cy]];
      this._wire(ctx, pts, Boolean(active) && phaseT >= 0.50, spec.accent);
      this._pill(ctx, 264, y, 88, h, label, Boolean(active) && revealed, spec.accent);
      if (phaseT >= 0.52 && phaseT <= 0.90) {
        const tok = active ? '1' : '0';
        this._packet(
          ctx,
          [[boxX + boxW + 10, srcY], [244, srcY], [244, cy], [256, cy]],
          outT,
          tok,
          active ? spec.accent : '#7b93ab',
          active ? '#112c27' : '#14202c'
        );
      }
      if (revealed && active) {
        this._flashRect(ctx, 264, y, 88, h, 5, outFlash, spec.accent);
      }
    });

    // Subtle footer hint label for stage context
    ctx.save();
    ctx.fillStyle = '#7591ab';
    ctx.font = 'bold 9px -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('入力信号 → モジュール処理 → 期待出力', HIRES_W / 2, 152);
    ctx.restore();

    this._caption(ctx, step.msg, this.stepIdx, spec.steps.length, spec.accent);
  }

  // 00-A: MOSFET Transistor Electron Bridge (HI-RES 360×168)
  _drawMosfet(ctx) {
    const on = this.stepIdx % 2 === 1;
    const phaseT = this._phaseT(0.65);
    const gateT = this._easeMove(phaseT, 0.04, 0.25);
    const bridgeGrow = on ? gateT : 1 - gateT;

    // Metal gate & glass insulator positioned clearly above substrate
    this._chip(ctx, 130, 14, 100, 28, on ? '金属ひねり: 1' : '金属ひねり: 0', on ? 'プラス電圧ON' : '電圧OFF', '#ffd166', on);
    this._box(ctx, 108, 48, 144, 18, 5, '#132638', '#7cd4f5', 1.4);
    ctx.save();
    ctx.fillStyle = '#9fe2ff';
    ctx.font = 'bold 9px -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('ガラスの壁（電気を通さない絶縁）', 180, 57.5);
    ctx.restore();

    // P-type substrate chamber
    this._box(ctx, 48, 70, 264, 78, 10, '#221c36', '#7a63b3', 1.6);
    ctx.save();
    ctx.fillStyle = '#b9a3ef';
    ctx.font = 'bold 9.5px -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('P型シリコン土台（ふだんは電子の壁）', 180, 136);
    ctx.restore();

    // Left & Right N-type pockets
    this._chip(ctx, 58, 82, 68, 38, 'N型', '電子の池', '#52e3b6', true);
    this._chip(ctx, 234, 82, 68, 38, 'N型', '電子の池', '#52e3b6', on && phaseT >= 0.35);

    // Input & output pins
    this._pill(ctx, 6, 86, 30, 30, '1', true, '#ffd166');
    this._wire(ctx, [[36, 101], [58, 101]], true, '#ffd166');
    this._wire(ctx, [[302, 101], [324, 101]], on && phaseT >= 0.45, '#52e3b6');
    this._pill(ctx, 324, 86, 30, 30, on && phaseT >= 0.45 ? '1' : '0', on && phaseT >= 0.45, '#52e3b6');

    if (bridgeGrow > 0.05) {
      // Electrostatic field arrows descending from gate
      ctx.save();
      ctx.globalAlpha = bridgeGrow;
      ctx.fillStyle = '#ffd166';
      ctx.font = 'bold 12px monospace';
      ctx.textAlign = 'center';
      for (const ax of [146, 180, 214]) {
        const dy = Math.sin(this.time * 7 + ax) * 1.5;
        ctx.fillText('↓', ax, 79 + dy);
      }
      // Glowing cyan electron bridge widening under the glass!
      const bw = 108 * bridgeGrow;
      this._box(ctx, 180 - bw / 2, 84, bw, 22, 5, 'rgba(82, 227, 182, 0.32)', '#6ff5ca', 1.6, '#52e3b6');
      ctx.restore();
    }

    if (on) {
      // Gliding electrons strictly inside the silicon bridge channel (zero overlap on N型 text!)
      if (phaseT >= 0.16) {
        for (let i = 0; i < 5; i++) {
          const p = (this.time * 0.62 + i / 5) % 1;
          const ex = 132 + p * 96;
          ctx.save();
          ctx.shadowColor = '#8fffdc';
          ctx.shadowBlur = 7;
          ctx.beginPath();
          ctx.arc(ex, 95, 3.2, 0, Math.PI * 2);
          ctx.fillStyle = '#d6fff2';
          ctx.fill();
          ctx.restore();
        }
      }
      this._badge(ctx, 134, 110, 92, 16, '電子の橋が開通!', '#52e3b6', '#0e2920');
    } else {
      // Blocked electron packet bouncing cleanly against the left edge of the wall
      const bounceT = phaseT < 0.5 ? this._easeMove(phaseT, 0.08, 0.34) : 1 - this._easeMove(phaseT, 0.42, 0.32);
      this._packet(ctx, [[122, 95], [132, 95]], bounceT, 'e-', '#ff8a7a', '#3a1a22');
      this._badge(ctx, 148, 86, 76, 22, '× 壁で遮断', '#ff8c94', '#2e141c');
    }

    this._caption(
      ctx,
      on ? 'ひねり=1 ▶ 静電気で「電子の橋」が開通！ でぐち=1' : 'ひねり=0 ▶ 橋がなく壁で遮断！ でぐち=0',
      this.stepIdx,
      2,
      on ? '#52e3b6' : '#ffd166'
    );
  }

  // 00-B: Pull-Up Resistor Safe Drain (HI-RES 360×168)
  _drawPullup(ctx) {
    const drain = this.stepIdx % 2 === 1;
    const phaseT = this._phaseT(0.65);
    const flowT = this._easeMove(phaseT, 0.1, 0.65);

    // Top power rail: Battery 5V -> Resistor -> Junction
    this._pill(ctx, 14, 22, 92, 32, '[5V] でんち', true, '#ffd166');
    this._wire(ctx, [[106, 38], [132, 38]], true, '#ffd166');
    this._chip(ctx, 132, 18, 96, 40, 'ていこう', '電流を細く制限', '#7cd4f5', true);

    // Center junction (246, 38 -> 246, 74)
    this._wire(ctx, [[228, 38], [246, 38], [246, 74]], true, drain ? '#ffd166' : '#52e3b6');
    ctx.save();
    ctx.fillStyle = drain ? '#ffd166' : '#52e3b6';
    ctx.beginPath();
    ctx.arc(246, 74, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Right branch to output lamp
    this._wire(ctx, [[246, 74], [278, 74]], !drain, '#52e3b6');
    this._pill(ctx, 278, 56, 72, 36, drain ? '0.0V\n(OUT=0)' : '5.0V\n(OUT=1)', !drain, '#52e3b6');

    // Bottom drain MOSFET to GND
    this._wire(ctx, [[246, 74], [246, 94]], drain, '#ffd166');
    this._chip(ctx, 184, 94, 124, 38, drain ? 'じゃぐちTR (開)' : 'じゃぐちTR (閉)', '00-Aの部品 (ぬけ)', '#ffbe6b', drain);
    this._wire(ctx, [[246, 132], [246, 148]], drain, '#ffd166');
    this._badge(ctx, 200, 144, 92, 18, 'GND 地面 (0V)', drain ? '#ffd166' : '#7b93ab', '#0f1822');

    // Moving voltage packet illustrating where the 5V goes!
    if (drain) {
      this._packet(ctx, [[106, 38], [246, 38], [246, 144]], flowT, '↓ 0Vへ逃す', '#ffd166', '#332814');
      this._badge(ctx, 16, 86, 148, 38, '細い道のおかげで\nショートせず安全に0!', '#ffd166', '#211c10');
    } else {
      this._packet(ctx, [[106, 38], [246, 38], [246, 74], [278, 74]], flowT, '5V → 1', '#52e3b6', '#103429');
      this._badge(ctx, 16, 86, 148, 38, '下のじゃぐち閉鎖中\n出口が 5V(1) に確定!', '#52e3b6', '#102820');
    }

    this._caption(
      ctx,
      drain ? 'ぬけ=1 ▶ 00-AのじゃぐちTRが開き、安全に地面へ逃げて 0！' : 'ぬけ=0 ▶ 電源5Vから抵抗越しに引っ張り上げられ 出力=1！',
      this.stepIdx,
      2,
      drain ? '#ffd166' : '#52e3b6'
    );
  }

  // 00-C: Physical Series NAND (HI-RES 360×168)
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
    const phaseT = this._phaseT(0.65);
    const moveT = this._easeMove(phaseT, 0.08, 0.56);

    // Battery source
    this._pill(ctx, 8, 66, 46, 32, '電源\n5V', true, '#ffd166');
    this._wire(ctx, [[54, 82], [68, 82]], true, '#ffd166');

    // Switch A
    this._pill(ctx, 78, 18, 48, 24, `A = ${a}`, a === 1, '#ffd166');
    this._wire(ctx, [[102, 42], [102, 62]], a === 1, '#ffd166');
    this._chip(ctx, 68, 62, 68, 40, 'じゃぐち①', a ? '開通' : '閉鎖', '#ffbe6b', passA);
    this._wire(ctx, [[136, 82], [150, 82]], passA, '#ffd166');

    // Switch B
    this._pill(ctx, 160, 18, 48, 24, `B = ${b}`, b === 1, '#ffd166');
    this._wire(ctx, [[184, 42], [184, 62]], b === 1, '#ffd166');
    this._chip(ctx, 150, 62, 68, 40, 'じゃぐち②', b ? '開通' : '閉鎖', '#ffbe6b', passB);
    this._wire(ctx, [[218, 82], [232, 82]], passB, '#ff7b6b');

    // Built-in PULL module (+5V top / GND bottom)
    this._badge(ctx, 224, 14, 86, 20, '内蔵5V + 抵抗', '#7cd4f5', '#0f2030');
    this._wire(ctx, [[267, 34], [267, 58]], true, passB ? '#ffd166' : '#52e3b6');
    this._chip(ctx, 232, 58, 70, 48, 'はいすい', passB ? 'TR開→0V' : '内蔵5V→1', '#7cd4f5', out === 1);
    this._wire(ctx, [[267, 106], [267, 134]], passB, '#ff7b6b');
    this._badge(ctx, 226, 134, 82, 20, 'GND (0V)', passB ? '#ff8c94' : '#7b93ab', '#1a1620');

    // Output pill
    this._wire(ctx, [[302, 82], [312, 82]], out === 1, '#52e3b6');
    this._pill(ctx, 312, 64, 42, 36, `OUT\n${out}`, out === 1, '#52e3b6');

    // Traveling trigger packet showing exact physical stopping point!
    if (passB) {
      this._packet(ctx, [[54, 82], [267, 82], [267, 134]], moveT, '0Vへ!', '#ff7b82', '#3a1a22');
    } else if (passA) {
      this._packet(ctx, [[54, 82], [150, 82]], moveT, 'Bで停止', '#ffd166', '#332812');
    } else {
      this._packet(ctx, [[54, 82], [72, 82]], moveT, 'Aで停止', '#ffd166', '#332812');
    }
    if (out === 1 && phaseT >= 0.48) {
      this._packet(ctx, [[267, 34], [267, 82], [312, 82]], this._easeMove(phaseT, 0.48, 0.36), '1', '#52e3b6', '#103429');
    }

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

  // 01: NOT via Branched NAND (HI-RES 360×168)
  _drawNotBranch(ctx) {
    const inp = this.stepIdx % 2;
    const out = inp ? 0 : 1;
    const phaseT = this._phaseT(0.68);
    const inT = this._easeMove(phaseT, 0.06, 0.36);
    const outT = this._easeMove(phaseT, 0.52, 0.36);

    this._pill(ctx, 14, 66, 62, 36, `IN = ${inp}`, inp === 1, '#ffd166');
    const pTop = [[76, 84], [116, 84], [116, 58], [150, 58]];
    const pBot = [[76, 84], [116, 84], [116, 110], [150, 110]];
    this._wire(ctx, pTop, inp === 1, '#ffd166');
    this._wire(ctx, pBot, inp === 1, '#ffd166');
    ctx.save();
    ctx.fillStyle = inp ? '#ffd166' : '#5a7086';
    ctx.beginPath();
    ctx.arc(116, 84, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    this._chip(ctx, 150, 44, 86, 80, 'NAND', `${inp} & ${inp} → ${out}`, '#ffb84d', out === 1);
    this._flashRect(ctx, 150, 44, 86, 80, 6, this._pulseFlash(phaseT, 0.42, 0.25), '#ffb84d');
    const pOut = [[236, 84], [282, 84]];
    this._wire(ctx, pOut, out === 1 && phaseT >= 0.48, '#52e3b6');
    this._pill(ctx, 282, 66, 66, 36, `OUT = ${out}`, out === 1 && phaseT >= 0.65, '#52e3b6');

    if (phaseT <= 0.46) {
      this._packet(ctx, pTop, inT, String(inp), inp ? '#ffd166' : '#7b93ab', '#182430');
      this._packet(ctx, pBot, inT, String(inp), inp ? '#ffd166' : '#7b93ab', '#182430');
    } else {
      this._packet(ctx, pOut, outT, String(out), out ? '#52e3b6' : '#ff8a7a', out ? '#103429' : '#3a1a22');
    }
    this._badge(ctx, 84, 128, 192, 20, '同じ信号を2本に分岐して反転させる!', '#9cc4e8', '#0f1c2b');

    this._caption(
      ctx,
      inp ? 'IN=1 ▶ 両方「1」が入る → NANDは 0 に反転！' : 'IN=0 ▶ 両方「0」が入る → NANDは 1 に反転！',
      this.stepIdx,
      2,
      out ? '#52e3b6' : '#ffd166'
    );
  }

  // 02: AND = NAND -> NOT (HI-RES 360×168)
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
    const phaseT = this._phaseT(0.68);

    this._pill(ctx, 10, 38, 52, 32, `A = ${a}`, a === 1, '#ffd166');
    this._pill(ctx, 10, 98, 52, 32, `B = ${b}`, b === 1, '#ffd166');
    const pa = [[62, 54], [94, 54]];
    const pb = [[62, 114], [94, 114]];
    const pm = [[164, 84], [202, 84]];
    const po = [[264, 84], [294, 84]];
    this._wire(ctx, pa, a === 1, '#ffd166');
    this._wire(ctx, pb, b === 1, '#ffd166');
    this._chip(ctx, 94, 38, 70, 92, 'NAND', `出力: ${nandOut}`, '#ffb84d', nandOut === 1);
    this._wire(ctx, pm, nandOut === 1 && phaseT >= 0.3, '#ffb84d');
    this._chip(ctx, 202, 52, 62, 64, 'NOT', `反転: ${out}`, '#52e3b6', out === 1 && phaseT >= 0.56);
    this._wire(ctx, po, out === 1 && phaseT >= 0.62, '#52e3b6');
    this._pill(ctx, 294, 66, 56, 36, `OUT=${out}`, out === 1 && phaseT >= 0.72, '#52e3b6');

    if (phaseT < 0.34) {
      const t = this._easeMove(phaseT, 0.04, 0.28);
      this._packet(ctx, pa, t, String(a), a ? '#ffd166' : '#7b93ab', '#182430');
      this._packet(ctx, pb, t, String(b), b ? '#ffd166' : '#7b93ab', '#182430');
    } else if (phaseT < 0.66) {
      this._packet(ctx, pm, this._easeMove(phaseT, 0.34, 0.28), String(nandOut), nandOut ? '#ffb84d' : '#ff8a7a', '#2b2012');
    } else {
      this._packet(ctx, po, this._easeMove(phaseT, 0.66, 0.26), String(out), out ? '#52e3b6' : '#7b93ab', '#103429');
    }
    this._badge(ctx, 112, 138, 136, 18, 'NANDをもう一度ひっくり返す!', '#8fffdc', '#0e241f');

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

  // 03: OR via De Morgan (NOT + NOT -> NAND) (HI-RES 360×168)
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
    const phaseT = this._phaseT(0.68);

    this._pill(ctx, 8, 32, 48, 30, `A=${a}`, a === 1, '#ffd166');
    this._pill(ctx, 8, 106, 48, 30, `B=${b}`, b === 1, '#ffd166');
    const pa = [[56, 47], [84, 47]];
    const pb = [[56, 121], [84, 121]];
    this._wire(ctx, pa, a === 1, '#ffd166');
    this._wire(ctx, pb, b === 1, '#ffd166');

    this._chip(ctx, 84, 28, 56, 38, 'NOT', `→ ${na}`, '#52e3b6', na === 1);
    this._chip(ctx, 84, 102, 56, 38, 'NOT', `→ ${nb}`, '#52e3b6', nb === 1);

    const pma = [[140, 47], [166, 47], [166, 68], [186, 68]];
    const pmb = [[140, 121], [166, 121], [166, 100], [186, 100]];
    this._wire(ctx, pma, na === 1 && phaseT >= 0.3, '#7cd4f5');
    this._wire(ctx, pmb, nb === 1 && phaseT >= 0.3, '#7cd4f5');

    this._chip(ctx, 186, 48, 72, 72, 'NAND', `${na}&${nb}→${out}`, '#ffb84d', out === 1 && phaseT >= 0.58);
    const po = [[258, 84], [292, 84]];
    this._wire(ctx, po, out === 1 && phaseT >= 0.62, '#52e3b6');
    this._pill(ctx, 292, 66, 58, 36, `OUT=${out}`, out === 1 && phaseT >= 0.72, '#52e3b6');

    if (phaseT < 0.32) {
      const t = this._easeMove(phaseT, 0.04, 0.26);
      this._packet(ctx, pa, t, String(a), a ? '#ffd166' : '#7b93ab', '#182430');
      this._packet(ctx, pb, t, String(b), b ? '#ffd166' : '#7b93ab', '#182430');
    } else if (phaseT < 0.64) {
      const t = this._easeMove(phaseT, 0.32, 0.30);
      this._packet(ctx, pma, t, String(na), na ? '#7cd4f5' : '#657e96', '#102636');
      this._packet(ctx, pmb, t, String(nb), nb ? '#7cd4f5' : '#657e96', '#102636');
    } else {
      this._packet(ctx, po, this._easeMove(phaseT, 0.64, 0.28), String(out), out ? '#52e3b6' : '#ff8a7a', out ? '#103429' : '#3a1a22');
    }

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

  // 04: XOR = OR & NAND -> AND (HI-RES 360×168)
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
    const phaseT = this._phaseT(0.68);

    this._pill(ctx, 8, 32, 46, 30, `A=${a}`, a === 1, '#ffd166');
    this._pill(ctx, 8, 106, 46, 30, `B=${b}`, b === 1, '#ffd166');

    const pao = [[54, 47], [92, 38]];
    const pbo = [[54, 121], [92, 54]];
    const pan = [[54, 47], [92, 110]];
    const pbn = [[54, 121], [92, 126]];
    this._wire(ctx, pao, a === 1, '#ffd166');
    this._wire(ctx, pan, a === 1, '#ffd166');
    this._wire(ctx, pbo, b === 1, '#ffd166');
    this._wire(ctx, pbn, b === 1, '#ffd166');

    this._chip(ctx, 92, 24, 74, 46, 'OR', `片方1?→${orV}`, '#52e3b6', orV === 1);
    this._chip(ctx, 92, 98, 74, 46, 'NAND', `両方禁止→${nandV}`, '#ffb84d', nandV === 1);

    const pmo = [[166, 47], [186, 47], [186, 68], [202, 68]];
    const pmn = [[166, 121], [186, 121], [186, 100], [202, 100]];
    this._wire(ctx, pmo, orV === 1 && phaseT >= 0.3, '#52e3b6');
    this._wire(ctx, pmn, nandV === 1 && phaseT >= 0.3, '#ffb84d');

    this._chip(ctx, 202, 48, 60, 72, 'AND', `→ ${out}`, '#52e3b6', out === 1 && phaseT >= 0.58);
    const po = [[262, 84], [292, 84]];
    this._wire(ctx, po, out === 1 && phaseT >= 0.62, '#52e3b6');
    this._pill(ctx, 292, 66, 58, 36, `OUT=${out}`, out === 1 && phaseT >= 0.72, '#52e3b6');

    if (phaseT < 0.34) {
      const t = this._easeMove(phaseT, 0.04, 0.28);
      this._packet(ctx, pao, t, String(a), a ? '#ffd166' : '#7b93ab', '#182430');
      this._packet(ctx, pbn, t, String(b), b ? '#ffd166' : '#7b93ab', '#182430');
    } else if (phaseT < 0.66) {
      const t = this._easeMove(phaseT, 0.34, 0.28);
      this._packet(ctx, pmo, t, String(orV), orV ? '#52e3b6' : '#657e96', '#103429');
      this._packet(ctx, pmn, t, String(nandV), nandV ? '#ffb84d' : '#ff8a7a', '#2b2012');
    } else {
      this._packet(ctx, po, this._easeMove(phaseT, 0.66, 0.26), String(out), out ? '#52e3b6' : '#7b93ab', '#103429');
    }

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

  // 05: Half Adder (Binary 1+1 = 10) (HI-RES 360×168)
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
    const phaseT = this._phaseT(0.68);

    this._pill(ctx, 10, 34, 52, 32, `A = ${a}`, a === 1, '#ffd166');
    this._pill(ctx, 10, 102, 52, 32, `B = ${b}`, b === 1, '#ffd166');

    this._wire(ctx, [[62, 50], [108, 42]], a === 1, '#ffd166');
    this._wire(ctx, [[62, 50], [108, 108]], a === 1, '#ffd166');
    this._wire(ctx, [[62, 118], [108, 58]], b === 1, '#ffd166');
    this._wire(ctx, [[62, 118], [108, 124]], b === 1, '#ffd166');

    this._chip(ctx, 108, 28, 76, 46, 'XOR', '1の位 (SUM)', '#5ce0a8', sum === 1 && phaseT >= 0.36);
    this._chip(ctx, 108, 94, 76, 46, 'AND', '2の位 (繰上)', '#ffd166', carry === 1 && phaseT >= 0.36);

    const ps = [[184, 51], [224, 51]];
    const pc = [[184, 117], [224, 117]];
    this._wire(ctx, ps, sum === 1 && phaseT >= 0.44, '#5ce0a8');
    this._wire(ctx, pc, carry === 1 && phaseT >= 0.44, '#ffd166');

    this._pill(ctx, 224, 32, 124, 38, `SUM (1の位): ${sum}`, sum === 1 && phaseT >= 0.68, '#5ce0a8');
    this._pill(ctx, 224, 98, 124, 38, `CARRY (2の位): ${carry}`, carry === 1 && phaseT >= 0.68, '#ffd166');

    if (phaseT < 0.42) {
      const t = this._easeMove(phaseT, 0.04, 0.34);
      this._packet(ctx, [[62, 50], [108, 42]], t, String(a), a ? '#ffd166' : '#7b93ab', '#182430');
      this._packet(ctx, [[62, 118], [108, 124]], t, String(b), b ? '#ffd166' : '#7b93ab', '#182430');
    } else {
      const t = this._easeMove(phaseT, 0.42, 0.34);
      this._packet(ctx, ps, t, String(sum), sum ? '#5ce0a8' : '#7b93ab', '#103429');
      this._packet(ctx, pc, t, String(carry), carry ? '#ffd166' : '#7b93ab', '#332814');
    }

    this._badge(ctx, 118, 145, 124, 18, `2進: ${a} + ${b} = ${carry}${sum} (=${a + b})`, carry ? '#ffd166' : '#5ce0a8', '#0f1c2b');

    this._caption(
      ctx,
      `2進数：${a} + ${b} = ${carry}${sum}（10進数で「${a + b}」）`,
      this.stepIdx,
      4,
      carry ? '#ffd166' : '#5ce0a8'
    );
  }

  // 06: Full Adder (2 Half Adders + OR) (HI-RES 360×168)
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
    const phaseT = this._phaseT(0.68);

    this._pill(ctx, 6, 16, 48, 28, `A=${a}`, a === 1, '#ffd166');
    this._pill(ctx, 6, 52, 48, 28, `B=${b}`, b === 1, '#ffd166');
    this._pill(ctx, 6, 108, 48, 28, `CIN=${cin}`, cin === 1, '#7cd4f5');

    this._wire(ctx, [[54, 30], [74, 30]], a === 1, '#ffd166');
    this._wire(ctx, [[54, 66], [74, 66]], b === 1, '#ffd166');
    this._chip(ctx, 74, 18, 66, 62, 'H_ADD①', `s=${s1} c=${c1}`, '#5ce0a8', s1 || c1);

    const ps1 = [[140, 38], [166, 38]];
    this._wire(ctx, ps1, s1 === 1 && phaseT >= 0.25, '#5ce0a8');
    const pcin = [[54, 122], [150, 122], [150, 62], [166, 62]];
    this._wire(ctx, pcin, cin === 1, '#7cd4f5');
    this._chip(ctx, 166, 20, 66, 62, 'H_ADD②', `S=${sum} c=${c2}`, '#5ce0a8', (sum || c2) && phaseT >= 0.45);

    const psum = [[232, 42], [282, 42]];
    this._wire(ctx, psum, sum === 1 && phaseT >= 0.56, '#5ce0a8');
    this._pill(ctx, 282, 24, 70, 36, `SUM=${sum}`, sum === 1 && phaseT >= 0.72, '#5ce0a8');

    const pc1 = [[107, 80], [107, 134], [206, 134]];
    const pc2 = [[199, 82], [199, 114], [206, 114]];
    this._wire(ctx, pc1, c1 === 1 && phaseT >= 0.34, '#ffd166');
    this._wire(ctx, pc2, c2 === 1 && phaseT >= 0.54, '#ffd166');
    this._chip(ctx, 206, 100, 56, 46, 'OR', `→ ${cout}`, '#ffd166', cout === 1 && phaseT >= 0.62);
    const pcout = [[262, 123], [282, 123]];
    this._wire(ctx, pcout, cout === 1 && phaseT >= 0.68, '#ffd166');
    this._pill(ctx, 282, 105, 70, 36, `COUT=${cout}`, cout === 1 && phaseT >= 0.76, '#ffd166');

    if (phaseT >= 0.22 && phaseT < 0.54) {
      this._packet(ctx, ps1, this._easeMove(phaseT, 0.22, 0.28), `s=${s1}`, '#5ce0a8', '#103429');
    } else if (phaseT >= 0.54 && phaseT < 0.88) {
      const t = this._easeMove(phaseT, 0.54, 0.3);
      this._packet(ctx, psum, t, String(sum), sum ? '#5ce0a8' : '#7b93ab', '#103429');
      this._packet(ctx, pcout, t, String(cout), cout ? '#ffd166' : '#7b93ab', '#332814');
    }

    this._caption(
      ctx,
      `${a} + ${b} + くり上がり${cin} = ${a + b + cin}（2進数 ${cout}${sum}）`,
      this.stepIdx,
      4,
      cout ? '#ffd166' : '#5ce0a8'
    );
  }

  // 07: 4-Bit Ripple-Carry Adder (5 + 3 = 8 Carry Domino!) (HI-RES 360×168)
  _drawRipple4Bit(ctx) {
    const phase = this.stepIdx % 4;
    const phaseT = this._phaseT(0.72);
    const aBits = [1, 0, 1, 0]; // 5 (0101)
    const bBits = [1, 1, 0, 0]; // 3 (0011)
    const sums = [0, 0, 0, 1];  // 8 (1000)
    const carries = [1, 1, 1, 0];
    const weights = ['1の位', '2の位', '4の位', '8の位'];

    for (let i = 0; i < 4; i++) {
      const x = 14 + i * 86;
      const reached = i <= phase;
      const isActive = i === phase;
      const settled = i < phase || phaseT >= 0.45;
      ctx.save();
      ctx.fillStyle = '#9db5cb';
      ctx.font = 'bold 9.5px -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(weights[i], x + 36, 20);
      ctx.restore();

      this._badge(ctx, x + 8, 28, 56, 17, `A=${aBits[i]} B=${bBits[i]}`, '#ffd166', '#182230');
      this._chip(
        ctx,
        x,
        52,
        72,
        54,
        `FA${i}`,
        reached && settled ? `S=${sums[i]} c=${carries[i]}` : '待機',
        isActive ? '#ffd166' : '#5ce0a8',
        reached && (isActive || sums[i] === 1)
      );
      if (isActive) {
        this._flashRect(ctx, x, 52, 72, 54, 6, this._pulseFlash(phaseT, 0.35, 0.35), '#ffd166');
      }
      this._pill(ctx, x + 10, 118, 52, 24, `S${i} = ${reached && settled ? sums[i] : '-'}`, reached && settled && sums[i] === 1, '#5ce0a8');
      this._wire(ctx, [[x + 36, 106], [x + 36, 118]], reached && settled && sums[i] === 1, '#5ce0a8');

      if (i < 3) {
        const carryLit = i < phase && carries[i] === 1;
        this._wire(ctx, [[x + 72, 79], [x + 86, 79]], carryLit, '#ffd166');
        if (i === phase && carries[i] === 1 && phaseT >= 0.4) {
          const ct = this._easeMove(phaseT, 0.4, 0.45);
          this._packet(ctx, [[x + 62, 79], [x + 96, 79]], ct, '+1', '#ffd166', '#332814');
        }
      }
    }

    this._badge(ctx, 88, 147, 184, 17, '5 (0101) + 3 (0011) = 8 (1000)', phase === 3 ? '#5ce0a8' : '#ffd166', '#0f1c2b');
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

  // 08: MUX Railroad Switch (HI-RES 360×168)
  _drawMuxRail(ctx) {
    const sel = this.stepIdx % 2;
    const phaseT = this._phaseT(0.68);
    const moveT = this._easeMove(phaseT, 0.1, 0.6);
    const col = sel ? '#6ec3ff' : '#52e3b6';

    this._pill(ctx, 12, 26, 94, 34, '主タンク D0', sel === 0, '#52e3b6');
    this._pill(ctx, 12, 84, 94, 34, '予備井戸 D1', sel === 1, '#6ec3ff');

    const p0 = [[106, 43], [148, 43], [176, 72]];
    const p1 = [[106, 101], [148, 101], [176, 72]];
    const po = [[212, 72], [254, 72]];
    this._wire(ctx, p0, sel === 0, '#52e3b6');
    this._wire(ctx, p1, sel === 1, '#6ec3ff');

    this._chip(ctx, 148, 48, 66, 48, 'MUX', `SEL = ${sel}`, col, true);
    this._wire(ctx, po, true, col);
    this._pill(ctx, 254, 52, 94, 40, sel === 0 ? 'OUT = D0' : 'OUT = D1', true, col);

    this._wire(ctx, [[181, 128], [181, 96]], sel === 1, '#ffd166');
    this._pill(ctx, 126, 126, 110, 26, `切替 SEL = ${sel}`, sel === 1, '#ffd166');

    const fullPath = sel === 0 ? [...p0, [254, 72]] : [...p1, [254, 72]];
    this._packet(ctx, fullPath, moveT, sel === 0 ? 'D0' : 'D1', col, sel === 0 ? '#103429' : '#112a3d');
    this._flashRect(ctx, 254, 52, 94, 40, 5, this._pulseFlash(phaseT, 0.68, 0.25), col);

    this._caption(
      ctx,
      sel === 0
        ? 'SEL=0 ▶ ポイントが上へ切替 → D0 だけが通る！'
        : 'SEL=1 ▶ ポイントが下へ切替 → D1 だけが通る！',
      this.stepIdx,
      2,
      col
    );
  }

  // 10: 2->4 Decoder (HI-RES 360×168)
  _drawDecoder(ctx) {
    const num = this.stepIdx % 4;
    const a0 = num & 1;
    const a1 = (num >> 1) & 1;
    const phaseT = this._phaseT(0.68);
    const inT = this._easeMove(phaseT, 0.04, 0.3);
    const outT = this._easeMove(phaseT, 0.42, 0.38);

    this._pill(ctx, 10, 44, 60, 32, `A0 = ${a0}`, a0 === 1, '#ffd166');
    this._pill(ctx, 10, 92, 60, 32, `A1 = ${a1}`, a1 === 1, '#ffd166');
    const pa0 = [[70, 60], [108, 60]];
    const pa1 = [[70, 108], [108, 108]];
    this._wire(ctx, pa0, a0 === 1, '#ffd166');
    this._wire(ctx, pa1, a1 === 1, '#ffd166');

    this._chip(ctx, 108, 38, 86, 92, '番号解読', `${num}番 (A1${a1} A0${a0})`, '#6ec3ff', true);
    this._flashRect(ctx, 108, 38, 86, 92, 6, this._pulseFlash(phaseT, 0.34, 0.26), '#6ec3ff');

    let activePts = null;
    for (let i = 0; i < 4; i++) {
      const y = 16 + i * 36;
      const active = i === num;
      const pts = [[194, 52 + i * 21], [220, y + 14], [244, y + 14]];
      this._wire(ctx, pts, active && phaseT >= 0.38, '#52e3b6');
      this._pill(ctx, 244, y, 106, 28, `Y${i} (${i}号室) ${active ? 'ON' : '·'}`, active && phaseT >= 0.72, '#52e3b6');
      if (active) activePts = pts;
    }

    if (phaseT < 0.36) {
      this._packet(ctx, pa0, inT, String(a0), a0 ? '#ffd166' : '#7b93ab', '#182430');
      this._packet(ctx, pa1, inT, String(a1), a1 ? '#ffd166' : '#7b93ab', '#182430');
    } else if (activePts) {
      this._packet(ctx, activePts, outT, `Y${num}!`, '#52e3b6', '#103429');
    }

    this._caption(
      ctx,
      `A0=${a0}, A1=${a1} (${num}番) ▶ 水耕栽培室 Y${num} だけピンポイントON！`,
      this.stepIdx,
      4,
      '#6ec3ff'
    );
  }

  // 11: SR Latch Cross-Coupled Feedback Loop (HI-RES 360×168)
  _drawSrLatch(ctx) {
    const phases = [
      { s: 1, r: 0, q: 1, qn: 0, msg: '① S=1（地震発生!）▶ 輪っかへ「1」を注入！' },
      { s: 0, r: 0, q: 1, qn: 0, msg: '② S=0, R=0（離した!）▶ 信号が回り続け Q=1 を記憶！' },
      { s: 0, r: 1, q: 0, qn: 1, msg: '③ R=1（解除ボタン）▶ 輪っかが反転し Q=0 へ！' },
      { s: 0, r: 0, q: 0, qn: 1, msg: '④ S=0, R=0（離した!）▶ 解除状態 Q=0 を保持！' },
    ];
    const p = phases[this.stepIdx % 4];
    const phaseT = this._phaseT(0.68);
    const loopT = (this.time * 0.45) % 1;

    this._pill(ctx, 10, 26, 56, 32, `S = ${p.s}`, p.s === 1, '#ff8a7a');
    this._pill(ctx, 10, 108, 56, 32, `R = ${p.r}`, p.r === 1, '#7cd4f5');
    this._wire(ctx, [[66, 42], [122, 42]], p.s === 1, '#ff8a7a');
    this._wire(ctx, [[66, 124], [122, 124]], p.r === 1, '#7cd4f5');

    // Cross-coupled X wires
    const qLoop = [[206, 42], [238, 42], [238, 72], [100, 96], [100, 112], [122, 112]];
    const qnLoop = [[206, 124], [238, 124], [238, 96], [100, 72], [100, 54], [122, 54]];
    this._wire(ctx, qLoop, p.q === 1, '#c89bff');
    this._wire(ctx, qnLoop, p.qn === 1, '#7cd4f5');

    this._chip(ctx, 122, 24, 84, 42, 'NAND①', `Q = ${p.q}`, '#c89bff', p.q === 1);
    this._chip(ctx, 122, 100, 84, 42, 'NAND②', `QN = ${p.qn}`, '#7cd4f5', p.qn === 1);

    this._wire(ctx, [[238, 42], [274, 42]], p.q === 1, '#c89bff');
    this._wire(ctx, [[238, 124], [274, 124]], p.qn === 1, '#7cd4f5');
    this._pill(ctx, 274, 24, 76, 36, `記憶Q=${p.q}`, p.q === 1, '#c89bff');
    this._pill(ctx, 274, 106, 76, 36, `QN=${p.qn}`, p.qn === 1, '#7cd4f5');

    // Recirculating memory pulse moving cleanly around the active feedback loop!
    if (p.q === 1) {
      this._packet(ctx, qLoop, loopT, '1', '#c89bff', '#2c1c42');
    } else {
      this._packet(ctx, qnLoop, loopT, '1', '#7cd4f5', '#102836');
    }
    if (p.s === 1 && phaseT < 0.5) {
      this._packet(ctx, [[66, 42], [122, 42]], this._easeMove(phaseT, 0.04, 0.36), 'SET!', '#ff8a7a', '#3a1a22');
    }
    if (p.r === 1 && phaseT < 0.5) {
      this._packet(ctx, [[66, 124], [122, 124]], this._easeMove(phaseT, 0.04, 0.36), 'RST!', '#7cd4f5', '#102836');
    }

    this._badge(ctx, 114, 147, 132, 17, p.s === 0 && p.r === 0 ? '↺ 電気の輪っかで保持中' : 'たすき掛けフィードバック', '#d5b3ff', '#1b1429');

    this._caption(ctx, p.msg, this.stepIdx, 4, p.q ? '#c89bff' : '#7cd4f5');
  }

  // 13: D Flip-Flop Master-Slave Airlock (HI-RES 360×168)
  _drawDffAirlock(ctx) {
    const phases = [
      { d: 1, clk: 0, m: 1, q: 0, msg: '① CLK=0 ▶ 前室が開いて D=1 が待機（後室は密閉）' },
      { d: 1, clk: 1, m: 1, q: 1, msg: '② CLK 0→1 鼓動! ▶ 前室が閉じ、後室が開き Q=1 確定！' },
      { d: 0, clk: 1, m: 1, q: 1, msg: '③ CLK=1のまま D=0 ▶ 前室が閉じてるので Q=1 のまま！' },
    ];
    const p = phases[this.stepIdx % 3];
    const phaseT = this._phaseT(0.68);
    const moveT = this._easeMove(phaseT, 0.1, 0.52);
    const frontOpen = p.clk === 0;
    const backOpen = p.clk === 1;

    this._pill(ctx, 8, 36, 52, 34, `D = ${p.d}`, p.d === 1, '#ffd166');
    this._pill(ctx, 8, 108, 66, 32, `CLK = ${p.clk}`, p.clk === 1, '#c89bff');

    this._wire(ctx, [[60, 53], [86, 53]], p.d === 1 && frontOpen, '#ffd166');
    this._chip(
      ctx,
      86,
      26,
      92,
      58,
      '前室 D_LAT',
      frontOpen ? `OPEN (中:${p.m})` : `LOCK (中:${p.m})`,
      frontOpen ? '#52e3b6' : '#7c8fa3',
      frontOpen
    );

    this._wire(ctx, [[178, 55], [202, 55]], p.m === 1 && backOpen, '#c89bff');
    this._chip(
      ctx,
      202,
      26,
      92,
      58,
      '後室 D_LAT',
      backOpen ? `OPEN (Q:${p.q})` : `LOCK (Q:${p.q})`,
      backOpen ? '#c89bff' : '#7c8fa3',
      backOpen
    );

    this._wire(ctx, [[294, 55], [310, 55]], p.q === 1, '#c89bff');
    this._pill(ctx, 310, 36, 44, 38, `Q\n${p.q}`, p.q === 1, '#c89bff');

    // Clock lines underneath with clean label badges above the wire junction
    this._wire(ctx, [[74, 124], [132, 124], [132, 84]], frontOpen, '#52e3b6');
    this._wire(ctx, [[74, 124], [248, 124], [248, 84]], backOpen, '#c89bff');
    this._badge(ctx, 96, 130, 72, 18, 'NOT(CLK)', frontOpen ? '#52e3b6' : '#7b93ab', '#0f1c2b');
    this._badge(ctx, 218, 130, 60, 18, 'CLK', backOpen ? '#c89bff' : '#7b93ab', '#0f1c2b');

    if (this.stepIdx % 3 === 0) {
      this._packet(ctx, [[56, 53], [132, 53]], moveT, '1', '#ffd166', '#332814');
      this._flashRect(ctx, 86, 26, 92, 58, 6, this._pulseFlash(phaseT, 0.58, 0.3), '#52e3b6');
    } else if (this.stepIdx % 3 === 1) {
      this._packet(ctx, [[132, 55], [248, 55], [326, 55]], moveT, '1', '#c89bff', '#2c1c42');
      this._flashRect(ctx, 202, 26, 92, 58, 6, this._pulseFlash(phaseT, 0.52, 0.32), '#c89bff');
    } else {
      const bt = phaseT < 0.45 ? this._easeMove(phaseT, 0.08, 0.34) : 1 - this._easeMove(phaseT, 0.45, 0.32);
      this._packet(ctx, [[56, 53], [84, 53]], bt, '×', '#ff8c94', '#3a1a22');
      this._flashRect(ctx, 86, 26, 92, 58, 6, this._pulseFlash(phaseT, 0.38, 0.25), '#ff8c94');
    }

    this._caption(ctx, p.msg, this.stepIdx, 3, backOpen ? '#c89bff' : '#52e3b6');
  }

  // 15: ALU 2's Complement Subtraction Magic (HI-RES 360×168)
  _drawAluTwosComp(ctx) {
    const sub = this.stepIdx % 2 === 1;
    const phaseT = this._phaseT(0.68);
    const inT = this._easeMove(phaseT, 0.06, 0.42);
    const outT = this._easeMove(phaseT, 0.56, 0.32);

    this._pill(ctx, 10, 22, 68, 28, 'A = 7', true, '#ffd166');
    this._pill(ctx, 10, 68, 68, 28, 'B = 2', true, '#7cd4f5');
    this._pill(ctx, 10, 118, 68, 28, `SUB = ${sub ? 1 : 0}`, sub, '#ff8a7a');

    this._wire(ctx, [[78, 36], [190, 36]], true, '#ffd166');
    this._wire(ctx, [[78, 82], [100, 82]], true, '#7cd4f5');
    this._wire(ctx, [[78, 132], [134, 132], [134, 102]], sub, '#ff8a7a');
    this._wire(ctx, [[134, 132], [232, 132], [232, 98]], sub, '#ff8a7a');

    this._chip(ctx, 100, 62, 68, 40, 'XOR×4', sub ? '反転! 13' : '素通し 2', '#ff8a7a', sub);
    this._wire(ctx, [[168, 82], [190, 82]], true, sub ? '#ff8a7a' : '#7cd4f5');

    this._chip(ctx, 190, 22, 84, 76, 'ADD_4B', sub ? 'CIN = +1' : 'CIN = 0', '#5ce0a8', true);
    const po = [[274, 60], [296, 60]];
    this._wire(ctx, po, true, sub ? '#ff8a7a' : '#5ce0a8');
    this._pill(ctx, 296, 42, 56, 36, sub ? 'Y = 5' : 'Y = 9', true, sub ? '#ff8a7a' : '#5ce0a8');

    if (phaseT < 0.52) {
      this._packet(ctx, [[78, 36], [190, 36]], inT, '7', '#ffd166', '#332814');
      this._packet(ctx, [[78, 82], [190, 82]], inT, sub ? '2→13' : '2', sub ? '#ff8a7a' : '#7cd4f5', '#182430');
    } else {
      this._packet(ctx, po, outT, sub ? '5' : '9', sub ? '#ff8a7a' : '#5ce0a8', '#103429');
      this._flashRect(ctx, 296, 42, 56, 36, 5, this._pulseFlash(phaseT, 0.72, 0.25), sub ? '#ff8a7a' : '#5ce0a8');
    }
    this._badge(ctx, 108, 146, 178, 17, sub ? '7 + 13 + 1 = 21 → 下4桁=5!' : 'そのまま足し算: 7 + 2 = 9', sub ? '#ff8a7a' : '#5ce0a8', '#0f1c2b');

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

  // 16: Program Counter +1 & JMP Loop (HI-RES 360×168)
  _drawPcLoop(ctx) {
    const phases = [
      { pc: 0, next: 1, jmp: 0, msg: '① CLK拍動 ▶ 今の番地 0 に +1 して次は「1」へ！' },
      { pc: 1, next: 2, jmp: 0, msg: '② CLK拍動 ▶ 自動で +1 して「2」へ進む！' },
      { pc: 2, next: 10, jmp: 1, msg: '③ JMP=1 ▶ MUXがジャンプ先 J=10 を選択してワープ！' },
      { pc: 10, next: 11, jmp: 0, msg: '④ CLK拍動 ▶ 飛び先 10 から再び +1 で「11」へ！' },
    ];
    const p = phases[this.stepIdx % 4];
    const phaseT = this._phaseT(0.7);
    const moveT = this._easeMove(phaseT, 0.08, 0.74);

    this._chip(ctx, 16, 36, 82, 56, 'REG_4B', `現在: ${p.pc}番地`, '#c89bff', true);
    this._wire(ctx, [[98, 64], [134, 64]], true, '#c89bff');
    this._chip(ctx, 134, 36, 82, 56, 'ADD_4B', `+1 → ${(p.pc + 1) & 15}`, '#5ce0a8', p.jmp === 0);
    this._wire(ctx, [[216, 64], [250, 64]], p.jmp === 0, '#5ce0a8');
    this._chip(ctx, 250, 36, 82, 56, 'MUX_4B', p.jmp ? 'JMP→10!' : '通常(+1)', '#ff8a7a', true);

    const loopPts = [[332, 64], [348, 64], [348, 128], [57, 128], [57, 92]];
    this._wire(ctx, loopPts, true, p.jmp ? '#ff8a7a' : '#ffd166');
    this._pill(ctx, 238, 114, 96, 26, `JMP = ${p.jmp}`, p.jmp === 1, '#ff8a7a');
    if (p.jmp) {
      this._badge(ctx, 134, 14, 92, 18, 'ワープ先 J=10', '#ff8a7a', '#2e161d');
    }

    const travelPath = p.jmp
      ? [[291, 64], [332, 64], [348, 64], [348, 128], [57, 128], [57, 92]]
      : [[57, 64], [175, 64], [291, 64], [348, 64], [348, 128], [57, 128], [57, 92]];
    this._packet(ctx, travelPath, moveT, p.jmp ? 'J=10' : String(p.next), p.jmp ? '#ff8a7a' : '#5ce0a8', '#152436');
    this._flashRect(ctx, 16, 36, 82, 56, 6, this._pulseFlash(phaseT, 0.78, 0.25), p.jmp ? '#ff8a7a' : '#c89bff');

    this._caption(ctx, p.msg, this.stepIdx, 4, p.jmp ? '#ff8a7a' : '#5ce0a8');
  }

  // 17: ARK-4 CPU 3-Chip Brain Loop (HI-RES 360×168)
  _drawArk4Cpu(ctx) {
    const phases = [
      { acc: 0, cmd: 'LDI 5', res: 5, set: 1, msg: '① LDI 5 (SET=1) ▶ 数値5をそのままレジスタへ代入！' },
      { acc: 5, cmd: 'ADD 3', res: 8, set: 0, msg: '② ADD 3 (OP=0) ▶ ALUが 5+3=8 を計算して書き戻す！' },
      { acc: 8, cmd: 'SUB 2', res: 6, set: 0, msg: '③ SUB 2 (OP=1) ▶ ALUが 8−2=6 を計算して書き戻す！' },
    ];
    const p = phases[this.stepIdx % 3];
    const phaseT = this._phaseT(0.7);
    const moveT = this._easeMove(phaseT, 0.1, 0.72);

    this._badge(ctx, 124, 10, 112, 20, `命令: ${p.cmd}`, '#ffd166', '#241e12');
    this._chip(ctx, 16, 40, 84, 56, 'REG_4B', `ACC = ${p.acc}`, '#c89bff', true);
    this._wire(ctx, [[100, 68], [138, 68]], p.set === 0, '#c89bff');
    this._chip(ctx, 138, 40, 84, 56, 'ALU_4B', p.set ? '直接代入' : `${p.cmd}→${p.res}`, '#ff8a7a', p.set === 0);
    this._wire(ctx, [[222, 68], [256, 68]], p.set === 0, '#ff8a7a');
    this._chip(ctx, 256, 40, 84, 56, 'MUX_4B', p.set ? `直接→${p.res}` : `計算→${p.res}`, '#ffbe76', true);

    const loopPts = [[340, 68], [350, 68], [350, 130], [58, 130], [58, 96]];
    this._wire(ctx, loopPts, true, '#ffbe76');
    this._badge(ctx, 132, 140, 126, 18, `結果を ACC ← ${p.res} へ書戻`, '#ffbe76', '#261d12');

    const path = p.set ? [[298, 68], [350, 68], [350, 130], [58, 130], [58, 96]] : [[58, 68], [180, 68], [298, 68], [350, 68], [350, 130], [58, 130], [58, 96]];
    this._packet(ctx, path, moveT, String(p.res), p.set ? '#ffd166' : '#ffbe76', '#241d12');
    this._flashRect(ctx, 16, 40, 84, 56, 6, this._pulseFlash(phaseT, 0.78, 0.25), '#c89bff');

    this._caption(ctx, p.msg, this.stepIdx, 3, '#ffbe76');
  }

  // SHORT CIRCUIT vs RESISTOR SAFE DRAIN (HI-RES 360×168)
  _drawShortSpark(ctx) {
    const safe = this.stepIdx % 2 === 1;
    const phaseT = this._phaseT(0.65);

    this._pill(ctx, 12, 62, 80, 38, '[5V]\nでんち', true, '#ffd166');
    this._wire(ctx, [[92, 81], [128, 81]], true, safe ? '#ffd166' : '#ff5c5c');
    this._chip(
      ctx,
      128,
      54,
      104,
      54,
      safe ? 'ていこう（細道）' : 'ただの太い導線',
      safe ? '電流を安全に制限 ✓' : 'ブレーキ無し・危険!',
      safe ? '#7cd4f5' : '#ff5c5c',
      true
    );
    this._wire(ctx, [[232, 81], [270, 81]], true, safe ? '#7cd4f5' : '#ff5c5c');
    this._pill(ctx, 270, 62, 78, 38, 'GND\n0V', true, safe ? '#52e3b6' : '#ff5c5c');

    if (!safe) {
      const cx = 180;
      const cy = 81;
      ctx.save();
      for (let i = 0; i < 10; i++) {
        const ang = (i / 10) * Math.PI * 2 + this.time * 10;
        const r1 = 24;
        const r2 = 38 + Math.sin(this.time * 24 + i) * 7;
        ctx.strokeStyle = i % 2 === 0 ? '#ff5252' : '#ffd166';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(ang) * r1, cy + Math.sin(ang) * r1);
        ctx.lineTo(cx + Math.cos(ang) * r2, cy + Math.sin(ang) * r2);
        ctx.stroke();
      }
      ctx.restore();
      this._packet(ctx, [[92, 81], [270, 81]], (this.time * 1.15) % 1, '暴走!', '#ff5c5c', '#3a1414');
      this._badge(ctx, 118, 134, 124, 20, '! 過電流ショート焼損', '#ff8c94', '#31141a');
    } else {
      this._packet(ctx, [[92, 81], [270, 81]], this._easeMove(phaseT, 0.08, 0.78), '適量電流', '#7cd4f5', '#102836');
      this._badge(ctx, 122, 134, 116, 20, '✓ 火花ゼロ・安全', '#52e3b6', '#0e2820');
    }

    this._caption(
      ctx,
      safe
        ? '✓ 抵抗を挟む ▸ 電流が適度に絞られ、火花が出ず安全！'
        : '× 電池と地面を直結 ▸ 大電流が暴走してショート焼損！',
      this.stepIdx,
      2,
      safe ? '#52e3b6' : '#ff6b6b'
    );
  }

  // 09: 4-BIT DATA BUS (MUX_4B) (HI-RES 360×168)
  _drawDataBus4Bit(ctx) {
    const sel = this.stepIdx % 2;
    const phaseT = this._phaseT(0.68);
    const moveT = this._easeMove(phaseT, 0.1, 0.62);
    const col = sel ? '#6ec3ff' : '#52e3b6';

    this._pill(ctx, 10, 24, 96, 36, 'バスA: 0101\n(= 5)', sel === 0, '#52e3b6');
    this._pill(ctx, 10, 92, 96, 36, 'バスB: 1100\n(= 12)', sel === 1, '#6ec3ff');

    for (let i = 0; i < 4; i++) {
      const dy = (i - 1.5) * 6;
      this._wire(ctx, [[106, 42 + dy], [142, 62 + dy]], sel === 0, '#52e3b6');
      this._wire(ctx, [[106, 110 + dy], [142, 86 + dy]], sel === 1, '#6ec3ff');
      this._wire(ctx, [[228, 74 + dy], [258, 74 + dy]], true, col);
    }

    this._chip(ctx, 142, 42, 86, 64, 'MUX_4B', `4本一括 SEL=${sel}`, col, true);
    this._pill(ctx, 258, 52, 92, 44, sel === 0 ? 'Y = 0101\n(= 5)' : 'Y = 1100\n(= 12)', true, col);
    this._pill(ctx, 134, 128, 102, 24, `切替 SEL = ${sel}`, sel === 1, '#ffd166');
    this._wire(ctx, [[185, 128], [185, 106]], sel === 1, '#ffd166');

    const path = sel === 0 ? [[106, 42], [185, 74], [258, 74]] : [[106, 110], [185, 74], [258, 74]];
    this._packet(ctx, path, moveT, sel === 0 ? '0101' : '1100', col, sel === 0 ? '#103429' : '#112a3d');
    this._flashRect(ctx, 258, 52, 92, 44, 5, this._pulseFlash(phaseT, 0.7, 0.25), col);

    this._caption(
      ctx,
      sel === 0
        ? 'SEL=0 ▶ 4本の束（バスA＝5）を丸ごと一斉転送！'
        : 'SEL=1 ▶ 4本の束（バスB＝12）へ丸ごと一斉切替！',
      this.stepIdx,
      2,
      col
    );
  }

  // 12: D-LATCH 1-BIT MEMORY VAULT (HI-RES 360×168 Animated Door + Bounce + Hold Loop)
  _drawDLatchVault(ctx) {
    const phases = [
      {
        d: 1,
        we: 1,
        prevQ: 0,
        nextQ: 1,
        msg: '① WE=1（開）▶ 扉が開き、D=1 の信号がそのまま金庫へ入って Q=1 に書き換わります。',
      },
      {
        d: 0,
        we: 0,
        prevQ: 1,
        nextQ: 1,
        msg: '② WE=0（ロック）▶ 扉が閉まり、外の D=0 は弾き返されます！ 中の Q=1 は無傷で保持。',
      },
      {
        d: 0,
        we: 1,
        prevQ: 1,
        nextQ: 0,
        msg: '③ WE=1（開）▶ 再び扉が開き、新しい D=0 で金庫が Q=0 に上書きされます。',
      },
      {
        d: 1,
        we: 0,
        prevQ: 0,
        nextQ: 0,
        msg: '④ WE=0（ロック）▶ 扉が閉まったまま D=1 を遮断し、Q=0 をずっとキープします。',
      },
    ];
    const p = phases[this.stepIdx % 4];
    const phaseT = this._phaseT(0.55);
    const gateAnim = easeOutCubic(Math.min(1, phaseT / 0.18));
    const gateOpen = p.we ? gateAnim : 1 - gateAnim;
    const travelT = easeInOutQuad(Math.max(0, Math.min(1, (phaseT - 0.12) / 0.44)));
    const arriveT = Math.max(0, Math.min(1, (phaseT - 0.54) / 0.25));
    const qShown = p.we ? (phaseT >= 0.56 ? p.nextQ : p.prevQ) : p.prevQ;
    const qFlashed = p.we && p.prevQ !== p.nextQ && phaseT >= 0.55 ? Math.max(0, 1 - (phaseT - 0.55) / 0.35) : 0;

    // Input pills (left)
    const dColor = p.d ? '#ffd166' : '#7b93ab';
    this._pill(ctx, 12, 34, 68, 34, `D = ${p.d}\n${p.d ? 'ON' : 'OFF'}`, p.d === 1, '#ffd166');
    this._pill(ctx, 12, 98, 68, 34, `WE = ${p.we}\n${p.we ? '開く' : 'ロック'}`, p.we === 1, '#52e3b6');

    // Wires into Gate Door
    this._wire(ctx, [[80, 51], [122, 51]], p.d === 1, '#ffd166');
    this._wire(ctx, [[80, 115], [160, 115], [160, 88]], p.we === 1, '#52e3b6');

    // Central Sliding Gate Door ("WRITE GATE")
    ctx.save();
    ctx.fillStyle = '#0f1823';
    this._roundRect(ctx, 122, 22, 76, 66, 10);
    ctx.fill();
    ctx.strokeStyle = p.we ? '#52e3b6' : '#ff8c94';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    ctx.fillStyle = '#b9d0e5';
    ctx.font = 'bold 9.5px -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(p.we ? '扉 OPEN' : '扉 LOCK', 160, 35);

    // Physical sliding shutter blades moving apart/together based on gateOpen!
    const gapH = gateOpen * 26;
    const midY = 61;
    const bladeTopH = Math.max(4, midY - gapH / 2 - 42);
    const bladeBotY = midY + gapH / 2;
    const bladeBotH = Math.max(4, 82 - bladeBotY);
    ctx.fillStyle = p.we ? 'rgba(82, 227, 182, 0.3)' : 'rgba(255, 110, 118, 0.55)';
    this._roundRect(ctx, 152, 42, 16, bladeTopH, 3);
    ctx.fill();
    this._roundRect(ctx, 152, bladeBotY, 16, bladeBotH, 3);
    ctx.fill();
    if (!p.we && gateOpen < 0.2) {
      ctx.strokeStyle = '#ff9ea5';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(152, 48);
      ctx.lineTo(168, 76);
      ctx.moveTo(168, 48);
      ctx.lineTo(152, 76);
      ctx.stroke();
    }
    ctx.fillStyle = p.we ? '#8fffdc' : '#ffb8be';
    ctx.font = 'bold 8.5px monospace';
    ctx.fillText(p.we ? '通過OK' : '遮断中', 160, 14);
    ctx.restore();

    // Wire from Gate to Vault
    const gatePassed = p.we === 1 && phaseT >= 0.32;
    this._wire(ctx, [[198, 55], [226, 55]], gatePassed, dColor);

    // Memory Vault (SR_LAT) with Hold Loop ring when locked!
    const vaultX = 226;
    const vaultY = 20;
    const vaultW = 82;
    const vaultH = 74;
    ctx.save();
    ctx.fillStyle = qShown ? 'rgba(54, 34, 82, 0.85)' : '#121d2b';
    this._roundRect(ctx, vaultX, vaultY, vaultW, vaultH, 12);
    ctx.fill();
    ctx.strokeStyle = qShown ? '#c89bff' : '#536c85';
    ctx.lineWidth = qShown ? 2.2 : 1.5;
    if (qShown) {
      ctx.shadowColor = '#c89bff';
      ctx.shadowBlur = 10;
    }
    ctx.stroke();
    ctx.shadowBlur = 0;

    ctx.textAlign = 'center';
    ctx.fillStyle = '#c8ddf0';
    ctx.font = 'bold 9.5px monospace';
    ctx.fillText('記憶金庫', vaultX + vaultW / 2, 36);
    ctx.fillStyle = qShown ? '#ffffff' : '#9fb8d1';
    ctx.font = 'bold 28px ui-monospace, Menlo, monospace';
    ctx.fillText(String(qShown), vaultX + vaultW / 2, 65);
    ctx.fillStyle = p.we ? '#8fffdc' : '#d5b3ff';
    ctx.font = 'bold 9px -apple-system, sans-serif';
    ctx.fillText(p.we ? '書込モード' : 'LOCK 保持', vaultX + vaultW / 2, 85);
    ctx.restore();

    // Smooth curved self-hold feedback arc under vault when WE=0 (proving memory recirculates!)
    if (!p.we) {
      ctx.save();
      const pulse = 0.55 + 0.45 * Math.sin(this.time * 5.2);
      ctx.strokeStyle = `rgba(200, 155, 255, ${0.45 + pulse * 0.5})`;
      ctx.lineWidth = 2.2;
      ctx.setLineDash([5, 4]);
      ctx.lineDashOffset = -this.time * 24;
      ctx.beginPath();
      ctx.moveTo(vaultX + vaultW - 14, vaultY + vaultH);
      ctx.bezierCurveTo(
        vaultX + vaultW - 14,
        vaultY + vaultH + 30,
        vaultX + 14,
        vaultY + vaultH + 30,
        vaultX + 14,
        vaultY + vaultH
      );
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#d8bcff';
      ctx.font = 'bold 9.2px -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('↺ 自分で自分を保持', vaultX + vaultW / 2, 136);
      ctx.restore();
    }

    // Output Q pill
    this._wire(ctx, [[308, 57], [320, 57]], qShown === 1, '#c89bff');
    this._pill(ctx, 318, 39, 34, 36, `Q\n${qShown}`, qShown === 1, '#c89bff');

    // Flash ring on vault update!
    this._flashRect(ctx, vaultX, vaultY, vaultW, vaultH, 12, qFlashed, p.nextQ ? '#ffd166' : '#7ee8ff');

    // Animated Data Packet!
    if (p.we) {
      this._packet(ctx, [[74, 51], [160, 55], [244, 55]], travelT, String(p.d), dColor, '#17283a');
    } else {
      const hitT = Math.min(1, Math.max(0, (phaseT - 0.14) / 0.25));
      const bounceT = Math.max(0, Math.min(1, (phaseT - 0.39) / 0.26));
      if (bounceT === 0) {
        this._packet(ctx, [[74, 51], [142, 55]], easeOutCubic(hitT), String(p.d), '#ff8c94', '#381920');
      } else {
        const bx = 142 - easeOutCubic(bounceT) * 34;
        const by = 55 - Math.sin(bounceT * Math.PI) * 18;
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - bounceT * 0.9);
        this._packet(ctx, [[bx, by], [bx, by]], 1, '× 遮断', '#ff8c94', '#3a1a22', true);
        ctx.restore();
      }
      if (hitT > 0.85 && arriveT < 0.3) {
        this._flashRect(ctx, 122, 22, 76, 66, 10, (1 - bounceT) * 0.85, '#ff7b82');
      }
    }

    this._caption(ctx, p.msg, this.stepIdx, 4, p.we ? '#52e3b6' : '#c89bff');
  }

  // 14: 4-BIT REGISTER (MUX_4B + D_FF×4) (HI-RES 360×168)
  _drawReg4Bit(ctx) {
    const phases = [
      { d: 9, load: 1, q: 9, msg: '① LOAD=1, CLK↑ ▶ 新しい4桁「9 (1001)」を作業机へ保存！' },
      { d: 3, load: 0, q: 9, msg: '② LOAD=0, CLK↑ ▶ 自分のQ=9を自分へ戻して「9」をキープ！' },
      { d: 14, load: 1, q: 14, msg: '③ LOAD=1, CLK↑ ▶ 新しい4桁「14 (1110)」へ書き換え！' },
    ];
    const p = phases[this.stepIdx % 3];
    const phaseT = this._phaseT(0.68);
    const moveT = this._easeMove(phaseT, 0.1, 0.62);

    this._pill(ctx, 10, 32, 66, 32, `入力D=${p.d}`, p.load === 1, '#ffd166');
    this._pill(ctx, 10, 96, 68, 28, `LOAD=${p.load}`, p.load === 1, '#52e3b6');

    this._wire(ctx, [[76, 48], [108, 48]], p.load === 1, '#ffd166');
    this._wire(ctx, [[78, 110], [148, 110], [148, 86]], p.load === 1, '#52e3b6');

    this._chip(ctx, 108, 30, 80, 56, 'MUX_4B', p.load ? '新規D選択' : '保持Q選択', '#6ec3ff', true);
    this._wire(ctx, [[188, 58], [208, 58]], true, '#6ec3ff');
    this._chip(ctx, 208, 30, 80, 56, 'D_FF×4', `記憶Q = ${p.q}`, '#c89bff', true);

    this._wire(ctx, [[288, 58], [302, 58]], true, '#c89bff');
    this._pill(ctx, 302, 40, 50, 36, `Q\n${p.q}`, true, '#c89bff');
    const fbPts = [[294, 58], [294, 134], [94, 134], [94, 72], [108, 72]];
    this._wire(ctx, fbPts, p.load === 0, '#c89bff');

    if (p.load) {
      this._packet(ctx, [[76, 48], [148, 58], [248, 58]], moveT, String(p.d), '#ffd166', '#332814');
      this._flashRect(ctx, 208, 30, 80, 56, 6, this._pulseFlash(phaseT, 0.72, 0.25), '#52e3b6');
    } else {
      this._packet(ctx, [[294, 58], [294, 134], [94, 134], [94, 72], [148, 58], [248, 58]], moveT, String(p.q), '#c89bff', '#2c1c42');
      this._badge(ctx, 134, 142, 118, 17, '↺ 自分のQを再保存', '#d5b3ff', '#1b1429');
    }

    this._caption(ctx, p.msg, this.stepIdx, 3, p.load ? '#52e3b6' : '#c89bff');
  }

  // 18: 4-BIT ZERO FLAG DETECTOR (OR×3 + NOT) (HI-RES 360×168)
  _drawZeroFlag4B(ctx) {
    const phases = [
      { bits: '0100', any: 1, z: 0, msg: '① 入力 0100 (4) ▶ ORが「1あり」を検知 → NOTで反転し Z=0' },
      { bits: '0001', any: 1, z: 0, msg: '② 入力 0001 (1) ▶ 1本でも 1 があれば OR=1 → NOTで Z=0' },
      { bits: '0000', any: 0, z: 1, msg: '③ 入力 0000 (0!) ▶ 全ビット0で OR=0 → NOTが反転し Z=1（ゼロ検知！）' },
    ];
    const p = phases[this.stepIdx % 3];
    const phaseT = this._phaseT(0.68);

    this._pill(ctx, 10, 62, 86, 40, `A0..3\n${p.bits}`, p.any === 1, '#ffd166');
    const p1 = [[96, 82], [122, 82]];
    const p2 = [[198, 82], [220, 82]];
    const p3 = [[284, 82], [302, 82]];
    this._wire(ctx, p1, p.any === 1, '#ffd166');
    this._chip(ctx, 122, 50, 76, 64, 'OR×3', p.any ? '1あり → 1' : '全0 → 0', '#ffb84d', p.any === 1);
    this._wire(ctx, p2, p.any === 1 && phaseT >= 0.34, '#ffb84d');
    this._chip(ctx, 220, 50, 64, 64, 'NOT', `反転→${p.z}`, '#56ccf2', p.z === 1 && phaseT >= 0.58);
    this._wire(ctx, p3, p.z === 1 && phaseT >= 0.64, '#52e3b6');
    this._pill(ctx, 302, 62, 50, 40, `Z = ${p.z}`, p.z === 1 && phaseT >= 0.72, '#52e3b6');

    if (phaseT < 0.36) {
      this._packet(ctx, p1, this._easeMove(phaseT, 0.04, 0.28), p.bits, p.any ? '#ffd166' : '#7b93ab', '#182430');
    } else if (phaseT < 0.66) {
      this._packet(ctx, p2, this._easeMove(phaseT, 0.36, 0.26), String(p.any), p.any ? '#ffb84d' : '#7b93ab', '#2b2012');
    } else {
      this._packet(ctx, p3, this._easeMove(phaseT, 0.66, 0.24), `Z=${p.z}`, p.z ? '#52e3b6' : '#7b93ab', '#103429');
    }
    this._badge(ctx, 118, 134, 124, 18, p.z ? 'ゼロ一致を検知!' : 'まだゼロではない', p.z ? '#52e3b6' : '#9cc4e8', '#0f1c2b');
    this._caption(ctx, p.msg, this.stepIdx, 3, p.z ? '#52e3b6' : '#56ccf2');
  }

  // 19: CONDITIONAL BRANCH PROGRAM COUNTER (HI-RES 360×168)
  _drawCondBranchPc(ctx) {
    const phases = [
      { v: 2, z: 0, nz: 1, br: 1, jmp: 1, pc: '→10番!', msg: '① V=2(非0), BR=1 ▶ Z=0 → NOT=1 → AND=1！ J=10番地へ飛ぶ(JNZ)！' },
      { v: 0, z: 1, nz: 0, br: 1, jmp: 0, pc: '1→2(+1)', msg: '② V=0(ゼロ!), BR=1 ▶ Z=1 → NOT=0 → JMP=0！ 飛ばず次へ通過！' },
      { v: 2, z: 0, nz: 1, br: 0, jmp: 0, pc: '2→3(+1)', msg: '③ V=2, BR=0(通常命令) ▶ BR=0 なので JMP=0 → 通常+1 進行！' },
    ];
    const p = phases[this.stepIdx % 3];
    const phaseT = this._phaseT(0.68);
    const moveT = this._easeMove(phaseT, 0.1, 0.64);

    this._pill(ctx, 8, 20, 56, 28, `V = ${p.v}`, p.v !== 0, '#56ccf2');
    this._pill(ctx, 8, 72, 56, 28, `BR=${p.br}`, p.br === 1, '#ffd166');
    this._pill(ctx, 8, 122, 56, 28, 'J = 10', p.jmp === 1, '#52e3b6');

    this._wire(ctx, [[64, 34], [76, 34]], p.v !== 0, '#56ccf2');
    this._chip(ctx, 76, 14, 58, 42, 'ZERO_4B', `Z=${p.z}`, '#56ccf2', p.z === 1);
    this._wire(ctx, [[134, 35], [144, 35]], p.z === 1, '#56ccf2');
    this._chip(ctx, 144, 14, 42, 42, 'NOT', `!Z=${p.nz}`, '#c89bff', p.nz === 1);

    this._wire(ctx, [[186, 35], [198, 66]], p.nz === 1, '#c89bff');
    this._wire(ctx, [[64, 86], [198, 86]], p.br === 1, '#ffd166');
    this._chip(ctx, 198, 52, 44, 48, 'AND', `JMP=${p.jmp}`, '#ffb84d', p.jmp === 1);

    this._wire(ctx, [[242, 76], [254, 76]], p.jmp === 1, '#52e3b6');
    this._wire(ctx, [[64, 136], [248, 136], [248, 102], [254, 102]], p.jmp === 1, '#52e3b6');
    this._chip(ctx, 254, 48, 52, 68, 'PC_4B', p.jmp ? 'JNZ!' : '通常+1', '#ff8a7a', true);
    this._wire(ctx, [[306, 82], [312, 82]], true, p.jmp ? '#52e3b6' : '#ff8a7a');
    this._pill(ctx, 308, 62, 48, 40, p.pc, p.jmp === 1, '#52e3b6');

    if (p.jmp) {
      this._packet(ctx, [[64, 136], [248, 136], [248, 102], [280, 82]], moveT, 'J=10', '#52e3b6', '#103429');
    } else {
      this._packet(ctx, [[242, 76], [280, 82]], moveT, 'JMP=0', '#ff8a7a', '#3a1a22');
    }
    this._flashRect(ctx, 254, 48, 52, 68, 6, this._pulseFlash(phaseT, 0.72, 0.25), p.jmp ? '#52e3b6' : '#ff8a7a');
    this._caption(ctx, p.msg, this.stepIdx, 3, p.jmp ? '#52e3b6' : '#56ccf2');
  }

  // 20: INSTRUCTION DECODER (DEC2_4 + NOT) (HI-RES 360×168)
  _drawInstDecoder(ctx) {
    const phases = [
      { code: '00', asm: 'LDI (代入)', op: 0, set: 1, we: 1, br: 0, msg: '① 00 (LDI) ▶ Y0=1 → SET=1, WE=1（数値をそのままACCへ保存！）' },
      { code: '01', asm: 'ADD (加算)', op: 0, set: 0, we: 1, br: 0, msg: '② 01 (ADD) ▶ Y1=1 → OP=0, WE=1（足し算してACCへ保存！）' },
      { code: '10', asm: 'SUB (減算)', op: 1, set: 0, we: 1, br: 0, msg: '③ 10 (SUB) ▶ Y2=1 → OP=1, WE=1（引き算してACCへ保存！）' },
      { code: '11', asm: 'JNZ (≠0飛)', op: 0, set: 0, we: 0, br: 1, msg: '④ 11 (JNZ) ▶ Y3=1 → BR=1, WE=NOT(Y3)=0（値を守り≠0なら飛ぶ！）' },
    ];
    const p = phases[this.stepIdx % 4];
    const phaseT = this._phaseT(0.68);
    const inT = this._easeMove(phaseT, 0.04, 0.3);
    const outT = this._easeMove(phaseT, 0.42, 0.36);

    this._pill(ctx, 10, 44, 82, 34, `機械語 ${p.code}`, true, '#ffd166');
    this._pill(ctx, 10, 92, 82, 30, p.asm, true, '#56ccf2');
    this._wire(ctx, [[92, 61], [116, 76]], true, '#ffd166');
    this._chip(ctx, 116, 36, 76, 96, 'DEC2_4', '+ NOT(Y3)', '#56ccf2', true);

    const outs = [
      { lbl: `OP=${p.op} (減算)`, on: p.op === 1, y: 14, c: '#ff8a7a' },
      { lbl: `SET=${p.set} (代入)`, on: p.set === 1, y: 50, c: '#ffd166' },
      { lbl: `WE=${p.we} (書込)`, on: p.we === 1, y: 86, c: '#52e3b6' },
      { lbl: `BR=${p.br} (分岐)`, on: p.br === 1, y: 122, c: '#c89bff' },
    ];
    outs.forEach((o, i) => {
      const pts = [[192, 52 + i * 21], [234, o.y + 14]];
      this._wire(ctx, pts, o.on && phaseT >= 0.38, o.c);
      this._pill(ctx, 234, o.y, 116, 28, o.lbl, o.on && phaseT >= 0.7, o.c);
      if (o.on && phaseT >= 0.4 && phaseT <= 0.86) {
        this._packet(ctx, pts, outT, '1', o.c, '#152436');
      }
    });
    if (phaseT < 0.36) {
      this._packet(ctx, [[92, 61], [116, 76]], inT, p.code, '#ffd166', '#332814');
    }
    this._caption(ctx, p.msg, this.stepIdx, 4, '#56ccf2');
  }

  // 21: COMPLETE VON NEUMANN COMPUTER (HI-RES 360×168)
  _drawArk4VonNeumann(ctx) {
    const phases = [
      { inst: '00:LDI 3', acc: 3, z: 0, jmp: false, pc: '0→1', msg: '① LDI 3 ▶ INST_DECが翻訳 → ARK4_CPUが ACC=3 保存 → PC=1へ！' },
      { inst: '11:JNZ 8', acc: 3, z: 0, jmp: true, pc: '1→8!', msg: '② JNZ 8 ▶ ACC≠0 (Z=0) かつ BR=1！ COND_PC が 8番地へ自動ジャンプ！' },
      { inst: '10:SUB 3', acc: 0, z: 1, jmp: false, pc: '8→9', msg: '③ SUB 3 ▶ 3−3=0 で ACC=0！ ZERO_4B が Z=1（ゼロ！）を検知！' },
      { inst: '11:JNZ 1', acc: 0, z: 1, jmp: false, pc: '9→10', msg: '④ JNZ 1 ▶ Z=1 なのでジャンプ不発！ 通常+1でループ脱出！' },
    ];
    const p = phases[this.stepIdx % 4];
    const phaseT = this._phaseT(0.68);
    const moveT = this._easeMove(phaseT, 0.08, 0.62);

    this._pill(ctx, 8, 64, 72, 36, p.inst, true, '#ffd166');
    this._wire(ctx, [[80, 82], [100, 82]], true, '#ffd166');
    this._chip(ctx, 100, 46, 70, 72, 'INST_DEC', '命令翻訳', '#56ccf2', true);
    this._wire(ctx, [[170, 64], [190, 48]], true, '#56ccf2');
    this._wire(ctx, [[170, 100], [190, 118]], p.inst.startsWith('11'), '#c89bff');

    this._chip(ctx, 190, 22, 82, 54, 'ARK4_CPU', `ACC = ${p.acc}`, '#ffbe76', true);
    this._chip(ctx, 190, 92, 82, 54, 'COND_PC', `Z=${p.z} / ${p.pc}`, '#6fcf97', p.jmp);

    this._wire(ctx, [[272, 49], [286, 49], [286, 119], [272, 119]], p.z === 0, '#52e3b6');
    this._wire(ctx, [[272, 42], [296, 42]], true, '#ffbe76');
    this._wire(ctx, [[272, 124], [296, 124]], true, '#6fcf97');
    this._pill(ctx, 296, 26, 56, 34, `ACC\n${p.acc}`, true, '#ffbe76');
    this._pill(ctx, 296, 106, 56, 34, `PC\n${p.pc}`, p.jmp, '#6fcf97');

    const pktPath = p.jmp ? [[80, 82], [135, 82], [231, 119], [324, 123]] : [[80, 82], [135, 82], [231, 49], [324, 43]];
    this._packet(ctx, pktPath, moveT, p.jmp ? 'JMP!' : `ACC=${p.acc}`, p.jmp ? '#52e3b6' : '#ffbe76', '#152436');
    this._flashRect(ctx, 190, p.jmp ? 92 : 22, 82, 54, 6, this._pulseFlash(phaseT, 0.56, 0.3), p.jmp ? '#6fcf97' : '#ffbe76');
    this._caption(ctx, p.msg, this.stepIdx, 4, p.jmp ? '#52e3b6' : '#6fcf97');
  }

  // 22: ASM_ENC (4-to-2 Command Key Encoder) (HI-RES 360×168)
  _drawAsmEnc(ctx) {
    const phases = [
      { k: 0, name: 'LDI', i1: 0, i0: 0, msg: '① LDI 押下 ▶ I1=0, I0=0 (00) ＋ KEY=1 を物理生成！' },
      { k: 1, name: 'ADD', i1: 0, i0: 1, msg: '② ADD 押下 ▶ I0=ADD OR JNZ が光り 01 ＋ KEY=1 を生成！' },
      { k: 2, name: 'SUB', i1: 1, i0: 0, msg: '③ SUB 押下 ▶ I1=SUB OR JNZ が光り 10 ＋ KEY=1 を生成！' },
      { k: 3, name: 'JNZ', i1: 1, i0: 1, msg: '④ JNZ 押下 ▶ I1・I0 の両ORが光り 11 ＋ KEY=1 を生成！' },
    ];
    const p = phases[this.stepIdx % 4];
    const phaseT = this._phaseT(0.68);
    const inT = this._easeMove(phaseT, 0.04, 0.34);
    const outT = this._easeMove(phaseT, 0.44, 0.38);
    const keys = ['LDI', 'ADD', 'SUB', 'JNZ'];

    let activeY = 30;
    keys.forEach((lbl, idx) => {
      const on = p.k === idx;
      const y = 16 + idx * 36;
      if (on) activeY = y + 14;
      this._pill(ctx, 12, y, 66, 28, on ? `▸ ${lbl}` : lbl, on, '#ffd166');
      this._wire(ctx, [[78, y + 14], [128, y + 14]], on, '#ffd166');
    });

    this._chip(ctx, 128, 22, 98, 124, 'ASM_ENC', 'OR×4 (4→2符号化)', '#ffd166', true);
    this._wire(ctx, [[226, 42], [262, 42]], p.i1 === 1 && phaseT >= 0.42, '#56ccf2');
    this._wire(ctx, [[226, 84], [262, 84]], p.i0 === 1 && phaseT >= 0.42, '#56ccf2');
    this._wire(ctx, [[226, 126], [262, 126]], phaseT >= 0.42, '#52e3b6');

    this._pill(ctx, 262, 26, 86, 32, `I1 = ${p.i1}`, p.i1 === 1 && phaseT >= 0.72, '#56ccf2');
    this._pill(ctx, 262, 68, 86, 32, `I0 = ${p.i0}`, p.i0 === 1 && phaseT >= 0.72, '#56ccf2');
    this._pill(ctx, 262, 110, 86, 32, 'KEY = 1', phaseT >= 0.72, '#52e3b6');

    if (phaseT < 0.4) {
      this._packet(ctx, [[78, activeY], [128, activeY]], inT, p.name, '#ffd166', '#332814');
    } else {
      this._packet(ctx, [[226, 42], [262, 42]], outT, String(p.i1), p.i1 ? '#56ccf2' : '#7b93ab', '#102836');
      this._packet(ctx, [[226, 84], [262, 84]], outT, String(p.i0), p.i0 ? '#56ccf2' : '#7b93ab', '#102836');
      this._packet(ctx, [[226, 126], [262, 126]], outT, '1', '#52e3b6', '#103429');
    }
    this._caption(ctx, p.msg, this.stepIdx, 4, '#ffd166');
  }

  // 23: ROM_4W (4-Address Hardwired Program ROM) (HI-RES 360×168)
  _drawRom4W(ctx) {
    const phases = [
      { addr: 0, a: '00', cmd: 'LDI 5', bits: '00:0101', msg: '① PC=0番地 ▶ DEC2_4 の Y0 が点灯 → OR網から LDI 5 (00:0101)！' },
      { addr: 1, a: '01', cmd: 'ADD 3', bits: '01:0011', msg: '② PC=1番地 ▶ DEC2_4 の Y1 が点灯 → OR網から ADD 3 (01:0011)！' },
      { addr: 2, a: '10', cmd: 'SUB 4', bits: '10:0100', msg: '③ PC=2番地 ▶ DEC2_4 の Y2 が点灯 → OR網から SUB 4 (10:0100)！' },
      { addr: 3, a: '11', cmd: 'JNZ 8', bits: '11:1000', msg: '④ PC=3番地 ▶ DEC2_4 の Y3 が点灯 → OR網から JNZ 8 (11:1000)！' },
    ];
    const p = phases[this.stepIdx % 4];
    const phaseT = this._phaseT(0.68);
    const hopT = this._easeMove(phaseT, 0.1, 0.56);

    this._pill(ctx, 8, 60, 66, 48, `番地 ${p.addr}\n(${p.a})`, true, '#ffd166');
    this._wire(ctx, [[74, 84], [98, 84]], true, '#ffd166');
    this._chip(ctx, 98, 34, 72, 100, 'DEC2_4', `Y${p.addr} = 1`, '#56ccf2', true);

    for (let i = 0; i < 4; i++) {
      const active = p.addr === i;
      const y = 48 + i * 24;
      this._wire(ctx, [[170, y], [198, y]], active, '#52e3b6');
    }

    this._chip(ctx, 198, 34, 72, 100, 'OR配線網', '6bit読出', '#52e3b6', true);
    this._wire(ctx, [[270, 84], [284, 84]], true, '#6fcf97');
    this._pill(ctx, 284, 52, 68, 64, `${p.cmd}\n${p.bits}`, phaseT >= 0.62, '#6fcf97');

    this._packet(ctx, [[74, 84], [170, 48 + p.addr * 24], [284, 84]], hopT, p.cmd, '#52e3b6', '#103429');
    this._flashRect(ctx, 284, 52, 68, 64, 5, this._pulseFlash(phaseT, 0.66, 0.28), '#6fcf97');
    this._caption(ctx, p.msg, this.stepIdx, 4, '#52e3b6');
  }

  // 24..26: ASSEMBLY PROGRAM FLOW ON ARK4_SYS (HI-RES 360×168)
  _drawAsmProgramFlow(ctx) {
    const phases = [
      { row: 0, line: '0番: LDI 2', bits: '00:0010', acc: 2, z: 0, msg: '① 0番地 [LDI 2] ▶ 機械語 00:0010 → ACC に 2 をセット！' },
      { row: 1, line: '1番: SUB 1', bits: '10:0001', acc: 1, z: 0, msg: '② 1番地 [SUB 1] ▶ 機械語 10:0001 → ACC=1（まだ Z=0 非ゼロ！）' },
      { row: 2, line: '2番: JNZ 1', bits: '11:0001', acc: 1, z: 0, msg: '③ 2番地 [JNZ 1] ▶ Z=0 (非ゼロ) なので 1番地へ戻りループ反復！' },
      { row: 3, line: '3番: LDI 15', bits: '00:1111', acc: 0, z: 1, msg: '④ ACC=0 (Z=1) で JNZ不発・通過 ▶ 3番地 [LDI 15] で大ハッチ全開！' },
    ];
    const p = phases[this.stepIdx % 4];
    const phaseT = this._phaseT(0.68);
    const moveT = this._easeMove(phaseT, 0.08, 0.56);
    const rows = ['0: LDI 2', '1: SUB 1', '2: JNZ 1', '3: LDI 15'];

    rows.forEach((txt, i) => {
      const active = p.row === i;
      const y = 16 + i * 36;
      this._pill(ctx, 10, y, 102, 28, `${active ? '▸ ' : '  '}${txt}`, active, '#6fcf97');
      if (active) this._wire(ctx, [[112, y + 14], [140, 84]], true, '#ffd166');
    });

    this._chip(ctx, 140, 44, 94, 80, 'ARK4_SYS', `機械語\n${p.bits}`, '#56ccf2', true);
    this._wire(ctx, [[234, 62], [260, 52]], true, '#ffbe76');
    this._wire(ctx, [[234, 106], [260, 116]], p.z === 1, '#52e3b6');
    this._pill(ctx, 260, 32, 90, 40, `ACC = ${p.acc}`, true, '#ffbe76');
    this._pill(ctx, 260, 96, 90, 40, `ZERO Z=${p.z}`, p.z === 1, '#52e3b6');

    this._packet(ctx, [[112, 30 + p.row * 36], [187, 84], [260, 52]], moveT, p.bits, '#ffd166', '#332814');
    if (p.row === 2) {
      this._badge(ctx, 128, 142, 120, 18, '↺ 1番地へジャンプ!', '#ffd166', '#261e12');
    }
    this._caption(ctx, p.msg, this.stepIdx, 4, '#6fcf97');
  }

  // =========================================================================
  // CHAPTER 5: OS KERNEL CORE LIVE DIAGRAMS (STAGES 55–62)
  // =========================================================================

  // 55: BOOT_LOADER — Disk 0xF2 -> RAM 0x40..0x4D -> CALL 32 -> CRT (HI-RES 360×168)
  _drawCh5BootLoader(ctx) {
    const phases = [
      { dptr: 1, prev: 0, loaded: 0, jumped: false, crt: '...', msg: '① LOAD R2,[0xF2] ▶ 先頭1バイトからプログラム長(14B)を取得！' },
      { dptr: 8, prev: 0, loaded: 4, jumped: false, crt: '...', msg: '② LOAD [0xF2] → STR [R1] ループ ▶ ディスク機械語をRAM 0x40〜へ連続転送！' },
      { dptr: 15, prev: 4, loaded: 7, jumped: false, crt: '...', msg: '③ R2=0 到達 ▶ 全14バイトが揮発RAM 0x40..0x4D へ完全展開！' },
      { dptr: 15, prev: 7, loaded: 7, jumped: true, crt: 'OS!', msg: '④ CALL 32 (0x40) ▶ 読み込んだOS本体へ飛び、CRTに "OS!" を点灯！' },
    ];
    const p = phases[this.stepIdx % 4];
    const phaseT = this._phaseT(0.72);
    const moveT = this._easeMove(phaseT, 0.08, 0.58);
    const animLoaded = p.prev + Math.round((p.loaded - p.prev) * Math.min(1, phaseT / 0.72));

    this._chip(ctx, 10, 38, 82, 90, 'DISK 0xF2', `DPTR=${p.dptr}/15\n不揮発`, '#ffd166', !p.jumped);
    this._wire(ctx, [[92, 83], [116, 83]], !p.jumped, '#ffd166');

    // RAM 0x40..0x4D grid
    this._box(ctx, 116, 26, 134, 114, 10, '#0d1925', p.jumped ? '#52e3b6' : '#56ccf2', 1.8);
    ctx.save();
    ctx.fillStyle = '#9be8ff';
    ctx.font = 'bold 9.5px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('RAM 0x40..0x4D', 183, 44);
    ctx.fillStyle = '#6f8da8';
    ctx.font = 'bold 8.5px monospace';
    ctx.fillText('(PC 32~ 実行領域)', 183, 56);
    for (let i = 0; i < 7; i++) {
      const filled = i < animLoaded;
      const col = i % 4;
      const row = Math.floor(i / 4);
      const bx = 125 + col * 29;
      const by = 66 + row * 32;
      this._box(
        ctx,
        bx,
        by,
        25,
        26,
        5,
        filled ? (p.jumped ? 'rgba(38,146,106,0.85)' : 'rgba(32,100,138,0.85)') : '#172330',
        filled ? (p.jumped ? '#7effcf' : '#7ee8ff') : '#324558',
        filled ? 1.4 : 1
      );
      ctx.fillStyle = filled ? '#ecfff8' : '#5c748a';
      ctx.font = 'bold 9.5px monospace';
      ctx.textBaseline = 'middle';
      ctx.fillText(filled ? `I${i}` : '--', bx + 12.5, by + 13.5);
    }
    ctx.restore();

    this._wire(ctx, [[250, 83], [274, 83]], p.jumped, '#52e3b6');
    this._pill(ctx, 274, 48, 76, 70, p.jumped ? `CALL 32!\n\nCRT "${p.crt}"` : 'WAIT\n\n展開中…', p.jumped && phaseT >= 0.55, '#52e3b6');

    if (this.stepIdx % 4 === 0) {
      this._packet(ctx, [[92, 83], [183, 83]], moveT, 'len=14', '#ffd166', '#332814');
    } else if (this.stepIdx % 4 === 1 || this.stepIdx % 4 === 2) {
      const tok = `I${Math.max(0, animLoaded - 1)}`;
      this._packet(ctx, [[92, 83], [140 + ((animLoaded % 4) * 26), 88]], (phaseT * 2.2) % 1, tok, '#7ee8ff', '#102836');
    } else {
      this._packet(ctx, [[220, 83], [308, 83]], moveT, 'PC=32', '#52e3b6', '#103429');
      this._flashRect(ctx, 274, 48, 76, 70, 5, this._pulseFlash(phaseT, 0.58, 0.3), '#52e3b6');
    }

    this._caption(ctx, p.msg, this.stepIdx, 4, p.jumped ? '#52e3b6' : '#ffd166');
  }

  // 55b: STACK_ABI (HI-RES 360×168 Moving Register/Stack Packets & Sliding SP Arrow)
  _drawCh5StackAbi(ctx) {
    const phases = [
      {
        stage: 0,
        fn: 'outer()',
        fnSub: 'PUSH R1',
        fnCol: '#52e3b6',
        r1: "'A'",
        r1Col: '#52e3b6',
        spFrom: 0,
        spTo: 1,
        slots: [
          { addr: 'EF', val: 'retM', role: '戻先', cls: 'normal' },
          { addr: 'EE', val: "'A'", role: '退避!', cls: 'save' },
          { addr: 'ED', val: '--', role: '空き', cls: 'dim' },
          { addr: 'EC', val: '--', role: '空き', cls: 'dim' },
        ],
        buf: ['--', '--'],
        bufOk: false,
        msg: '① outer() が PUSH R1 を実行 ▶ 値 \'A\' がスタック 0xEE へ移動し、SP が1段下がります。',
      },
      {
        stage: 1,
        fn: 'inner()',
        fnSub: "R1 ← 'B'",
        fnCol: '#ff7b82',
        r1: "'B'",
        r1Col: '#ff7b82',
        spFrom: 1,
        spTo: 3,
        slots: [
          { addr: 'EF', val: 'retM', role: '戻先', cls: 'normal' },
          { addr: 'EE', val: "'A'", role: '保護中', cls: 'save' },
          { addr: 'ED', val: 'retO', role: '戻先', cls: 'normal' },
          { addr: 'EC', val: "'B'", role: '一時', cls: 'clobber' },
        ],
        buf: ['--', '--'],
        bufOk: false,
        msg: '② inner() が R1 を \'B\' で上書き！ でも 0xEE に退避した \'A\' は無傷で残ります。',
      },
      {
        stage: 2,
        fn: 'outer()',
        fnSub: 'POP R1 → STR',
        fnCol: '#52e3b6',
        r1: "'A'",
        r1Col: '#52e3b6',
        spFrom: 3,
        spTo: 0,
        slots: [
          { addr: 'EF', val: 'retM', role: 'SPここ', cls: 'normal' },
          { addr: 'EE', val: "'A'", role: '復元済', cls: 'dim' },
          { addr: 'ED', val: 'retO', role: '解放済', cls: 'dim' },
          { addr: 'EC', val: "'B'", role: '解放済', cls: 'dim' },
        ],
        buf: ["'B'", "'A'"],
        bufOk: true,
        msg: '③ POP R1 で \'A\' をレジスタへ復元し、呼出元の安全領域 [0x60..61] に "BA" を保存！',
      },
      {
        stage: 3,
        fn: 'other()',
        fnSub: "0xEE ← '!'",
        fnCol: '#ff9a62',
        r1: "'!'",
        r1Col: '#ff9a62',
        spFrom: 0,
        spTo: 1,
        slots: [
          { addr: 'EF', val: 'retO', role: '戻先', cls: 'normal' },
          { addr: 'EE', val: "'!'", role: '上書!', cls: 'clobber' },
          { addr: 'ED', val: '--', role: '旧枠', cls: 'dim' },
          { addr: 'EC', val: '--', role: '旧枠', cls: 'dim' },
        ],
        buf: ["'B'", "'A'"],
        bufOk: true,
        msg: '④ 別の関数が旧スタック 0xEE を \'!\' で上書きしても、安全領域の "BA" はずっと無傷！',
      },
    ];
    const p = phases[this.stepIdx % 4];
    const phaseT = this._phaseT(0.68);
    const moveT = easeInOutQuad(Math.max(0, Math.min(1, (phaseT - 0.1) / 0.45)));
    const flashT = phaseT >= 0.55 ? Math.max(0, 1 - (phaseT - 0.55) / 0.35) : 0;

    // Left: Active Function & Live R1 Register
    this._chip(ctx, 10, 18, 86, 52, p.fn, p.fnSub, p.fnCol, true);
    ctx.save();
    ctx.fillStyle = '#122030';
    this._roundRect(ctx, 10, 88, 86, 56, 9);
    ctx.fill();
    ctx.strokeStyle = p.r1Col;
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#9ec0db';
    ctx.font = 'bold 9.5px monospace';
    ctx.fillText('レジスタ R1', 53, 104);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 21px ui-monospace, Menlo, monospace';
    ctx.fillText(p.stage === 2 && phaseT < 0.5 ? "'?'" : p.r1, 53, 128);
    ctx.restore();

    // Center: Hardware Stack (0xEF..0xEC) with smooth gliding SP arrow!
    const sx = 122;
    const sy = 14;
    const sw = 132;
    const sh = 140;
    ctx.save();
    ctx.fillStyle = '#0d1924';
    this._roundRect(ctx, sx, sy, sw, sh, 10);
    ctx.fill();
    ctx.strokeStyle = p.stage === 3 ? '#ff8c94' : 'rgba(255, 209, 102, 0.58)';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.fillStyle = '#ffe39b';
    ctx.font = 'bold 9.5px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('STACK ↓ (0xEF→EC)', sx + sw / 2, 28);

    const rowY = (idx) => 38 + idx * 27;
    const curSpIdx = p.spFrom + (p.spTo - p.spFrom) * moveT;
    const spY = rowY(curSpIdx) + 11.5;

    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.moveTo(sx - 10, spY - 6);
    ctx.lineTo(sx - 1, spY);
    ctx.lineTo(sx - 10, spY + 6);
    ctx.closePath();
    ctx.fill();

    p.slots.forEach((s, i) => {
      const y = rowY(i);
      const valHiddenBeforeArrive =
        (p.stage === 0 && i === 1 && phaseT < 0.55) || (p.stage === 3 && i === 1 && phaseT < 0.55);
      const cls = valHiddenBeforeArrive ? 'dim' : s.cls;
      ctx.fillStyle =
        cls === 'clobber'
          ? 'rgba(156, 36, 48, 0.85)'
          : cls === 'save'
            ? 'rgba(18, 104, 76, 0.85)'
            : '#142230';
      this._roundRect(ctx, sx + 8, y, sw - 16, 23, 5);
      ctx.fill();
      ctx.strokeStyle =
        cls === 'clobber' ? '#ff7b82' : cls === 'save' ? '#52e3b6' : '#30485e';
      ctx.lineWidth = cls === 'save' || cls === 'clobber' ? 1.5 : 1;
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#8db4d4';
      ctx.font = 'bold 9.5px monospace';
      ctx.fillText(`0x${s.addr}`, sx + 14, y + 11.8);

      ctx.textAlign = 'center';
      ctx.fillStyle = cls === 'dim' ? '#6c849c' : '#ffffff';
      ctx.font = 'bold 11.5px monospace';
      ctx.fillText(valHiddenBeforeArrive ? '--' : s.val, sx + 74, y + 11.8);

      ctx.textAlign = 'right';
      ctx.fillStyle = cls === 'clobber' ? '#ffb8bd' : cls === 'save' ? '#9cffdc' : '#85a6c2';
      ctx.font = 'bold 8.5px -apple-system, sans-serif';
      ctx.fillText(valHiddenBeforeArrive ? '' : s.role, sx + sw - 14, y + 11.8);
    });
    ctx.restore();

    // Right: Safe Caller Buffer [0x60..0x61]
    const bx = 272;
    const by = 28;
    const bw = 78;
    const bh = 112;
    ctx.save();
    ctx.fillStyle = p.bufOk ? 'rgba(14, 58, 46, 0.92)' : '#0f1b27';
    this._roundRect(ctx, bx, by, bw, bh, 10);
    ctx.fill();
    ctx.strokeStyle = p.bufOk ? '#52e3b6' : '#365068';
    ctx.lineWidth = p.bufOk ? 2 : 1.3;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = p.bufOk ? '#9effdd' : '#8da9c4';
    ctx.font = 'bold 9.5px -apple-system, sans-serif';
    ctx.fillText('安全領域', bx + bw / 2, 46);
    ctx.font = 'bold 8.5px monospace';
    ctx.fillText('0x60..61', bx + bw / 2, 58);

    for (let i = 0; i < 2; i++) {
      const cy = 68 + i * 28;
      ctx.fillStyle = p.bufOk ? 'rgba(24, 120, 88, 0.9)' : '#172534';
      this._roundRect(ctx, bx + 10, cy, bw - 20, 23, 5);
      ctx.fill();
      ctx.strokeStyle = p.bufOk ? '#7effcf' : '#334b61';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = p.bufOk ? '#ffffff' : '#658099';
      ctx.font = 'bold 12px monospace';
      ctx.fillText(p.buf[i], bx + bw / 2, cy + 12);
    }
    ctx.fillStyle = p.bufOk ? '#8fffdc' : '#718da6';
    ctx.font = 'bold 9px -apple-system, sans-serif';
    ctx.fillText(p.bufOk ? '✓ 無傷!' : '待機中', bx + bw / 2, 131);
    ctx.restore();

    // Animated Data Packets traveling between R1, Stack 0xEE, and Buffer!
    if (p.stage === 0) {
      this._packet(ctx, [[53, 108], [196, rowY(1) + 12]], moveT, "'A'", '#52e3b6', '#103429');
      this._flashRect(ctx, sx + 8, rowY(1), sw - 16, 23, 5, flashT, '#52e3b6');
    } else if (p.stage === 1) {
      this._packet(ctx, [[53, 44], [53, 118]], moveT, "'B'", '#ff7b82', '#3a1a22');
      this._flashRect(ctx, 10, 88, 86, 56, 9, flashT, '#ff7b82');
    } else if (p.stage === 2) {
      this._packet(ctx, [[196, rowY(1) + 12], [53, 118]], Math.min(1, moveT * 1.1), "'A'", '#52e3b6', '#103429');
      if (phaseT >= 0.45) {
        const bT = easeInOutQuad(Math.min(1, (phaseT - 0.45) / 0.32));
        this._packet(ctx, [[96, 118], [bx + bw / 2, 108]], bT, '"BA"', '#ffd166', '#332814');
      }
      this._flashRect(ctx, bx, by, bw, bh, 10, flashT, '#52e3b6');
    } else {
      this._packet(ctx, [[53, 44], [196, rowY(1) + 12]], moveT, "'!'", '#ff7b82', '#3a1a22');
      this._flashRect(ctx, sx + 8, rowY(1), sw - 16, 23, 5, flashT, '#ff7b82');
    }

    this._caption(ctx, p.msg, this.stepIdx, 4, p.stage === 3 ? '#52e3b6' : p.fnCol);
  }

  // 55c: MALLOC_STRDUP (HI-RES 360×168 Heap Copy / Mutate / OOM Bounce / Free+Reuse)
  _drawCh5MallocStrdup(ctx) {
    const phases = [
      { stage: 0, c0Used: true, c0Txt: 'OK\\0', c1Used: false, c1Txt: '????', badge: 'p1 = 0x71', accent: '#52e3b6', msg: '① strdup(0x50) ▶ malloc が CHUNK 0 [0x70]=1 を確保し "OK\\0" を複製！' },
      { stage: 1, c0Used: true, c0Txt: 'MK\\0', c1Used: false, c1Txt: '????', badge: '*p1 ← \'M\'', accent: '#ffd166', msg: '② ヒープ複製側 *p1 だけ \'M\' に改変 ▶ 静的 "OK" は無傷、独立保持！' },
      { stage: 2, c0Used: true, c0Txt: 'MK\\0', c1Used: true, c1Txt: 'USED', badge: 'OOM → 0 (!)', accent: '#ff7b82', msg: '③ 2区画とも満杯で3回目の malloc ▶ 0 (OOM "!") を返して安全拒否！' },
      { stage: 3, c0Used: true, c0Txt: 'REUSE!', c1Used: true, c1Txt: 'USED', badge: 'free→p4==p1', accent: '#52e3b6', msg: '④ free(p1) で [0x70]←0 解放 ▶ 次の malloc が 0x71 を再利用 ("R")！' },
    ];
    const p = phases[this.stepIdx % 4];
    const phaseT = this._phaseT(0.7);
    const moveT = this._easeMove(phaseT, 0.1, 0.5);

    // Left: Static source string [0x50..0x52]
    this._box(ctx, 10, 34, 86, 100, 9, '#0f1f2e', '#7ee8ff', 1.6);
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#9be8ff';
    ctx.font = 'bold 9px monospace';
    ctx.fillText('静的 0x50..52', 53, 52);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 16px ui-monospace, Menlo, monospace';
    ctx.fillText('"OK\\0"', 53, 86);
    ctx.fillStyle = '#7effcf';
    ctx.font = 'bold 9.5px -apple-system, sans-serif';
    ctx.fillText('✓ 常に無傷!', 53, 118);
    ctx.restore();

    this._wire(ctx, [[96, 84], [118, 52]], p.stage === 0 || p.stage === 1, p.accent);

    const drawChunk = (y, title, hdrHex, used, payload, highlight, isReuse) => {
      const fill = used
        ? (highlight && p.stage === 1 ? 'rgba(104, 70, 18, 0.85)' : p.stage === 2 && !highlight ? 'rgba(104, 66, 18, 0.82)' : 'rgba(20, 68, 56, 0.85)')
        : '#121d28';
      this._box(ctx, 118, y, 146, 58, 9, fill, highlight ? p.accent : used ? '#ffd166' : '#3a5066', highlight ? 2 : 1.3, highlight ? p.accent : '');

      this._box(ctx, 126, y + 10, 48, 38, 6, used ? (isReuse ? '#1f8a65' : '#9c6318') : '#1c3b36', used ? (isReuse ? '#7effcf' : '#ffd166') : '#52e3b6', 1.2);
      ctx.save();
      ctx.textAlign = 'center';
      ctx.fillStyle = '#dceeff';
      ctx.font = 'bold 9px monospace';
      ctx.fillText(hdrHex, 150, y + 25);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 9.5px monospace';
      ctx.fillText(used ? (isReuse ? '0→1' : 'USED') : 'FREE', 150, y + 40);

      ctx.textAlign = 'left';
      ctx.fillStyle = '#9ec0da';
      ctx.font = 'bold 8.5px monospace';
      ctx.fillText(title, 182, y + 23);
      ctx.fillStyle = used ? '#ffffff' : '#657e96';
      ctx.font = 'bold 13.5px monospace';
      ctx.fillText(payload, 182, y + 42);
      ctx.restore();
    };

    drawChunk(18, 'CHUNK 0 (0x71~)', '0x70', p.c0Used, p.stage === 0 && phaseT < 0.5 ? '....' : p.c0Txt, p.stage !== 2, p.stage === 3);
    drawChunk(92, 'CHUNK 1 (0x81~)', '0x80', p.c1Used, p.c1Txt, p.stage === 2, false);

    this._wire(ctx, [[264, 84], [280, 84]], true, p.accent);
    this._pill(
      ctx,
      280,
      36,
      72,
      96,
      `${p.badge}\n\nCRT\n${p.stage === 0 ? '"OK"' : p.stage === 1 ? 'OK:MK' : p.stage === 2 ? 'OK:MK:!' : 'OK:MK:!R'}`,
      true,
      p.accent
    );

    if (p.stage === 0) {
      this._packet(ctx, [[53, 84], [210, 48]], moveT, '"OK"', '#52e3b6', '#103429');
    } else if (p.stage === 1) {
      this._packet(ctx, [[280, 50], [210, 48]], moveT, "'M'", '#ffd166', '#332814');
      this._flashRect(ctx, 118, 18, 146, 58, 9, this._pulseFlash(phaseT, 0.58, 0.3), '#ffd166');
    } else if (p.stage === 2) {
      const bt = phaseT < 0.45 ? this._easeMove(phaseT, 0.08, 0.34) : 1 - this._easeMove(phaseT, 0.45, 0.32);
      this._packet(ctx, [[96, 84], [116, 120]], bt, '満杯!', '#ff7b82', '#3a1a22');
      this._badge(ctx, 142, 76, 98, 16, '× OOM拒否 (0)', '#ff7b82', '#31141a');
    } else {
      this._packet(ctx, [[280, 50], [150, 48]], moveT, 'free→再利用', '#52e3b6', '#103429');
      this._flashRect(ctx, 118, 18, 146, 58, 9, this._pulseFlash(phaseT, 0.58, 0.32), '#52e3b6');
    }

    this._caption(ctx, p.msg, this.stepIdx, 4, p.accent);
  }

  // 56: KALLOC_MAP — 4-Slot Physical Bitmap Allocator (HI-RES 360×168 Sweep Cursor)
  _drawCh5KallocMap(ctx) {
    const phases = [
      { slots: [1, 0, 1, 0], before: 0, focus: 1, act: 'kalloc()', out: 'SLOT 1', msg: '① 初期ビットマップ [1,0,1,0] ▶ 先頭から空き(0)を走査し SLOT 1 を確保！' },
      { slots: [1, 1, 1, 0], before: 0, focus: 3, act: 'kalloc()', out: 'SLOT 3', msg: '② 次の kalloc() ▶ 0..2 は使用中(1)、空き SLOT 3 を発見し 1 に更新！' },
      { slots: [0, 1, 1, 1], before: 1, focus: 0, act: 'kfree(0)', out: '0→FREE', msg: '③ kfree(0) ▶ 終了プロセスの SLOT 0 へ 0 を書き戻し再利用可能に！' },
      { slots: [1, 1, 1, 1], before: 0, focus: 0, act: 'kalloc()', out: 'SLOT 0!', msg: '④ 再確保 kalloc() ▶ 解放された SLOT 0 を即座に再利用 → CRT "130"！' },
    ];
    const p = phases[this.stepIdx % 4];
    const phaseT = this._phaseT(0.72);
    const col = p.act.startsWith('kfree') ? '#56ccf2' : '#52e3b6';

    this._pill(ctx, 10, 56, 82, 56, `${p.act}\n\n→ ${p.out}`, true, col);
    this._wire(ctx, [[92, 84], [108, 84]], true, col);

    const scanIdx = Math.min(p.focus, Math.floor((phaseT / 0.56) * (p.focus + 1)));
    const settled = phaseT >= 0.56;

    for (let i = 0; i < 4; i++) {
      const isFocus = p.focus === i;
      const val = isFocus && !settled ? p.before : p.slots[i];
      const used = val === 1;
      const x = 108 + i * 62;
      const scanning = !settled && i === scanIdx;
      this._box(
        ctx,
        x,
        34,
        56,
        96,
        8,
        used ? 'rgba(130, 82, 20, 0.85)' : 'rgba(16, 86, 62, 0.88)',
        scanning ? '#ffffff' : isFocus && settled ? col : used ? '#ffd166' : '#52e3b6',
        scanning || (isFocus && settled) ? 2.2 : 1.3,
        scanning || (isFocus && settled) ? col : ''
      );
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#d4e8f8';
      ctx.font = 'bold 9.5px monospace';
      ctx.fillText(`SLOT ${i}`, x + 28, 52);
      ctx.fillStyle = used ? '#ffe39b' : '#96ffda';
      ctx.font = 'bold 13px monospace';
      ctx.fillText(used ? 'USED' : 'FREE', x + 28, 82);
      ctx.fillStyle = '#99b8d0';
      ctx.font = 'bold 9px monospace';
      ctx.fillText(`0x6${i}=${val}`, x + 28, 112);
      ctx.restore();

      if (scanning) {
        this._badge(ctx, x + 6, 12, 44, 17, '探索↓', '#ffd166', '#261e12');
      } else if (isFocus && settled) {
        this._badge(ctx, x + 4, 12, 48, 17, p.act.startsWith('kfree') ? '解放!' : '確保!', col, '#0e2820');
      }
    }

    if (settled) {
      this._flashRect(ctx, 108 + p.focus * 62, 34, 56, 96, 8, this._pulseFlash(phaseT, 0.56, 0.34), col);
    }
    this._badge(ctx, 128, 142, 168, 18, `Bitmap: [${p.slots.join(',')}]`, col, '#0f1c2b');
    this._caption(ctx, p.msg, this.stepIdx, 4, col);
  }

  // 57: HEAP_SBRK — Heap ↑ (BRK) vs ↓ Stack (SP) Collision Guard (HI-RES 360×168)
  _drawCh5HeapSbrk(ctx) {
    const phases = [
      { brkFrom: 46, brkTo: 46, sp: 62, req: 6, status: 'ok', msg: '① 初期空間(LIMIT=64): BRK=46, SP=62 (空き16B) ▶ sbrk(+6) を要求！' },
      { brkFrom: 46, brkTo: 52, sp: 62, req: 0, status: 'ok', msg: '② 46+6=52 <= SP(62) ▶ 安全なので許可！ BRK=52へ拡張し "H" を書込！' },
      { brkFrom: 52, brkTo: 52, sp: 62, req: 14, status: 'oom', msg: '③ sbrk(+14) 要求 ▶ 52+14=66 > SP(62)！ 衝突を検知し OOM拒否("!")！' },
      { brkFrom: 52, brkTo: 52, sp: 64, req: 0, status: 'safe', msg: '④ スタック無傷 ▶ POP で退避値 "S" を復元 → CRT "H!S" 安全完了！' },
    ];
    const p = phases[this.stepIdx % 4];
    const phaseT = this._phaseT(0.72);
    const moveT = this._easeMove(phaseT, 0.1, 0.58);
    const curBrk = p.brkFrom + (p.brkTo - p.brkFrom) * moveT;

    const barX = 16;
    const barY = 52;
    const barW = 328;
    const barH = 56;
    const toX = (v) => barX + Math.round((v / 64) * barW);

    this._box(ctx, barX, barY, barW, barH, 8, '#0e1925', p.status === 'oom' ? '#ff6b72' : '#56ccf2', 1.8);
    const codeEnd = toX(46);
    ctx.save();
    ctx.fillStyle = 'rgba(54, 88, 122, 0.72)';
    ctx.fillRect(barX + 1, barY + 1, codeEnd - barX - 1, barH - 2);
    ctx.fillStyle = '#cce4fa';
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('USER CODE (0..45)', (barX + codeEnd) / 2, barY + barH / 2);

    const brkX = toX(curBrk);
    if (brkX > codeEnd) {
      ctx.fillStyle = 'rgba(42, 168, 120, 0.88)';
      ctx.fillRect(codeEnd, barY + 1, brkX - codeEnd, barH - 2);
      ctx.fillStyle = '#ecfff8';
      ctx.font = 'bold 9.5px monospace';
      ctx.fillText('HEAP↑', (codeEnd + brkX) / 2, barY + barH / 2);
    }

    if (p.status === 'oom') {
      const reqVal = curBrk + p.req * moveT;
      const reqEnd = Math.min(barX + barW - 1, toX(Math.min(64, reqVal)));
      ctx.fillStyle = 'rgba(220, 48, 64, 0.54)';
      ctx.fillRect(brkX, barY + 2, reqEnd - brkX, barH - 4);
      ctx.strokeStyle = '#ff7b82';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 3]);
      ctx.strokeRect(brkX, barY + 2, reqEnd - brkX, barH - 4);
      ctx.setLineDash([]);
      if (moveT > 0.5) {
        this._badge(ctx, barX + barW - 110, 18, 108, 22, '× SPと衝突!', '#ff7b82', '#31141a');
      }
    }

    const spX = toX(p.sp);
    if (spX < barX + barW) {
      ctx.fillStyle = 'rgba(186, 128, 32, 0.86)';
      ctx.fillRect(spX, barY + 1, barX + barW - spX - 1, barH - 2);
    }
    ctx.restore();

    this._badge(ctx, brkX - 32, 24, 64, 20, `BRK=${Math.round(curBrk)}`, '#52e3b6', '#0e2820');
    this._badge(ctx, Math.min(barX + barW - 60, spX - 28), 118, 60, 20, `SP=${p.sp}`, '#ffd166', '#28200e');

    this._pill(
      ctx,
      16,
      118,
      198,
      30,
      p.status === 'oom' ? 'SHIELD OOM拒否 (BRK+14>SP)' : p.status === 'safe' ? '✓ スタック無傷 "H!S"' : `空き領域: ${Math.max(0, Math.round(p.sp - curBrk))}B`,
      true,
      p.status === 'oom' ? '#ff6b72' : '#52e3b6'
    );
    this._caption(ctx, p.msg, this.stepIdx, 4, p.status === 'oom' ? '#ff7b82' : '#52e3b6');
  }

  // 58: SYSCALL_MUX — Multi-Syscall Dispatcher (HI-RES 360×168)
  _drawCh5SyscallMux(ctx) {
    const phases = [
      { num: 2, active: 1, msg: '① R0=2 (SYS_READ) ▶ キーボード 0xF1 から1文字取得し R1 で返却！' },
      { num: 1, active: 0, msg: '② R0=1 (SYS_WRITE) ▶ R1 の文字を緑色 CRT 0xF0 へ代行出力し IRET！' },
      { num: 3, active: 2, msg: '③ R0=3 (SYS_EXIT) ▶ 入力終了(0)を検知 → カーネルが安全に HALT！' },
    ];
    const p = phases[this.stepIdx % 3];
    const phaseT = this._phaseT(0.68);
    const inT = this._easeMove(phaseT, 0.04, 0.34);
    const outT = this._easeMove(phaseT, 0.44, 0.38);
    const routes = [
      { lbl: '1: WRITE → CRT', y: 24, c: '#52e3b6' },
      { lbl: '2: READ ← KB', y: 68, c: '#ffd166' },
      { lbl: '3: EXIT → HALT', y: 112, c: '#ff8a7a' },
    ];

    this._pill(ctx, 10, 52, 82, 64, `USER K=0\nSYSCALL\nR0 = ${p.num}`, true, '#c89bff');
    this._wire(ctx, [[92, 84], [116, 84]], true, '#c89bff');
    this._chip(ctx, 116, 40, 82, 88, '0x08 MUX', 'R0 分岐判定', '#7ee8ff', true);

    routes.forEach((r, i) => {
      const on = p.active === i;
      const pts = [[198, 56 + i * 28], [224, r.y + 18]];
      this._wire(ctx, pts, on && phaseT >= 0.4, r.c);
      this._pill(ctx, 224, r.y, 126, 36, r.lbl, on && phaseT >= 0.72, r.c);
    });

    if (phaseT < 0.4) {
      this._packet(ctx, [[92, 84], [156, 84]], inT, `R0=${p.num}`, '#c89bff', '#2c1c42');
    } else {
      const r = routes[p.active];
      this._packet(ctx, [[198, 56 + p.active * 28], [286, r.y + 18]], outT, String(p.num), r.c, '#152436');
      this._flashRect(ctx, 224, r.y, 126, 36, 5, this._pulseFlash(phaseT, 0.72, 0.25), r.c);
    }

    this._caption(ctx, p.msg, this.stepIdx, 3, routes[p.active].c);
  }

  // 59: PCB_CTX_SW — PCB Context Switch + vDSO Trampoline (HI-RES 360×168)
  _drawCh5PcbCtx(ctx) {
    const phases = [
      { stage: 0, msg: '① Proc 0 ("A") が YIELD ▶ save_ctx が R0..R3・SP・EPC を PCB 0 へ退避！' },
      { stage: 1, msg: '② restore_ctx が PCB 1 の BASE=0xA4 を MMU へ設定し [EPC, R0] を積む！' },
      { stage: 2, msg: '③ SYSCALL 0 → IRET ▶ vDSO (POP R0; RET) で Proc 1 へ無傷復帰！' },
      { stage: 3, msg: '④ 交互に切替完了 ▶ レジスタもスタックも一切壊さず CRT "A1B2"！' },
    ];
    const p = phases[this.stepIdx % 4];
    const phaseT = this._phaseT(0.68);
    const moveT = this._easeMove(phaseT, 0.1, 0.56);

    const p0On = p.stage === 0 || p.stage === 3;
    const p1On = p.stage >= 1;
    this._chip(ctx, 10, 26, 98, 50, 'PCB 0 (A→B)', 'BASE: 0x80', '#7ee8ff', p0On);
    this._chip(ctx, 10, 92, 98, 50, 'PCB 1 (1→2)', 'BASE: 0xA4', '#ffd166', p1On);

    this._wire(ctx, [[108, 51], [134, 72]], p.stage === 0 || p.stage === 3, '#7ee8ff');
    this._wire(ctx, [[108, 117], [134, 96]], p.stage >= 1, '#ffd166');

    this._chip(ctx, 134, 34, 98, 100, 'CTX SWITCH', p.stage === 0 ? 'save_ctx' : 'MMU+SP切替', '#c89bff', true);
    this._wire(ctx, [[232, 84], [254, 84]], p.stage >= 2, '#52e3b6');
    this._pill(ctx, 254, 34, 98, 100, p.stage >= 2 ? 'vDSO復帰\n\nPOP R0\nRET → K=0' : '退避・準備\n\n[EPC, R0]\nPUSH完了', p.stage >= 2, '#52e3b6');

    if (p.stage === 0) {
      this._packet(ctx, [[183, 84], [59, 51]], moveT, 'save', '#7ee8ff', '#102836');
    } else if (p.stage === 1) {
      this._packet(ctx, [[59, 117], [183, 84]], moveT, 'restore', '#ffd166', '#332814');
    } else if (p.stage === 2) {
      this._packet(ctx, [[183, 84], [302, 84]], moveT, 'IRET!', '#52e3b6', '#103429');
    } else {
      this._packet(ctx, [[59, 51], [183, 84], [59, 117]], (this.time * 0.55) % 1, 'A↔1', '#52e3b6', '#103429');
    }
    this._caption(ctx, p.msg, this.stepIdx, 4, p.stage >= 2 ? '#52e3b6' : '#c89bff');
  }

  // 60: RR_SCHED — Preemptive Timer IRQ Round-Robin Scheduler (HI-RES 360×168)
  _drawCh5RrSched(ctx) {
    const phases = [
      { pid: 0, irq: false, crt: 'W', msg: '① Proc 0 (気象W) 実行中 ▶ 自ら譲らない無限ループでもタイマーが減算！' },
      { pid: 0, irq: true, crt: 'W', msg: '② TMR_IRQ 発火(0x04)！ ▶ ハードウェアが強制割込 → save_ctx → sched_next！' },
      { pid: 1, irq: false, crt: 'WP', msg: '③ sched_next (240−cur) ▶ Proc 1 (電力P) へ強制切替！ 電力制御も動く！' },
      { pid: 1, irq: true, crt: 'WPWPPP', msg: '④ 一定拍ごとに W ↔ P を自動交代 ▶ 1つのCPUで並列稼働 "WPWPPP"！' },
    ];
    const p = phases[this.stepIdx % 4];
    const phaseT = this._phaseT(0.68);
    const moveT = this._easeMove(phaseT, 0.08, 0.56);

    this._chip(ctx, 10, 34, 84, 84, 'TMR_IRQ', p.irq ? 'IRQ=1!' : 'CNT 減算中', '#52e3b6', p.irq);
    // Live shrinking timer bar underneath TMR_IRQ!
    const frac = p.irq ? 0.05 : Math.max(0.08, 1 - phaseT * 0.85);
    this._box(ctx, 14, 126, 76, 12, 6, '#13212f', '#385168', 1);
    ctx.save();
    ctx.fillStyle = p.irq ? '#ff7b82' : '#52e3b6';
    this._roundRect(ctx, 15, 127, Math.max(4, 74 * frac), 10, 5);
    ctx.fill();
    ctx.restore();

    this._wire(ctx, [[94, 76], [120, 76]], p.irq, '#52e3b6');
    this._chip(ctx, 120, 36, 94, 80, 'sched_next', '240 − cur_pcb', '#7ee8ff', true);

    this._wire(ctx, [[214, 58], [238, 46]], p.pid === 0, '#7ee8ff');
    this._wire(ctx, [[214, 94], [238, 106]], p.pid === 1, '#ffd166');

    this._pill(ctx, 238, 24, 114, 44, `P0: 気象 "W"${p.pid === 0 ? '\n◂ RUN' : ''}`, p.pid === 0, '#7ee8ff');
    this._pill(ctx, 238, 84, 114, 44, `P1: 電力 "P"${p.pid === 1 ? '\n◂ RUN' : ''}`, p.pid === 1, '#ffd166');
    this._badge(ctx, 126, 136, 184, 20, `CRT 履歴: "${p.crt}"`, '#52e3b6', '#0e2820');

    if (p.irq) {
      this._packet(ctx, [[94, 76], [167, 76]], moveT, 'IRQ', '#52e3b6', '#103429');
      this._flashRect(ctx, 120, 36, 94, 80, 6, this._pulseFlash(phaseT, 0.52, 0.3), '#52e3b6');
    } else {
      const targetY = p.pid === 0 ? 46 : 106;
      this._packet(ctx, [[167, 76], [238, targetY]], moveT, p.pid === 0 ? 'W' : 'P', p.pid === 0 ? '#7ee8ff' : '#ffd166', '#152436');
    }
    this._caption(ctx, p.msg, this.stepIdx, 4, p.irq ? '#52e3b6' : '#7ee8ff');
  }

  // 61: FAULT_ISOLATE — Faulty Process Isolation (HI-RES 360×168)
  _drawCh5FaultIsolate(ctx) {
    const phases = [
      { rogueDead: false, fault: true, crt: 'ARB', msg: '① 磁気嵐で暴走した P1 が CRT 0xF0 へ不正攻撃("X") ▶ MMU+PRIVが物理遮断！' },
      { rogueDead: true, fault: true, crt: 'ARB!', msg: '② 0x0C FAULT処理 ▶ P1 を DEAD(0) にして SLOT1 を kfree、警告 "!" 出力！' },
      { rogueDead: true, fault: false, crt: 'ARB!K', msg: '③ HALTせず sched_next へ復帰 ▶ 無事な生命維持 P0 が完走 → "ARB!K"！' },
    ];
    const p = phases[this.stepIdx % 3];
    const phaseT = this._phaseT(0.68);
    const moveT = this._easeMove(phaseT, 0.08, 0.5);

    this._chip(ctx, 10, 26, 98, 48, 'P0 生命維持', 'READY / RUN', '#52e3b6', !p.fault);
    this._chip(ctx, 10, 94, 98, 48, p.rogueDead ? 'P1 隔離済' : 'P1 暴走攻撃!', p.rogueDead ? 'DEAD / FREE' : 'STOR [0xF0] X', '#ff7b82', !p.rogueDead);

    this._wire(ctx, [[108, 50], [138, 70]], !p.fault, '#52e3b6');
    this._wire(ctx, [[108, 118], [138, 98]], p.fault, '#ff7b82');

    this._chip(ctx, 138, 34, 100, 100, '0x0C 隔離盾', p.rogueDead ? 'kill + kfree' : 'SAFE=0 遮断', p.fault ? '#ff7b82' : '#52e3b6', true);
    this._wire(ctx, [[238, 84], [262, 84]], true, p.fault ? '#ffd166' : '#52e3b6');
    this._pill(ctx, 262, 42, 88, 84, `CRT出力\n\n"${p.crt}"`, true, p.fault ? '#ffd166' : '#52e3b6');

    if (this.stepIdx % 3 === 0) {
      const hitT = Math.min(1, Math.max(0, (phaseT - 0.1) / 0.3));
      const bT = Math.max(0, Math.min(1, (phaseT - 0.4) / 0.3));
      if (bT === 0) {
        this._packet(ctx, [[108, 118], [138, 98]], easeOutCubic(hitT), '"X"', '#ff7b82', '#3a1a22');
      } else {
        this._packet(ctx, [[138, 98], [96, 146]], easeOutCubic(bT), '× 遮断!', '#ff7b82', '#3a1a22');
      }
      this._flashRect(ctx, 138, 34, 100, 100, 6, this._pulseFlash(phaseT, 0.36, 0.28), '#ff7b82');
    } else if (this.stepIdx % 3 === 1) {
      this._packet(ctx, [[238, 84], [306, 84]], moveT, '"!"', '#ffd166', '#332814');
      this._flashRect(ctx, 10, 94, 98, 48, 6, this._pulseFlash(phaseT, 0.5, 0.35), '#ff7b82');
    } else {
      this._packet(ctx, [[108, 50], [188, 84], [306, 84]], moveT, '"K" ✓', '#52e3b6', '#103429');
    }
    this._caption(ctx, p.msg, this.stepIdx, 3, p.fault ? '#ff7b82' : '#52e3b6');
  }

  // 62: ARK_KERNEL_CORE — Integrated 4-Pillar Microkernel (HI-RES 360×168)
  _drawCh5KernelCore(ctx) {
    const phases = [
      { pillar: 0, msg: '① 起動＋確保 ▶ kalloc で Slot0 を確保し DISK 0xF2 から防衛アプリを展開！' },
      { pillar: 1, msg: '② 割込並列 ▶ TMR_IRQ と SYSCALL が2プロセスを自動交代しながら実行！' },
      { pillar: 2, msg: '③ 異常隔離 ▶ 暴走タスクを 0x0C で即殺＆kfree、シェルターは止まらない！' },
      { pillar: 3, msg: '④ 統合完結 ▶ 4本柱のマイクロカーネルが 12,588 MOSFET 上で完全稼働！' },
    ];
    const p = phases[this.stepIdx % 4];
    const phaseT = this._phaseT(0.68);
    const moveT = this._easeMove(phaseT, 0.1, 0.56);

    const pillars = [
      { x: 10, y: 24, t: 'DISK起動', s: '0xF2→RAM', c: '#ffd166' },
      { x: 10, y: 94, t: 'kalloc/free', s: 'Slot管理', c: '#52e3b6' },
      { x: 256, y: 24, t: 'RRマルチ', s: 'IRQ+SYS', c: '#7ee8ff' },
      { x: 256, y: 94, t: '異常隔離', s: '0x0C防衛', c: '#ff7b82' },
    ];

    pillars.forEach((pl, i) => {
      const on = p.pillar === 3 || p.pillar === i;
      this._chip(ctx, pl.x, pl.y, 94, 48, pl.t, pl.s, pl.c, on);
      const pts = i < 2 ? [[104, pl.y + 24], [132, 84]] : [[228, 84], [256, pl.y + 24]];
      this._wire(ctx, pts, on, pl.c);
      if (on) {
        const tok = i === 0 ? 'OS' : i === 1 ? 'MEM' : i === 2 ? 'IRQ' : 'SHLD';
        this._packet(ctx, pts, (moveT + i * 0.12) % 1, tok, pl.c, '#152436');
      }
    });

    this._chip(ctx, 132, 38, 96, 92, 'ARK-OS', 'KERNEL CORE', '#c89bff', true);
    this._flashRect(ctx, 132, 38, 96, 92, 6, p.pillar === 3 ? 0.5 + 0.4 * Math.sin(this.time * 5) : this._pulseFlash(phaseT, 0.58, 0.28), p.pillar === 3 ? '#52e3b6' : '#c89bff');
    this._caption(ctx, p.msg, this.stepIdx, 4, p.pillar === 3 ? '#52e3b6' : pillars[p.pillar].c);
  }

  // =========================================================================
  // CHAPTER 6 LIVE DIAGRAMS (UNIX ENVIRONMENT ARK-OS, STAGES 63–68)
  // =========================================================================

  // 63: FORK_CLONE — RAM_BANK Copy + MMU Dual-PA Isolation (HI-RES 360×168)
  _drawCh6ForkClone(ctx) {
    const phases = [
      { stage: 0, bank: 1, msg: '① RAM_BANK[0xFA]←1 ▶ Bank1親砂場(0x40..6F)を子砂場(0x80..AF)へ48B複製！' },
      { stage: 1, bank: 0, msg: '② RAM_BANK←0 ▶ 同じSYSCALLから 親R0=1 / 子R0=0 の異なる返り値で復帰！' },
      { stage: 2, bank: 1, msg: '③ 子が仮想番地 VA 37 を \'X\' へ書換 ▶ MMU変換で子物理 B1[0xA5] だけ変化！' },
      { stage: 3, bank: 1, msg: '④ 親の同じ VA 37 は B1[0x65]=\'A\' のまま無傷！ ▶ CRT "XRK7:ARK7" 実証！' },
    ];
    const p = phases[this.stepIdx % 4];
    const phaseT = this._phaseT(0.68);
    const moveT = this._easeMove(phaseT, 0.1, 0.56);
    const copied = p.stage >= 1;
    const mutated = p.stage >= 2;

    this._chip(ctx, 10, 24, 96, 52, '親 0x40 (R0=1)', "VA37→0x65 'A'", '#7ee8ff', p.stage === 0 || p.stage === 3);
    this._chip(ctx, 10, 92, 96, 52, '子 0x80 (R0=0)', mutated ? "VA37→0xA5 'X'!" : copied ? "VA37→0xA5 'A'" : '未複製 (空)', mutated ? '#ffd166' : '#52e3b6', p.stage >= 1);

    this._wire(ctx, [[106, 50], [132, 72]], p.stage === 0 || p.stage === 3, '#7ee8ff');
    this._wire(ctx, [[106, 118], [132, 96]], p.stage >= 1, mutated ? '#ffd166' : '#52e3b6');

    this._chip(ctx, 132, 34, 98, 100, 'RAM_BANK', p.stage === 0 ? '0xFA=1 複製中' : p.stage === 1 ? '0xFA=0 PCB更新' : 'MMU 物理分離', p.bank ? '#52e3b6' : '#c89bff', true);
    this._wire(ctx, [[230, 84], [254, 84]], p.stage >= 2, '#52e3b6');
    this._pill(
      ctx,
      254,
      30,
      98,
      108,
      p.stage === 0
        ? 'Bank 1 Copy\n0x40 → 0x80\n48 Bytes'
        : p.stage === 1
          ? 'fork() 返り値\n\n親: R0 = 1\n子: R0 = 0'
          : p.stage === 2
            ? "子 VA37='X'\nB1[0xA5]←'X'\n親0x65は無傷!"
            : '✓ 物理分離!\n\n子 "XRK7"\n親 ":ARK7"',
      p.stage >= 2,
      p.stage === 3 ? '#52e3b6' : '#ffd166'
    );

    if (p.stage === 0) {
      this._packet(ctx, [[58, 50], [181, 84], [58, 118]], moveT, '48B複製', '#7ee8ff', '#102836');
    } else if (p.stage === 1) {
      this._packet(ctx, [[181, 84], [58, 50]], moveT, 'R0=1', '#7ee8ff', '#102836');
      this._packet(ctx, [[181, 84], [58, 118]], moveT, 'R0=0', '#52e3b6', '#103429');
    } else if (p.stage === 2) {
      this._packet(ctx, [[58, 118], [302, 84]], moveT, "0xA5←'X'", '#ffd166', '#332814');
      this._flashRect(ctx, 10, 92, 96, 52, 6, this._pulseFlash(phaseT, 0.56, 0.3), '#ffd166');
    } else {
      this._flashRect(ctx, 10, 24, 96, 52, 6, this._pulseFlash(phaseT, 0.5, 0.34), '#7ee8ff');
    }
    this._caption(ctx, p.msg, this.stepIdx, 4, p.stage === 3 ? '#52e3b6' : p.stage === 2 ? '#ffd166' : '#7ee8ff');
  }

  // 64: WAIT_IO — Blocking read(), WAIT_IO Queue & Delayed Key Wakeup (HI-RES 360×168)
  _drawCh6WaitIo(ctx) {
    const phases = [
      { aState: 'WAIT_IO', bRun: false, kb: '空', msg: '① Aが SYS_READ ▶ KB[0xF1]が空なので A を WAIT_IO(2) へ眠らせる！' },
      { aState: 'WAIT_IO', bRun: true, kb: '空', msg: '② AはCPUを占有せず停止 ▶ その間に B が稼働して "B1" を先行出力！' },
      { aState: 'READY!', bRun: false, kb: "'K'着!", msg: "③ 遅延キー 'K','!' 到着 ＋ TMR_IRQ ▶ KB読込→PCB0.r1配達→AをREADY(1)起床！" },
      { aState: 'RUN→EXIT', bRun: true, kb: '即返却!', msg: '④ 2文字目\'!\'は即IRET返却 ▶ A完走後にBが"2"を出力 → "B1A:K!2"！' },
    ];
    const stIdx = this.stepIdx % 4;
    const p = phases[stIdx];
    const phaseT = this._phaseT(0.68);
    const moveT = this._easeMove(phaseT, 0.1, 0.56);

    this._chip(ctx, 10, 24, 98, 52, 'Proc A (0x40)', p.aState, stIdx <= 1 ? '#c89bff' : '#52e3b6', stIdx === 0 || stIdx >= 2);
    this._chip(ctx, 10, 92, 98, 52, 'Proc B (0x80)', p.bRun ? '▸ RUN 演算中' : '待機 (READY)', '#7ee8ff', p.bRun);

    this._wire(ctx, [[108, 50], [134, 70]], stIdx !== 1, stIdx >= 2 ? '#52e3b6' : '#c89bff');
    this._wire(ctx, [[108, 118], [134, 98]], p.bRun, '#7ee8ff');
    this._chip(ctx, 134, 34, 96, 100, 'KB 0xF1', stIdx >= 2 ? `キー ${p.kb}` : 'キュー空 (0)', stIdx >= 2 ? '#ffd166' : '#88abc8', stIdx >= 2);

    this._wire(ctx, [[230, 84], [254, 84]], stIdx >= 1, stIdx >= 2 ? '#52e3b6' : '#7ee8ff');
    this._pill(
      ctx,
      254,
      30,
      98,
      108,
      stIdx === 0
        ? 'PCB0.state=2\nWAIT_IO\nCPUを譲る!'
        : stIdx === 1
          ? 'A睡眠中にB稼働\n\nCRT: "B1"'
          : stIdx === 2
            ? "IRQ起床!\nPCB0.r1←'K'\nstate←1"
            : '✓ 高速復帰!\n\nCRT:\n"B1A:K!2"',
      stIdx >= 2,
      stIdx === 3 ? '#52e3b6' : stIdx === 2 ? '#ffd166' : '#7ee8ff'
    );

    if (stIdx === 0) {
      this._badge(ctx, 20, 8, 78, 16, 'ZZZ 睡眠へ…', '#c89bff', '#26183a');
    } else if (stIdx === 1) {
      this._packet(ctx, [[108, 118], [280, 84]], moveT, '"B1"', '#7ee8ff', '#102836');
    } else if (stIdx === 2) {
      this._packet(ctx, [[182, 84], [58, 50]], moveT, "r1='K'", '#ffd166', '#332814');
      this._flashRect(ctx, 10, 24, 98, 52, 6, this._pulseFlash(phaseT, 0.56, 0.3), '#52e3b6');
    } else {
      this._packet(ctx, [[108, 50], [302, 84]], moveT, '"A:K!2"', '#52e3b6', '#103429');
    }
    this._caption(ctx, p.msg, this.stepIdx, 4, stIdx === 3 ? '#52e3b6' : stIdx === 2 ? '#ffd166' : '#c89bff');
  }

  // 65: EXEC_WAIT — fork() -> Child exec() from Disk -> Parent wait() Wakeup (HI-RES 360×168)
  _drawCh6ExecWait(ctx) {
    const phases = [
      { stage: 0, msg: '① 親が "P" 出力→fork→SYS_WAIT ▶ 親PCB0.state←3 (WAIT_CHILD) で待機！' },
      { stage: 1, msg: '② 子が SYS_EXEC(0x80) ▶ DISK[0x80] の別バイナリを Bank1[0x80] へ上書展開！' },
      { stage: 2, msg: '③ 子PCB1の EPC←0, SP←44 を初期化 ▶ 同一PIDのまま新プログラム "EX!" 実行！' },
      { stage: 3, msg: '④ 子が SYS_EXIT ▶ 待機親PCB0.state←1 起床回収！親が ">OK" → "PEX!>OK"！' },
    ];
    const p = phases[this.stepIdx % 4];
    const phaseT = this._phaseT(0.68);
    const moveT = this._easeMove(phaseT, 0.1, 0.56);

    this._chip(ctx, 10, 24, 98, 52, '親 PCB0 (0x40)', p.stage === 3 ? 'READY ">OK"' : 'WAIT_CHILD(3)', p.stage === 3 ? '#52e3b6' : '#c89bff', p.stage === 0 || p.stage === 3);
    this._chip(ctx, 10, 92, 98, 52, '子 PCB1 (0x80)', p.stage === 0 ? 'fork直後' : p.stage === 1 ? 'exec展開中' : p.stage === 2 ? 'EPC=0 SP=44' : 'EXITED(0)', '#ffd166', p.stage === 1 || p.stage === 2);

    this._wire(ctx, [[108, 50], [134, 70]], p.stage === 0 || p.stage === 3, '#52e3b6');
    this._wire(ctx, [[108, 118], [134, 98]], p.stage === 1 || p.stage === 2, '#ffd166');
    this._chip(ctx, 134, 34, 96, 100, p.stage === 1 ? 'DISK 0x80' : 'SYS_EXEC', p.stage === 1 ? '18B→Bank1' : p.stage === 2 ? '同一PID置換' : p.stage === 3 ? '親を起床!' : 'WAIT登録', p.stage === 3 ? '#52e3b6' : '#7ee8ff', true);

    this._wire(ctx, [[230, 84], [254, 84]], p.stage >= 2, '#52e3b6');
    this._pill(
      ctx,
      254,
      30,
      98,
      108,
      p.stage === 0
        ? '親が子待ち\n\nCRT: "P"'
        : p.stage === 1
          ? 'RAM_BANK=1\nDisk→0x80\n置換コピー!'
          : p.stage === 2
            ? '新アプリ稼働\n\nCRT: "PEX!"'
            : '✓ 親回収!\n\nCRT:\n"PEX!>OK"',
      p.stage >= 2,
      p.stage === 3 ? '#52e3b6' : '#ffd166'
    );

    if (p.stage === 1) {
      this._packet(ctx, [[182, 84], [58, 118]], moveT, '18B置換', '#ffd166', '#332814');
      this._flashRect(ctx, 10, 92, 98, 52, 6, this._pulseFlash(phaseT, 0.56, 0.3), '#ffd166');
    } else if (p.stage === 2) {
      this._packet(ctx, [[108, 118], [302, 84]], moveT, '"EX!"', '#ffd166', '#332814');
    } else if (p.stage === 3) {
      this._packet(ctx, [[182, 84], [58, 50]], moveT, '起床!', '#52e3b6', '#103429');
      this._flashRect(ctx, 10, 24, 98, 52, 6, this._pulseFlash(phaseT, 0.56, 0.3), '#52e3b6');
    }
    this._caption(ctx, p.msg, this.stepIdx, 4, p.stage === 3 ? '#52e3b6' : '#ffd166');
  }

  // 66: FS_INODE (HI-RES 360×168 2×2 Physical Lookup Map + Hopping Token + Byte Cursor)
  _drawCh6FsInode(ctx) {
    const phases = [
      { step: 0, msg: '① Dir表 [0x00] を名前 "log" で検索 ▶ 対応する管理番号 inode #1 が見つかります。' },
      { step: 1, msg: '② Inode表 [0x20] の #1 を参照 ▶ 本体の場所 block=0x40 と長さ size=4B を取り出します。' },
      { step: 2, msg: '③ FD表 [208..] に fd=0 を登録 ▶ used=1, block=0x40, offset=0 を記録して準備完了！' },
      { step: 3, msg: '④ Data Block [0x40] から1バイトずつ読出 ▶ offset が 0→1→2→3 と進み "LOG1" が読めます！' },
    ];
    const p = phases[this.stepIdx % 4];
    const phaseT = this._phaseT(0.72);
    const hopT = easeInOutQuad(Math.max(0, Math.min(1, (phaseT - 0.12) / 0.48)));
    const flashT = phaseT >= 0.58 ? Math.max(0, 1 - (phaseT - 0.58) / 0.32) : 0;

    const drawCard = (x, y, w, h, title, badge, color, active) => {
      ctx.save();
      ctx.fillStyle = active ? '#132433' : '#0d1620';
      this._roundRect(ctx, x, y, w, h, 10);
      ctx.fill();
      ctx.strokeStyle = active ? color : 'rgba(255, 255, 255, 0.12)';
      ctx.lineWidth = active ? 2 : 1.2;
      if (active) {
        ctx.shadowColor = color;
        ctx.shadowBlur = 9;
      }
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.textAlign = 'left';
      ctx.fillStyle = active ? color : '#8ea7bf';
      ctx.font = 'bold 10px -apple-system, sans-serif';
      ctx.fillText(title, x + 10, y + 16);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#7590aa';
      ctx.font = 'bold 8.5px monospace';
      ctx.fillText(badge, x + w - 10, y + 16);
      ctx.restore();
    };

    const dirX = 12, dirY = 12, cw = 152, ch = 64;
    const inoX = 196, inoY = 12;
    const fdX = 12, fdY = 92;
    const blkX = 196, blkY = 92;

    this._wire(ctx, [[dirX + cw, dirY + 32], [inoX, inoY + 32]], p.step >= 0, '#ffd166');
    this._wire(ctx, [[inoX + 76, inoY + ch], [inoX + 76, 84], [fdX + 76, 84], [fdX + 76, fdY]], p.step >= 1, '#7ee8ff');
    this._wire(ctx, [[fdX + cw, fdY + 32], [blkX, blkY + 32]], p.step >= 2, '#52e3b6');

    drawCard(dirX, dirY, cw, ch, '① Dir表（名前帳）', '0x00', '#ffd166', p.step === 0);
    ctx.save();
    ctx.fillStyle = p.step === 0 ? 'rgba(255, 209, 102, 0.16)' : '#111d29';
    this._roundRect(ctx, dirX + 8, dirY + 25, cw - 16, 17, 4);
    ctx.fill();
    ctx.font = 'bold 10px monospace';
    ctx.fillStyle = p.step === 0 ? '#fff2c2' : '#95b0ca';
    ctx.textAlign = 'left';
    ctx.fillText('"log"  →  inode #1', dirX + 14, dirY + 37);
    ctx.fillStyle = '#5e768d';
    ctx.fillText('"sys"  →  inode #0', dirX + 14, dirY + 54);
    ctx.restore();

    drawCard(inoX, inoY, cw, ch, '② Inode表（索引）', '0x20', '#7ee8ff', p.step === 1);
    ctx.save();
    ctx.fillStyle = p.step === 1 ? 'rgba(126, 232, 255, 0.15)' : '#111d29';
    this._roundRect(ctx, inoX + 8, inoY + 25, cw - 16, 17, 4);
    ctx.fill();
    ctx.font = 'bold 10px monospace';
    ctx.fillStyle = p.step === 1 ? '#d8f9ff' : '#95b0ca';
    ctx.textAlign = 'left';
    ctx.fillText('#1: 0x40  size=4B', inoX + 14, inoY + 37);
    ctx.fillStyle = '#5e768d';
    ctx.fillText('#0: 0x30  size=2B', inoX + 14, inoY + 54);
    ctx.restore();

    drawCard(fdX, fdY, cw, ch, '③ FD表（開いた棚）', '208..', '#c89bff', p.step === 2);
    ctx.save();
    ctx.font = 'bold 10px monospace';
    ctx.textAlign = 'left';
    if (p.step >= 2) {
      ctx.fillStyle = '#edd9ff';
      ctx.fillText('fd=0  used=1', fdX + 14, fdY + 37);
      ctx.fillStyle = '#9effdd';
      const curOff = p.step === 3 ? Math.min(3, Math.floor(phaseT * 4)) : 0;
      ctx.fillText(`blk=0x40  off=${curOff}`, fdX + 14, fdY + 54);
    } else {
      ctx.fillStyle = '#627a92';
      ctx.fillText('fd=0  （空き・待機）', fdX + 14, fdY + 44);
    }
    ctx.restore();

    drawCard(blkX, blkY, cw, ch, '④ 実データ領域', '0x40', '#52e3b6', p.step === 3);
    const bytes = ['L', 'O', 'G', '1'];
    const readIdx = p.step === 3 ? Math.min(3, Math.floor(phaseT * 4)) : -1;
    bytes.forEach((chTxt, bi) => {
      const bx = blkX + 10 + bi * 34;
      const by = blkY + 26;
      const lit = p.step === 3 && bi <= readIdx;
      const cur = p.step === 3 && bi === readIdx;
      ctx.save();
      ctx.fillStyle = cur ? 'rgba(82, 227, 182, 0.35)' : lit ? 'rgba(30, 96, 74, 0.65)' : '#111d29';
      this._roundRect(ctx, bx, by, 30, 29, 5);
      ctx.fill();
      ctx.strokeStyle = cur ? '#9effdd' : lit ? '#52e3b6' : '#2f455a';
      ctx.lineWidth = cur ? 1.8 : 1;
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.fillStyle = lit ? '#ffffff' : '#7c96b0';
      ctx.font = 'bold 13px monospace';
      ctx.fillText(chTxt, bx + 15, by + 16);
      ctx.fillStyle = cur ? '#ffd166' : '#5e768e';
      ctx.font = 'bold 7.5px monospace';
      ctx.fillText(`+${bi}`, bx + 15, by + 26);
      ctx.restore();
    });

    if (p.step === 0) {
      this._packet(ctx, [[dirX + 112, dirY + 34], [inoX + 26, inoY + 34]], hopT, '#1', '#ffd166', '#332814');
      this._flashRect(ctx, inoX, inoY, cw, ch, 10, flashT, '#ffd166');
    } else if (p.step === 1) {
      this._packet(
        ctx,
        [[inoX + 76, inoY + 42], [inoX + 76, 84], [fdX + 76, 84], [fdX + 76, fdY + 26]],
        hopT,
        '0x40',
        '#7ee8ff',
        '#112e3b'
      );
      this._flashRect(ctx, fdX, fdY, cw, ch, 10, flashT, '#7ee8ff');
    } else if (p.step === 2) {
      this._packet(ctx, [[fdX + cw - 12, fdY + 36], [blkX + 24, blkY + 36]], hopT, 'fd=0', '#c89bff', '#2c1c42');
      this._flashRect(ctx, blkX, blkY, cw, ch, 10, flashT, '#c89bff');
    } else {
      const targetX = blkX + 25 + readIdx * 34;
      this._packet(ctx, [[blkX + 25, blkY + 40], [targetX, blkY + 40]], 1, bytes[readIdx], '#52e3b6', '#113a2d', true);
    }

    const colors = ['#ffd166', '#7ee8ff', '#c89bff', '#52e3b6'];
    this._caption(ctx, p.msg, this.stepIdx, 4, colors[p.step]);
  }

  // 67: FS_RW_CLOSE — Read/Write/Close + Cold Reboot Persistence (HI-RES 360×168)
  _drawCh6FsRwClose(ctx) {
    const phases = [
      { stage: 0, msg: '① read(fd)連続実行 ▶ block+offset を読込み offset: 0→1→2 進行（"AB"）！' },
      { stage: 1, msg: '② close(fd) ▶ fd.used←0 で解放！直後の read() は 255 エラー("!")で拒否！' },
      { stage: 2, msg: '③ write(fd,"OK") ▶ 不揮発 DISK[0x50] へ直接書戻し＆offset進行（"AB!W"）！' },
      { stage: 3, msg: '④ [PWR] 電源断(RAM全消去)→再起動 ▸ DISK[0x50] から "OK" が蘇る永続化実証！' },
    ];
    const p = phases[this.stepIdx % 4];
    const phaseT = this._phaseT(0.7);
    const moveT = this._easeMove(phaseT, 0.1, 0.56);

    this._chip(ctx, 10, 34, 98, 98, 'FD 0 (RAM)', p.stage === 0 ? 'off: 0→1→2' : p.stage === 1 ? 'used←0 閉鎖!' : p.stage === 2 ? 'tag書込中' : '電源断→全消去', p.stage === 1 ? '#ff7b82' : p.stage === 3 ? '#88abc8' : '#7ee8ff', p.stage !== 3);
    this._wire(ctx, [[108, 83], [136, 83]], p.stage === 0 || p.stage === 2, p.stage === 2 ? '#ffd166' : '#7ee8ff');

    this._chip(ctx, 136, 34, 100, 98, 'DISK 不揮発', p.stage >= 2 ? '0x50: "OK"!' : '0x40: "ABXY"', p.stage >= 2 ? '#52e3b6' : '#ffd166', true);
    this._wire(ctx, [[236, 83], [262, 83]], p.stage >= 2, '#52e3b6');

    this._pill(
      ctx,
      262,
      34,
      90,
      98,
      p.stage === 0
        ? '連続read\n\n"A" → "B"'
        : p.stage === 1
          ? 'close後read\n\n→ 255 "!"'
          : p.stage === 2
            ? 'Pass 1完了\n\n"AB!W"'
            : 'PWR 再起動!\nDisk復元:\n"OK" ✓',
      p.stage >= 2,
      p.stage === 3 ? '#52e3b6' : p.stage === 1 ? '#ff7b82' : '#ffd166'
    );

    if (p.stage === 0) {
      this._packet(ctx, [[186, 83], [59, 83]], moveT, '"AB"', '#7ee8ff', '#102836');
    } else if (p.stage === 1) {
      const bt = phaseT < 0.45 ? this._easeMove(phaseT, 0.08, 0.34) : 1 - this._easeMove(phaseT, 0.45, 0.32);
      this._packet(ctx, [[136, 83], [104, 83]], bt, '255!', '#ff7b82', '#3a1a22');
      this._flashRect(ctx, 10, 34, 98, 98, 6, this._pulseFlash(phaseT, 0.38, 0.25), '#ff7b82');
    } else if (p.stage === 2) {
      this._packet(ctx, [[59, 83], [186, 83]], moveT, '"OK"', '#ffd166', '#332814');
      this._flashRect(ctx, 136, 34, 100, 98, 6, this._pulseFlash(phaseT, 0.56, 0.3), '#52e3b6');
    } else {
      this._packet(ctx, [[186, 83], [306, 83]], moveT, '"OK"復活', '#52e3b6', '#103429');
      this._badge(ctx, 16, 138, 86, 17, 'RAM消去済', '#88abc8', '#14202c');
      this._badge(ctx, 142, 138, 88, 17, 'DISK保持!', '#52e3b6', '#0e2820');
    }
    this._caption(ctx, p.msg, this.stepIdx, 4, p.stage === 3 ? '#52e3b6' : p.stage === 1 ? '#ff7b82' : '#ffd166');
  }

  // 68: ARKSH_CAT — GRAND FINALE: Interactive UNIX Shell `arksh` (HI-RES 360×168)
  _drawCh6ArkshCat(ctx) {
    const phases = [
      { stage: 0, msg: '① arksh(PID 0)起動 ▶ "$ " 表示 → キーボードから "cat log\\n" を読込！' },
      { stage: 1, msg: '② fork()＋wait() ▶ 親arkshが待機(3)する間に 子(PID 1)が Disk[0x80] cat をexec！' },
      { stage: 2, msg: '③ cat(PID 1)実行 ▶ open("log")→read/write→"ARK7\\n"出力→close(1)→exit！' },
      { stage: 3, msg: '④ 親arksh起床 ▶ 次の "$ " を表示！ 全8系統UNIX完全統合 "$ ARK7\\n$ "！' },
    ];
    const p = phases[this.stepIdx % 4];
    const phaseT = this._phaseT(0.7);
    const moveT = this._easeMove(phaseT, 0.1, 0.56);

    this._chip(ctx, 10, 24, 96, 52, 'PID 0: arksh', p.stage === 0 ? 'read "cat log"' : p.stage === 3 ? '起床→"$ "' : 'WAIT_CHILD(3)', '#52e3b6', p.stage === 0 || p.stage === 3);
    this._chip(ctx, 10, 92, 96, 52, 'PID 1: cat', p.stage === 0 ? '待機 (0)' : p.stage === 1 ? 'exec 0x80!' : p.stage === 2 ? 'open/read/cls' : 'EXITED(0)', '#ffd166', p.stage === 1 || p.stage === 2);

    this._wire(ctx, [[106, 50], [132, 70]], p.stage === 0 || p.stage === 3, '#52e3b6');
    this._wire(ctx, [[106, 118], [132, 98]], p.stage === 1 || p.stage === 2, '#ffd166');
    this._chip(ctx, 132, 34, 94, 100, 'ARK-OS', '8系統 SYSCALL', '#7ee8ff', true);
    this._wire(ctx, [[226, 84], [248, 84]], true, '#52e3b6');

    // Crisp mini green CRT terminal on right!
    this._box(ctx, 248, 22, 104, 124, 9, '#071411', '#52e3b6', 1.8, p.stage === 3 ? '#52e3b6' : '');
    ctx.save();
    ctx.textAlign = 'left';
    ctx.fillStyle = '#52e3b6';
    ctx.font = 'bold 8.5px monospace';
    ctx.fillText('● ARK-CRT', 258, 37);
    ctx.strokeStyle = 'rgba(82,227,182,0.28)';
    ctx.beginPath();
    ctx.moveTo(254, 44);
    ctx.lineTo(346, 44);
    ctx.stroke();

    ctx.font = 'bold 10.5px ui-monospace, Menlo, monospace';
    ctx.fillStyle = '#9effdd';
    const curOn = Math.floor(this.time * 2.5) % 2 === 0;
    ctx.fillText('$ cat log', 258, 66);
    if (p.stage === 1) {
      ctx.fillStyle = '#ffd166';
      ctx.fillText('exec 0x80…', 258, 86);
    }
    if (p.stage >= 2) {
      ctx.fillStyle = '#d6fff2';
      ctx.fillText('ARK7', 258, 88);
    }
    if (p.stage === 3) {
      ctx.fillStyle = '#52e3b6';
      ctx.fillText(`$ ${curOn ? '▌' : ' '}`, 258, 108);
      ctx.font = 'bold 9.5px -apple-system, sans-serif';
      ctx.fillStyle = '#ffd166';
      ctx.fillText('WIN UNIX完成!', 258, 130);
    }
    ctx.restore();

    if (p.stage === 0) {
      this._packet(ctx, [[106, 50], [178, 84]], moveT, 'cat log', '#52e3b6', '#103429');
    } else if (p.stage === 1) {
      this._packet(ctx, [[178, 84], [58, 118]], moveT, 'fork/exec', '#ffd166', '#332814');
    } else if (p.stage === 2) {
      this._packet(ctx, [[106, 118], [280, 84]], moveT, '"ARK7"', '#52e3b6', '#103429');
    } else {
      this._packet(ctx, [[178, 84], [58, 50]], moveT, '"$ "', '#52e3b6', '#103429');
    }

    this._caption(ctx, p.msg, this.stepIdx, 4, p.stage === 3 ? '#52e3b6' : p.stage === 1 ? '#ffd166' : '#7ee8ff');
  }

  // EX-1: KEY_ASCII — Physical key switches -> 8-bit ASCII code
  _drawSubKeyAscii(ctx) {
    const keys = [
      { label: 'K_A', ch: 'A', dec: 65, hex: '0x41', bin: '0100 0001', msg: '① キー "A" 押下 ▶ bit6(英大文字)+bit0 = 65 (0x41), VALID=1' },
      { label: 'K_R', ch: 'R', dec: 82, hex: '0x52', bin: '0101 0010', msg: '② キー "R" 押下 ▶ bit6+bit4+bit1 = 82 (0x52), VALID=1' },
      { label: 'K_K', ch: 'K', dec: 75, hex: '0x4B', bin: '0100 1011', msg: '③ キー "K" 押下 ▶ bit6+bit3+bit1+bit0 = 75 (0x4B), VALID=1' },
      { label: 'K_!', ch: '!', dec: 33, hex: '0x21', bin: '0010 0001', msg: '④ キー "!" 押下 ▶ bit5(記号)+bit0 = 33 (0x21), VALID=1' },
    ];
    const k = keys[this.stepIdx % 4];
    const phaseT = this._phaseT(0.68);
    const moveT = this._easeMove(phaseT, 0.1, 0.56);

    keys.forEach((item, idx) => {
      const y = 20 + idx * 33;
      const on = idx === this.stepIdx % 4;
      this._pill(ctx, 12, y, 58, 25, `[ ${item.ch} ]`, on, '#ffd166');
      this._wire(ctx, [[70, y + 12], [126, 78]], on, '#ffd166');
    });

    this._chip(ctx, 126, 36, 98, 86, 'KEY_ASCII', 'OR×6 (18N)', '#ffd166', true);
    this._wire(ctx, [[224, 68], [248, 68]], true, '#52e3b6');
    this._wire(ctx, [[224, 102], [248, 102]], true, '#7ee8ff');

    this._box(ctx, 248, 34, 102, 54, 8, '#0b1820', '#52e3b6', 1.6);
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#52e3b6';
    ctx.font = 'bold 11px ui-monospace, Menlo, monospace';
    ctx.fillText(`${k.dec} (${k.hex})`, 299, 55);
    ctx.fillStyle = '#bfe9ff';
    ctx.font = 'bold 9.5px ui-monospace, Menlo, monospace';
    ctx.fillText(k.bin, 299, 75);
    ctx.restore();

    this._pill(ctx, 258, 94, 82, 24, 'VALID = 1', true, '#7ee8ff');

    const activeY = 32 + (this.stepIdx % 4) * 33;
    this._packet(ctx, [[70, activeY], [126, 78]], moveT, k.ch, '#ffd166', '#2e220c');
    this._packet(ctx, [[224, 68], [248, 68]], moveT, String(k.dec), '#52e3b6', '#0d2d22');
    this._caption(ctx, k.msg, this.stepIdx, 4, '#ffd166');
  }

  // EX-2: FONT_ROM — Character + Row -> 4x4 Dot Matrix scanline
  _drawSubFontRom(ctx) {
    const glyphs = [
      { ch: 'A', cBits: '01', rows: [6, 9, 15, 9] },
      { ch: 'R', cBits: '10', rows: [14, 9, 14, 9] },
      { ch: 'K', cBits: '11', rows: [9, 12, 12, 9] },
    ];
    const gIdx = Math.floor(this.stepIdx / 4) % glyphs.length;
    const row = this.stepIdx % 4;
    const g = glyphs[gIdx];
    const pix = g.rows[row];
    const bin4 = pix.toString(2).padStart(4, '0');

    this._pill(ctx, 12, 34, 78, 28, `C=${g.cBits} (${g.ch})`, true, '#ffd166');
    this._pill(ctx, 12, 82, 78, 28, `ROW = ${row}`, true, '#7ee8ff');
    this._wire(ctx, [[90, 48], [128, 64]], true, '#ffd166');
    this._wire(ctx, [[90, 96], [128, 86]], true, '#7ee8ff');

    this._chip(ctx, 128, 34, 96, 84, 'FONT_ROM', 'MUX4_4B×4', '#52e3b6', true);
    this._wire(ctx, [[224, 76], [250, 76]], true, '#52e3b6');

    // 4x4 live dot matrix preview on right
    this._box(ctx, 250, 22, 98, 108, 8, '#071411', '#52e3b6', 1.6);
    const gx = 263;
    const gy = 30;
    const cell = 18;
    for (let r = 0; r < 4; r += 1) {
      const val = g.rows[r];
      const isScan = r === row;
      if (isScan) {
        ctx.save();
        ctx.fillStyle = 'rgba(126, 232, 255, 0.16)';
        ctx.fillRect(gx - 4, gy + r * cell - 2, cell * 4 + 8, cell);
        ctx.restore();
      }
      for (let c = 0; c < 4; c += 1) {
        const bit = (val >> (3 - c)) & 1;
        ctx.save();
        ctx.fillStyle = bit ? (isScan ? '#9effdd' : '#3eb890') : 'rgba(255,255,255,0.07)';
        ctx.fillRect(gx + c * cell, gy + r * cell, 13, 13);
        ctx.restore();
      }
    }
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#9effdd';
    ctx.font = 'bold 9.5px ui-monospace, Menlo, monospace';
    ctx.fillText(`PIX = ${bin4} (${pix})`, 299, 122);
    ctx.restore();

    this._caption(ctx, `文字 "${g.ch}"(${g.cBits}) の ${row}行目を走査 ▶ PIX[3:0] = ${bin4} (${pix})`, this.stepIdx % 12, 12, '#52e3b6');
  }

  // EX-3: CRT_CORE — VRAM (SRAM_16B) + Cursor (PC_8B) + FONT_ROM
  _drawSubCrtCore(ctx) {
    const glyphs = {
      A: [6, 9, 15, 9],
      R: [14, 9, 14, 9],
      K: [9, 12, 12, 9],
    };
    const steps = [
      { written: ['A'], cur: 1, msg: '① WE=1, DATA=65("A") ▶ VRAM[0]へ書込、カーソル CUR 0→1！' },
      { written: ['A', 'R'], cur: 2, msg: '② WE=1, DATA=82("R") ▶ VRAM[1]へ書込、カーソル CUR 1→2！' },
      { written: ['A', 'R', 'K'], cur: 3, msg: '③ WE=1, DATA=75("K") ▶ VRAM[2]へ書込、カーソル CUR 2→3！' },
      { written: ['A', 'R', 'K'], cur: 3, msg: '④ WE=0 走査 ▶ VRAM[COL] → FONT_ROM → 自作CRTに「ARK」点灯！' },
    ];
    const s = steps[this.stepIdx % 4];
    const phaseT = this._phaseT(0.68);
    const moveT = this._easeMove(phaseT, 0.1, 0.56);

    this._chip(ctx, 10, 26, 76, 48, 'PC_8B', `CUR = ${s.cur}`, '#ffd166', this.stepIdx % 4 < 3);
    this._chip(ctx, 10, 84, 76, 48, 'SRAM_16B', '16B VRAM', '#52e3b6', true);
    this._wire(ctx, [[86, 50], [108, 98]], true, '#ffd166');
    this._wire(ctx, [[86, 108], [116, 108]], true, '#52e3b6');

    this._chip(ctx, 116, 56, 84, 64, 'FONT_ROM', '4×4ドット', '#7ee8ff', true);
    this._wire(ctx, [[200, 88], [220, 88]], true, '#52e3b6');

    // Mini 3-character dot-matrix CRT on right
    this._box(ctx, 220, 26, 130, 104, 8, '#071411', '#52e3b6', 1.6, this.stepIdx % 4 === 3 ? '#52e3b6' : '');
    ctx.save();
    ctx.fillStyle = '#52e3b6';
    ctx.font = 'bold 8.5px ui-monospace, Menlo, monospace';
    ctx.fillText('● 自作CRT (CRT_CORE)', 230, 42);
    ctx.restore();

    for (let idx = 0; idx < 3; idx += 1) {
      const ch = s.written[idx];
      const rows = ch ? glyphs[ch] : [0, 0, 0, 0];
      const ox = 232 + idx * 37;
      const oy = 56;
      for (let r = 0; r < 4; r += 1) {
        for (let c = 0; c < 4; c += 1) {
          const on = (rows[r] >> (3 - c)) & 1;
          ctx.save();
          ctx.fillStyle = on ? '#8fffe0' : 'rgba(255,255,255,0.06)';
          ctx.fillRect(ox + c * 7, oy + r * 7, 5, 5);
          ctx.restore();
        }
      }
    }

    if (this.stepIdx % 4 < 3) {
      this._packet(ctx, [[86, 108], [116, 88]], moveT, s.written[s.written.length - 1], '#ffd166', '#2e220c');
    } else {
      this._packet(ctx, [[200, 88], [228, 88]], moveT, 'PIX', '#52e3b6', '#0d2d22');
    }

    this._caption(ctx, s.msg, this.stepIdx, 4, this.stepIdx % 4 === 3 ? '#52e3b6' : '#7ee8ff');
  }

  // 69: LEX_TOKEN — Skip whitespace & ASCII digits -> binary integer
  _drawCh7LexToken(ctx) {
    const steps = [
      { tok: '"  "', acc: 0, msg: '① 空白(32)を ADDI 224 で判定してスキップ！' },
      { tok: '"6"(54)', acc: 6, msg: '② "6" - 48 = 6 ▶ acc = 0×10 + 6 = 6' },
      { tok: '"5"(53)', acc: 65, msg: '③ "5" - 48 = 5 ▶ acc = 6×10 + 5 = 65！' },
      { tok: '65→"A"', acc: 65, msg: '④ 数値 65 を CRT[0xF0] へ出力 ▶ "A" 点灯！' },
    ];
    const s = steps[this.stepIdx % 4];
    const moveT = this._easeMove(this._phaseT(0.68), 0.1, 0.56);
    this._pill(ctx, 12, 46, 86, 36, s.tok, true, '#ffd166');
    this._wire(ctx, [[98, 64], [132, 64]], true, '#ffd166');
    this._chip(ctx, 132, 34, 96, 62, 'LEX_TOKEN', 'atoi (×10+d)', '#7ee8ff', true);
    this._wire(ctx, [[228, 64], [258, 64]], true, '#52e3b6');
    this._pill(ctx, 258, 46, 88, 36, `R0 = ${s.acc}`, this.stepIdx % 4 >= 2, '#52e3b6');
    this._packet(ctx, [[98, 64], [132, 64]], moveT, s.tok.slice(0, 4), '#ffd166', '#2e220c');
    this._packet(ctx, [[228, 64], [258, 64]], moveT, String(s.acc), '#52e3b6', '#0d2d22');
    this._caption(ctx, s.msg, this.stepIdx, 4, '#7ee8ff');
  }

  // 70: ASM_SELF — Self-Hosting Assembler (Text -> RAM[0x80] -> CALL 64)
  _drawCh7AsmSelf(ctx) {
    const steps = [
      { src: 'L 65;', bytes: '[65, 04]', msg: '① "L 65;" ▶ 機械語 [65, 0x04] (LDI R1, 65) を RAM[0x80]へ生成！' },
      { src: 'P;', bytes: '[F0, 51]', msg: '② "P;" ▶ 機械語 [240, 0x51] (STOR R1,[240]) を生成！' },
      { src: 'H;', bytes: '[00, 90]', msg: '③ "H;" ▶ 機械語 [0, 0x90] (RET) を生成！' },
      { src: 'CALL 64', bytes: 'EXEC!', msg: '④ CALL 64 で生成バイト列を実機実行 ▶ CRTに "A" 点灯！' },
    ];
    const s = steps[this.stepIdx % 4];
    const moveT = this._easeMove(this._phaseT(0.68), 0.1, 0.56);
    this._pill(ctx, 10, 46, 80, 36, s.src, true, '#ffd166');
    this._wire(ctx, [[90, 64], [122, 64]], true, '#ffd166');
    this._chip(ctx, 122, 34, 104, 62, 'ASM_SELF', 'RAM[0x80]生成', '#ffd166', true);
    this._wire(ctx, [[226, 64], [252, 64]], true, '#52e3b6');
    this._chip(ctx, 252, 34, 96, 62, this.stepIdx % 4 === 3 ? 'CRT: "A"' : 'RAM[0x80]', s.bytes, '#52e3b6', this.stepIdx % 4 === 3);
    this._packet(ctx, [[90, 64], [122, 64]], moveT, s.src, '#ffd166', '#2e220c');
    this._packet(ctx, [[226, 64], [252, 64]], moveT, s.bytes, '#52e3b6', '#0d2d22');
    this._caption(ctx, s.msg, this.stepIdx, 4, '#ffd166');
  }

  // 71: EXPR_CALC — Hardware Stack RPN Evaluator
  _drawCh7ExprCalc(ctx) {
    const steps = [
      { tok: '8, 9', stack: '[ 8, 9 ]', msg: '① 数字 8・9 をハードウェアスタック(SP)へ PUSH！' },
      { tok: '*', stack: '[ 72 ]', msg: '② "*" で 2個 POP → 8×9=72 を再び PUSH！' },
      { tok: '3, +', stack: '[ 75 ]', msg: '③ 3 を PUSH → "+" で 72+3=75 を PUSH！' },
      { tok: 'POP→CRT', stack: '"K"(75)', msg: '④ 終端で POP R0 → CRT[0xF0] に "K" (75) 点灯！' },
    ];
    const s = steps[this.stepIdx % 4];
    const moveT = this._easeMove(this._phaseT(0.68), 0.1, 0.56);
    this._pill(ctx, 12, 46, 82, 36, s.tok, true, '#7ee8ff');
    this._wire(ctx, [[94, 64], [130, 64]], true, '#7ee8ff');
    this._chip(ctx, 130, 32, 98, 66, 'STACK (SP)', s.stack, '#52e3b6', true);
    this._wire(ctx, [[228, 64], [258, 64]], true, '#52e3b6');
    this._pill(ctx, 258, 46, 88, 36, this.stepIdx % 4 === 3 ? 'CRT: "K"' : 'CALC...', this.stepIdx % 4 === 3, '#52e3b6');
    this._packet(ctx, [[94, 64], [130, 64]], moveT, s.tok, '#7ee8ff', '#102636');
    this._caption(ctx, s.msg, this.stepIdx, 4, '#52e3b6');
  }

  // 72: MINI_C_VAR — Mini-C Symbol Table & Code Generation
  _drawCh7MiniCVar(ctx) {
    const steps = [
      { code: 'a=65;', asm: 'LDI/STOR [D8]', msg: '① "a=65;" ▶ 変数a=0xD8 へ LDI 65 + STOR 生成！' },
      { code: 'b=a+1;', asm: 'LOAD+ADDI 1', msg: '② "b=a+1;" ▶ LOAD[D8]+ADDI 1+STOR[D9] 生成！' },
      { code: 'p(b);', asm: 'STOR R1,[F0]', msg: '③ "p(b);" ▶ LOAD R1,[D9]+STOR R1,[240] 生成！' },
      { code: 'CALL 80', asm: 'CRT: "B"', msg: '④ CALL 80 でコンパイル結果を実行 ▶ "B"(66) 点灯！' },
    ];
    const s = steps[this.stepIdx % 4];
    const moveT = this._easeMove(this._phaseT(0.68), 0.1, 0.56);
    this._pill(ctx, 10, 46, 84, 36, s.code, true, '#9bb5ff');
    this._wire(ctx, [[94, 64], [126, 64]], true, '#9bb5ff');
    this._chip(ctx, 126, 32, 102, 66, 'MINI_C_VAR', 'Sym: a→0xD8', '#9bb5ff', true);
    this._wire(ctx, [[228, 64], [252, 64]], true, '#52e3b6');
    this._chip(ctx, 252, 32, 98, 66, 'RAM[0xA0]', s.asm, '#52e3b6', this.stepIdx % 4 === 3);
    this._packet(ctx, [[94, 64], [126, 64]], moveT, s.code, '#9bb5ff', '#181c36');
    this._caption(ctx, s.msg, this.stepIdx, 4, '#9bb5ff');
  }

  // 73: MINI_C_LOOP — While Loop & JNZ Back-Branch Codegen
  _drawCh7MiniCLoop(ctx) {
    const steps = [
      { code: 'w(n){', st: 'PUSH PC93', msg: '① "w(n){" ▶ 現在の生成PC(93)をスタックへ退避！' },
      { code: 'p(65);n-;', st: 'CRT + ADDI-1', msg: '② 本体 "p(65);n-;" の機械語を RAM[0xB8..] へ生成！' },
      { code: '}', st: 'JNZ R0, 93', msg: '③ "}" ▶ POP した先頭PCへ戻る JNZ(HI=48) を自動生成！' },
      { code: 'CALL 92', st: 'CRT: "AAA"', msg: '④ CALL 92 で実機実行 ▶ ループが3回回り "AAA" 点灯！' },
    ];
    const s = steps[this.stepIdx % 4];
    const moveT = this._easeMove(this._phaseT(0.68), 0.1, 0.56);
    this._pill(ctx, 10, 46, 88, 36, s.code, true, '#ff8cb0');
    this._wire(ctx, [[98, 64], [128, 64]], true, '#ff8cb0');
    this._chip(ctx, 128, 32, 100, 66, 'MINI_C_LOOP', s.st, '#ff8cb0', true);
    this._wire(ctx, [[228, 64], [254, 64]], true, '#52e3b6');
    this._pill(ctx, 254, 46, 94, 36, this.stepIdx % 4 === 3 ? '"AAA"' : 'PC 92..', this.stepIdx % 4 === 3, '#52e3b6');
    this._packet(ctx, [[98, 64], [128, 64]], moveT, s.code, '#ff8cb0', '#331424');
    this._caption(ctx, s.msg, this.stepIdx, 4, '#ff8cb0');
  }

  // 74: ARK_CC_LS — Grand Finale: arksh + cc compiles `ls` from Disk -> executes `ls`!
  _drawCh7ArkCcLs(ctx) {
    const steps = [
      { stage: 0, msg: '① arksh "$ " ▶ KBから "ls" を受信 → DISK[0x70]のミニCソースを読込！' },
      { stage: 1, msg: '② オンボード cc ▶ ミニCソースを実機16bit機械語へ翻訳(RAM[0xB0]=PC88)！' },
      { stage: 2, msg: '③ CALL 88 実行 ▶ 生成された ls が Diskディレクトリ(0x00/0x04)を走査！' },
      { stage: 3, msg: '④ "$ log sos\\n$ " 点灯！ 自作Cコンパイラが生んだ本物の ls 稼働！！' },
    ];
    const s = steps[this.stepIdx % 4];
    const moveT = this._easeMove(this._phaseT(0.68), 0.1, 0.56);

    this._chip(ctx, 10, 26, 90, 48, 'DISK[0x70]', 'ls.c ソース', '#ffd166', s.stage === 0);
    this._chip(ctx, 10, 86, 90, 48, 'DISK[0x00]', 'log / sos', '#7ee8ff', s.stage === 2);
    this._wire(ctx, [[100, 50], [128, 72]], s.stage <= 1, '#ffd166');
    this._wire(ctx, [[100, 110], [128, 94]], s.stage >= 2, '#7ee8ff');

    this._chip(ctx, 128, 34, 96, 96, 'cc → ls', s.stage <= 1 ? 'コンパイル中' : 'PC 88 実行!', '#52e3b6', true);
    this._wire(ctx, [[224, 82], [248, 82]], true, '#52e3b6');

    this._box(ctx, 248, 26, 104, 112, 8, '#071411', '#52e3b6', 1.8, s.stage === 3 ? '#52e3b6' : '');
    ctx.save();
    ctx.textAlign = 'left';
    ctx.fillStyle = '#52e3b6';
    ctx.font = 'bold 8.5px monospace';
    ctx.fillText('● ARK-OS cc', 258, 42);
    ctx.font = 'bold 10.5px ui-monospace, Menlo, monospace';
    ctx.fillStyle = '#9effdd';
    ctx.fillText('$ ls', 258, 66);
    if (s.stage === 1) {
      ctx.fillStyle = '#ffd166';
      ctx.fillText('cc -> PC88', 258, 86);
    }
    if (s.stage >= 2) {
      ctx.fillStyle = '#d6fff2';
      ctx.fillText('log sos', 258, 88);
    }
    if (s.stage === 3) {
      ctx.fillStyle = '#52e3b6';
      ctx.fillText('$ ▌', 258, 108);
      ctx.fillStyle = '#ffd166';
      ctx.font = 'bold 9.5px -apple-system, sans-serif';
      ctx.fillText('全7章完結!', 258, 128);
    }
    ctx.restore();

    if (s.stage <= 1) {
      this._packet(ctx, [[100, 50], [176, 82]], moveT, 'ls.c', '#ffd166', '#2e220c');
    } else {
      this._packet(ctx, [[176, 82], [280, 82]], moveT, 'log sos', '#52e3b6', '#0d2d22');
    }
    this._caption(ctx, s.msg, this.stepIdx, 4, s.stage === 3 ? '#52e3b6' : '#ffd166');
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
      const reduced = prefersReducedMotion();
      player.paused = reduced;
      player.autoAdvance = !reduced;
      player._deck = buildDiagramDeckDom(player, canvas);
      player._onClick = (e) => {
        e.stopPropagation();
        player.stepBy(1, { lockPage: true });
      };
      canvas.addEventListener('click', player._onClick);
      player._render();
      player._syncDeckProgress();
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
          p._advanceTick(dt);
          p._render();
          p._syncDeckProgress();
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
      destroyDiagramDeckDom(p._deck);
      p._deck = null;
      p._captionMeta = null;
      p.canvas = null;
      p.ctx = null;
    }
    this.items = [];
  }
}
