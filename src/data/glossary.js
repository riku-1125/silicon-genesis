/**
 * SILICON GENESIS — Progression-Aware Story Glossary & Module Encyclopedia Catalog
 *
 * Progression Locking Philosophy:
 *   - Basic world/story/physics/math vocabulary needed to understand the current conversation
 *     is unlocked when the player reaches that stage (and NEVER contains puzzle solution diagrams).
 *   - Modules and CS concepts that have an acquisition path (clearing a stage) are STRICTLY LOCKED
 *     until the player clears that stage, preventing any spoilers or puzzle-answer leaks!
 */

import { isStageUnlocked, isChapter2Unlocked } from '../state/storage.js';

export const GLOSSARY_TERMS = {
  // =========================================================================
  // WORLD & PROLOGUE VOCABULARY (No puzzle answers, unlocked from start)
  // =========================================================================
  emp: {
    id: 'emp',
    title: 'EMP（電磁パルス）',
    reading: 'Electromagnetic Pulse',
    category: '世界観・物理',
    summary:
      '核爆発や大規模な太陽フレアなどで発生する、超強力な電磁波の波。電子機器の細かい配線に一瞬でとてつもない電流を流し込み、コンピュータやスマホを丸ごと焼き壊してしまう現象です。',
    analogy: '細い水道管にダム1個分の水圧を一気に流し込んで、管を破裂させるようなもの。',
    related: ['relay', 'insulator', 'short_circuit'],
  },
  relay: {
    id: 'relay',
    title: 'リレー（電磁スイッチ）',
    reading: 'Electromagnetic Relay',
    category: '物理・歴史',
    summary:
      '電気を流すと電磁石が金属のレバーを「カチッ」と引っ張って別の回路をつなぐ、昔ながらの物理スイッチ。大きくて遅いぶん頑丈なので、最先端チップが全滅したEMPでも生き残りました。',
    analogy: 'ハコの正体でもある、古いエレベーターや鉄道信号機で使われていた頑丈な「鉄のパチパチスイッチ」。',
    related: ['emp', 'transistor'],
  },
  insulator: {
    id: 'insulator',
    title: '絶縁層（絶縁体・ガラスの壁）',
    reading: 'Insulator / Oxide Layer',
    category: '物理・半導体',
    summary:
      'ガラスやゴム、プラスチックのように「電気をまったく通さない素材」のこと。隣り合う配線どうしが勝手に触れて焼損しないよう、電気の壁として仕切る大事な役割を持ちます。',
    analogy: '電線のまわりに巻かれているゴム被覆や、水を通さないガラスの仕切り板。',
    related: ['silicon', 'electrostatic', 'transistor'],
  },
  wafer_press: {
    id: 'wafer_press',
    title: 'チップ焼付け機（露光機）',
    reading: 'Photolithography Machine',
    category: '半導体製造',
    summary:
      '1枚の設計図（原板）に光を当てて、シリコンの板に何千・何万もの同じ電子回路を一気にコピー印刷する機械。本物の半導体工場でもこの原理でチップを量産しています。',
    analogy: '1枚のハンコ（原板）さえ彫ってしまえば、あとはポンポン何千枚でも複製できる「光のスタンプ機」。',
    related: ['silicon', 'photolithography', 'verilog_hdl', 'ic_chip'],
  },
  verilog_hdl: {
    id: 'verilog_hdl',
    title: 'Verilog HDL（ハードウェア記述言語）',
    reading: 'Verilog Hardware Description Language (IEEE 1364)',
    category: '現実の半導体・設計',
    summary:
      'あなたが盤面でつないだ論理回路やCPUの配線を、現実の半導体工場やFPGAボードがそのまま読み込める「テキスト版の回路設計図」として記述する世界標準言語です。PythonやJavaScriptが「CPUに実行させる手順」を書く言語なのに対し、Verilogは「電子回路そのものの形と配線」を表します。実際のIntel・Apple・NVIDIAのエンジニアもこの言語でCPUを設計しています。',
    analogy: '普通のプログラミング言語が「料理のレシピ」なら、Verilogは「キッチンと調理器具そのものの建築設計図」。',
    related: ['netlist', 'fpga', 'photolithography', 'silicon'],
  },
  netlist: {
    id: 'netlist',
    title: '実ネットリスト（配線接続表）',
    reading: 'Gate / Transistor-Level Netlist',
    category: '現実の半導体・設計',
    summary:
      '回路の中にあるすべての素子（MOSFETスイッチ SW・プルアップ抵抗 PULL・NANDゲートなど）について、「どの部品のどのピンと、どの部品のどのピンが電線で繋がっているか」を1本残らず書き出した配線台帳です。このゲームで書き出す .v ファイルは、あなたが自作したチップを最下層の物理素子までごまかしゼロで展開した本物のネットリストになっています。',
    analogy: '駅名と線路のつながりをすべて記録した「電子回路の完全な配線台帳」。これさえあれば誰でも寸分違わず同じ実物回路を再現できる。',
    related: ['verilog_hdl', 'fpga', 'photolithography', 'wafer_press'],
  },
  fpga: {
    id: 'fpga',
    title: 'FPGA（書き換え可能チップ・FPGA合成）',
    reading: 'Field-Programmable Gate Array',
    category: '現実の半導体・電子工作',
    summary:
      '市販の数千円〜の電子工作ボードに載っている「中身の回路配線をソフトで何度でも書き換えられる万能シリコンチップ」です。このゲームで書き出した Verilog（.v）ファイルを専用の合成ツールに通して FPGA ボードへ書き込むと、工場に発注しなくても、あなたがゲーム内で作った回路やCPUが机の上で本物の電気で動き出します。',
    analogy: '設計図（Verilog）を流し込むだけで、一瞬にして「あなたの自作CPUの実物」に変身する魔法の電子基板。',
    related: ['verilog_hdl', 'netlist', 'photolithography', 'ic_chip'],
  },
  photolithography: {
    id: 'photolithography',
    title: '半導体露光（フォトリソグラフィ / ASIC製造）',
    reading: 'Photolithography & Silicon Wafer Fabrication',
    category: '現実の半導体・製造',
    summary:
      'Verilog の実ネットリストから「配置配線（レイアウト）」という工程を経てフォトマスク（原板）を作り、極細のレーザー光でシリコンウエハの表面に何万・何億個もの MOSFET と配線を焼き付けて本物の物理チップを量産する工程です。TSMCなどの最先端半導体工場は、まさにこの流れでスマホやPCのCPUを製造しています。',
    analogy: '回路設計図を写真のネガ（原板）にして、シリコンの板に光で超高精細に焼き付ける「ナノスケールの写真現像」。',
    related: ['verilog_hdl', 'netlist', 'fpga', 'wafer_press', 'silicon'],
  },
  silicon: {
    id: 'silicon',
    title: 'シリコン（ケイ素）',
    reading: 'Silicon (Si)',
    category: '物理・半導体',
    summary:
      '実は海岸の砂や水晶にたっぷり含まれている身近な元素。普段は電気を通しにくいのに、ほんの少し別の元素を混ぜるだけで「条件つきで電気を通す（半導体）」に化ける、コンピュータ文明の主役です。',
    analogy: 'ただの「砂」を極限までピカピカに精製して作る、電子の運動場。',
    related: ['p_silicon', 'n_silicon', 'transistor'],
  },
  p_silicon: {
    id: 'p_silicon',
    title: 'P型シリコン',
    reading: 'P-Type Semiconductor',
    category: '物理・半導体',
    unlockReachedStage: 'stage_00a',
    unlockLabel: 'STAGE 00-A 到達',
    summary:
      'シリコンに微量のホウ素などを混ぜた半導体。マイナスの電子がすこし足りない「プラス（Positive）の空席」が多い性質を持ち、そのままでは自由な電子が通り抜けにくい状態になっています。',
    analogy: '電子が飛び石のように渡るための「空席」が空いている半導体素材。',
    related: ['n_silicon', 'silicon', 'electrostatic', 'transistor'],
  },
  n_silicon: {
    id: 'n_silicon',
    title: 'N型シリコン',
    reading: 'N-Type Semiconductor',
    category: '物理・半導体',
    unlockReachedStage: 'stage_00a',
    unlockLabel: 'STAGE 00-A 到達',
    summary:
      'シリコンに微量のリンなどを混ぜた半導体。自由に動き回れるマイナスの電子（Negative）がたっぷり余っている性質を持ち、電気をよく通します。',
    analogy: '今にも走り出せる電子たちがぎっしり待機している半導体素材。',
    related: ['p_silicon', 'silicon', 'transistor'],
  },
  electrostatic: {
    id: 'electrostatic',
    title: '静電気（電界の引力）',
    reading: 'Electrostatic Force',
    category: '物理・半導体',
    unlockReachedStage: 'stage_00a',
    unlockLabel: 'STAGE 00-A 到達',
    summary:
      'プラスとマイナスの電気が離れていても引き合う目に見えない力。下敷きで髪が逆立つのと同じ原理で、直接触れ合わなくても絶縁体越しに電子を引き寄せることができます。',
    analogy: '板の向こうにある砂鉄を、磁石でスッと引き寄せるような「触れない引力」。',
    related: ['insulator', 'p_silicon', 'transistor'],
  },
  resistor: {
    id: 'resistor',
    title: '抵抗器（ていこう）',
    reading: 'Resistor',
    category: '物理・電気回路',
    summary:
      'わざと電気を通しにくくした「細い道」の部品。回路の途中に挟むことで、電流が一気に流れすぎるのを抑え、安全な量にコントロールする役割を持ちます。',
    analogy: '太い水道管の途中に挟む「細いストロー」。水が勢いよく飛び出しすぎるのを防ぐブレーキ役。',
    related: ['short_circuit', 'earth', 'pullup'],
  },
  short_circuit: {
    id: 'short_circuit',
    title: 'ショート（短絡）',
    reading: 'Short Circuit',
    category: 'ACT 0 · 電気物理',
    act: 0,
    unlockClearedStage: 'stage_00b',
    unlockLabel: 'STAGE 00-B クリア',
    codexIds: ['pullup_resistor'],
    anim: 'short_spark',
    summary:
      '電池のプラス（高い電圧）と地面アース（0V）が、抵抗なしで太い線どうし直結してしまう事故。ブレーキのない大電流が一気に流れ、火花が散って部品が焼け切れてしまいます。',
    analogy: 'ダムの水門を全開にして細い町へそのまま流し込み、大洪水を起こしてしまう状態。',
    related: ['resistor', 'earth', 'pullup'],
  },
  earth: {
    id: 'earth',
    title: '地面アース（0V・接地）',
    reading: 'Ground / Earth (GND)',
    category: '物理・電気回路',
    unlockReachedStage: 'stage_00b',
    unlockLabel: 'STAGE 00-B 到達',
    summary:
      '電気の「基準となる高さ0（0ボルト）」であり、余った電気の逃げ場。ここへ道が開くと電圧がストンと0に落ち、デジタル回路の「0（OFF）」がはっきり決まります。',
    analogy: '水路でいう「海面（高さ0メートル）」。水は高いところから必ず海へ流れ落ちる。',
    related: ['resistor', 'short_circuit', 'pullup'],
  },
  apollo11: {
    id: 'apollo11',
    title: 'アポロ11号（誘導コンピュータ AGC）',
    reading: 'Apollo Guidance Computer (1969)',
    category: '歴史・人物',
    summary:
      '1969年に人類を月面へ着陸させた宇宙船のコンピュータ。実はNANDの双子である「NORゲート」たった1種類を約5,600個組み合わせただけで、地球から38万kmの軌道を計算し切りました！',
    analogy: 'シンプルな基本パーツだけでも、正しく積み上げれば人類を月まで運べることの証明。',
    related: ['nand'],
  },
  cpu: {
    id: 'cpu',
    title: 'CPU（中央処理装置）',
    reading: 'Central Processing Unit',
    category: 'コンピュータ基礎',
    summary:
      'コンピュータの中で「計算」「判断」「記憶の読み書き」「命令の実行」をまとめて指揮する頭脳装置のこと。アーク7では壊れたエーテル9に代わる新しい4ビットCPU『ARK-4』をゼロから創り上げます。',
    analogy: '人間でいう「脳みそ」。最初はたった1個のスイッチから始まり、少しずつ知性を獲得していく。',
    related: ['nand', 'ark4_cpu'],
  },

  // =========================================================================
  // ACT 0 — PHYSICAL MODULES (Unlocked upon clearing each ACT 0 stage!)
  // =========================================================================
  transistor: {
    id: 'transistor',
    title: 'MOSFETトランジスタ（じゃぐち）',
    reading: 'MOSFET Transistor',
    category: 'ACT 0 · 物理素子',
    act: 0,
    stageId: 'stage_00a',
    unlockClearedStage: 'stage_00a',
    unlockLabel: 'STAGE 00-A クリア',
    codexIds: ['mosfet_physics', 'transistor_nand'],
    chipId: 'SW',
    pins: { inputs: ['いり', 'ひねり(Gate)'], outputs: ['でぐち'] },
    anim: 'mosfet_bridge',
    summary:
      '「動く部品ゼロ」で電気のON/OFFを切り替える超極小スイッチ。P型シリコン土台の左右にN型シリコンを埋め、ガラスの壁の上に金属ゲートを乗せた構造です。ゲートに1をかけると電子の橋が架かって導通します。',
    analogy: '指でひねる代わりに「電気の信号」で開閉できる、顕微鏡サイズの電気のじゃぐち。',
    related: ['silicon', 'p_silicon', 'n_silicon', 'electrostatic', 'pullup', 'nand'],
  },
  pullup: {
    id: 'pullup',
    title: 'プルアップ抵抗回路（はいすい）',
    reading: 'Pull-Up Resistor Circuit (PULL)',
    category: 'ACT 0 · 物理素子',
    act: 0,
    stageId: 'stage_00b',
    unlockClearedStage: 'stage_00b',
    unlockLabel: 'STAGE 00-B クリア',
    codexIds: ['pullup_resistor', 'transistor_nand'],
    chipId: 'PULL',
    pins: { inputs: ['ぬけ(排水TRひねり)'], outputs: ['でぐち'] },
    anim: 'pullup_drain',
    summary:
      '「電源(+5V) ➔ 細い道（プルアップ抵抗） ➔ 下の排水用トランジスタ（00-Aのじゃぐち） ➔ 地面(0V)」のセット回路。部品『はいすい』の中にこの電源と抵抗が丸ごと内蔵されているため、外から入力が来ていない（ぬけ=0）ときも内蔵電源から抵抗越しに出力が 1(5V) に引っ張り上げられ、ぬけ=1 のときだけ下のトランジスタが開いてショートせず安全に 0(0V) へ落ちます。',
    analogy: '内蔵の水タンク(+5V)から細い管(抵抗)で常に水圧をためておき、合図が来たときだけ底のじゃぐち(TR)を開いて排水する水槽の仕組み。',
    related: ['resistor', 'short_circuit', 'earth', 'transistor', 'nand'],
  },
  nand: {
    id: 'nand',
    title: 'NANDゲート（ナンド）',
    reading: 'NOT-AND Gate',
    category: 'ACT 0 · 基本論理素子',
    act: 0,
    stageId: 'stage_00',
    // Word meaning is readable from Prologue, but full module diagram unlocks on Stage 00-C clear!
    unlockClearedStageForDiagram: 'stage_00',
    unlockLabel: 'STAGE 00-C クリア',
    codexIds: ['transistor_nand', 'nand_origin'],
    chipId: 'NAND',
    pins: { inputs: ['A', 'B'], outputs: ['OUT'] },
    anim: 'nand_series',
    preClearSummary:
      '「AとBの両方が1のときだけ0、それ以外は全部1」を返すあまのじゃく素子。驚くべきことに、この1種類の部品さえあれば、足し算も記憶もCPUも世界中のすべての計算機を作り出せます（機能完全性）。',
    summary:
      '「AとBの両方が1のときだけ0、それ以外は全部1」を返す万能論理素子。電源（でんち）から2個のトランジスタ（じゃぐち）を直列に通してプルアップ抵抗（はいすい）へ繋ぐことで物理的に誕生します。',
    analogy: 'たった1種類のブロックなのに、組み合わせ次第でお城も宇宙船もぜんぶ作れてしまう「魔法の万能レゴ」。',
    related: ['transistor', 'pullup', 'not_gate', 'apollo11'],
  },

  // =========================================================================
  // ACT I — BASIC LOGIC GATES (Strictly locked until each stage is CLEARED!)
  // =========================================================================
  not_gate: {
    id: 'not_gate',
    title: 'NOTゲート（インバータ）',
    reading: 'NOT Gate / Inverter',
    category: 'ACT I · 論理ゲート',
    act: 1,
    stageId: 'stage_01',
    unlockClearedStage: 'stage_01',
    unlockLabel: 'STAGE 01 クリア',
    codexIds: ['not_gate', 'nand_origin'],
    chipId: 'NOT',
    pins: { inputs: ['IN'], outputs: ['OUT'] },
    anim: 'not_branch',
    summary:
      '入力をそのままひっくり返す最小の論理モジュール。0が入れば1、1が入れば0を出します。NANDの2つの入口（AとB）に同じ信号線を分岐してつなぐだけで完成します。',
    analogy: '「はい」と言われたら「いいえ」、「ON」なら「OFF」と必ず逆を返すあまのじゃく通訳。',
    related: ['nand', 'ic_chip', 'and_gate', 'or_gate'],
  },
  ic_chip: {
    id: 'ic_chip',
    title: 'ICチップ（集積回路）',
    reading: 'Integrated Circuit',
    category: 'ハードウェア',
    unlockClearedStage: 'stage_01',
    unlockLabel: 'STAGE 01 クリア',
    summary:
      'たくさんのトランジスタや論理回路を小さな1枚の箱にぎゅっと閉じ込めて、「中身を気にせず1個の部品として再利用」できるようにしたもの。この「部品化（抽象化）」のおかげで巨大なCPUも作れます。',
    analogy: '毎回バラバラの小麦粉から作るのではなく、「完成済みパーツ」として箱詰めして使い回す仕組み。',
    related: ['wafer_press', 'nand', 'not_gate'],
  },
  and_gate: {
    id: 'and_gate',
    title: 'ANDゲート（論理積）',
    reading: 'AND Gate',
    category: 'ACT I · 論理ゲート',
    act: 1,
    stageId: 'stage_02',
    unlockClearedStage: 'stage_02',
    unlockLabel: 'STAGE 02 クリア',
    codexIds: ['and_gate'],
    chipId: 'AND',
    pins: { inputs: ['A', 'B'], outputs: ['OUT'] },
    anim: 'and_invert',
    summary:
      '「Aも1、かつBも1」のように、条件がぜんぶ揃ったときだけ1を出すモジュール。NANDの後ろにNOTをつないでひっくり返すと完成します。安全装置や二重ロックの基本です。',
    analogy: '銀行の金庫のように「2本のカギを同時に回したときだけ開く」二重チェック機構。',
    related: ['nand', 'not_gate', 'shannon', 'or_gate'],
  },
  shannon: {
    id: 'shannon',
    title: 'クロード・シャノン',
    reading: 'Claude Shannon (1916–2001)',
    category: '歴史・人物',
    unlockClearedStage: 'stage_02',
    unlockLabel: 'STAGE 02 クリア',
    summary:
      '1937年、弱冠21歳の修士論文で「論理の数学（ブール代数）と電気スイッチ回路は完全に同じものだ」と証明した情報時代の父。この論文がデジタルコンピュータの扉を開きました。',
    analogy: '「電気のON/OFFで人間の論理思考をそのまま計算できる！」と最初に見抜いた天才。',
    related: ['and_gate', 'relay'],
  },
  or_gate: {
    id: 'or_gate',
    title: 'ORゲート（論理和）',
    reading: 'OR Gate',
    category: 'ACT I · 論理ゲート',
    act: 1,
    stageId: 'stage_03',
    unlockClearedStage: 'stage_03',
    unlockLabel: 'STAGE 03 クリア',
    codexIds: ['or_demorgan'],
    chipId: 'OR',
    pins: { inputs: ['A', 'B'], outputs: ['OUT'] },
    anim: 'or_demorgan',
    summary:
      '「AかBのどちらか片方でも1なら1（両方1でも1）」を返すモジュール。入口AとBをそれぞれNOTで反転させてからNANDへ入れる（ド・モルガンの法則）ことで完成します。',
    analogy: '玄関と勝手口のどちらの呼び鈴を押してもチャイムが鳴る「どちらかスイッチ」。',
    related: ['demorgan', 'nand', 'not_gate', 'xor_gate'],
  },
  demorgan: {
    id: 'demorgan',
    title: 'ド・モルガンの法則',
    reading: "De Morgan's Laws (1847)",
    category: '数学・歴史',
    unlockClearedStage: 'stage_03',
    unlockLabel: 'STAGE 03 クリア',
    anim: 'or_demorgan',
    summary:
      '「AでもBでもない（両方0）」の裏返しは「AかBのどちらか（OR）」になる、という論理の変換ルール。19世紀の数学者ド・モルガンが発見し、NANDだけでORを作る鍵になります。',
    analogy: '「雨も降ってない、かつ風も吹いてない」をひっくり返すと「雨か風のどちらかが来てる」になる言葉のパズル。',
    related: ['or_gate', 'nand', 'not_gate'],
  },
  xor_gate: {
    id: 'xor_gate',
    title: 'XORゲート（排他的論理和）',
    reading: 'Exclusive-OR Gate',
    category: 'ACT I · 論理ゲート',
    act: 1,
    stageId: 'stage_04',
    unlockClearedStage: 'stage_04',
    unlockLabel: 'STAGE 04 クリア',
    codexIds: ['xor_gate'],
    chipId: 'XOR',
    pins: { inputs: ['A', 'B'], outputs: ['OUT'] },
    anim: 'xor_diff',
    summary:
      '2つの入力が「ちがう値（0と1、または1と0）」のときだけ1になり、同じ値なら0になるモジュール。「片方は1（OR）」かつ「両方1ではない（NAND）」をANDで合体させて作ります。',
    analogy: '階段の上と下にある照明スイッチ。また2進数の「1の位の足し算」そのものでもあります！',
    related: ['or_gate', 'and_gate', 'nand', 'half_adder'],
  },

  // =========================================================================
  // ACT II — BINARY & ADDERS
  // =========================================================================
  binary: {
    id: 'binary',
    title: '2進数（にしんすう）',
    reading: 'Binary Number System',
    category: '数学・計算',
    unlockReachedStage: 'stage_05',
    unlockLabel: 'STAGE 05 到達',
    summary:
      '0と1のたった2つの数字だけであらゆる数を表す数え方。普段の10進数は「10」で桁が上がりますが、2進数は「2」で次の桁へくり上がります（0=00, 1=01, 2=10, 3=11, 4=100…）。右から1・2・4・8の位になります。',
    analogy: '指が10本ある人間は10進数、ON/OFFの2種類しかない電気スイッチは2進数で数える！',
    related: ['half_adder', 'bit', 'twos_comp'],
  },
  half_adder: {
    id: 'half_adder',
    title: '半加算器（H_ADD）',
    reading: 'Half Adder',
    category: 'ACT II · 演算モジュール',
    act: 2,
    stageId: 'stage_05',
    unlockClearedStage: 'stage_05',
    unlockLabel: 'STAGE 05 クリア',
    codexIds: ['half_adder_binary'],
    chipId: 'HALF_ADDER',
    pins: { inputs: ['A', 'B'], outputs: ['SUM', 'CARRY'] },
    anim: 'half_adder',
    summary:
      '1ビットどうしの足し算「A＋B」をして、1の位（SUM＝XOR）と2の位へのくり上がり（CARRY＝AND）を出すモジュール。無生物の電気が初めて「算数」を始める記念すべき回路です。',
    analogy: '筆算の一番右の桁（1の位）だけを計算する小さな足し算係。',
    related: ['binary', 'xor_gate', 'and_gate', 'full_adder'],
  },
  full_adder: {
    id: 'full_adder',
    title: '全加算器（F_ADD）',
    reading: 'Full Adder',
    category: 'ACT II · 演算モジュール',
    act: 2,
    stageId: 'stage_06',
    unlockClearedStage: 'stage_06',
    unlockLabel: 'STAGE 06 クリア',
    codexIds: ['full_adder'],
    chipId: 'FULL_ADDER',
    pins: { inputs: ['A', 'B', 'CIN'], outputs: ['SUM', 'COUT'] },
    anim: 'full_adder',
    summary:
      'A・Bに加えて「下の桁からのくり上がり（CIN）」も一緒に3つ足し、答え（SUM）と次の桁へのくり上がり（COUT）を出せる完全な1桁加算モジュール。半加算器2個とOR1個で組めます。',
    analogy: '下の位から渡された「くり上がりのバトン」を受け取って、次の位へ渡せる筆算のプロ。',
    related: ['half_adder', 'or_gate', 'ripple_adder'],
  },
  ripple_adder: {
    id: 'ripple_adder',
    title: '4ビット加算器（ADD_4B）',
    reading: '4-Bit Ripple-Carry Adder',
    category: 'ACT II · 演算モジュール',
    act: 2,
    stageId: 'stage_07',
    unlockClearedStage: 'stage_07',
    unlockLabel: 'STAGE 07 クリア',
    codexIds: ['ripple_adder'],
    chipId: 'ADD_4BIT',
    pins: { inputs: ['A0..3', 'B0..3', 'CIN'], outputs: ['S0..3', 'COUT'] },
    anim: 'ripple_4bit',
    summary:
      '全加算器（F_ADD）を4個縦に並べて、1の位→2の位→4の位→8の位へとくり上がりを数珠つなぎにした多桁計算モジュール。0〜15どうしの足し算を一瞬でこなします。',
    analogy: 'ドミノ倒しやバケツリレーのように、隣の桁へ次々とくり上がりを運ぶ計算ライン。',
    related: ['full_adder', 'zuse', 'alu', 'program_counter'],
  },
  zuse: {
    id: 'zuse',
    title: 'コンラート・ツーゼ',
    reading: 'Konrad Zuse (1910–1995)',
    category: '歴史・人物',
    unlockClearedStage: 'stage_07',
    unlockLabel: 'STAGE 07 クリア',
    summary:
      '1941年、ベルリンの自宅リビングでリレー部品を組み立て、世界初のプログラム制御・2進数計算機「Z3」を完成させたドイツの技術者。',
    analogy: '自宅の作業台から「2進数で動く自動計算機」を現実にした先駆者。',
    related: ['ripple_adder', 'binary', 'relay'],
  },

  // =========================================================================
  // ACT III — ROUTING, BUS & DECODER
  // =========================================================================
  mux: {
    id: 'mux',
    title: 'マルチプレクサ（MUX）',
    reading: '2-to-1 Multiplexer',
    category: 'ACT III · 経路制御モジュール',
    act: 3,
    stageId: 'stage_08',
    unlockClearedStage: 'stage_08',
    unlockLabel: 'STAGE 08 クリア',
    codexIds: ['mux_selector'],
    chipId: 'MUX',
    pins: { inputs: ['D0', 'D1', 'SEL'], outputs: ['OUT'] },
    anim: 'mux_rail',
    summary:
      '切替信号（SEL）が0ならD0、1ならD1のデータを選んで出力へ流す「信号の進路切替モジュール」。ANDの門番2個とNOT、ORを組み合わせて「もし〜なら」を電気回路で実現します。',
    analogy: '線路のレバーをガチャンと倒して列車の行き先を切り替える、鉄道の「ポイント切替器」。',
    related: ['and_gate', 'or_gate', 'not_gate', 'mux_4bit'],
  },
  bus: {
    id: 'bus',
    title: 'バス（データバス）',
    reading: 'Data Bus',
    category: 'アーキテクチャ基礎',
    unlockReachedStage: 'stage_09',
    unlockLabel: 'STAGE 09 到達',
    summary:
      '複数本の信号線を1つの「束」にまとめて、大きな数字やデータを一気に運ぶコンピュータ内部の幹線道路。語源はたくさんの乗客をまとめて運ぶ「乗合バス（Omnibus）」です。',
    analogy: '1車線の細い小道ではなく、4車線・64車線でデータを一斉に運ぶ高速道路。',
    related: ['bit', 'microprocessor', 'mux_4bit'],
  },
  bit: {
    id: 'bit',
    title: 'ビット（bit）とビット幅',
    reading: 'Binary Digit (bit)',
    category: 'コンピュータ基礎',
    unlockReachedStage: 'stage_09',
    unlockLabel: 'STAGE 09 到達',
    summary:
      '0か1の「たった1桁」の情報単位。4ビットなら 0〜15（16通り）、8ビットなら 0〜255（256通り）、64ビットなら約1844京通りもの数字を1回でまとめて扱えます！',
    analogy: '1個のランプで表せるON/OFFが「1ビット」。ランプの数が増えるほど表現できる数字が倍々で増える！',
    related: ['binary', 'bus', 'microprocessor', 'gigabyte'],
  },
  microprocessor: {
    id: 'microprocessor',
    title: 'マイクロプロセッサ',
    reading: 'Microprocessor (1971)',
    category: '歴史・ハードウェア',
    unlockReachedStage: 'stage_09',
    unlockLabel: 'STAGE 09 到達',
    summary:
      '部屋いっぱいあった巨大なコンピュータの頭脳（CPU）を、たった1枚の小さなシリコンチップに収めた革命的部品。1971年の世界初マイクロプロセッサ「Intel 4004」も、このゲームと同じ4ビット幅でした！',
    analogy: '冷蔵庫サイズの計算機を、爪の先ほどの1枚のチップにギュッと縮めた技術革命。',
    related: ['cpu', 'bit', 'ic_chip'],
  },
  mux_4bit: {
    id: 'mux_4bit',
    title: '4ビット・マルチプレクサ（MUX_4B）',
    reading: '4-Bit Data Bus Multiplexer',
    category: 'ACT III · 経路制御モジュール',
    act: 3,
    stageId: 'stage_09',
    unlockClearedStage: 'stage_09',
    unlockLabel: 'STAGE 09 クリア',
    codexIds: ['data_bus'],
    chipId: 'MUX_4BIT',
    pins: { inputs: ['A0..3', 'B0..3', 'SEL'], outputs: ['Y0..3'] },
    anim: 'data_bus_4bit',
    summary:
      'MUXを4個並べて共通のSELで束ね、4桁の数値AとBを丸ごと一気に切り替えるバスモジュール。レジスタやCPU内部の大動脈になります。',
    analogy: '4車線の高速道路の本線とバイパスを、レバー1本で一斉に切り替える巨大ジャンクション。',
    related: ['mux', 'bus', 'bit', 'register'],
  },
  decoder: {
    id: 'decoder',
    title: '2→4デコーダ（DEC2_4）',
    reading: '2-to-4 Address Decoder',
    category: 'ACT III · 経路制御モジュール',
    act: 3,
    stageId: 'stage_10',
    unlockClearedStage: 'stage_10',
    unlockLabel: 'STAGE 10 クリア',
    codexIds: ['decoder'],
    chipId: 'DEC_2TO4',
    pins: { inputs: ['A0', 'A1'], outputs: ['Y0', 'Y1', 'Y2', 'Y3'] },
    anim: 'decoder_2to4',
    summary:
      '2ビットの番号（0番:A0=0,A1=0 ／ 1番:A0=1,A1=0 ／ 2番:A0=0,A1=1 ／ 3番:A0=1,A1=1）を読み解いて、4本の出力線のうち対応する1本だけをONにする翻訳モジュール。NOT2個とAND4個で全4パターンを判定します。',
    analogy: '番号札「2番」を見せると、4つの部屋のうち2号室の扉だけを自動でパッと開けてくれる案内係。',
    related: ['binary', 'not_gate', 'and_gate'],
  },

  // =========================================================================
  // ACT IV — MEMORY & CLOCK
  // =========================================================================
  feedback: {
    id: 'feedback',
    title: 'フィードバック（輪っか配線）',
    reading: 'Feedback Loop',
    category: '記憶・順序回路',
    unlockReachedStage: 'stage_11',
    unlockLabel: 'STAGE 11 到達',
    summary:
      '回路の「出口」の線をぐるっと自分の「入口」へ戻す配線。これによって電気信号が輪の中を回り続け、入力スイッチから手を離しても過去の情報を覚え続けられるようになります。',
    analogy: '一度ささやいた言葉を2人でずっと言い合い続けることで、忘れないように記憶を保つ輪っか。',
    related: ['sr_latch', 'd_latch'],
  },
  sr_latch: {
    id: 'sr_latch',
    title: 'SRラッチ（SR_LAT）',
    reading: 'Set-Reset Latch (1918)',
    category: 'ACT IV · 記憶モジュール',
    act: 4,
    stageId: 'stage_11',
    unlockClearedStage: 'stage_11',
    unlockLabel: 'STAGE 11 クリア',
    codexIds: ['sr_latch'],
    chipId: 'SR_LATCH',
    pins: { inputs: ['S (セット)', 'R (リセット)'], outputs: ['Q', 'QN'] },
    anim: 'sr_latch_loop',
    summary:
      '2個のNANDの出力をお互いの入口へたすき掛けに戻した世界最小の記憶モジュール。S=1で「1」を記憶してS=0に戻しても保持し続け、R=1で「0」にリセットされます。1918年に発見された全メモリの祖先です。',
    analogy: '一度倒すと反対から押し戻すまでそのまま傾き続ける「シーソー」のような記憶スイッチ。',
    related: ['feedback', 'nand', 'd_latch'],
  },
  d_latch: {
    id: 'd_latch',
    title: 'Dラッチ（D_LAT / 1ビット金庫）',
    reading: 'Data Latch / 1-Bit Memory Cell',
    category: 'ACT IV · 記憶モジュール',
    act: 4,
    stageId: 'stage_12',
    unlockClearedStage: 'stage_12',
    unlockLabel: 'STAGE 12 クリア',
    codexIds: ['d_latch'],
    chipId: 'D_LATCH',
    pins: { inputs: ['D (データ)', 'WE (書込許可)'], outputs: ['Q'] },
    anim: 'd_latch_vault',
    summary:
      'SRラッチの前にANDの門番2個とNOTをつけた安全な1ビット記憶モジュール。WE=1のときだけデータDを保存し、WE=0の間は外の配線がノイズで揺れても中身Qを絶対に守ります。',
    analogy: '「保存ボタン(WE)」を押している間だけ中身を書き換えられる、カギ付きの1マス金庫。',
    related: ['sr_latch', 'and_gate', 'gigabyte', 'd_ff'],
  },
  gigabyte: {
    id: 'gigabyte',
    title: '1ギガバイト（1GB）',
    reading: '1 Gigabyte ≈ 8.5 Billion Bits',
    category: 'コンピュータ基礎',
    unlockClearedStage: 'stage_12',
    unlockLabel: 'STAGE 12 クリア',
    summary:
      '8ビット＝1バイトの約10億倍（正確には約85億9千万ビット！）。かつてのスマホやPCのメモリは、あなたが作った「1ビット金庫（Dラッチ）」が何十億個も整然と並んだ巨大なロッカー室です。',
    analogy: '1マスに0か1しか入らない小さなコインロッカーを、地球の人口と同じ数だけズラッと並べた倉庫。',
    related: ['bit', 'd_latch'],
  },
  clock: {
    id: 'clock',
    title: 'クロック（心臓の鼓動）',
    reading: 'System Clock Signal (CLK)',
    category: '同期・タイミング',
    unlockReachedStage: 'stage_13',
    unlockLabel: 'STAGE 13 到達',
    summary:
      '0と1を一定のリズムで「ドクン、ドクン」と繰り返し送り続ける基準信号。回路じゅうの計算と記憶がバラバラに暴走しないよう、全員の歩調をピタッと揃えるオーケストラの指揮者です。',
    analogy: '運動会の行進で全員の足並みを揃える「イチ、ニ、イチ、ニ」のメトロノーム。',
    related: ['d_ff', 'ghz', 'program_counter'],
  },
  d_ff: {
    id: 'd_ff',
    title: 'Dフリップフロップ（D_FF）',
    reading: 'Edge-Triggered D Flip-Flop',
    category: 'ACT IV · 記憶モジュール',
    act: 4,
    stageId: 'stage_13',
    unlockClearedStage: 'stage_13',
    unlockLabel: 'STAGE 13 クリア',
    codexIds: ['d_ff_clock'],
    chipId: 'D_FF',
    pins: { inputs: ['D', 'CLK'], outputs: ['Q'] },
    anim: 'dff_airlock',
    summary:
      'Dラッチを2つ直列につなぎ、前室（CLK=0で開）と後室（CLK=1で開）の扉を交互に開閉する二重エアロック構造。クロックが0→1へ立ち上がる「その一瞬」だけ値を取り込み、信号の筒抜け暴走を防ぎます。',
    analogy: '外扉を閉めてから内扉を開く「潜水艦の二重エアロック」で、1拍につき1回だけデータを通す仕組み。',
    related: ['clock', 'd_latch', 'ghz', 'register'],
  },
  ghz: {
    id: 'ghz',
    title: 'GHz（ギガヘルツ）',
    reading: 'Gigahertz (Billion Cycles / Sec)',
    category: 'コンピュータ基礎',
    unlockClearedStage: 'stage_13',
    unlockLabel: 'STAGE 13 クリア',
    summary:
      '1秒間にクロックの鼓動を何回打てるかを表す速さの単位。「1GHz」は1秒間に10億回、「3GHz」ならなんと1秒間に30億回も「計算して記憶を更新する」ステップを繰り返しています！',
    analogy: '人間の心臓は1秒に約1回（1Hz）。戦前のスマホCPUはその30億倍の超高速で脈打っていた！',
    related: ['clock', 'd_ff'],
  },
  register: {
    id: 'register',
    title: '4ビット・レジスタ（REG_4B）',
    reading: '4-Bit CPU Register',
    category: 'ACT IV · 記憶モジュール',
    act: 4,
    stageId: 'stage_14',
    unlockClearedStage: 'stage_14',
    unlockLabel: 'STAGE 14 クリア',
    codexIds: ['register_4bit'],
    chipId: 'REG_4BIT',
    pins: { inputs: ['D0..3', 'LOAD', 'CLK'], outputs: ['Q0..3'] },
    anim: 'reg_4bit',
    summary:
      'MUX_4BとD_FF×4を組み合わせ、4桁の数字（0〜15）を丸ごと保存・保持できるCPU直結の作業机モジュール。LOAD=1ならクロックで新データDを保存し、LOAD=0なら今の値Qを循環させて保持し続けます。',
    analogy: '遠くの倉庫（メインメモリ）まで取りに行かずに済む、CPUの手元にある超高速の作業机。',
    related: ['d_ff', 'mux_4bit', 'program_counter', 'ark4_cpu'],
  },

  // =========================================================================
  // ACT V — ALU, PROGRAM COUNTER & ARK-4 CPU CORE
  // =========================================================================
  twos_comp: {
    id: 'twos_comp',
    title: '2の補数（引き算の数学原理）',
    reading: "Two's Complement",
    category: '数学・計算',
    unlockClearedStage: 'stage_15',
    unlockLabel: 'STAGE 15 クリア',
    summary:
      '2進数の0と1を全部ひっくり返して「+1」すると、足し算器にそのまま入れるだけで「引き算」になる美しい数学原理。4ビット（16で1周する時計）では「-2」は「+14 (1110)」と同じ場所を指します。',
    analogy: '12時間時計で「2時間戻す（-2）」ことと「10時間進める（+10）」ことが同じ針の位置になる仕組み！',
    related: ['alu', 'binary', 'neumann'],
  },
  alu: {
    id: 'alu',
    title: '4ビット加減算ALU（ALU_4B）',
    reading: 'Arithmetic Logic Unit',
    category: 'ACT V · CPU中枢モジュール',
    act: 5,
    stageId: 'stage_15',
    unlockClearedStage: 'stage_15',
    unlockLabel: 'STAGE 15 クリア',
    codexIds: ['alu_twos_comp'],
    chipId: 'ALU_4BIT',
    pins: { inputs: ['A0..3', 'B0..3', 'SUB'], outputs: ['Y0..3', 'COUT'] },
    anim: 'alu_twos_comp',
    summary:
      'SUB=0なら足し算（A+B）、SUB=1なら2の補数で引き算（A−B）をこなすCPUの演算心臓モジュール。XOR×4でBを条件反転し、ADD_4BのCINにSUBを入れるだけで実現します。',
    analogy: 'CPUの中で足し算も引き算も1台でこなす「万能そろばん職人」。',
    related: ['twos_comp', 'ripple_adder', 'xor_gate', 'neumann', 'ark4_cpu'],
  },
  neumann: {
    id: 'neumann',
    title: 'ジョン・フォン・ノイマン',
    reading: 'John von Neumann (1903–1957)',
    category: '歴史・人物',
    unlockClearedStage: 'stage_15',
    unlockLabel: 'STAGE 15 クリア',
    summary:
      '1945年に「プログラム（命令）とデータを同じメモリに置いてCPUが順に実行する」という現代コンピュータの基本設計（ノイマン型アーキテクチャ）をまとめた20世紀屈指の天才数学者。',
    analogy: '戦前のPC・スマホからAETHER-IX、そしてARK-4まで、あらゆるコンピュータの設計図の原点を作った「コンピュータ設計の父」。',
    related: ['alu', 'twos_comp', 'ark4_cpu'],
  },
  program_counter: {
    id: 'program_counter',
    title: 'プログラムカウンタ（PC_4B）',
    reading: '4-Bit Program Counter',
    category: 'ACT V · CPU中枢モジュール',
    act: 5,
    stageId: 'stage_16',
    unlockClearedStage: 'stage_16',
    unlockLabel: 'STAGE 16 クリア',
    codexIds: ['program_counter'],
    chipId: 'PC_4BIT',
    pins: { inputs: ['J0..3', 'JMP', 'CLK'], outputs: ['Q0..3'] },
    anim: 'pc_loop',
    summary:
      '「今は何行目の命令を実行しているか」を記憶し、クロックごとにADD_4Bで自動+1して次の番地へ進み、JMP=1ならMUX_4Bで指定番地JへジャンプするCPUの司令塔モジュールです。',
    analogy: '楽譜を1小節ずつ指で追いかけ、リピート記号が来たら指定ページへ飛び移る指揮者の指。',
    related: ['register', 'ripple_adder', 'mux_4bit', 'ark4_cpu'],
  },
  ark4_cpu: {
    id: 'ark4_cpu',
    title: 'ARK-4 CPUコア（中枢回路）',
    reading: 'ARK-4 Accumulator CPU Core',
    category: 'ACT V · CPU中枢モジュール',
    act: 5,
    stageId: 'stage_17',
    unlockClearedStage: 'stage_17',
    unlockLabel: 'STAGE 17 クリア',
    codexIds: ['ark4_cpu'],
    chipId: 'ARK4_CORE',
    pins: { inputs: ['IMM0..3', 'OP', 'SET', 'WE', 'CLK'], outputs: ['ACC0..3'] },
    anim: 'ark4_cpu',
    summary:
      'ALU_4B（計算する手）・MUX_4B（道を選ぶ目）・REG_4B（覚える頭）をひとつのループに結んだアーク7の新中枢コア！ LDI（代入）・ADD（加算）・SUB（減算）・NOP（保持）のプログラムを連続実行します。',
    analogy: 'たった1粒の砂と1個のNANDから組み上げた、命令を読んで自律的に考え動く「機械の頭脳」。',
    related: ['alu', 'mux_4bit', 'register', 'program_counter', 'ark4_sys'],
  },

  // =========================================================================
  // CHAPTER II (ACT VI & ACT VII) — AUTONOMOUS VON NEUMANN PC & ASSEMBLY
  // =========================================================================
  zero_flag: {
    id: 'zero_flag',
    title: '4ビット・ゼロ検知器（ZERO_4B）',
    reading: '4-Bit Zero Flag Detector (NOR4)',
    category: 'ACT VI · 分岐・命令制御モジュール',
    act: 6,
    stageId: 'stage_18',
    unlockClearedStage: 'stage_18',
    unlockLabel: 'STAGE 18 クリア',
    codexIds: ['zero_flag_branch'],
    chipId: 'ZERO_4BIT',
    pins: { inputs: ['A0..3'], outputs: ['Z'] },
    anim: 'zero_flag_4b',
    summary:
      '4ビットの数値（A0..A3）がすべて0（0000）になった瞬間だけ Z=1 を出力し、1本でも1があれば Z=0 を返す検知モジュール。OR×3で全ビットをまとめ、最後にNOTで反転して作ります。ALUの引き算（A−B）と組み合わせることで「2つの数が一致した（差が0）」や「カウントダウンが0に到達した」ことを見抜くCPUの『目』になります。',
    analogy: '気圧差やカウントダウンの残り時間が「ぴったりゼロ」になった瞬間だけ青ランプを灯す確認センサー。',
    related: ['or_gate', 'not_gate', 'alu', 'cond_pc'],
  },
  conditional_branch: {
    id: 'conditional_branch',
    title: '条件分岐（if文・JNZジャンプ）',
    reading: 'Conditional Branch / Jump if Not Zero',
    category: 'コンピュータ科学基礎',
    unlockReachedStage: 'stage_19',
    unlockLabel: 'STAGE 19 到達',
    summary:
      '「もし今の計算結果が0でない（Z=0）なら指定番地へ戻り、0（Z=1）になったら通過して次の行へ進む」という、状況に応じてプログラムの進む道を変える仕組み。実在のCPU（x86の JNZ や 6502の BNE）でもループの主役であり、プログラミングの if文 や whileループ はすべてこの条件分岐回路から生まれています。',
    analogy: '「まだ氷が残っている（氷の厚さ≠0）間は加熱へ戻って繰り返し、溶け切った（氷の厚さ＝0）らハッチ開門へ進む」という自律判断！',
    related: ['zero_flag', 'cond_pc', 'program_counter', 'assembly', 'jnz_op'],
  },
  cond_pc: {
    id: 'cond_pc',
    title: '条件分岐カウンタ（COND_PC）',
    reading: 'Conditional Branch Program Counter',
    category: 'ACT VI · 分岐・命令制御モジュール',
    act: 6,
    stageId: 'stage_19',
    unlockClearedStage: 'stage_19',
    unlockLabel: 'STAGE 19 クリア',
    codexIds: ['zero_flag_branch'],
    chipId: 'COND_PC',
    pins: { inputs: ['V0..3', 'J0..3', 'BR', 'CLK'], outputs: ['PC0..3'] },
    anim: 'cond_branch_pc',
    summary:
      'ZERO_4B（ゼロ検知の目）の出力 Z を NOT で反転し、AND と PC_4B（手順カウンタ）を合体させた自律司令塔モジュール（標準229 NAND）。普段はクロックごとに「+1」ずつ次の行へ進みますが、分岐命令（BR=1）のときに計算結果 V が 0 でない（Z=0）間は自動で指定番地 J へジャンプ（JNZ）し、V=0 になった瞬間に通過してループを脱出します！',
    analogy: '「まだ結果が0でないなら○番地へ戻れ、0になったら次へ進め！」という条件つきジャンプ命令（JNZ・ループ）を外部回路ゼロで実行する司令塔。',
    related: ['zero_flag', 'not_gate', 'program_counter', 'and_gate', 'conditional_branch', 'ark4_sys'],
  },
  machine_code: {
    id: 'machine_code',
    title: '機械語（マシン語 / オペコード）',
    reading: 'Machine Code / Opcode',
    category: 'アーキテクチャ・言語',
    unlockReachedStage: 'stage_20',
    unlockLabel: 'STAGE 20 到達',
    summary:
      'CPUに直接命令を伝えるための「0と1の番号」。ARK-4では2ビットの命令番号（00＝代入, 01＝加算, 10＝減算, 11＝0でなければ飛べ）と4ビットの数値を合わせたビット列が機械語になり、これを命令デコーダ（INST_DEC）が翻訳してCPUを動かします。',
    analogy: '食堂の厨房へ「00番＝カレー、01番＝スープ」と番号札で注文を伝える仕組み。',
    related: ['inst_dec', 'assembly', 'decoder'],
  },
  inst_dec: {
    id: 'inst_dec',
    title: 'アセンブリ命令デコーダ（INST_DEC）',
    reading: 'Instruction Decoder',
    category: 'ACT VI · 分岐・命令制御モジュール',
    act: 6,
    stageId: 'stage_20',
    unlockClearedStage: 'stage_20',
    unlockLabel: 'STAGE 20 クリア',
    codexIds: ['machine_code_asm'],
    chipId: 'INST_DEC',
    pins: { inputs: ['I0', 'I1'], outputs: ['OP', 'SET', 'WE', 'BR'] },
    anim: 'inst_decoder',
    summary:
      '水耕栽培室で作った DEC2_4 と NOT を組み合わせ、2ビットの命令番号（00=LDI, 01=ADD, 10=SUB, 11=JNZ）をCPUの4本の制御レバー（OP・SET・WE・BR）へ一発翻訳する通訳モジュール。0と1の機械語とアセンブリ言語を物理回路へ直結する要です。',
    analogy: '「ADD（足せ）」という一言の命令を聞いて、CPU内部の4本のレバーを正しい組み合わせにガチャンと一斉セットしてくれる通訳係。',
    related: ['decoder', 'machine_code', 'assembly', 'ark4_cpu', 'ark4_sys'],
  },
  ark4_sys: {
    id: 'ark4_sys',
    title: 'ノイマン型自律計算機（ARK4_SYS）',
    reading: 'Complete Von Neumann Computer Core',
    category: 'ACT VI · 分岐・命令制御モジュール',
    act: 6,
    stageId: 'stage_21',
    unlockClearedStage: 'stage_21',
    unlockLabel: 'STAGE 21 クリア',
    codexIds: ['von_neumann_complete'],
    chipId: 'ARK4_SYS',
    pins: { inputs: ['I0..1', 'IMM0..3', 'CLK'], outputs: ['ACC0..3', 'PC0..3'] },
    anim: 'ark4_von_neumann',
    summary:
      'INST_DEC（命令を翻訳する耳）・ARK4_CPU（計算して覚える頭脳）・COND_PC（結果が0か見て次の番地を決める足）の3大マイモジュールを1枚のボード上で統合した完全体ノイマン型コンピュータ！ 内部で標準 480個の NAND──その実体である Stage 00 鍛造の MOSFET 960個＋抵抗 480本 が物理法則のまま一斉に連動し、プログラムを自律実行します。',
    analogy: '人間がいちいちレバーを動かさなくても、プログラム（命令表）を1行ずつ自分で読んで判断し続ける完全自律の電算機！',
    related: ['inst_dec', 'ark4_cpu', 'cond_pc', 'asm_enc', 'rom_4w', 'assembly'],
  },
  asm_enc: {
    id: 'asm_enc',
    title: '命令キーエンコーダ（ASM_ENC）',
    reading: '4-to-2 Command Key Encoder',
    category: 'ACT VI · 入力変換＆物理ROMモジュール',
    act: 6,
    stageId: 'stage_asm_enc',
    unlockClearedStage: 'stage_asm_enc',
    unlockLabel: 'STAGE 22 クリア',
    codexIds: ['encoder_rom'],
    chipId: 'ASM_ENC',
    pins: { inputs: ['LDI', 'ADD', 'SUB', 'JNZ'], outputs: ['I0', 'I1', 'KEY'] },
    anim: 'asm_enc',
    summary:
      'Stage 10 の2→4デコーダのちょうど逆にあたる「4→2エンコーダ」。4つの命令ボタン（LDI / ADD / SUB / JNZ）を OR ゲートで束ねて2ビット機械語（I0, I1）へ変換し、無入力（0000）と LDI（1000）を見分ける入力検知信号 KEY も同時に出力します。',
    analogy: '4つの命令ボタンを押すだけで、CPUが読める2ビットの暗号番号（00〜11）へ即座に変換してくれる物理キーボード基板！',
    related: ['decoder', 'inst_dec', 'rom_4w', 'assembly'],
  },
  rom_4w: {
    id: 'rom_4w',
    title: '4番地プログラムROM（ROM_4W）',
    reading: '4-Word Hardwired Program ROM',
    category: 'ACT VI · 入力変換＆物理ROMモジュール',
    act: 6,
    stageId: 'stage_rom_4w',
    unlockClearedStage: 'stage_rom_4w',
    unlockLabel: 'STAGE 23 クリア',
    codexIds: ['encoder_rom'],
    chipId: 'ROM_4W',
    pins: { inputs: ['A0', 'A1'], outputs: ['I0', 'I1', 'IMM0..3'] },
    anim: 'rom_4w',
    summary:
      'PC（番地 A0, A1）を DEC2_4 に入れて「選ばれた1行の電線だけ」を点灯させ、出力ビットを 1 にしたい番地同士を OR ゲート（ヒューズ結線）で束ねて6ビット命令（I0..1, IMM0..3）を自動出力する本物の配線メモリ（マスクROM）。',
    analogy: 'アポロ11号の月着陸船でも使われた「配線あり＝1／なし＝0」の物理的な楽譜棚！ 番地を入れるだけで焼き込んだ命令が自動で出てきます。',
    related: ['decoder', 'asm_enc', 'ark4_sys', 'rom_mem', 'assembly'],
  },
  assembly: {
    id: 'assembly',
    title: 'アセンブリ言語（LDI / ADD / SUB / JNZ）',
    reading: 'Assembly Language & Software',
    category: 'ACT VII · ソフトウェア＆プログラム',
    act: 7,
    stageId: 'stage_22',
    unlockClearedStage: 'stage_22',
    unlockLabel: 'STAGE 24 クリア',
    codexIds: ['machine_code_asm', 'software_algorithm'],
    chipId: 'ASM_PROG',
    pins: { inputs: ['ROM命令表 (0〜4番地)'], outputs: ['ACC (演算結果)', 'PC (実行番地)'] },
    anim: 'asm_program_flow',
    summary:
      '0と1の機械語（00, 01, 10, 11）に、人間が読める名前「LDI（代入）・ADD（加算）・SUB（減算）・JNZ（0でなければジャンプ）」を1対1で対応させたプログラミング言語。自作の ASM_ENC・マスクROM・ARK4_SYS を繋ぐことで、外部補助回路ゼロのまま掛け算も自動カウントダウン開門も実現します！',
    analogy: '完成したオルゴール本体（ハードウェア）はそのままに、差し替えるだけでどんな曲でも奏でられる「楽譜シート（ソフトウェア）」。',
    related: ['asm_enc', 'rom_4w', 'inst_dec', 'ark4_sys', 'machine_code', 'algorithm_loop'],
  },
  algorithm_loop: {
    id: 'algorithm_loop',
    title: 'ループとアルゴリズム（ソフトの知恵）',
    reading: 'Loops & Algorithms',
    category: 'コンピュータ科学基礎',
    unlockReachedStage: 'stage_23',
    unlockLabel: 'STAGE 25 到達',
    summary:
      'ハードウェア（ALU）に「足し算」と「引き算」しかなくても、命令の組み合わせと繰り返し（条件分岐 JNZ による自律ループ）によって「掛け算（3×4＝3+3+3+3）」や「自動カウントダウン制御」を実現する手順の知恵。ハードの限界をソフトで超える計算機科学の真髄です。',
    analogy: '掛け算ボタンのない電卓でも、「＋3」を4回繰り返す手順（レシピ）を書けば掛け算ができる仕組み！',
    related: ['assembly', 'conditional_branch', 'ark4_sys', 'jnz_op'],
  },

  // =========================================================================
  // HARDWARE SIGNALS & ASSEMBLY OPCODE VOCABULARY (Pure meanings, no spoilers!)
  // =========================================================================
  ldi_op: {
    id: 'ldi_op',
    title: 'LDI（即値代入命令）',
    reading: 'Load Immediate',
    category: 'アセンブリ命令・記号',
    summary:
      '「Load Immediate（ロード・イミディエイト）」の略。計算をせず、命令のすぐ後ろに書いた数値（IMM）をそのまま作業机レジスタ ACC へセットする命令です。例：「LDI 5」＝ ACC に 5 を入れる。',
    analogy: '電卓で最初に数字をポンッと打ち込んで画面にセットする操作。',
    related: ['acc_reg', 'imm_val', 'add_op', 'sub_op', 'jnz_op'],
  },
  add_op: {
    id: 'add_op',
    title: 'ADD（加算命令）',
    reading: 'Add',
    category: 'アセンブリ命令・記号',
    summary:
      '「Add（足す）」の略。いま作業机レジスタ ACC に入っている数値に、命令の後ろの数値（IMM）を足し算して ACC に上書き保存する命令です。例：「ADD 7」＝ 今の ACC に +7 する。',
    analogy: '電卓の画面に出ている数に「＋7＝」と続けて足す操作。',
    related: ['ldi_op', 'sub_op', 'acc_reg', 'alu'],
  },
  sub_op: {
    id: 'sub_op',
    title: 'SUB（減算命令・引き算切替）',
    reading: 'Subtract',
    category: 'アセンブリ命令・記号',
    summary:
      '「Subtract（引く）」の略。アセンブリ命令では今の ACC から後ろの数値を引いて保存します（例：「SUB 4」＝ ACC − 4）。ALU 回路のピンとしては「0なら足し算、1なら引き算」を切り替えるスイッチです。',
    analogy: '電卓の「−4＝」キー。結果がちょうど 0 になると ZERO_4B（Z=1）が光ります。',
    related: ['ldi_op', 'add_op', 'jnz_op', 'alu'],
  },
  jnz_op: {
    id: 'jnz_op',
    title: 'JNZ（0でなければジャンプ命令）',
    reading: 'Jump if Not Zero',
    category: 'アセンブリ命令・記号',
    summary:
      '「Jump if Not Zero（もし0でなければ飛べ）」の略。いま作業机 ACC が 0 でない（Z=0）間は指定した番地へプログラムの実行位置（PC）をジャンプさせ、ぴったり 0（Z=1）になった瞬間に飛ばず次の番地へ進みます（ACCの値は変わりません）。実在の x86 CPU の JNZ や 6502 の BNE と同じ、自律ループの王道命令です。',
    analogy: '「まだ残りカウントが 0 でない間は 1番地へ戻って繰り返し、0 になったら通過して開門手順へ進め！」という自律ループ標識。',
    related: ['pc_reg', 'acc_reg', 'zero_flag', 'cond_pc', 'algorithm_loop'],
  },
  acc_reg: {
    id: 'acc_reg',
    title: 'ACC（アキュムレータ／作業机レジスタ）',
    reading: 'Accumulator',
    category: 'CPUレジスタ・記号',
    summary:
      '「Accumulator（値を積み上げる箱）」の略。CPU の中にある4ビット（0〜15）のメイン作業机レジスタで、LDI・ADD・SUB の計算結果はいつもこの ACC に保存されます。',
    analogy: '電卓の一番大きな液晶表示。今いくつの数を持っているか常にここに残ります。',
    related: ['ldi_op', 'add_op', 'sub_op', 'register'],
  },
  imm_val: {
    id: 'imm_val',
    title: 'IMM（即値：命令に書いた数値）',
    reading: 'Immediate Value',
    category: 'CPUレジスタ・記号',
    summary:
      '「Immediate（すぐ目の前の値）」の略。たとえば「LDI 5」の「5」や「JNZ 1」の「1」のように、命令カード自体に直接書き込まれている4ビット（0〜15）の数値データのことです。',
    analogy: '「5を足せ」「1番地へ飛べ」の数字そのもの。',
    related: ['ldi_op', 'acc_reg', 'rom_mem'],
  },
  rom_mem: {
    id: 'rom_mem',
    title: 'ROM（命令メモリ表）',
    reading: 'Read-Only Memory',
    category: 'CPUレジスタ・記号',
    summary:
      '「Read-Only Memory（読み出し専用メモリ）」の略。0番地・1番地・2番地…と番地ごとに命令カードを並べておく棚で、PC（プログラムカウンタ）が指した番地の命令を1拍ずつ CPU へ渡します。',
    analogy: '番号のふられた作業手順書のページ棚。PC の番号と同じ行が読み上げられます。',
    related: ['pc_reg', 'rom_4w', 'assembly', 'ark4_sys'],
  },
  pc_reg: {
    id: 'pc_reg',
    title: 'PC（プログラムカウンタ番地）',
    reading: 'Program Counter',
    category: 'CPUレジスタ・記号',
    summary:
      '「Program Counter」の略。ROM に並んだ命令のうち「いま何番地（0〜15番地）を実行しているか」を覚えている番号札。ふだんは1拍ごとに +1 進み、JNZ ジャンプが起きると飛び先の番地へ切り替わります。',
    analogy: '楽譜の「いま何小節目を弾いているか」を指さすしおり。',
    related: ['rom_mem', 'jnz_op', 'program_counter'],
  },
  cin_cout: {
    id: 'cin_cout',
    title: 'CIN / COUT（くり上がり入出力）',
    reading: 'Carry In / Carry Out',
    category: '回路ピン記号',
    summary:
      'CIN（Carry In）は「下の桁から渡されるくり上がり入力」、COUT（Carry Out）は「上の桁へ渡すくり上がり出力（桁あふれ）」のことです。足し算器を横につなぐバトンリレーの端子です。',
    analogy: '筆算で右の桁から「1くり上がるよ！」とメモを書いて渡すバトン。',
    related: ['full_adder', 'ripple_adder', 'binary'],
  },
  sel_pin: {
    id: 'sel_pin',
    title: 'SEL（選択レバー信号）',
    reading: 'Select',
    category: '回路ピン記号',
    summary:
      '「Select（選ぶ）」の略。マルチプレクサ（MUX）で、0 なら1つ目の入力ルート（D0 や A）、1 なら2つ目の入力ルート（D1 や B）を選んで出力へ通す切替レバーのピンです。',
    analogy: '線路の分岐ポイントを切り替えるレバー。',
    related: ['mux', 'mux_4bit'],
  },
  we_pin: {
    id: 'we_pin',
    title: 'WE（書き込み許可信号）',
    reading: 'Write Enable',
    category: '回路ピン記号',
    summary:
      '「Write Enable（書き込みを有効にする）」の略。1 にすると新しい値を記憶回路へ上書き保存し、0 にすると記憶をロックして今の値をずっと保持します。',
    analogy: '金庫の「ロック解除レバー」。開けているとき（1）だけ中身を入れ替えられます。',
    related: ['d_latch', 'register', 'acc_reg'],
  },
  br_pin: {
    id: 'br_pin',
    title: 'BR（条件分岐フラグ）',
    reading: 'Branch',
    category: '回路ピン記号',
    summary:
      '「Branch（枝分かれ・分岐）」の略。JNZ 命令のときだけ 1 になり、「もし今の値が 0 でない（Z=0）ならジャンプしてよい」と COND_PC へ許可を出す信号線です。',
    analogy: '分岐点にある「条件つきワープ許可スイッチ」。',
    related: ['jnz_op', 'cond_pc', 'zero_flag'],
  },
  // =========================================================================
  // CHAPTER 3 — BUS RIBBON, SRAM, 8-BIT BYTE & ARK-8 MODULES
  // =========================================================================
  bus_ribbon: {
    id: 'bus_ribbon',
    title: 'バス束線（リボンケーブル）',
    reading: 'Bus / Ribbon Cable',
    category: '第3章・配線技術',
    anim: 'add_8b',
    summary:
      '4本や8本の平行な銅線を1本の帯（束線）にまとめて配線する物理技術。SPLIT/JOIN コネクタはゲート0個の受動部品で、内部では1ビットずつすべてのMOSFETへ正確に繋がっています。',
    analogy: 'バラバラのLANケーブル8本を1本の平たいリボン束にまとめた配線帯。',
    related: ['bus', 'add_8b', 'mux4_4b'],
    codexIds: ['bus_ribbon'],
    unlockReachedStage: 'stage_27',
  },
  mux4_4b: {
    id: 'mux4_4b',
    title: '4入力4ビット・マルチプレクサ（MUX4_4B）',
    reading: '4-to-1 4-Bit Multiplexer',
    category: 'ACT VIII · バス束線＆8ビット基礎',
    act: 8,
    chipId: 'MUX4_4B',
    stageId: 'stage_27',
    unlockClearedStage: 'stage_27',
    unlockLabel: 'STAGE 27 クリア',
    summary:
      '2ビット選択線（S0, S1）で、4系統の4ビット束線（D0〜D3）から1つを選んで出力するトーナメント型マルチプレクサ。RAM_4W の読み出し口として必須です。',
    analogy: '4つの発電パネルから1つを切り替えて計器へ映す4連ロータリースイッチ。',
    pins: { inputs: ['D0[3:0]', 'D1[3:0]', 'D2[3:0]', 'D3[3:0]', 'S0', 'S1'], outputs: ['Y[3:0]'] },
    anim: 'mux4_4b',
    related: ['mux_4bit', 'ram_4w', 'mux4_8b'],
    codexIds: ['bus_ribbon'],
  },
  ram_4w: {
    id: 'ram_4w',
    title: 'RAM_4W（4語×4ビット書換可能SRAM）',
    reading: '4-Word × 4-Bit Static RAM',
    category: 'ACT VIII · バス束線＆8ビット基礎',
    act: 8,
    chipId: 'RAM_4W',
    stageId: 'stage_28',
    unlockClearedStage: 'stage_28',
    unlockLabel: 'STAGE 28 クリア',
    summary:
      'DEC2_4 と AND×4 で「選んだ番地の REG_4B だけ」を WE=1 で書き換え、MUX4_4B で好きな番地を読み出す本物の書き換え可能メモリ（SRAM）。固定配線の ROM_4W と対をなします。',
    analogy: '番号札で1つの引き出しだけ鍵を開けて書き換えられる4段ロッカー。',
    pins: { inputs: ['A0', 'A1', 'D[3:0]', 'WE', 'CLK'], outputs: ['Q[3:0]'] },
    anim: 'ram_4w',
    related: ['rom_4w', 'register', 'ram4_8b', 'sram_16b'],
    codexIds: ['sram_memory'],
  },
  add_8b: {
    id: 'add_8b',
    title: 'ADD_8B（8ビット加算器）',
    reading: '8-Bit Ripple-Carry Adder',
    category: 'ACT VIII · バス束線＆8ビット基礎',
    act: 8,
    chipId: 'ADD_8B',
    stageId: 'stage_29',
    unlockClearedStage: 'stage_29',
    unlockLabel: 'STAGE 29 クリア',
    summary:
      '4ビット加算器（ADD_4B）を2個 COUT→CIN で連結し、0〜255（1バイト＝ASCII文字1文字幅）の加算と桁あふれ COUT を行う加算器。第4章ではスタック計算や Base/Limit MMU の物理番地加算にもそのまま再利用されます。',
    analogy: '4桁のそろばんを2台横に繋いで8桁（0〜255）まで数えられるようにした拡張計算盤。',
    pins: { inputs: ['A[7:0]', 'B[7:0]', 'CIN'], outputs: ['S[7:0]', 'COUT'] },
    anim: 'add_8b',
    related: ['ripple_adder', 'bus_ribbon', 'alu_8b'],
    codexIds: ['bus_ribbon'],
  },
  reg_8b: {
    id: 'reg_8b',
    title: 'REG_8B（物理リセット付8ビットレジスタ）',
    reading: '8-Bit Resettable Register',
    category: 'ACT VIII · バス束線＆8ビット基礎',
    act: 8,
    chipId: 'REG_8B',
    stageId: 'stage_30',
    unlockClearedStage: 'stage_30',
    unlockLabel: 'STAGE 30 クリア',
    summary:
      '1バイト（0〜255）を記憶でき、物理リセット線 RST=1 にしてクロックを1拍打つだけで全ビットを強制的に 00000000 へ初期化できる本格レジスタ。',
    analogy: 'ワンボタンで中身を真っ白（0）に戻せる1バイト金庫。',
    pins: { inputs: ['D[7:0]', 'LOAD', 'RST', 'CLK'], outputs: ['Q[7:0]'] },
    anim: 'reg_8b',
    related: ['register', 'rst_pin', 'regfile_4', 'pc_8b'],
    codexIds: ['byte_alu_flags'],
  },
  rst_pin: {
    id: 'rst_pin',
    title: 'RST（物理リセット信号）',
    reading: 'Reset',
    category: '回路ピン記号',
    summary:
      '1 にしてクロックを打つとレジスタやプログラムカウンタ（PC）を一瞬で 0 へ初期化するハードウェア線。電源投入直後に 0番地（ブートROM）から確実に起動するために必須です。',
    analogy: 'コンピュータ本体の「初期化リセットボタン」直結の電線。',
    related: ['reg_8b', 'pc_8b', 'ark8_sys'],
    unlockReachedStage: 'stage_30',
  },
  xor_4b: {
    id: 'xor_4b',
    title: 'XOR_4B（4ビット条件反転器）',
    reading: '4-Bit Conditional Inverter',
    category: 'ACT VIII · バス束線＆8ビット基礎',
    act: 8,
    chipId: 'XOR_4B',
    stageId: 'stage_31',
    unlockClearedStage: 'stage_31',
    unlockLabel: 'STAGE 31 クリア',
    summary:
      'INV=0 なら4ビット束線を素通し、INV=1 なら全4ビットを0↔1反転（1の補数）にするバス演算チップ。ALU_8B の正確な2の補数減算に使います。',
    analogy: 'スイッチ1つで4人全員の白黒カードを一斉に裏返す反転装置。',
    pins: { inputs: ['A[3:0]', 'INV'], outputs: ['Y[3:0]'] },
    anim: 'xor_4b',
    related: ['xor_gate', 'twos_comp', 'alu_8b'],
    codexIds: ['byte_alu_flags'],
  },
  alu_8b: {
    id: 'alu_8b',
    title: 'ALU_8B（フラグ付8ビットALU）',
    reading: '8-Bit ALU with Z/C/N Flags',
    category: 'ACT VIII · バス束線＆8ビット基礎',
    act: 8,
    chipId: 'ALU_8B',
    stageId: 'stage_32',
    unlockClearedStage: 'stage_32',
    unlockLabel: 'STAGE 32 クリア',
    summary:
      '8ビット加減算と同時に、Z（結果が0）・C（キャリー／ボロー）・N（最上位bit7＝負符号）の3フラグを出力する演算心臓。大小比較までハードウェアで判定でき、第4章では Base/Limit MMU の上限チェック回路にもそのまま使われます。',
    analogy: '計算結果だけでなく「0か・桁あふれか・マイナスか」の3つの警告灯も同時に点ける算術ユニット。',
    pins: { inputs: ['A[7:0]', 'B[7:0]', 'SUB'], outputs: ['Y[7:0]', 'Z', 'C', 'N'] },
    anim: 'alu_8b',
    related: ['alu', 'add_8b', 'xor_4b', 'ark8_sys'],
    codexIds: ['byte_alu_flags'],
  },
  mux4_8b: {
    id: 'mux4_8b',
    title: '4入力8ビット・マルチプレクサ（MUX4_8B）',
    reading: '4-to-1 8-Bit Multiplexer',
    category: 'ACT VIII · バス束線＆8ビット基礎',
    act: 8,
    chipId: 'MUX4_8B',
    stageId: 'stage_33',
    unlockClearedStage: 'stage_33',
    unlockLabel: 'STAGE 33 クリア',
    summary:
      '4系統の8ビット束線から S0,S1 で1本を選ぶ汎用マルチプレクサ。S1=0 に固定すれば2入力8ビットMUXとしても使える万能切替モジュールです。',
    analogy: '1バイト幅の4車線高速道路を1本へ合流させるジャンクション。',
    pins: { inputs: ['D0[7:0]', 'D1[7:0]', 'D2[7:0]', 'D3[7:0]', 'S0', 'S1'], outputs: ['Y[7:0]'] },
    anim: 'mux4_8b',
    related: ['mux4_4b', 'regfile_4', 'sram_16b'],
    codexIds: ['bus_ribbon'],
  },
  regfile_4: {
    id: 'regfile_4',
    title: 'REGFILE_4（4×8ビット汎用レジスタファイル）',
    reading: '4×8-Bit Dual-Port Register File',
    category: 'ACT VIII · バス束線＆8ビット基礎',
    act: 8,
    chipId: 'REGFILE_4',
    stageId: 'stage_34',
    unlockClearedStage: 'stage_34',
    unlockLabel: 'STAGE 34 クリア',
    summary:
      'R0〜R3 の4本の8ビット作業机を束ね、1本へ書き込みながら同時に2本（QA=Rd, QB=Rs）を読み出せるレジスタ群。将来のUNIXシステムコール引数規約（R0,R1,R2）の土台になります。',
    analogy: '4つの作業机から両手で同時に2枚のメモを取り出せる高速デスク群。',
    pins: { inputs: ['WA0', 'WA1', 'WD[7:0]', 'WE', 'RA0', 'RA1', 'RB0', 'RB1', 'RST', 'CLK'], outputs: ['QA[7:0]', 'QB[7:0]'] },
    anim: 'regfile_4',
    related: ['reg_8b', 'mux4_8b', 'ark8_sys'],
    codexIds: ['regfile_load_store'],
  },
  ram4_8b: {
    id: 'ram4_8b',
    title: 'RAM4_8B（4バイトSRAMバンク）',
    reading: '4-Byte Static RAM Bank',
    category: 'ACT IX · SRAM主記憶＆ARK-8統合',
    act: 9,
    chipId: 'RAM4_8B',
    stageId: 'stage_35',
    unlockClearedStage: 'stage_35',
    unlockLabel: 'STAGE 35 クリア',
    summary:
      'RAM_4W を2個並列に並べてビット幅を4ビットから1バイト（8ビット）へ拡張した4語メモリバンク。現実のメモリ並列拡張そのものです。',
    analogy: '4桁ロッカー2台を左右ペアにして8桁（1バイト）まるごと入る4段棚にしたバンク。',
    pins: { inputs: ['A0', 'A1', 'D[7:0]', 'WE', 'CLK'], outputs: ['Q[7:0]'] },
    anim: 'ram4_8b',
    related: ['ram_4w', 'sram_16b'],
    codexIds: ['sram_memory'],
  },
  sram_16b: {
    id: 'sram_16b',
    title: 'SRAM_16B（16バイト主記憶SRAM）',
    reading: '16-Byte Hierarchical Static RAM',
    category: 'ACT IX · SRAM主記憶＆ARK-8統合',
    act: 9,
    chipId: 'SRAM_16B',
    stageId: 'stage_36',
    unlockClearedStage: 'stage_36',
    unlockLabel: 'STAGE 36 クリア',
    summary:
      '4つの RAM4_8B バンクを上位2ビット番地で切り替え、0〜15番地の16バイトを読み書きできる階層タイリング主記憶。4,578 NAND（MOSFET 9,156個）が協調動作し、第4章では同じ階層構造で命令・データ同居の 256バイト統一RAM へ拡張されます。',
    analogy: '4段ロッカーを4棟並べて「何棟目の何段目か」で16個を管理する大型倉庫。',
    pins: { inputs: ['A[3:0]', 'D[7:0]', 'WE', 'CLK'], outputs: ['Q[7:0]'] },
    anim: 'sram_16b',
    related: ['ram4_8b', 'ram_4w', 'ark8_sys'],
    codexIds: ['sram_memory'],
  },
  pc_8b: {
    id: 'pc_8b',
    title: 'PC_8B（8ビット条件分岐カウンタ）',
    reading: '8-Bit Conditional Program Counter',
    category: 'ACT IX · SRAM主記憶＆ARK-8統合',
    act: 9,
    chipId: 'PC_8B',
    stageId: 'stage_37',
    unlockClearedStage: 'stage_37',
    unlockLabel: 'STAGE 37 クリア',
    summary:
      '0〜255番地まで進められ、RST=1 で即0番地復帰、HALT=1 で安全停止、BR=1かつV≠0 で J[7:0] へJNZジャンプする8ビット命令シーケンサ。',
    analogy: 'リセットボタンと一時停止ブレーキが付いた256ページ対応の自動しおり。',
    pins: { inputs: ['V[7:0]', 'J[7:0]', 'BR', 'HALT', 'RST', 'CLK'], outputs: ['PC[7:0]'] },
    anim: 'pc_8b',
    related: ['cond_pc', 'reg_8b', 'rst_pin', 'ark8_sys'],
    codexIds: ['regfile_load_store'],
  },
  asm_enc8: {
    id: 'asm_enc8',
    title: 'ASM_ENC8（8→3命令キーエンコーダ）',
    reading: '8-to-3 Command Key Encoder',
    category: 'ACT IX · SRAM主記憶＆ARK-8統合',
    act: 9,
    chipId: 'ASM_ENC8',
    stageId: 'stage_38',
    unlockClearedStage: 'stage_38',
    unlockLabel: 'STAGE 38 クリア',
    summary:
      '第2章の ASM_ENC を2個並べてたった5チップで8種類のARK-8命令キーを3ビット機械語（OP0〜OP2）＋KEYへ変換する階層エンコーダ。',
    analogy: '4択ボタン変換機を2台合体させて8命令対応に広げた物理キーボード符号器。',
    pins: { inputs: ['LDI', 'ADD', 'SUB', 'JNZ', 'LOAD', 'STOR', 'ADDI', 'HALT'], outputs: ['OP0', 'OP1', 'OP2', 'KEY'] },
    anim: 'asm_enc8',
    related: ['asm_enc', 'inst_dec8', 'ark8_sys'],
    codexIds: ['regfile_load_store'],
  },
  inst_dec8: {
    id: 'inst_dec8',
    title: 'INST_DEC8（8命令デコーダ）',
    reading: '8-Instruction Decoder',
    category: 'ACT IX · SRAM主記憶＆ARK-8統合',
    act: 9,
    chipId: 'INST_DEC8',
    stageId: 'stage_39',
    unlockClearedStage: 'stage_39',
    unlockLabel: 'STAGE 39 クリア',
    summary:
      '3ビット機械語（000=LDI 〜 111=HALT）を解読し、ALU・レジスタ・SRAM書込（MEM_WE）・分岐・HALT の全8制御線を自動切替する拡張デコーダ。',
    analogy: '8種類の命令コードを見て8本のレバーを一瞬で操る通訳パネル。',
    pins: { inputs: ['OP0', 'OP1', 'OP2'], outputs: ['SUB', 'ALU_B', 'WD0', 'WD1', 'REG_WE', 'MEM_WE', 'BR', 'HALT'] },
    anim: 'inst_dec8',
    related: ['inst_dec', 'asm_enc8', 'ark8_sys'],
    codexIds: ['regfile_load_store'],
  },
  ark8_sys: {
    id: 'ark8_sys',
    title: 'ARK8_SYS（8ビットLoad/Store計算機）',
    reading: 'ARK-8 8-Bit Load/Store Computer',
    category: 'ACT IX · SRAM主記憶＆ARK-8統合',
    act: 9,
    chipId: 'ARK8_SYS',
    stageId: 'stage_40',
    unlockClearedStage: 'stage_40',
    unlockLabel: 'STAGE 40 クリア',
    summary:
      'INST_DEC8・REGFILE_4・ALU_8B・SRAM_16B・PC_8B を8ビットデータバス（1バイト＝ASCII）× 16ビット拡張命令で統合した新世代計算機。標準 7,403 NAND（実機 MOSFET 14,806個＋抵抗 7,403本）が連動し、部品を1つも捨てずに第4章の統一RAM・MMU・割込から第6章のUNIX系OS『ARK-OS』まで直結します。',
    analogy: '4つの作業机と書き換えできる16段の記憶棚を自由自在に操る8ビット・コンピュータ。',
    pins: { inputs: ['OP0..2', 'RD0..1', 'RS0..1', 'IMM[7:0]', 'RST', 'CLK'], outputs: ['QA[7:0]', 'MEM[7:0]', 'PC[7:0]', 'Z', 'HALT'] },
    anim: 'ark8_sys',
    related: ['ark4_sys', 'regfile_4', 'sram_16b', 'alu_8b', 'pc_8b'],
    codexIds: ['ark8_horizon'],
  },
  load_op: {
    id: 'load_op',
    title: 'LOAD 命令（SRAMから読込）',
    reading: 'ロード（Load from Memory）',
    category: '第3章・アセンブリ命令',
    summary:
      'SRAM の指定番地 [addr]（0〜15）にある1バイトをレジスタ Rd へ読み込む命令（機械語 100）。書戻しMUXを MEM 側（WD1=1）へ切り替えます。',
    analogy: '倉庫（SRAM）の指定ロッカーから数字を自分の作業机（Rd）へ持ってくる動作。',
    related: ['stor_op', 'sram_16b', 'ark8_sys'],
    unlockReachedStage: 'stage_38',
  },
  stor_op: {
    id: 'stor_op',
    title: 'STOR 命令（SRAMへ書込）',
    reading: 'ストア（Store to Memory）',
    category: '第3章・アセンブリ命令',
    summary:
      'レジスタ Rs の1バイトを SRAM の指定番地 [addr] へ書き込む命令（機械語 101）。MEM_WE=1 を立てて主記憶を更新します。',
    analogy: '作業机（Rs）で計算した答えを倉庫（SRAM）の指定ロッカーへしまって保存する動作。',
    related: ['load_op', 'sram_16b', 'ark8_sys'],
    unlockReachedStage: 'stage_38',
  },
  halt_op: {
    id: 'halt_op',
    title: 'HALT 命令（CPU安全停止）',
    reading: 'ハルト（Halt）',
    category: '第3章・アセンブリ命令',
    summary:
      'プログラムの最後に置き、PC_8B の更新を止めて（HALT=1）レジスタやSRAMの中身を壊さずに安全停止する命令（機械語 111）。第4章以降はカーネル専用（特権命令）となり、ユーザーモードでの実行は特権違反トラップで遮断されます。',
    analogy: '計算完了のゴングを鳴らして機械をピタッと止めるブレーキ命令。',
    related: ['pc_8b', 'inst_dec8', 'ark8_sys', 'priv_ctrl'],
    unlockReachedStage: 'stage_37',
  },

  // =========================================================================
  // CHAPTER 4 — OS-READY PC HARDWARE MODULES (ACT X & ACT XI) & OS CONCEPTS
  // =========================================================================
  mem_bus8: {
    id: 'mem_bus8',
    title: 'MEM_BUS8（8ビット統一メモリバス）',
    reading: 'Unified Von Neumann Memory Bus',
    category: 'ACT X · 統一メモリ・スタックと周辺機器',
    act: 10,
    chipId: 'MEM_BUS8',
    stageId: 'stage_43',
    unlockClearedStage: 'stage_43',
    unlockLabel: 'STAGE 43 クリア',
    summary:
      '命令番地（PC）とデータ番地（DA）を DSEL で1本のアドレスバス ADDR[7:0] へ統合し、0x00〜0x0F のブートROM領域（BOOT=1）、0xF0〜0xFF の周辺機器 MMIO 領域、それ以外の書き換え可能RAM領域（RAM_WE）へ自動仕分け＆書込保護する統一ノイマン・バスです（244 NAND）。',
    analogy: '命令もデータも同じ1本の大通りを通しながら、立ち入り禁止のブート金庫と機器窓口だけ自動で仕分ける交通管制ゲート。',
    pins: { inputs: ['PC[7:0]', 'DA[7:0]', 'DSEL', 'BOOT', 'WE'], outputs: ['ADDR[7:0]', 'ROM_EN', 'MMIO_EN', 'RAM_WE'] },
    anim: 'mem_bus8',
    related: ['mux4_8b', 'mmio_dec', 'mmio', 'ark8_os_hw'],
    codexIds: ['von_neumann_bus'],
  },
  mmio: {
    id: 'mmio',
    title: 'MMIO（メモリマップドI/O）',
    reading: 'Memory-Mapped I/O',
    category: '第4章・OSハードウェア基礎',
    unlockReachedStage: 'stage_44',
    unlockLabel: 'STAGE 44 到達',
    summary:
      '文字画面（CRT：0xF0）・キーボード（0xF1）・ディスク（0xF2）・タイマー（0xF3）といった周辺機器に、メモリ空間の特定番地（0xF0〜0xFF）をそのまま割り当てる設計。CPUは普通の LOAD / STOR 命令だけであらゆる周辺機器を操作できます。',
    analogy: '特別な専用手続きを増やさず、「0xF0番地に文字を書けばそのまま画面に映る」と決めた統一郵便ポスト。',
    related: ['mem_bus8', 'mmio_dec', 'kernel_mode'],
  },
  mmio_dec: {
    id: 'mmio_dec',
    title: 'MMIO_DEC（周辺機器ポートデコーダ）',
    reading: 'MMIO Device Port Decoder',
    category: 'ACT X · 統一メモリ・スタックと周辺機器',
    act: 10,
    chipId: 'MMIO_DEC',
    stageId: 'stage_44',
    unlockClearedStage: 'stage_44',
    unlockLabel: 'STAGE 44 クリア',
    summary:
      'MMIO_EN=1 のとき下位アドレスから 0xF0(CRT) / 0xF1(KB) / 0xF2(Disk) / 0xF3(Timer) の1つだけを選択し、未使用ビット（bit2・bit3）が1の 0xF4〜0xFF による誤選択（エイリアシング）を物理的に防ぐ26 NAND の周辺機器デコーダです。',
    analogy: '番地札の下一桁だけでなく上位の安全確認まで見て、CRT・キーボード・ディスク・タイマーの窓口を正確に開く受付係。',
    pins: { inputs: ['ADDR[7:0]', 'MMIO_EN', 'WE'], outputs: ['CRT_SEL', 'KB_SEL', 'DSK_SEL', 'TMR_SEL', 'DEV_WE'] },
    anim: 'mmio_dec',
    related: ['decoder', 'mem_bus8', 'mmio', 'tmr_irq', 'key_ascii', 'crt_core'],
    codexIds: ['mmio_peripherals'],
  },
  key_ascii: {
    id: 'key_ascii',
    title: 'KEY_ASCII（ASCIIキーエンコーダ）',
    reading: 'Physical Key-to-ASCII Encoder',
    category: 'ACT X · 任意サブミッション（周辺機器自作）',
    act: 10,
    chipId: 'KEY_ASCII',
    stageId: 'sub_key_ascii',
    unlockClearedStage: 'sub_key_ascii',
    unlockLabel: 'EX-1 クリア',
    summary:
      '4つの物理キー接点（A / R / K / !）の押下を、本物の8ビットASCIIコード（65 / 82 / 75 / 33）と有効フラグ VALID へ変換する18 NAND のエンコーダ回路。英大文字は bit6=1、記号は bit5=1 というASCIIのビット構造を物理配線で体感できます。',
    analogy: '押されたキーの接点から、その文字の2進数で「1」になる電線だけに電気を流し込む文字コード翻訳機。',
    pins: { inputs: ['K_A', 'K_R', 'K_K', 'K_BANG'], outputs: ['ASCII[7:0]', 'VALID'] },
    anim: 'key_ascii',
    related: ['mmio_dec', 'font_rom', 'crt_core'],
    codexIds: ['ascii_encoding', 'mmio_peripherals'],
  },
  font_rom: {
    id: 'font_rom',
    title: 'FONT_ROM（ビットマップ・フォントROM）',
    reading: '4x4 Bitmap Character Generator ROM',
    category: 'ACT X · 任意サブミッション（周辺機器自作）',
    act: 10,
    chipId: 'FONT_ROM',
    stageId: 'sub_font_rom',
    unlockClearedStage: 'sub_font_rom',
    unlockLabel: 'EX-2 クリア',
    summary:
      '文字番号（00=空白, 01=A, 10=R, 11=K）と走査行（0〜3行目）から、4×4ドット絵の1行分ピクセル列 PIX[3:0] を出力する384 NAND のキャラクタジェネレータROM。数値のASCIIコードを「文字の形」へ変える心臓部です。',
    analogy: '「A の2行目は ####、R の0行目は ###.」と文字の形をドット表として焼き込んだ電子の活字棚。',
    pins: { inputs: ['C0', 'C1', 'R0', 'R1'], outputs: ['PIX[3:0]'] },
    anim: 'font_rom',
    related: ['key_ascii', 'crt_core', 'mux4_4b'],
    codexIds: ['font_rom_vram_crt', 'ascii_encoding'],
  },
  crt_core: {
    id: 'crt_core',
    title: 'CRT_CORE（テキストVRAM＆CRT表示コア）',
    reading: 'Text VRAM & Raster CRT Display Controller',
    category: 'ACT X · 任意サブミッション（周辺機器自作）',
    act: 10,
    chipId: 'CRT_CORE',
    stageId: 'sub_crt_core',
    unlockClearedStage: 'sub_crt_core',
    unlockLabel: 'EX-3 クリア',
    summary:
      'PC_8B（カーソルカウンタ）・SRAM_16B（16文字テキストVRAM）・FONT_ROM（4×4ドット変換）を統合した5,712 NAND の完全自作CRTコントローラ。CPUが書き込んだASCII文字をVRAMへ記憶し、走査位置（COL, ROW）に合わせてドット発光させます。',
    analogy: '送られてきた文字を順番にノート（VRAM）へ控え、画面の走査線に合わせて活字棚（FONT_ROM）から光の点を映し出す映写機。',
    pins: { inputs: ['DATA[7:0]', 'WE', 'COL[3:0]', 'R0', 'R1', 'RST', 'CLK'], outputs: ['PIX[3:0]', 'CUR[3:0]'] },
    anim: 'crt_core',
    related: ['mmio_dec', 'font_rom', 'sram_16b', 'pc_8b'],
    codexIds: ['font_rom_vram_crt', 'mmio_peripherals'],
  },
  stack_pointer: {
    id: 'stack_pointer',
    title: 'スタックポインタ（SP）とフル降順スタック',
    reading: 'Stack Pointer / Full-Descending Stack',
    category: '第4章・OSハードウェア基礎',
    unlockReachedStage: 'stage_45',
    unlockLabel: 'STAGE 45 到達',
    summary:
      'RAMの上端（0xF0）から下方向（0xEF, 0xEE…）へ一時データや関数（CALL）の戻り番地を「後入れ先出し」で積み上げる領域と、その先頭番地を記憶する専用レジスタ SP。何重のサブルーチン呼び出しや割込退避も破綻せず戻れます。',
    analogy: 'Cafeteriaの皿積みラック。上に載せた皿（PUSH）から順番に取り出す（POP）ことで、呼び出し履歴を完璧に記憶！',
    related: ['stack_ptr', 'ark8_os_hw', 'epc'],
  },
  stack_ptr: {
    id: 'stack_ptr',
    title: 'STACK_PTR（スタックポインタ回路）',
    reading: '8-Bit Full-Descending Stack Pointer',
    category: 'ACT X · 統一メモリ・スタックと周辺機器',
    act: 10,
    chipId: 'STACK_PTR',
    stageId: 'stage_45',
    unlockClearedStage: 'stage_45',
    unlockLabel: 'STAGE 45 クリア',
    summary:
      'ALU_8B・MUX4_8B×3・REG_8B で構成されるフル降順スタック制御器（1,090 NAND）。RST=1 で 0xF0(240) へ初期化、PUSH で SP−1（EA=SP−1）、POP で SP+1（EA=SP）、LOAD でOSによる直接切替、EN=0 でトラップ時の SP 破壊を防止します。',
    analogy: 'お皿の枚数と出し入れ位置（EA）を自動計算し、事故（EN=0）の瞬間はピタッと凍結してくれるスタック番人。',
    pins: { inputs: ['DIN[7:0]', 'PUSH', 'POP', 'LOAD', 'EN', 'RST', 'CLK'], outputs: ['SP[7:0]', 'EA[7:0]'] },
    anim: 'stack_ptr',
    related: ['stack_pointer', 'alu_8b', 'reg_8b', 'ark8_os_hw'],
    codexIds: ['hardware_stack_call'],
  },
  cmp_8b: {
    id: 'cmp_8b',
    title: 'CMP_8B（8ビット符号なし比較器）',
    reading: '8-Bit Unsigned Magnitude Comparator',
    category: 'ACT X · 統一メモリ・スタックと周辺機器',
    act: 10,
    chipId: 'CMP_8B',
    stageId: 'stage_46',
    unlockClearedStage: 'stage_46',
    unlockLabel: 'STAGE 46 クリア',
    summary:
      '第3章の ALU_8B を減算モード（SUB=1）で動かし、Z フラグから EQ（A==B）、C フラグから GE（A>=B）、NOT(C) から LT（A<B）をたった3チップ（223 NAND）で導き出す符号なし比較器。タイマー判定と MMU 上限検査の両方の心臓になります。',
    analogy: '2つの数字を天秤にかけて「同じ・小さい・以上」の3ランプを一瞬で灯す精密はかり。',
    pins: { inputs: ['A[7:0]', 'B[7:0]'], outputs: ['EQ', 'LT', 'GE'] },
    anim: 'cmp_8b',
    related: ['alu_8b', 'tmr_irq', 'mmu_8b'],
    codexIds: ['timer_irq_privilege'],
  },
  timer_irq: {
    id: 'timer_irq',
    title: 'タイマー割り込み（IRQ・プリエンプション）',
    reading: 'Hardware Timer Interrupt / Preemption',
    category: '第4章・OSハードウェア基礎',
    unlockReachedStage: 'stage_47',
    unlockLabel: 'STAGE 47 到達',
    summary:
      'アプリがどれだけ長いループに入っていても、一定クロックごとにハードウェア・タイマーが IRQ=1 の警鐘を鳴らして強制的にOSカーネルへ主導権を取り戻す仕組み。安全なマルチタスクの絶対条件です。',
    analogy: 'ゲームに熱中しすぎて返事をしなくなっても、一定時間ごとに鳴って強制的に交代させる「ハードウェア目覚まし時計」。',
    related: ['tmr_irq', 'irq_vec', 'priv_ctrl', 'epc'],
  },
  tmr_irq: {
    id: 'tmr_irq',
    title: 'TMR_IRQ（自動再装填タイマー割込器）',
    reading: 'Auto-Reload Countdown Timer IRQ',
    category: 'ACT X · 統一メモリ・スタックと周辺機器',
    act: 10,
    chipId: 'TMR_IRQ',
    stageId: 'stage_47',
    unlockClearedStage: 'stage_47',
    unlockLabel: 'STAGE 47 クリア',
    summary:
      'ALU_8B(−1)・CMP_8B・MUX4_8B・REG_8B からなる923 NAND のハードウェアタイマー。RST で 0（停止・IRQ=0）、LOAD で PERIOD を装填して毎拍カウントダウンし、CNT==1 の瞬間に IRQ=1 を発報して次の拍で PERIOD を自動再装填します。',
    analogy: '残り1拍でベル（IRQ）を鳴らし、そのまま自動で砂時計をひっくり返して次の周期を刻み始める自動タイマー。',
    pins: { inputs: ['PERIOD[7:0]', 'LOAD', 'RST', 'CLK'], outputs: ['CNT[7:0]', 'IRQ'] },
    anim: 'tmr_irq',
    related: ['timer_irq', 'cmp_8b', 'priv_ctrl', 'irq_vec'],
    codexIds: ['timer_irq_privilege'],
  },
  mmu: {
    id: 'mmu',
    title: 'Base/Limit MMU（メモリ保護と仮想番地翻訳）',
    reading: 'Memory Management Unit (Base & Limit)',
    category: '第4章・OSハードウェア基礎',
    unlockReachedStage: 'stage_48',
    unlockLabel: 'STAGE 48 到達',
    summary:
      'ユーザーアプリの仮想番地 VA に開始番地 BASE を足して物理番地 PA へ翻訳し、上限 LIMIT を超えたり 8ビット桁あふれ（ラップアラウンド）を起こしたりした瞬間に FAULT=1 で物理遮断するメモリ防衛機構です。',
    analogy: 'アプリごとに「自分の部屋の0番から31番まで」と仕切った砂場を与え、壁を乗り越えようとした瞬間に警報を鳴らす防壁。',
    related: ['mmu_8b', 'cmp_8b', 'priv_ctrl', 'kernel_mode'],
  },
  mmu_8b: {
    id: 'mmu_8b',
    title: 'MMU_8B（Base/Limit メモリ管理ユニット）',
    reading: '8-Bit Base/Limit MMU',
    category: 'ACT X · 統一メモリ・スタックと周辺機器',
    act: 10,
    chipId: 'MMU_8B',
    stageId: 'stage_48',
    unlockClearedStage: 'stage_48',
    unlockLabel: 'STAGE 48 クリア',
    summary:
      'CMP_8B・ADD_8B・MUX4_8B・MEM_BUS8 を再利用した 821 NAND のMMU。カーネル（K_MODE=1）では PA=VA・FAULT=0 で全領域へ直通、ユーザー（K_MODE=0）では PA=BASE+VA を算出し、VA>=LIMIT または ADD.COUT=1（8bit折り返し攻撃）で即座に FAULT=1 を発報します。',
    analogy: '番地変換と境界チェックと折り返し攻撃防止を1クロック内で同時にこなす、OSの鉄壁ガードマン。',
    pins: { inputs: ['VA[7:0]', 'BASE[7:0]', 'LIMIT[7:0]', 'K_MODE', 'EN'], outputs: ['PA[7:0]', 'FAULT', 'MMIO_EN'] },
    anim: 'mmu_8b',
    related: ['mmu', 'cmp_8b', 'add_8b', 'priv_ctrl', 'ark8_os_hw'],
    codexIds: ['mmu_os_ready_hw'],
  },
  kernel_mode: {
    id: 'kernel_mode',
    title: 'カーネルモード / ユーザーモード（特権リング）',
    reading: 'Kernel Mode (Ring 0) vs User Mode (Ring 3)',
    category: '第4章・OSハードウェア基礎',
    unlockReachedStage: 'stage_49',
    unlockLabel: 'STAGE 49 到達',
    summary:
      'CPU内部の1ビット記憶（K_MODE）によって、全機器を操れる特権状態（K=1：OSカーネル）と、MMUの砂場内に制限された一般状態（K=0：ユーザーアプリ）を物理的に分けるセキュリティ機構です。',
    analogy: '病院の「スタッフ専用エリア（Ring 0）」と「一般待合室（Ring 3）」をカードキー1枚で分ける入室権限。',
    related: ['priv_ctrl', 'mmu', 'syscall_op', 'epc'],
  },
  syscall_op: {
    id: 'syscall_op',
    title: 'SYSCALL（システムコール・OSへの公式窓口）',
    reading: 'System Call Trap Instruction',
    category: '第4章・OSハードウェア基礎',
    unlockReachedStage: 'stage_49',
    unlockLabel: 'STAGE 49 到達',
    summary:
      '直接CRTやディスクへ触れないユーザーアプリが、OSカーネルへ「文字を表示して」「ファイルを読んで」と安全にお願いするための専用命令。次の番地 PC+1 を EPC へ保存し、K_MODE=1 で 0x08 ベクタへ昇格します。',
    analogy: '一般客が金庫室へ直接入らず、防弾ガラス越しの正規窓口（0x08番）で係員（OS）へ依頼書を渡す仕組み。',
    related: ['kernel_mode', 'priv_ctrl', 'irq_vec', 'epc'],
  },
  priv_ctrl: {
    id: 'priv_ctrl',
    title: 'PRIV_CTRL（特権リング＆トラップ制御器）',
    reading: 'Privilege Mode & Trap Controller',
    category: 'ACT XI · 特権保護とOS対応CPU『ARK8_OS_HW』',
    act: 11,
    chipId: 'PRIV_CTRL',
    stageId: 'stage_49',
    unlockClearedStage: 'stage_49',
    unlockLabel: 'STAGE 49 クリア',
    summary:
      'D_FF 1個で現在の特権状態 K_MODE を記憶する 46 NAND の司令塔。RST または TRAP で K_MODE←1、IRET で K_MODE←0。ユーザー状態での特権命令や MMIO 侵入を即座に FAULT 化し、TRAP=1 の拍は SAFE=0 を出力してレジスタやRAMへの不正書込を物理遮断します。',
    analogy: 'たった46個のNANDでOSの権限昇格・降格と不正書込の即時キャンセルを司る、鉄壁の権限スイッチ。',
    pins: { inputs: ['PRIV_OP', 'MMIO_EN', 'IRET', 'IRQ', 'SYSCALL', 'MMU_FAULT', 'RST', 'CLK'], outputs: ['K_MODE', 'IRQ_EFF', 'FAULT', 'TRAP', 'SAFE'] },
    anim: 'priv_ctrl',
    related: ['kernel_mode', 'd_ff', 'mmu_8b', 'irq_vec', 'ark8_os_hw'],
    codexIds: ['timer_irq_privilege'],
  },
  epc: {
    id: 'epc',
    title: 'EPC（例外・割り込み復帰番地レジスタ）',
    reading: 'Exception Program Counter',
    category: '第4章・OSハードウェア基礎',
    unlockReachedStage: 'stage_50',
    unlockLabel: 'STAGE 50 到達',
    summary:
      '割り込み（IRQ）・システムコール（SYSCALL）・保護違反（FAULT）でOSへジャンプする瞬間、元のアプリへ戻るための番地を自動保存する8ビット専用レジスタ。OSが IRET を実行すると PC が EPC へ戻り、中断点からシームレスに再開できます。',
    analogy: '読書中に急用が入って席を立つとき、元のページに挟んでおく「OS専用の金属しおり」。',
    related: ['irq_vec', 'syscall_op', 'timer_irq', 'pc_8b'],
  },
  irq_vec: {
    id: 'irq_vec',
    title: 'IRQ_VEC（割込ベクタ＆EPC統合シーケンサ）',
    reading: 'Interrupt Vector & EPC Sequencer',
    category: 'ACT XI · 特権保護とOS対応CPU『ARK8_OS_HW』',
    act: 11,
    chipId: 'IRQ_VEC',
    stageId: 'stage_50',
    unlockClearedStage: 'stage_50',
    unlockLabel: 'STAGE 50 クリア',
    summary:
      'PC_8B・ASM_ENC（優先度エンコーダ）・ADD_8B（PC+1）・REG_8B（EPC）を統合した 1,694 NAND の制御シーケンサ。FAULT(0x0C) > SYSCALL(0x08) > IRQ(0x04) の優先度でOSハンドラへ跳躍し、SYSCALL時は PC+1、IRQ/FAULT時は PC を EPC へ退避、CALL/RET/IRET まで1基の MUX4_8B で統括します。',
    analogy: '通常進行・JNZ分岐・CALL/RET・3種の緊急割込・IRET復帰のすべてを1クロックで捌く航空管制塔。',
    pins: { inputs: ['V[7:0]', 'IMM[7:0]', 'RDATA[7:0]', 'FLOW[3:0]', 'IRQ', 'SYSCALL', 'FAULT', 'IRET', 'RST', 'CLK'], outputs: ['PC[7:0]', 'EPC[7:0]', 'PC1[7:0]'] },
    anim: 'irq_vec',
    related: ['pc_8b', 'asm_enc', 'epc', 'priv_ctrl', 'ark8_os_hw'],
    codexIds: ['timer_irq_privilege'],
  },
  inst_dec16: {
    id: 'inst_dec16',
    title: 'INST_DEC16（16命令フルISAデコーダ）',
    reading: '16-Opcode Expandable OS Instruction Decoder',
    category: 'ACT XI · 特権保護とOS対応CPU『ARK8_OS_HW』',
    act: 11,
    chipId: 'INST_DEC16',
    stageId: 'stage_51',
    unlockClearedStage: 'stage_51',
    unlockLabel: 'STAGE 51 クリア',
    summary:
      '第3章の INST_DEC8 を1ミリも捨てずに再利用し（OP3=0）、OP3=1 の拡張8命令（POP / RET / PUSH / CALL / LDR / STR / SYSCALL / IRET）を DEC_2TO4 で鮮やかに解読する 113 NAND の16命令フルISAデコーダです。',
    analogy: '第3章で空けておいた最上位1ビットの鍵を開け、8命令からOS対応フル16命令へ一気に覚醒させた通訳中枢。',
    pins: { inputs: ['OP[3:0]'], outputs: ['CORE[3:0]', 'MEM[3:0]', 'STK[3:0]', 'CALL', 'RET', 'SYS', 'IRET', 'HALT', 'PRIV'] },
    anim: 'inst_dec16',
    related: ['inst_dec8', 'decoder', 'ark8_os_hw'],
    codexIds: ['mmu_os_ready_hw'],
  },
  ark8_os_hw: {
    id: 'ark8_os_hw',
    title: 'ARK8_OS_HW（OS対応8ビット完全体CPU）',
    reading: 'ARK-8 OS-Ready Protected CPU',
    category: 'ACT XI · 特権保護とOS対応CPU『ARK8_OS_HW』',
    act: 11,
    chipId: 'ARK8_OS_HW',
    stageId: 'stage_52',
    unlockClearedStage: 'stage_52',
    unlockLabel: 'STAGE 52 クリア',
    summary:
      'INST_DEC16・REGFILE_4・ALU_8B・STACK_PTR・MMU_8B・PRIV_CTRL・IRQ_VEC を統合した 6,294 NAND（実機 MOSFET 12,588個＋プルアップ抵抗 6,294本）のOS対応完全体CPU！ 全16命令・スタック・Base/Limit MMU・K/U特権保護・SAFE書込遮断・3種トラップベクタを備え、第5章のOSカーネルと第6章のUNIX環境『ARK-OS』をそのまま動かせるハードウェアの到達点です。',
    analogy: '砂から1ミリの飛躍もなく組み上げた、特権保護・仮想メモリ・割り込み・スタックを完全装備した本物のPC頭脳！',
    pins: { inputs: ['OP[3:0]', 'REG[3:0]', 'IMM[7:0]', 'RDATA[7:0]', 'BASE[7:0]', 'LIMIT[7:0]', 'IRQ', 'SP_LD', 'RST', 'CLK'], outputs: ['QA[7:0]', 'PA[7:0]', 'WDATA[7:0]', 'PC[7:0]', 'SP[7:0]', 'EPC[7:0]', 'MEM_WE', 'K_MODE', 'TRAP', 'HALT'] },
    anim: 'ark8_os_hw',
    related: ['ark8_sys', 'inst_dec16', 'mmu_8b', 'priv_ctrl', 'irq_vec', 'stack_ptr'],
    codexIds: ['mmu_os_ready_hw'],
  },

  // =========================================================================
  // CHAPTER V (ACT XII & ACT XIII) — OS KERNEL CORE
  // =========================================================================
  bootloader: {
    id: 'bootloader',
    title: 'ブートローダ（自動起動プログラム）',
    reading: 'Bootloader / Bootstrap Loader',
    category: '第5章・OSカーネル基礎',
    unlockReachedStage: 'stage_55',
    unlockLabel: 'STAGE 55-A 到達',
    summary:
      '電源投入や停電復帰の直後に最初に動き出し、不揮発性のディスク装置（0xF2）からOSやアプリの実行バイナリを主記憶RAMへ読み込み、制御を引き渡す小さな起動係プログラムです。',
    analogy: '停電のたびに真っ白になる作業机（RAM）へ、書庫（ディスク）から仕事道具一式を自動で並べて始業ベルを鳴らす一番乗りの当番係。',
    related: ['boot_loader', 'mmio', 'ark8_os_hw'],
  },
  boot_loader: {
    id: 'boot_loader',
    title: 'BOOT_LOADER（ディスク・ブートローダ）',
    reading: 'Disk Binary Bootloader',
    category: 'ACT XII · 起動とメモリ管理',
    act: 12,
    chapter: 5,
    chipId: 'CH5_BOOT_LOADER',
    stageId: 'stage_55',
    unlockClearedStage: 'stage_55',
    unlockLabel: 'STAGE 55-A クリア',
    summary:
      'ディスクポート 0xF2（DPTR 自動インクリメント）の先頭バイトからバイト長を読み取り、続く機械語バイト列をポインタ R1（0x40＝32番地〜）へ STR で順次展開し、CALL 32 で RAM 上の読み込み済みプログラムをそのまま起動するブートローダです。',
    analogy: '書庫の棚から長さ札つきの設計書を1バイトずつ机へ写し終えた瞬間、そのまま現場へバトンを渡す自動起動装置。',
    pins: { inputs: ['DISK[0xF2]', 'DPTR[0xF8]'], outputs: ['RAM[0x40..]', 'CALL 32 → CRT'] },
    anim: 'ch5_boot_loader',
    related: ['bootloader', 'stack_abi', 'mmio', 'ark_kernel_core'],
    codexIds: ['disk_bootloader'],
  },
  calling_convention: {
    id: 'calling_convention',
    title: '呼出規約（ABI）とスタックフレーム寿命',
    reading: 'Calling Convention & Stack Frame Lifetime',
    category: '第5章・OSカーネル基礎',
    unlockReachedStage: 'stage_55b',
    unlockLabel: 'STAGE 55-B 到達',
    summary:
      '関数同士がネスト呼び出しをしてもレジスタを壊し合わないよう、退避（PUSH）・復元（POP）と引数／戻り値の担当を決める約束事（ABI）です。またスタック上の作業枠は RET 後にすぐ次の関数で上書きされるため、生き残らせたいデータは呼出元の安全バッファやヒープへ保存します。',
    analogy: '共有の作業机を別の職人へ貸す前に自分のメモをロッカーへ避難（PUSH）し、戻ったら取り出す（POP）礼儀作法。ただし一時メモは退席と同時に片付けられる。',
    related: ['stack_abi', 'stack_pointer', 'user_heap', 'syscall_mux'],
  },
  stack_abi: {
    id: 'stack_abi',
    title: 'STACK_ABI（呼出規約＆スタック保全）',
    reading: 'ARK-8 Calling Convention & Stack Preservation',
    category: 'ACT XII · 起動とメモリ管理',
    act: 12,
    chapter: 5,
    chipId: 'STACK_ABI',
    stageId: 'stage_55b',
    unlockClearedStage: 'stage_55b',
    unlockLabel: 'STAGE 55-B クリア',
    summary:
      'ネスト呼出 inner(11番地) で破壊される R1 を PUSH R1 / POP R1 で確実に退避・復元し、さらに後続関数 clobber_stack が旧スタック枠 [0xEE] を上書きしても失われないよう呼出元の安全バッファ [R2]・[R2+1] へ結果を保存して RET 復帰する呼出規約モジュールです。',
    analogy: '下請けに道具箱を貸す前に大事な設計図を金庫へ退避し、戻った成果物を安全な保管棚へ納めてから引き渡す鉄壁の関数連携。',
    pins: { inputs: ['R1(重要文字)', 'R2(安全バッファ)', 'SP[0xF6]'], outputs: ['PUSH/POP退避復元', 'RAM[R2..R2+1]保全'] },
    anim: 'ch5_stack_abi',
    related: ['calling_convention', 'boot_loader', 'malloc_strdup', 'stack_ptr'],
    codexIds: ['calling_convention_stack'],
  },
  user_heap: {
    id: 'user_heap',
    title: 'ユーザー空間ヒープ（malloc / free / strdup）',
    reading: 'User-Space Heap, Chunk Header & strdup',
    category: '第5章・OSカーネル基礎',
    unlockReachedStage: 'stage_55c',
    unlockLabel: 'STAGE 55-C 到達',
    summary:
      '関数が RET で終了した後も解放（free）されるまで生き続ける動的メモリ領域です。各チャンクの本体直前（ptr − 1）に空き／使用中フラグのチャンクヘッダを置くことで、malloc による新規確保・満杯時の OOM 拒否（0返却）・free による解放と再利用を実現します。',
    analogy: '関数が終わっても勝手に片付けられない長期レンタル倉庫。入口札（ヘッダ）を「使用中」にして借り、不要になったら「空」へ戻して次の利用者が再利用する。',
    related: ['malloc_strdup', 'calling_convention', 'bitmap_alloc', 'heap_memory'],
  },
  malloc_strdup: {
    id: 'malloc_strdup',
    title: 'MALLOC_STRDUP（ヒープ malloc/free & strdup）',
    reading: 'User-Space Heap Allocator & String Duplicate',
    category: 'ACT XII · 起動とメモリ管理',
    act: 12,
    chapter: 5,
    chipId: 'MALLOC_STRDUP',
    stageId: 'stage_55c',
    unlockClearedStage: 'stage_55c',
    unlockLabel: 'STAGE 55-C クリア',
    summary:
      'ユーザー空間ヒープ [0x70..0x8F] 上で、ポインタの1バイト手前（ptr − 1）のチャンクヘッダを 0 へ戻す free と、malloc() で取得した新領域へ静的文字列を終端 0 まで独立複製して先頭ポインタを返す strdup を実装した動的メモリ管理モジュールです。',
    analogy: '原本の書類には一切触れず、長期倉庫の空き区画へ丸ごと複写して自由に書き換え、使い終えたら区画を綺麗に戻して再利用する複製工房。',
    pins: { inputs: ['静的文字列[0x50]', 'ヒープ[0x70..0x8F]'], outputs: ['R0(複製ptr / 0=OOM)', 'ヘッダ解放再利用'] },
    anim: 'ch5_malloc_strdup',
    related: ['user_heap', 'stack_abi', 'kalloc_map', 'heap_sbrk'],
    codexIds: ['user_heap_malloc_strdup'],
  },
  bitmap_alloc: {
    id: 'bitmap_alloc',
    title: 'ビットマップ割当（kalloc / kfree）',
    reading: 'Physical Slot Bitmap Allocator',
    category: '第5章・OSカーネル基礎',
    unlockReachedStage: 'stage_56',
    unlockLabel: 'STAGE 56 到達',
    summary:
      '物理メモリの各区画（スロット）が「0＝空き」か「1＝使用中」かを配列テーブル（ビットマップ）で記録し、要求時に空きを自動検索して貸し出し（kalloc）、解放時に 0 へ戻して再利用する（kfree）OSの基本メモリ管理法です。',
    analogy: 'コインロッカーの空満ランプ一覧表を見て空き番号を案内し、返却されたらランプを「空」に戻す管理台帳。',
    related: ['kalloc_map', 'heap_memory', 'mmu'],
  },
  kalloc_map: {
    id: 'kalloc_map',
    title: 'KALLOC_MAP（4スロット物理ビットマップ割当器）',
    reading: '4-Slot Physical Bitmap Allocator',
    category: 'ACT XII · 起動とメモリ管理',
    act: 12,
    chapter: 5,
    chipId: 'CH5_KALLOC_MAP',
    stageId: 'stage_56',
    unlockClearedStage: 'stage_56',
    unlockLabel: 'STAGE 56 クリア',
    summary:
      'RAM[0x60..0x63] の4スロット管理表を LDR で先頭から走査し、最初に 0（FREE）を見つけたスロットを 1（USED）に書き換えて番号 R0 を返す kalloc と、解放対象スロットを 0 へ戻す kfree を実装した動的メモリ割当器です。',
    analogy: '0番から3番までの作業部屋を自動で空き探し・貸出・返却回収まで回し切る、衝突ゼロのメモリ管理人。',
    pins: { inputs: ['BITMAP[0x60..0x63]', 'slotId'], outputs: ['R0(割当スロット番号)', 'BITMAP更新'] },
    anim: 'ch5_kalloc_map',
    related: ['bitmap_alloc', 'heap_sbrk', 'fault_isolate', 'ark_kernel_core'],
    codexIds: ['memory_allocator_heap'],
  },
  heap_memory: {
    id: 'heap_memory',
    title: '動的ヒープと sbrk（ヒープ↑ vs ↓スタック）',
    reading: 'Dynamic Heap & sbrk Collision Guard',
    category: '第5章・OSカーネル基礎',
    unlockReachedStage: 'stage_57',
    unlockLabel: 'STAGE 57 到達',
    summary:
      'プログラムの末尾から上方向へ伸びる動的データ領域（ヒープ）の境界 BRK を広げるシステムコール sbrk と、同じ空間の上端から下方向へ伸びるスタック（SP）との衝突を事前に防ぐ安全チェック機構です。',
    analogy: '1本の廊下の左端から荷物を積み上げ（ヒープ↑）、右端から急ぎの書類を積む（スタック↓）とき、ぶつかる前に「満杯！」と止める監視員。',
    related: ['heap_sbrk', 'stack_pointer', 'bitmap_alloc', 'syscall_op'],
  },
  heap_sbrk: {
    id: 'heap_sbrk',
    title: 'HEAP_SBRK（ヒープ↑対↓スタック衝突ガード）',
    reading: 'SYS_SBRK Heap vs Stack Guard',
    category: 'ACT XII · 起動とメモリ管理',
    act: 12,
    chapter: 5,
    chipId: 'CH5_HEAP_SBRK',
    stageId: 'stage_57',
    unlockClearedStage: 'stage_57',
    unlockLabel: 'STAGE 57 クリア',
    summary:
      'カーネルが現在の SP（0xF6）とヒープ先端 BRK（ram[96]）の差分 free = SP − BRK を計算し、要求バイト数 req を減算ループで安全検査する動的ヒープ拡張機構。空きが足りなければ BRK を進めず OOM（"!"）を返してスタック上の戻り番地を守ります。',
    analogy: '要求された広さが現在のスタック先端にぶつからないか毎回実測し、無理ならきっぱり断って安全を守る建築検査官。',
    pins: { inputs: ['BRK[0x60]', 'SP[0xF6]', 'R1(req)'], outputs: ['R0(旧BRK / OOM)', 'BRK更新'] },
    anim: 'ch5_heap_sbrk',
    related: ['heap_memory', 'kalloc_map', 'stack_ptr', 'syscall_mux'],
    codexIds: ['memory_allocator_heap'],
  },
  syscall_mux: {
    id: 'syscall_mux',
    title: 'SYSCALL_MUX（マルチ・システムコール分岐窓口）',
    reading: 'Multi-Syscall Dispatcher (WRITE / READ / EXIT)',
    category: 'ACT XII · 起動とメモリ管理',
    act: 12,
    chapter: 5,
    chipId: 'CH5_SYSCALL_MUX',
    stageId: 'stage_58',
    unlockClearedStage: 'stage_58',
    unlockLabel: 'STAGE 58 クリア',
    summary:
      'ユーザーアプリからの 0x08 SYSCALL 要求をレジスタ R0 の番号で判別し、1=SYS_WRITE（R1をCRT[0xF0]へ出力）、2=SYS_READ（KB[0xF1]をR1へ読出）、3=SYS_EXIT（安全終了）へ振り分ける統一OSサービス窓口です。',
    analogy: '1つの総合受付カウンターで整理券番号（1番・2番・3番）を見て、画面出力・キーボード受取・終了手続きを即座に捌く役所窓口。',
    pins: { inputs: ['R0(syscall番号 1/2/3)', 'R1(引数)', 'KB[0xF1]'], outputs: ['CRT[0xF0]', 'R1(戻り値)', 'IRET/HALT'] },
    anim: 'ch5_syscall_mux',
    related: ['syscall_op', 'mmio', 'kernel_mode', 'ark_kernel_core'],
    codexIds: ['syscall_abi_dispatch'],
  },
  pcb_concept: {
    id: 'pcb_concept',
    title: 'PCB（プロセス制御ブロック）とコンテキストスイッチ',
    reading: 'Process Control Block & Context Switch',
    category: '第5章・OSカーネル基礎',
    unlockReachedStage: 'stage_59',
    unlockLabel: 'STAGE 59 到達',
    summary:
      '稼働中・待機中それぞれのプロセスの「状態・MMU砂場BASE・再開番地EPC・スタックSP・汎用レジスタR0〜R3」を1組の構造体（PCB）に保存し、別のプロセスのPCBと丸ごと差し替えて実行を切り替える仕組みです。',
    analogy: '1つの作業台を2人の職人で交代するとき、図面のページ・道具の配置・メモを全部専用ボックス（PCB）にしまって次の職人の箱を広げる手順。',
    related: ['pcb_ctx', 'vdso_trampoline', 'round_robin', 'epc'],
  },
  vdso_trampoline: {
    id: 'vdso_trampoline',
    title: 'vDSO / sigreturn トランポリン復帰',
    reading: 'User-Space vDSO / sigreturn Trampoline',
    category: '第5章・OSカーネル基礎',
    unlockReachedStage: 'stage_59',
    unlockLabel: 'STAGE 59 到達',
    summary:
      'カーネルが次のプロセスのスタック上へ復帰番地 EPC と退避済み R0 を積み、ユーザー空間末尾の小さな復帰コード（POP R0 → RET）へ IRET で着地させることで、読み取り専用 EPC ハードウェアでも全レジスタとスタックを無傷で復元するUNIX伝統の技法です。',
    analogy: '着地マット（vDSO）の上で自分の荷物 R0 を拾い、そのまま元の作業位置へ一発ジャンプ（RET）で戻る華麗なバトンタッチ。',
    related: ['pcb_concept', 'pcb_ctx', 'epc', 'stack_ptr'],
  },
  pcb_ctx: {
    id: 'pcb_ctx',
    title: 'PCB_CTX_SW（PCB退避・復元＆vDSOコンテキストスイッチ）',
    reading: 'PCB Context Switch & vDSO Restoration',
    category: 'ACT XIII · マルチタスクとカーネル中核',
    act: 13,
    chapter: 5,
    chipId: 'CH5_PCB_CTX',
    stageId: 'stage_59',
    unlockClearedStage: 'stage_59',
    unlockLabel: 'STAGE 59 クリア',
    summary:
      'PCB 0（0x60）と PCB 1（0x68）の間で、MMU_BASE（0xF4）切替・物理スタック番地 PA=BASE+SP 算出・EPC と R0 のユーザースタック積込・仮想SP更新・vDSO 復帰（POP R0; RET）までを1ビットの破壊もなく完遂するコンテキストスイッチ中核です。',
    analogy: '2つの砂場プロセスがレジスタもスタックも何一つ失わずに交互へ走り抜ける、完全無欠の選手交代システム。',
    pins: { inputs: ['PCB0/PCB1', 'MMU_BASE[0xF4]', 'SP[0xF6]'], outputs: ['vDSO POP R0; RET', '全レジスタ完全復元'] },
    anim: 'ch5_pcb_ctx',
    related: ['pcb_concept', 'vdso_trampoline', 'rr_sched', 'ark_kernel_core'],
    codexIds: ['preemptive_microkernel'],
  },
  round_robin: {
    id: 'round_robin',
    title: 'ラウンドロビン・スケジューリング（プリエンプティブ多重実行）',
    reading: 'Preemptive Round-Robin Scheduling',
    category: '第5章・OSカーネル基礎',
    unlockReachedStage: 'stage_60',
    unlockLabel: 'STAGE 60 到達',
    summary:
      'アプリの自発的な交代に頼らず、ハードウェアタイマー（TMR_IRQ）が一定拍ごとに強制割り込みをかけて実行中プロセスを中断し、実行可能な別プロセスへ順番にCPU時間を平等配分するマルチタスク方式です。',
    analogy: '砂時計が鳴るたびに強制的に交代して、気象班と電力班の両方が止まらず同時進行できるようにする公平なタイムキーパー。',
    related: ['rr_sched', 'timer_irq', 'pcb_concept', 'fault_isolation'],
  },
  rr_sched: {
    id: 'rr_sched',
    title: 'RR_SCHED（タイマー強制割込ラウンドロビン・スケジューラ）',
    reading: 'Preemptive Timer IRQ Round-Robin Scheduler',
    category: 'ACT XIII · マルチタスクとカーネル中核',
    act: 13,
    chapter: 5,
    chipId: 'CH5_RR_SCHED',
    stageId: 'stage_60',
    unlockClearedStage: 'stage_60',
    unlockLabel: 'STAGE 60 クリア',
    summary:
      '0x04 タイマー割込から呼ばれるスケジューラ sched_next。現在 PCB から相手 PCB（240 − cur_pcb）を算出して生存確認（state≠0）を行い、相手が生きていれば交代、相手が終了済みなら自分を続行、両方終了なら HALT するプリエンプティブ多重実行エンジンです。',
    analogy: '絶対に譲らない2つの常駐タスクを、物理タイマーのベルだけで交互に並走させ切る鉄壁の司令塔。',
    pins: { inputs: ['TMR_IRQ[0x04]', 'cur_pcb', 'PCB0/PCB1.state'], outputs: ['次プロセス選択', 'restore_ctx / HALT'] },
    anim: 'ch5_rr_sched',
    related: ['round_robin', 'tmr_irq', 'pcb_ctx', 'fault_isolate'],
    codexIds: ['preemptive_microkernel'],
  },
  fault_isolation: {
    id: 'fault_isolation',
    title: '障害隔離（プロセス強制終了とメモリ回収）',
    reading: 'Fault Isolation & Resource Reclamation',
    category: '第5章・OSカーネル基礎',
    unlockReachedStage: 'stage_61',
    unlockLabel: 'STAGE 61 到達',
    summary:
      'ある1つのユーザープロセスが保護違反（FAULT）を起こしたとき、システム全体を停止（カーネルパニック）させるのではなく、暴走したプロセスだけを強制終了してメモリを回収し、残りの正常プロセスを動かし続ける高信頼OS設計です。',
    analogy: '船の1区画で浸水が起きたとき、船全体を沈めずにその区画の防水扉だけを閉じて航行を続ける隔離防御。',
    related: ['fault_isolate', 'priv_ctrl', 'mmu', 'bitmap_alloc'],
  },
  fault_isolate: {
    id: 'fault_isolate',
    title: 'FAULT_ISOLATE（暴走プロセス隔離＆スロット自動回収）',
    reading: 'Zero-Panic Fault Isolation Handler',
    category: 'ACT XIII · マルチタスクとカーネル中核',
    act: 13,
    chapter: 5,
    chipId: 'CH5_FAULT_ISOLATE',
    stageId: 'stage_61',
    unlockClearedStage: 'stage_61',
    unlockLabel: 'STAGE 61 クリア',
    summary:
      '0x0C FAULT 発生時に cur_pcb を読み込み、暴走プロセスの pcb.state を 0（DEAD）へ落として抹消し、対応する物理ビットマップ（cur_pcb + 16）も 0（FREE）へ自動回収、障害ログ "!" を CRT へ出力した上で sched_next へ戻って生存プロセスを完走させる無停止防衛ハンドラです。',
    analogy: '磁気嵐で狂った任務だけを切り離して空き部屋まで片付け、正常な仲間をゴールまで守り抜く救急隔離班。',
    pins: { inputs: ['FAULT[0x0C]', 'cur_pcb[232]'], outputs: ['pcb.state←0', 'bitmap←0', 'CRT←"!" → sched_next'] },
    anim: 'ch5_fault_isolate',
    related: ['fault_isolation', 'kalloc_map', 'rr_sched', 'ark_kernel_core'],
    codexIds: ['preemptive_microkernel'],
  },
  microkernel: {
    id: 'microkernel',
    title: 'OSカーネル中核（マイクロカーネル）',
    reading: 'OS Microkernel Architecture',
    category: '第5章・OSカーネル基礎',
    unlockReachedStage: 'stage_62',
    unlockLabel: 'STAGE 62 到達',
    summary:
      'ディスク起動・物理メモリ割当・システムコール仲介・タイマー割込マルチタスク・保護違反の障害隔離という「OSの必須中核機能」を最小限の特権コードへ凝縮し、あらゆるアプリを安全な砂場上で並走させるOS中枢アーキテクチャです。',
    analogy: '都市の電力・水道・救急・交通整理だけを鉄壁の司令室に集約し、街じゅうの住人が安全に暮らせる土台を作るOSの心臓。',
    related: ['ark_kernel_core', 'boot_loader', 'kalloc_map', 'rr_sched', 'fault_isolate'],
  },
  ark_kernel_core: {
    id: 'ark_kernel_core',
    title: 'ARK_KERNEL_CORE（統合ARK-OSマイクロカーネル）',
    reading: 'Integrated ARK-OS Microkernel Core',
    category: 'ACT XIII · マルチタスクとカーネル中核',
    act: 13,
    chapter: 5,
    chipId: 'CH5_ARK_KERNEL_CORE',
    stageId: 'stage_62',
    unlockClearedStage: 'stage_62',
    unlockLabel: 'STAGE 62 クリア',
    summary:
      '無改造の自作実機 ARK8_OS_HW（12,588 MOSFET）上で、①kalloc＋ディスク自動起動、②マルチSYSCALL（WRITE/EXIT）、③タイマー割込ラウンドロビン多重実行、④暴走プロセス隔離＆kfree自動回収の4大柱すべてを統合稼働させた第5章集大成マイクロカーネルです！',
    analogy: '砂の1粒から生まれたPCハードウェアに、不屈の「魂（OSカーネル）」が完全に宿った歴史的到達点！',
    pins: { inputs: ['DISK[0xF2]', 'TMR_IRQ[0x04]', 'SYSCALL[0x08]', 'FAULT[0x0C]'], outputs: ['CRT', 'PCB0/1=0', 'BITMAP[0,0]'] },
    anim: 'ch5_kernel_core',
    related: ['microkernel', 'boot_loader', 'kalloc_map', 'syscall_mux', 'pcb_ctx', 'rr_sched', 'fault_isolate', 'ark8_os_hw'],
    codexIds: ['disk_bootloader', 'memory_allocator_heap', 'syscall_abi_dispatch', 'preemptive_microkernel'],
  },

  // =========================================================================
  // CHAPTER VI (ACT XIV & XV) — UNIX ENVIRONMENT ARK-OS
  // =========================================================================
  ram_bank: {
    id: 'ram_bank',
    title: 'バンク切替（RAM_BANK / 0xFA）',
    reading: 'Memory Bank Switching Register (FUZIX-Style)',
    category: '第6章・UNIX基礎',
    unlockReachedStage: 'stage_63',
    unlockLabel: 'STAGE 63 到達',
    summary:
      'CPU本体の8ビットアドレス幅を変えず、マザーボードへ増設した1個の REG_8B（MMIO 0xFA＝250番地）で物理RAMを Bank 0（カーネル専用 256B）と Bank 1（ユーザー専用 256B）へ切り替えて容量を2倍化する、実在の8ビット UNIX（UZI / FUZIX）直伝の拡張方式です。',
    analogy: '同じ256号室までの番号札のまま、1階（Bank 0＝OS司令室）と2階（Bank 1＝ユーザー作業室）をエレベータースイッチ1個で切り替える2階建て増築。',
    related: ['fork_clone', 'reg_8b', 'sram_16b', 'mmio', 'mmu'],
  },
  fork_syscall: {
    id: 'fork_syscall',
    title: 'fork()（親子プロセス複製）',
    reading: 'UNIX fork() System Call',
    category: '第6章・UNIX基礎',
    unlockReachedStage: 'stage_63',
    unlockLabel: 'STAGE 63 到達',
    summary:
      '実行中の親プロセスのメモリ空間と実行状態（PCB）を子プロセスへ丸ごと複製し、同一の SYSCALL から親へは子PID（1）、子へは 0 という別々の返り値を返して分岐させる UNIX 独自のプロセス生成システムコールです。',
    analogy: '読みかけの本をページもメモも丸ごとコピーして双子に分かれ、「お前は親(1)」「お前は子(0)」と別々の役割を渡して同時に歩き出す分身の術。',
    related: ['fork_clone', 'ram_bank', 'mmu', 'pcb_concept', 'exec_syscall'],
  },
  fork_clone: {
    id: 'fork_clone',
    title: 'FORK_CLONE（RAM_BANK切替＆fork()親子複製）',
    reading: 'Bank-Switched UNIX fork() & MMU Isolation',
    category: 'ACT XIV · UNIXプロセスモデル',
    act: 14,
    chapter: 6,
    chipId: 'CH6_FORK_CLONE',
    stageId: 'stage_63',
    unlockClearedStage: 'stage_63',
    unlockLabel: 'STAGE 63 クリア',
    summary:
      'MMIO 0xFA（RAM_BANK）を 1 へ切り替えて Bank 1 上の親砂場（0x40）48バイトを子砂場（0x80）へ丸ごと複製し、Bank 0 復帰後に子 PCB1.r0←0・親 PCB0.r0←1 を返却する UNIX fork() 実装です。子が仮想番地 VA 37 を書き換えても、MMU_8B の翻訳（PA 0x65 対 0xA5）により親の VA 37 は無傷のまま保たれます。',
    analogy: '同じ仮想住所「37番地」を見ていても、親と子で完全に独立した別々の物理部屋へ案内される UNIX 仮想空間の奇跡。',
    pins: { inputs: ['RAM_BANK[0xFA]', '親砂場0x40', 'PCB0/1'], outputs: ['子砂場0x80複製', '親R0=1 / 子R0=0'] },
    anim: 'ch6_fork_clone',
    related: ['ram_bank', 'fork_syscall', 'mmu_8b', 'pcb_ctx', 'exec_wait'],
    codexIds: ['unix_bank_fork'],
  },
  wait_queue: {
    id: 'wait_queue',
    title: 'ブロッキング待機キュー（WAIT_IO / WAIT_CHILD）',
    reading: 'Blocking Wait Queue & Process Sleep States',
    category: '第6章・UNIX基礎',
    unlockReachedStage: 'stage_64',
    unlockLabel: 'STAGE 64 到達',
    summary:
      'キーボード入力待ち（状態 2＝WAIT_IO）や子プロセス終了待ち（状態 3＝WAIT_CHILD）に入ったプロセスをスケジューラから外して休眠させ、CPUを他タスクへ譲り、条件が揃った瞬間だけ READY（1）へ起こす省電力・高効率な OS 待機機構です。',
    analogy: '窓口の番号が呼ばれるまでカウンター前で居座らず待合室で休み、順番が来た瞬間だけ係員に起こされて戻るスマートな順番待ち。',
    related: ['wait_io', 'exec_wait', 'pcb_concept', 'round_robin'],
  },
  wait_io: {
    id: 'wait_io',
    title: 'WAIT_IO（ブロッキング read() ＆ I/O起床キュー）',
    reading: 'Blocking Keyboard read() & Delayed Wakeup',
    category: 'ACT XIV · UNIXプロセスモデル',
    act: 14,
    chapter: 6,
    chipId: 'CH6_WAIT_IO',
    stageId: 'stage_64',
    unlockClearedStage: 'stage_64',
    unlockLabel: 'STAGE 64 クリア',
    summary:
      'キーボード 0xF1 が空の SYS_READ でプロセスAの PCB0.state を 2（WAIT_IO）にして休眠させ、裏のプロセスBへ CPU を渡すブロッキングI/O機構です。遅延キー到着時には PCB0.r1 へ文字を配達して state←1（READY）へ起床させ、すでに文字がある場合は眠らず高速 IRET します。',
    analogy: '手紙がまだ届いていない間は別の仕事へCPUを渡し、郵便が届いた瞬間に手紙を手渡して起こしてくれる有能な秘書。',
    pins: { inputs: ['KB[0xF1]', '遅延キー', 'PCB0.state'], outputs: ['WAIT_IO(2)→READY(1)', 'PCB0.r1配達 / 即IRET'] },
    anim: 'ch6_wait_io',
    related: ['wait_queue', 'rr_sched', 'tmr_irq', 'exec_wait'],
    codexIds: ['unix_wait_io'],
  },
  exec_syscall: {
    id: 'exec_syscall',
    title: 'exec()（同一PIDバイナリ置換）',
    reading: 'UNIX exec() Process Image Replacement',
    category: '第6章・UNIX基礎',
    unlockReachedStage: 'stage_65',
    unlockLabel: 'STAGE 65 到達',
    summary:
      'プロセス番号（PID）を保ったまま、自分のメモリ砂場をディスク上の新しい実行バイナリで丸ごと上書きし、実行位置 EPC を 0・スタック SP を初期値へまっさらリセットして別プログラムとして生まれ変わるシステムコールです。',
    analogy: '同じ社員証（PID）をつけたまま、作業机の書類を全部片づけて新しい任務のマニュアルを1ページ目から開き直す変身。',
    related: ['exec_wait', 'fork_syscall', 'wait_queue', 'unix_shell'],
  },
  exec_wait: {
    id: 'exec_wait',
    title: 'EXEC_WAIT（fork → exec置換 → 親 wait 回収）',
    reading: 'UNIX fork / exec / wait Process Lifecycle',
    category: 'ACT XIV · UNIXプロセスモデル',
    act: 14,
    chapter: 6,
    chipId: 'CH6_EXEC_WAIT',
    stageId: 'stage_65',
    unlockClearedStage: 'stage_65',
    unlockLabel: 'STAGE 65 クリア',
    summary:
      '親が SYS_WAIT（WAIT_CHILD＝3）で眠る間、子が SYS_EXEC でディスク上の別バイナリ（0x80 / 0xB0）を Bank 1 の子砂場へ展開し、PCB1.epc←0・PCB1.sp←44 へ初期化して実行、子終了時に待機中の親を READY（1）へ起こす UNIX プロセス連携の完成形です。',
    analogy: '親シェルが待合室で静かに待つ間に、子プロセスがディスクの道具へ変身して仕事を完遂し、帰還の合図で親を起こすバトン連携。',
    pins: { inputs: ['DISK_PTR[0xF8]', 'RAM_BANK[0xFA]', 'PCB0/1'], outputs: ['子バイナリ置換', 'EPC=0/SP=44', '親WAIT_CHILD→READY'] },
    anim: 'ch6_exec_wait',
    related: ['exec_syscall', 'fork_clone', 'wait_queue', 'arksh_cat'],
    codexIds: ['unix_exec_wait'],
  },
  inode_fs: {
    id: 'inode_fs',
    title: 'UNIXファイルシステム（ディレクトリ＆inode）',
    reading: 'UNIX Directory, Inode & ENOENT Resolution',
    category: '第6章・UNIX基礎',
    unlockReachedStage: 'stage_66',
    unlockLabel: 'STAGE 66 到達',
    summary:
      'ディスクを「名前→inode番号」のディレクトリ（0x00）、「種別・サイズ・ブロック番地」の inode 表（0x20）、そして実体データブロック（0x40..）の3層へ分け、生番地を暗記せず名前でファイルを安全に開けるようにする管理構造です。存在しないファイルは ENOENT（255）で拒否します。',
    analogy: '図書館の「書名索引カード（ディレクトリ）」→「蔵書台帳（inode）」→「本棚の実物（データブロック）」という3段階検索システム。',
    related: ['fs_inode', 'file_descriptor', 'fs_rw_close', 'unix_shell'],
  },
  file_descriptor: {
    id: 'file_descriptor',
    title: 'ファイル記述子（FD表・offset・永続化）',
    reading: 'File Descriptor Table, Offset & Persistence',
    category: '第6章・UNIX基礎',
    unlockReachedStage: 'stage_66',
    unlockLabel: 'STAGE 66 到達',
    summary:
      'open() で開いたファイルへカーネルが割り当てる番号（FD 0 / FD 1）と状態表 [used, blockAddr, size, offset] です。read/write のたびに offset が自動で +1 進み、close で used←0 に解放すると以後の読込を拒否し、不揮発ディスクへの write は電源断再起動（コールドリブート）後も残ります。',
    analogy: '借りている本に挟む「しおり（offset）」付きの貸出伝票（FD）。読み進めるたびにしおりが動き、返却（close）後はもう読めない。',
    related: ['fs_inode', 'fs_rw_close', 'inode_fs', 'arksh_cat'],
  },
  fs_inode: {
    id: 'fs_inode',
    title: 'FS_INODE（ディレクトリ→inode→FD表 open()）',
    reading: 'UNIX Mini-FS open() & Inode Resolver',
    category: 'ACT XV · UNIXファイルシステム＆arksh',
    act: 15,
    chapter: 6,
    chipId: 'CH6_FS_INODE',
    stageId: 'stage_66',
    unlockClearedStage: 'stage_66',
    unlockLabel: 'STAGE 66 クリア',
    summary:
      'ファイル名3文字でディレクトリ（0x00）を検索し、未登録なら ENOENT＝255 を返却、発見時は inode 表（0x20 + id×4）から size と blockAddr を読み出して空き FD 枠（FD 0 / FD 1）へ登録し、offset を 0 初期化する UNIX open() 実装です。',
    analogy: 'ファイル名だけで自動的に台帳を引き、空いている整理番号（FD）としおり位置 0 を渡してくれるファイル案内所。',
    pins: { inputs: ['ファイル名(R1..R3)', 'Dir[0x00]', 'Inode[0x20]'], outputs: ['FD表登録(0/1)', 'offset←0 / ENOENT=255'] },
    anim: 'ch6_fs_inode',
    related: ['inode_fs', 'file_descriptor', 'fs_rw_close', 'arksh_cat'],
    codexIds: ['unix_inode_fs'],
  },
  fs_rw_close: {
    id: 'fs_rw_close',
    title: 'FS_RW_CLOSE（連続 read/write/close ＆ 再起動永続化）',
    reading: 'Sequential FD I/O, Close Guard & Cold Reboot Persistence',
    category: 'ACT XV · UNIXファイルシステム＆arksh',
    act: 15,
    chapter: 6,
    chipId: 'CH6_FS_RW_CLOSE',
    stageId: 'stage_67',
    unlockClearedStage: 'stage_67',
    unlockLabel: 'STAGE 67 クリア',
    summary:
      'blockAddr + offset への連続ディスク read/write と offset 自動更新、close 時の FD 解放（used←0 による再読込拒否 "!"）、そして Bank 0 / Bank 1 RAM を全消去する完全電源断→コールドリブート後も書き込んだファイルが蘇る永続化を実証した UNIX I/O 層です。',
    analogy: 'しおりを進めながらノートへ書き、閉じた帳面は二度と開けず、停電で机が真っ白になっても書庫の記録は永遠に残る永続I/O。',
    pins: { inputs: ['FD表[208..215]', 'DISK_PTR[0xF8]', 'DISK[0xF2]'], outputs: ['offset++連続I/O', 'close後255拒否', '電源断後復元'] },
    anim: 'ch6_fs_rw_close',
    related: ['file_descriptor', 'fs_inode', 'boot_loader', 'arksh_cat'],
    codexIds: ['unix_fd_persistence'],
  },
  unix_shell: {
    id: 'unix_shell',
    title: '対話型シェル（arksh / UNIX Shell）',
    reading: 'Interactive UNIX Command Shell (arksh)',
    category: '第6章・UNIX基礎',
    unlockReachedStage: 'stage_68',
    unlockLabel: 'STAGE 68 到達',
    summary:
      '画面にプロンプト "$ " を表示して人間のキーボード入力を受け取り、fork → wait → 子 exec でディスク上の独立コマンド（cat など）を起動・回収し、終わったら再び次の "$ " を表示する UNIX 環境の顔となるユーザープログラムです。',
    analogy: '人間とOSカーネルの通訳を務める対話の窓口。小さな道具（cat など）を自在に呼び出して仕事が終わるまで見守る指揮官。',
    related: ['arksh_cat', 'exec_wait', 'fs_inode', 'microkernel'],
  },
  arksh_cat: {
    id: 'arksh_cat',
    title: 'ARKSH_CAT（最終対話シェル arksh ＆ 全8系統 UNIX 統合）',
    reading: 'Complete UNIX Environment ARK-OS & Interactive Shell arksh',
    category: 'ACT XV · UNIXファイルシステム＆arksh',
    act: 15,
    chapter: 6,
    chipId: 'CH6_ARKSH_CAT',
    stageId: 'stage_68',
    unlockClearedStage: 'stage_68',
    unlockLabel: 'STAGE 68 クリア',
    summary:
      '無改造 ARK8_OS_HW ＋ RAM_BANK（総計 19,446 Board MOSFET）の実機上で、read・write・exit・fork・wait・exec・open・close の全8系統 UNIX システムコールを 115命令へ統合し、対話シェル arksh からディスク上の独立バイナリ cat で "$ cat log" → "$ ARK7\\n$ " を完走させた SILICON GENESIS 最終到達点です！',
    analogy: '1粒のシリコンの砂から始まった全6章・全73ステージの旅が、本物の UNIX 対話シェルとして実機上で結実した永遠の金字塔！',
    pins: { inputs: ['KB("cat log")', 'Disk Mini-FS(log/sos/cat)', 'RAM_BANK[0xFA]'], outputs: ['CRT("$ ARK7\\n$ ")', '全8系統UNIX完走'] },
    anim: 'ch6_arksh_cat',
    related: ['unix_shell', 'fork_clone', 'wait_io', 'exec_wait', 'fs_inode', 'fs_rw_close', 'ark_kernel_core', 'ark8_os_hw'],
    codexIds: ['unix_bank_fork', 'unix_exec_wait', 'unix_inode_fs', 'unix_arksh_philosophy'],
  },
  // =========================================================================
  // CHAPTER 7 — LANGUAGE LIBERATION: ASSEMBLER & MINI-C (ACT XVI & XVII)
  // =========================================================================
  lex_token: {
    id: 'lex_token',
    title: 'LEX_TOKEN（字句解析＆atoi）',
    reading: 'Lexer & ASCII-to-Integer Converter',
    category: 'ACT XVI · 文字から機械語へ',
    act: 16,
    chipId: 'LEX_TOKEN_PROG',
    stageId: 'stage_69',
    unlockClearedStage: 'stage_69',
    unlockLabel: 'STAGE 69 クリア',
    summary:
      'テキストから空白(32)をスキップし、ASCII数字列から "0"(48) を引いて 10倍加算ループ（acc = acc*10 + digit）で本物の8ビット数値へ変換するコンパイラ第1段階の字句解析器です。',
    analogy: '文字の列 "  65" から余白を払い落とし、コンピュータが計算できる本物の数字 65 へ翻訳する玄関係。',
    pins: { inputs: ['CLK'], outputs: ['CRT'] },
    anim: 'ch7_lex_token',
    related: ['asm_self', 'key_ascii'],
    codexIds: ['lexer_atoi'],
  },
  asm_self: {
    id: 'asm_self',
    title: 'ASM_SELF（セルフホスト・アセンブラ）',
    reading: 'Self-Hosting 16-Bit Assembler',
    category: 'ACT XVI · 文字から機械語へ',
    act: 16,
    chipId: 'ASM_SELF_PROG',
    stageId: 'stage_70',
    unlockClearedStage: 'stage_70',
    unlockLabel: 'STAGE 70 クリア',
    summary:
      '人間が書いたテキスト命令（"L 65;P;H;"）を CPU 自身が読み込み、本物の16ビット機械語（LO/HI 2バイト）を統一RAM[0x80] へ生成して CALL 64 でそのまま実機実行するセルフホスト・アセンブラ。クリアで全IDEの直打ちモードが解禁されます。',
    analogy: '文章で書いたレシピを自分の手で機械語の部品へ変え、その場で動かしてみせる自己増殖アセンブラ。',
    pins: { inputs: ['CLK'], outputs: ['CRT'] },
    anim: 'ch7_asm_self',
    related: ['lex_token', 'mini_c_var', 'ark8_os_hw'],
    codexIds: ['self_hosting_assembler'],
  },
  expr_calc: {
    id: 'expr_calc',
    title: 'EXPR_CALC（スタック数式評価器）',
    reading: 'Hardware-Stack RPN Expression Evaluator',
    category: 'ACT XVI · 文字から機械語へ',
    act: 16,
    chipId: 'EXPR_CALC_PROG',
    stageId: 'stage_71',
    unlockClearedStage: 'stage_71',
    unlockLabel: 'STAGE 71 クリア',
    summary:
      '第4章で作ったハードウェアスタック（PUSH / POP）を計算スタックとして使い、逆ポーランド記法の数式（"8 9 * 3 +" 等）をレジスタ不足なしで自動評価するスタックマシン計算機です。',
    analogy: '数字を皿のように積み上げ、演算子が来たら上から2枚取って計算し戻す、JVMやWebAssemblyと同じ計算方式。',
    pins: { inputs: ['CLK'], outputs: ['CRT'] },
    anim: 'ch7_expr_calc',
    related: ['stack_ptr', 'mini_c_var'],
    codexIds: ['stack_machine_rpn'],
  },
  mini_c_var: {
    id: 'mini_c_var',
    title: 'MINI_C_VAR（ミニCコンパイラ前半）',
    reading: 'Mini-C Symbol Table & Code Generator',
    category: 'ACT XVII · 高級言語ミニC＆自己完結UNIX',
    act: 17,
    chipId: 'MINI_C_VAR_PROG',
    stageId: 'stage_72',
    unlockClearedStage: 'stage_72',
    unlockLabel: 'STAGE 72 クリア',
    summary:
      '変数名 "a".."z" をシンボル表（RAM 0xD8〜）へ自動割当し、"a=65;b=a+1;p(b);" のミニCソースから本物の LOAD / ADDI / STOR 機械語バイト列を RAM[0xA0] へ生成して CALL 80 で実行するコンパイラ前半です。',
    analogy: '「a は216番地、b は217番地」と名簿（シンボル表）で自動管理し、人間の数式を機械語へ翻訳する通訳者。',
    pins: { inputs: ['CLK'], outputs: ['CRT'] },
    anim: 'ch7_mini_c_var',
    related: ['asm_self', 'mini_c_loop'],
    codexIds: ['mini_c_compiler'],
  },
  mini_c_loop: {
    id: 'mini_c_loop',
    title: 'MINI_C_LOOP（ミニC制御構文コンパイラ）',
    reading: 'Mini-C While-Loop & JNZ Code Generator',
    category: 'ACT XVII · 高級言語ミニC＆自己完結UNIX',
    act: 17,
    chipId: 'MINI_C_LOOP_PROG',
    stageId: 'stage_73',
    unlockClearedStage: 'stage_73',
    unlockLabel: 'STAGE 73 クリア',
    summary:
      '"w(n){" で現在の生成PCをスタックへ退避し、閉じカッコ "}" で POP して先頭PCへ戻る JNZ 命令を自動生成することで、人間が行番号を数えずにループを書けるようにするミニC制御構文コンパイラです。',
    analogy: '「ここから繰り返し」のしおりをスタックに挟み、終わりでしおりの場所へ戻るジャンプ命令を自動記入する職人工房。',
    pins: { inputs: ['CLK'], outputs: ['CRT'] },
    anim: 'ch7_mini_c_loop',
    related: ['mini_c_var', 'ark_cc_ls'],
    codexIds: ['mini_c_compiler'],
  },
  ark_cc_ls: {
    id: 'ark_cc_ls',
    title: 'ARK_CC_LS（オンボードcc＆UNIX ls）',
    reading: 'On-Board Mini-C Compiler cc & Compiled UNIX ls',
    category: 'ACT XVII · 高級言語ミニC＆自己完結UNIX',
    act: 17,
    chipId: 'ARK_CC_LS_PROG',
    stageId: 'stage_74',
    unlockClearedStage: 'stage_74',
    unlockLabel: 'STAGE 74 クリア',
    summary:
      '対話シェル arksh からディスク[0x70]のミニCソースを読み込み、実機オンボードコンパイラ cc で本物の ls 機械語バイナリを生成・実行してファイル一覧（"$ log sos"）を灯す、SILICON GENESIS 真の完結形態です。',
    analogy: '1973年の UNIX V4 の再現──自分の上で動く Cコンパイラが、自分自身の新しいコマンド ls を生み出す自己完結コンピュータ。',
    pins: { inputs: ['CLK'], outputs: ['CRT'] },
    anim: 'ch7_ark_cc_ls',
    related: ['arksh_cat', 'mini_c_loop', 'fs_inode'],
    codexIds: ['unix_v4_c_rewrite', 'mini_c_compiler'],
  },
};

/**
 * Ordered list of module IDs featured in the '⚡ モジュール図鑑（動的図解付き）' tab.
 * Every module here is unlocked ONLY when its acquisition stage is cleared!
 */
export const MODULE_ENCYCLOPEDIA_IDS = [
  // ACT 0: Physical & Silicon Foundation
  'transistor',
  'pullup',
  'short_circuit',
  'nand',
  // ACT I: Logic Gates
  'not_gate',
  'and_gate',
  'or_gate',
  'xor_gate',
  // ACT II: Binary Arithmetic
  'half_adder',
  'full_adder',
  'ripple_adder',
  // ACT III: Routing & Bus
  'mux',
  'mux_4bit',
  'decoder',
  // ACT IV: Memory & Clock
  'sr_latch',
  'd_latch',
  'd_ff',
  'register',
  // ACT V: ALU & CPU Core
  'alu',
  'program_counter',
  'ark4_cpu',
  // ACT VI: Conditional Branch, Instruction Decoder, Encoder, ROM & Complete Von Neumann System
  'zero_flag',
  'cond_pc',
  'inst_dec',
  'ark4_sys',
  'asm_enc',
  'rom_4w',
  // ACT VII: Assembly Language & Software
  'assembly',
  // ACT VIII & IX: Chapter 3 — Bus Ribbons, SRAM, 8-Bit Datapath & ARK-8 Computer
  'mux4_4b',
  'ram_4w',
  'add_8b',
  'reg_8b',
  'xor_4b',
  'alu_8b',
  'mux4_8b',
  'regfile_4',
  'ram4_8b',
  'sram_16b',
  'pc_8b',
  'asm_enc8',
  'inst_dec8',
  'ark8_sys',
  // ACT X & XI: Chapter 4 — Unified Memory, MMIO, Stack, Timer IRQ, MMU, Privilege & OS-Ready CPU
  'mem_bus8',
  'mmio_dec',
  'stack_ptr',
  'cmp_8b',
  'tmr_irq',
  'mmu_8b',
  'priv_ctrl',
  'irq_vec',
  'inst_dec16',
  'ark8_os_hw',
  // ACT XII & XIII: Chapter 5 — OS Kernel Core (Boot, ABI, Heap, Memory, Syscall, Multitasking & Fault Isolation)
  'boot_loader',
  'stack_abi',
  'malloc_strdup',
  'kalloc_map',
  'heap_sbrk',
  'syscall_mux',
  'pcb_ctx',
  'rr_sched',
  'fault_isolate',
  'ark_kernel_core',
  // ACT XIV & XV: Chapter 6 (Final Chapter) — UNIX Environment ARK-OS (Banked RAM, fork/wait/exec, Mini-FS & arksh)
  'fork_clone',
  'wait_io',
  'exec_wait',
  'fs_inode',
  'fs_rw_close',
  'arksh_cat',
  // EXTRA (Chapter 4 Optional Peripheral Sub-Missions): KEY_ASCII, FONT_ROM, CRT_CORE
  'key_ascii',
  'font_rom',
  'crt_core',
  // ACT XVI & XVII: Chapter 7 — Self-Hosting Assembler & Mini-C Compiler
  'lex_token',
  'asm_self',
  'expr_calc',
  'mini_c_var',
  'mini_c_loop',
  'ark_cc_ls',
];

/**
 * Checks whether a glossary explanation can appear as an active link in the CURRENT dialogue line.
 * - Terms with `unlockClearedStage`: ONLY unlocked after that stage is cleared!
 * - Terms with `unlockReachedStage`: unlocked once that stage is reached/unlocked.
 * - Basic story vocabulary terms: unlocked when they appear in the dialogue line being read!
 */
function isStageClearedOrProvisioned(stageId, term, save) {
  if (!save) return true;
  const cleared = Array.isArray(save.clearedStages) ? save.clearedStages : [];
  if (cleared.includes(stageId)) return true;
  if (term?.chipId && save.customChips?.[term.chipId]) return true;
  if (isChapter2Unlocked(save) && (stageId === 'stage_00a' || stageId === 'stage_00b')) return true;
  return false;
}

export function isGlossaryTermLinkableInLine(termId, save = null) {
  const term = GLOSSARY_TERMS[termId];
  if (!term) return false;
  if (!save) return true;
  const cleared = Array.isArray(save.clearedStages) ? save.clearedStages : [];
  if (term.unlockClearedStage) {
    return isStageClearedOrProvisioned(term.unlockClearedStage, term, save);
  }
  if (term.unlockReachedStage) {
    return cleared.includes(term.unlockReachedStage) || isStageUnlocked(save, term.unlockReachedStage);
  }
  return true;
}

/**
 * Checks whether a glossary explanation is unlocked in Related Links / Popover Navigation.
 * - Stage-clear modules & post-clear solution concepts (`term.unlockClearedStage`) are
 *   STRICTLY LOCKED until the player clears that stage or receives it as a Chapter 2 provisioned chip.
 * - Story & background vocabulary terms for stages the player has already reached
 *   (`emp`, `relay`, `insulator`, `silicon`, `p_silicon`, `n_silicon`, etc.) are freely
 *   browsable via related links while reading the story!
 */
export function isGlossaryTermUnlocked(termId, save = null) {
  return isGlossaryTermLinkableInLine(termId, save);
}

/**
 * Checks whether a term's live circuit diagram (`anim`) is unlocked.
 */
export function isGlossaryDiagramUnlocked(termId, save = null) {
  const term = GLOSSARY_TERMS[termId];
  if (!term || !term.anim) return false;
  if (!save) return true;
  if (!isGlossaryTermUnlocked(termId, save)) return false;
  if (term.unlockClearedStageForDiagram) {
    return isStageClearedOrProvisioned(term.unlockClearedStageForDiagram, term, save);
  }
  return true;
}

/**
 * Checks whether a module card in the '⚡ モジュール図鑑' tab is unlocked.
 * In the Module Encyclopedia, every module requires its stage to be CLEARED (or provisioned for Ch.2)!
 */
export function isModuleEncyclopediaUnlocked(termId, save = null) {
  const term = GLOSSARY_TERMS[termId];
  if (!term) return false;
  if (!save) return true;
  const reqStage = term.unlockClearedStage || term.unlockClearedStageForDiagram || term.stageId;
  if (reqStage) {
    return isStageClearedOrProvisioned(reqStage, term, save);
  }
  return isGlossaryTermUnlocked(termId, save);
}

/**
 * Alias -> termId mapping table.
 */
const TERM_ALIASES = [
  ['電磁パルス（EMP）', 'emp'],
  ['電磁パルス', 'emp'],
  ['EMP', 'emp'],
  ['リレー', 'relay'],
  ['絶縁層', 'insulator'],
  ['ガラスの壁', 'insulator'],
  ['チップ焼付け機', 'wafer_press'],
  ['焼付け機', 'wafer_press'],
  ['P型シリコン', 'p_silicon'],
  ['N型シリコン', 'n_silicon'],
  ['MOSFETトランジスタ', 'transistor'],
  ['トランジスタ', 'transistor'],
  ['シリコン板', 'silicon'],
  ['シリコン', 'silicon'],
  ['静電気', 'electrostatic'],
  ['ショート', 'short_circuit'],
  ['プルアップ抵抗（PULL）', 'pullup'],
  ['プルアップ抵抗', 'pullup'],
  ['ていこう', 'resistor'],
  ['抵抗器', 'resistor'],
  ['抵抗', 'resistor'],
  ['地面アース', 'earth'],
  ['アース0', 'earth'],
  ['アース', 'earth'],
  ['NANDゲート', 'nand'],
  ['NAND（ナンド）', 'nand'],
  ['NAND', 'nand'],
  ['ICチップ', 'ic_chip'],
  ['NOTゲート（インバータ）', 'not_gate'],
  ['NOTゲート', 'not_gate'],
  ['NOT', 'not_gate'],
  ['ANDゲート（論理積）', 'and_gate'],
  ['ANDゲート', 'and_gate'],
  ['AND', 'and_gate'],
  ['ORゲート（論理和）', 'or_gate'],
  ['ORゲート', 'or_gate'],
  ['OR', 'or_gate'],
  ['ド・モルガンの法則', 'demorgan'],
  ['ド・モルガン', 'demorgan'],
  ['XORゲート（排他的論理和）', 'xor_gate'],
  ['XORゲート', 'xor_gate'],
  ['XOR', 'xor_gate'],
  ['2進数', 'binary'],
  ['半加算器（Half Adder）', 'half_adder'],
  ['半加算器', 'half_adder'],
  ['H_ADD', 'half_adder'],
  ['全加算器（Full Adder）', 'full_adder'],
  ['全加算器', 'full_adder'],
  ['F_ADD', 'full_adder'],
  ['リップルキャリー加算器', 'ripple_adder'],
  ['4ビット加算器', 'ripple_adder'],
  ['ADD_4B', 'ripple_adder'],
  ['4ビット・マルチプレクサ', 'mux_4bit'],
  ['4ビット・マルチプレクサ', 'mux_4bit'],
  ['MUX_4B', 'mux_4bit'],
  ['マルチプレクサ（MUX）', 'mux'],
  ['マルチプレクサ', 'mux'],
  ['MUX', 'mux'],
  ['バス（Bus）', 'bus'],
  ['データバス', 'bus'],
  ['64ビット', 'bit'],
  ['32ビット', 'bit'],
  ['8ビット', 'bit'],
  ['4ビット', 'bit'],
  ['2ビット', 'bit'],
  ['1ビット・メモリセル', 'd_latch'],
  ['1ビット金庫', 'd_latch'],
  ['1ビット', 'bit'],
  ['マイクロプロセッサ', 'microprocessor'],
  ['2→4デコーダ', 'decoder'],
  ['デコーダ', 'decoder'],
  ['フィードバック', 'feedback'],
  ['SRラッチ', 'sr_latch'],
  ['SR_LAT', 'sr_latch'],
  ['Dラッチ（1ビット・メモリセル）', 'd_latch'],
  ['Dラッチ', 'd_latch'],
  ['D_LAT', 'd_latch'],
  ['1ギガバイト', 'gigabyte'],
  ['Dフリップフロップ（マスター・スレーブ型）', 'd_ff'],
  ['Dフリップフロップ', 'd_ff'],
  ['D_FF', 'd_ff'],
  ['クロック', 'clock'],
  ['3GHz', 'ghz'],
  ['GHz', 'ghz'],
  ['4ビット・レジスタ', 'register'],
  ['レジスタ', 'register'],
  ['REG_4B', 'register'],
  ['2の補数', 'twos_comp'],
  ['ALU（算術論理演算装置）', 'alu'],
  ['ALU_4B', 'alu'],
  ['ALU', 'alu'],
  ['プログラムカウンタ（PC）', 'program_counter'],
  ['プログラムカウンタ', 'program_counter'],
  ['PC_4B', 'program_counter'],
  ['ARK-4 CPUコア', 'ark4_cpu'],
  ['ARK4_CPU', 'ark4_cpu'],
  ['4ビット・ゼロ検知器', 'zero_flag'],
  ['ゼロ検知器', 'zero_flag'],
  ['ゼロフラグ', 'zero_flag'],
  ['ZERO_4B', 'zero_flag'],
  ['条件分岐カウンタ', 'cond_pc'],
  ['COND_PC', 'cond_pc'],
  ['条件分岐', 'conditional_branch'],
  ['命令デコーダ', 'inst_dec'],
  ['INST_DEC', 'inst_dec'],
  ['機械語', 'machine_code'],
  ['マシン語', 'machine_code'],
  ['オペコード', 'machine_code'],
  ['ノイマン型自律計算機', 'ark4_sys'],
  ['ARK4_SYS', 'ark4_sys'],
  ['命令キーエンコーダ', 'asm_enc'],
  ['4→2エンコーダ', 'asm_enc'],
  ['ASM_ENC', 'asm_enc'],
  ['4番地プログラムROM', 'rom_4w'],
  ['配線ROM', 'rom_4w'],
  ['ROM_4W', 'rom_4w'],
  ['アセンブリ言語', 'assembly'],
  ['アセンブリ', 'assembly'],
  ['アルゴリズム', 'algorithm_loop'],
  ['LDI', 'ldi_op'],
  ['ADD', 'add_op'],
  ['SUB', 'sub_op'],
  ['JNZ', 'jnz_op'],
  ['ACC', 'acc_reg'],
  ['IMM', 'imm_val'],
  ['ROM', 'rom_mem'],
  ['PC', 'pc_reg'],
  ['CLK', 'clock'],
  ['CIN', 'cin_cout'],
  ['COUT', 'cin_cout'],
  ['SEL', 'sel_pin'],
  ['WE', 'we_pin'],
  ['BR', 'br_pin'],
  ['CPU', 'cpu'],
  ['アポロ11号', 'apollo11'],
  ['クロード・シャノン', 'shannon'],
  ['コンラート・ツーゼ', 'zuse'],
  ['フォン・ノイマン', 'neumann'],
  ['バス束線（リボンケーブル）', 'bus_ribbon'],
  ['バス束線', 'bus_ribbon'],
  ['リボンケーブル', 'bus_ribbon'],
  ['MUX4_4B', 'mux4_4b'],
  ['RAM_4W', 'ram_4w'],
  ['スタティックRAM', 'ram_4w'],
  ['SRAM_16B', 'sram_16b'],
  ['SRAM', 'ram_4w'],
  ['ADD_8B', 'add_8b'],
  ['REG_8B', 'reg_8b'],
  ['物理リセット線（RST）', 'rst_pin'],
  ['物理リセット線', 'rst_pin'],
  ['RST', 'rst_pin'],
  ['XOR_4B', 'xor_4b'],
  ['ALU_8B', 'alu_8b'],
  ['MUX4_8B', 'mux4_8b'],
  ['REGFILE_4', 'regfile_4'],
  ['RAM4_8B', 'ram4_8b'],
  ['PC_8B', 'pc_8b'],
  ['ASM_ENC8', 'asm_enc8'],
  ['INST_DEC8', 'inst_dec8'],
  ['ARK8_SYS', 'ark8_sys'],
  ['LOAD', 'load_op'],
  ['STOR', 'stor_op'],
  ['HALT', 'halt_op'],
  // Chapter 4 aliases
  ['MEM_BUS8', 'mem_bus8'],
  ['MMIO_DEC', 'mmio_dec'],
  ['KEY_ASCII', 'key_ascii'],
  ['FONT_ROM', 'font_rom'],
  ['CRT_CORE', 'crt_core'],
  ['フォントROM', 'font_rom'],
  ['VRAM', 'crt_core'],
  ['メモリマップドI/O', 'mmio'],
  ['MMIO', 'mmio'],
  ['STACK_PTR', 'stack_ptr'],
  ['スタックポインタ', 'stack_pointer'],
  ['CMP_8B', 'cmp_8b'],
  ['TMR_IRQ', 'tmr_irq'],
  ['タイマー割り込み', 'timer_irq'],
  ['タイマー割込', 'timer_irq'],
  ['プリエンプション', 'timer_irq'],
  ['IRQ_VEC', 'irq_vec'],
  ['IRQ', 'timer_irq'],
  ['MMU_8B', 'mmu_8b'],
  ['Base/Limit MMU', 'mmu'],
  ['MMU', 'mmu'],
  ['PRIV_CTRL', 'priv_ctrl'],
  ['カーネルモード', 'kernel_mode'],
  ['ユーザーモード', 'kernel_mode'],
  ['特権リング', 'kernel_mode'],
  ['K_MODE', 'kernel_mode'],
  ['SYSCALL', 'syscall_op'],
  ['システムコール', 'syscall_op'],
  ['EPC', 'epc'],
  ['INST_DEC16', 'inst_dec16'],
  ['ARK8_OS_HW', 'ark8_os_hw'],
  // Chapter 5 aliases
  ['BOOT_LOADER', 'boot_loader'],
  ['ブートローダ', 'bootloader'],
  ['STACK_ABI', 'stack_abi'],
  ['呼出規約', 'calling_convention'],
  ['呼び出し規約', 'calling_convention'],
  ['スタックフレーム', 'calling_convention'],
  ['MALLOC_STRDUP', 'malloc_strdup'],
  ['malloc/free', 'user_heap'],
  ['malloc', 'user_heap'],
  ['strdup', 'user_heap'],
  ['チャンクヘッダ', 'user_heap'],
  ['KALLOC_MAP', 'kalloc_map'],
  ['kalloc', 'bitmap_alloc'],
  ['kfree', 'bitmap_alloc'],
  ['ビットマップ', 'bitmap_alloc'],
  ['HEAP_SBRK', 'heap_sbrk'],
  ['SYS_SBRK', 'heap_memory'],
  ['sbrk', 'heap_memory'],
  ['ヒープ', 'heap_memory'],
  ['SYSCALL_MUX', 'syscall_mux'],
  ['SYS_WRITE', 'syscall_mux'],
  ['SYS_READ', 'syscall_mux'],
  ['SYS_EXIT', 'syscall_mux'],
  ['PCB_CTX_SW', 'pcb_ctx'],
  ['コンテキストスイッチ', 'pcb_concept'],
  ['PCB', 'pcb_concept'],
  ['vDSO', 'vdso_trampoline'],
  ['RR_SCHED', 'rr_sched'],
  ['ラウンドロビン', 'round_robin'],
  ['プリエンプティブ', 'round_robin'],
  ['マルチタスク', 'round_robin'],
  ['FAULT_ISOLATE', 'fault_isolate'],
  ['障害隔離', 'fault_isolation'],
  ['ARK_KERNEL_CORE', 'ark_kernel_core'],
  ['マイクロカーネル', 'microkernel'],
  ['OSカーネル', 'microkernel'],
  // Chapter 6 aliases
  ['FORK_CLONE', 'fork_clone'],
  ['RAM_BANK', 'ram_bank'],
  ['バンク切替', 'ram_bank'],
  ['Bank 0', 'ram_bank'],
  ['Bank 1', 'ram_bank'],
  ['SYS_FORK', 'fork_syscall'],
  ['fork()', 'fork_syscall'],
  ['fork', 'fork_syscall'],
  ['WAIT_IO', 'wait_io'],
  ['WAIT_CHILD', 'wait_queue'],
  ['SYS_WAIT', 'wait_queue'],
  ['wait()', 'wait_queue'],
  ['待機キュー', 'wait_queue'],
  ['ブロッキング', 'wait_queue'],
  ['EXEC_WAIT', 'exec_wait'],
  ['SYS_EXEC', 'exec_syscall'],
  ['exec()', 'exec_syscall'],
  ['exec', 'exec_syscall'],
  ['FS_INODE', 'fs_inode'],
  ['SYS_OPEN', 'inode_fs'],
  ['ENOENT', 'inode_fs'],
  ['inode', 'inode_fs'],
  ['ファイルシステム', 'inode_fs'],
  ['ディレクトリ', 'inode_fs'],
  ['FS_RW_CLOSE', 'fs_rw_close'],
  ['SYS_CLOSE', 'file_descriptor'],
  ['ファイル記述子', 'file_descriptor'],
  ['FD表', 'file_descriptor'],
  ['コールドリブート', 'file_descriptor'],
  ['再起動永続化', 'file_descriptor'],
  ['ARKSH_CAT', 'arksh_cat'],
  ['LEX_TOKEN', 'lex_token'],
  ['ASM_SELF', 'asm_self'],
  ['EXPR_CALC', 'expr_calc'],
  ['MINI_C_VAR', 'mini_c_var'],
  ['MINI_C_LOOP', 'mini_c_loop'],
  ['ARK_CC_LS', 'ark_cc_ls'],
  ['字句解析', 'lex_token'],
  ['セルフホスト・アセンブラ', 'asm_self'],
  ['シンボル表', 'mini_c_var'],
  ['arksh', 'unix_shell'],
  ['対話型シェル', 'unix_shell'],
  ['対話シェル', 'unix_shell'],
  ['UNIX', 'unix_shell'],
  ['Verilog HDL', 'verilog_hdl'],
  ['Verilog', 'verilog_hdl'],
  ['実ネットリスト', 'netlist'],
  ['ネットリスト', 'netlist'],
  ['FPGA合成', 'fpga'],
  ['FPGA', 'fpga'],
  ['半導体露光', 'photolithography'],
  ['フォトリソグラフィ', 'photolithography'],
];

const SORTED_ALIASES = [...TERM_ALIASES].sort((a, b) => b[0].length - a[0].length);
const ALIAS_MAP = new Map(SORTED_ALIASES);

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function isAsciiWord(ch) {
  return ch ? /[A-Za-z0-9_]/.test(ch) : false;
}

const COMBINED_PATTERN = new RegExp(
  SORTED_ALIASES.map(([alias]) => escapeRegex(alias)).join('|'),
  'g'
);

/**
 * Splits a dialogue string into plain-text and tappable-glossary tokens.
 * When `save` is provided, unacquired terms (`!isGlossaryTermUnlocked(termId, save)`)
 * are NOT turned into links so unacquired explanations/solutions stay locked!
 *
 * @param {string} text
 * @param {string|null} excludeTermId
 * @param {object|null} save
 * @returns {Array<{ type: 'text'|'term', text: string, termId?: string }>}
 */
export function tokenizeGlossaryText(text, excludeTermId = null, save = null) {
  const str = String(text ?? '');
  if (!str) return [];

  const tokens = [];
  const seenTermIds = new Set();
  if (excludeTermId) seenTermIds.add(excludeTermId);
  let lastIdx = 0;

  COMBINED_PATTERN.lastIndex = 0;
  let match;
  while ((match = COMBINED_PATTERN.exec(str)) !== null) {
    const matchedText = match[0];
    const start = match.index;
    const end = start + matchedText.length;
    const termId = ALIAS_MAP.get(matchedText);

    if (!termId || seenTermIds.has(termId)) continue;
    // Prevent matching 'リレー' (Electromechanical Relay) inside 'バトンリレー' or 'バケツリレー'
    if (matchedText === 'リレー' && start >= 3) {
      const prev3 = str.slice(start - 3, start);
      if (prev3 === 'バトン' || prev3 === 'バケツ') continue;
    }
    if (save && !isGlossaryTermLinkableInLine(termId, save)) continue;

    // ASCII boundary guard for aliases starting/ending with ASCII alphanumerics
    const startsAscii = isAsciiWord(matchedText[0]);
    const endsAscii = isAsciiWord(matchedText[matchedText.length - 1]);
    if (startsAscii && start > 0 && isAsciiWord(str[start - 1])) continue;
    if (endsAscii && end < str.length && isAsciiWord(str[end])) continue;

    if (start > lastIdx) {
      tokens.push({ type: 'text', text: str.slice(lastIdx, start) });
    }
    tokens.push({ type: 'term', text: matchedText, termId });
    seenTermIds.add(termId);
    lastIdx = end;
  }

  if (lastIdx < str.length) {
    tokens.push({ type: 'text', text: str.slice(lastIdx) });
  }

  return tokens;
}

export function getGlossaryTerm(termId) {
  return GLOSSARY_TERMS[termId] || null;
}

const CHIP_TO_TERM_FALLBACK = {
  SW: 'transistor',
  SW_FORGED: 'transistor',
  PULL: 'pullup',
  PULL_FORGED: 'pullup',
  CONST_0: 'earth',
  CONST_1: 'pullup',
  SPLIT4: 'bus_ribbon',
  JOIN4: 'bus_ribbon',
  SPLIT8: 'bus_ribbon',
  JOIN8: 'bus_ribbon',
  ARK8_GRID_PROG: 'ark8_sys',
  ARK8_MUL_PROG: 'ark8_sys',
  ARK8_OS_CRT_PROG: 'ark8_os_hw',
  ARK8_OS_GUARD_PROG: 'ark8_os_hw',
  CH5_BOOT_LOADER: 'boot_loader',
  STACK_ABI: 'stack_abi',
  CH5_STACK_ABI: 'stack_abi',
  MALLOC_STRDUP: 'malloc_strdup',
  CH5_MALLOC_STRDUP: 'malloc_strdup',
  CH5_KALLOC_MAP: 'kalloc_map',
  CH5_HEAP_SBRK: 'heap_sbrk',
  CH5_SYSCALL_MUX: 'syscall_mux',
  CH5_PCB_CTX: 'pcb_ctx',
  CH5_RR_SCHED: 'rr_sched',
  CH5_FAULT_ISOLATE: 'fault_isolate',
  CH5_ARK_KERNEL_CORE: 'ark_kernel_core',
  CH6_FORK_CLONE: 'fork_clone',
  CH6_WAIT_IO: 'wait_io',
  CH6_EXEC_WAIT: 'exec_wait',
  CH6_FS_INODE: 'fs_inode',
  CH6_FS_RW_CLOSE: 'fs_rw_close',
  CH6_ARKSH_CAT: 'arksh_cat',
  GND: 'earth',
  N_SILICON: 'n_silicon',
  P_SILICON: 'p_silicon',
  INSULATOR: 'insulator',
  METAL_GATE: 'transistor',
  RESISTOR: 'pullup',
  VCC: 'pullup',
  DRAIN_SW: 'transistor',
};

/**
 * Finds the glossary/module entry corresponding to a workbench chip ID or physics part ID.
 */
export function getGlossaryTermForChip(chipId) {
  if (!chipId) return null;
  for (const term of Object.values(GLOSSARY_TERMS)) {
    if (term.chipId === chipId) return term;
  }
  if (String(chipId).startsWith('ASM_')) return GLOSSARY_TERMS.assembly || null;
  const fallbackId = CHIP_TO_TERM_FALLBACK[chipId];
  return fallbackId ? GLOSSARY_TERMS[fallbackId] || null : null;
}

/**
 * Returns all module terms in MODULE_ENCYCLOPEDIA_IDS that link to a given CS History codexId.
 */
export function getModulesForCodexId(codexId) {
  if (!codexId) return [];
  return MODULE_ENCYCLOPEDIA_IDS.map((id) => GLOSSARY_TERMS[id]).filter(
    (term) => term && Array.isArray(term.codexIds) && term.codexIds.includes(codexId)
  );
}

export function hasGlossaryTerms(tokens) {
  return Array.isArray(tokens) && tokens.some((t) => t.type === 'term');
}

/**
 * Collects all linkable term IDs from an array of text strings for position-aware unlocking.
 */
export function collectTermIdsFromTexts(texts, save = null) {
  const set = new Set();
  for (const txt of texts) {
    if (!txt) continue;
    for (const tok of tokenizeGlossaryText(txt, null, save)) {
      if (tok.type === 'term' && tok.termId) set.add(tok.termId);
    }
  }
  return set;
}
