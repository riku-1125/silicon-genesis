/**
 * SILICON GENESIS — Abstract Functional Specifications for Module Encyclopedia
 *
 * Replaces everyday analogies ("たとえるなら") inside the Module Encyclopedia
 * detail view with concise, engineering-grade functional definitions:
 * what abstraction each module provides (inputs -> contract -> role in stack).
 */

export const MODULE_DOMAINS = [
  { id: 'io_phys', label: '物理・I/O', desc: '素子・電気制約・入出力境界', color: '#c084fc' },
  { id: 'compute', label: '演算・論理', desc: '論理ゲート・算術演算・比較', color: '#38bdf8' },
  { id: 'memory', label: '記憶', desc: 'ラッチ・レジスタ・ROM・RAM', color: '#34d399' },
  { id: 'control', label: '制御・経路', desc: '選択・デコード・分岐・保護・バス', color: '#fbbf24' },
  { id: 'software', label: 'OS・言語', desc: 'アセンブリ・カーネル・UNIX・コンパイラ', color: '#818cf8' },
  { id: 'system', label: '統合', desc: '複数要素を束ねたCPU・OS・計算機', color: '#fb7185' },
];

export const MODULE_DOMAIN_MAP = Object.fromEntries(MODULE_DOMAINS.map((d) => [d.id, d]));

export const MODULE_FUNCTION_SPECS = {
  // === Physical & Primitive Logic (ACT 0) ===
  transistor: {
    domain: 'io_phys',
    role: '物理素子',
    fn: '制御端子（Gate）の電圧レベルに応じて、Source–Drain 間の導通／遮断を切り替える電子スイッチ。論理演算と状態保持の両方を支える最小の能動素子。',
  },
  pullup: {
    domain: 'io_phys',
    role: '物理回路',
    fn: '出力線が浮遊状態（どのスイッチも導通していない）のときに電位を 1（VCC）へ確定させる負荷抵抗。スイッチと直列に組むことで電圧レベルの反転出力を実現する。',
  },
  short_circuit: {
    domain: 'io_phys',
    role: '電気的制約',
    fn: 'VCC（電源）と GND（接地）が低抵抗で直結され、過電流が生じる禁止状態。回路設計では必ず負荷（プルアップ抵抗等）を介して電流経路を制限する。',
  },
  nand: {
    domain: 'compute',
    role: '機能完全ゲート',
    fn: '入力 A, B がともに 1 のときのみ 0、それ以外は 1 を出力する否定論理積。単独で任意のブール関数（NOT / AND / OR / XOR / 記憶素子）を構成できる汎用基本素子。',
  },

  // === Combinational Logic & Arithmetic (ACT I–II) ===
  not_gate: {
    domain: 'compute',
    role: '基本ゲート',
    fn: '1ビット入力の論理値（0 と 1）を反転して出力する単項演算子。信号の否定条件や補数表現の生成に用いる。',
  },
  and_gate: {
    domain: 'compute',
    role: '基本ゲート',
    fn: 'すべての入力が 1 のときのみ 1 を出力する論理積。条件の同時成立判定やビットマスク（特定ビットの抽出）に用いる。',
  },
  or_gate: {
    domain: 'compute',
    role: '基本ゲート',
    fn: 'いずれかの入力が 1 のとき 1 を出力する論理和。複数条件の統合やフラグのセット（特定ビットを 1 にする操作）に用いる。',
  },
  xor_gate: {
    domain: 'compute',
    role: '基本ゲート',
    fn: '2入力の値が異なるときに 1、等しいときに 0 を出力する排他的論理和。2進数1桁の繰り上がり無し加算、一致比較、条件付きビット反転を担う。',
  },
  half_adder: {
    domain: 'compute',
    role: '算術演算',
    fn: '1ビット入力 A, B を加算し、1桁目の和 SUM（A ⊕ B）と上位桁への繰り上がり COUT（A ∧ B）を出力する組合せ回路。下位からの繰り上がり入力を持たない。',
  },
  full_adder: {
    domain: 'compute',
    role: '算術演算',
    fn: '1ビット入力 A, B と下位からの繰り上がり CIN を加算し、和 SUM と上位への繰り上がり COUT を返す。縦列接続することで任意ビット幅の加算器を構成する基本単位。',
  },
  ripple_adder: {
    domain: 'compute',
    role: '多ビット演算',
    fn: '全加算器を4段直列接続（リップルキャリー）し、2つの4ビット値と CIN の和およびキャリー出力 COUT を計算する。',
  },
  mux: {
    domain: 'control',
    role: 'データ選択',
    fn: '選択信号 SEL に応じて 2つの1ビット入力 A, B のいずれか一方を出力へ通すマルチプレクサ。条件分岐やデータ経路の切替をハードウェア上で表現する。',
  },
  mux_4bit: {
    domain: 'control',
    role: 'バス選択',
    fn: '1ビット制御信号 SEL で2系統の4ビットデータバスのどちらを出力バスへ流すかを切り替えるマルチプレクサ。',
  },
  decoder: {
    domain: 'control',
    role: '信号変換',
    fn: '2ビットの符号化アドレス入力を 4本の独立したワンホット出力線（常に1本のみ 1）へ展開する。命令種別やメモリ番地の選択に不可欠。',
  },

  // === Sequential Logic & State (ACT III–IV) ===
  sr_latch: {
    domain: 'memory',
    role: '順序論理 / 記憶',
    fn: '2つの交差結合ゲートにより出力を自分自身へ帰還させ、1ビットの状態を保持する基本記憶回路。Set/Reset 入力で状態を書き換える。',
  },
  d_latch: {
    domain: 'memory',
    role: '順序論理 / 記憶',
    fn: '書込許可信号（EN）が 1 の間は入力 D を透過し、0 の間は直前の1ビット値を保持する透過型ラッチ。データ値と更新タイミングを分離する。',
  },
  d_ff: {
    domain: 'memory',
    role: '同期記憶',
    fn: '2段ラッチの主従構成により、クロックの立ち上がり（0→1）の瞬間のみ入力 D を取り込んで出力 Q を更新するエッジトリガ型1ビット記憶素子。',
  },
  register: {
    domain: 'memory',
    role: 'レジスタ',
    fn: 'Dフリップフロップを4並列に束ね、書込許可（LOAD）とクロック同期で4ビット値を保持・更新する高速記憶単位。',
  },
  alu: {
    domain: 'compute',
    role: '算術論理演算器',
    fn: '演算選択信号（SUB）に応じて4ビットの加算（A+B）または2の補数減算（A−B）を単一回路で実行するCPUの中核演算ユニット。',
  },
  program_counter: {
    domain: 'control',
    role: '制御レジスタ',
    fn: '次に実行する命令の番地（4ビットアドレス）を保持し、クロックごとに +1 インクリメントする自律カウンタ。逐次実行の秩序を作る。',
  },
  ark4_cpu: {
    domain: 'system',
    role: 'CPUコア',
    fn: 'レジスタ・ALU・プログラムカウンタ・データ選択回路を結合し、命令のフェッチ・デコード・演算・書戻しを1サイクルで回す4ビット中央処理装置。',
  },
  zero_flag: {
    domain: 'compute',
    role: 'フラグ判定',
    fn: '4ビットバスの全ビットが 0 であるときのみ 1 を出力するゼロ検出器。条件分岐命令（JNZ など）の判定根拠となるステータス信号を生成する。',
  },
  cond_pc: {
    domain: 'control',
    role: '制御フロー',
    fn: '分岐条件信号に応じて「現在番地 + 1」か「指定のジャンプ先番地」を選択し、次の命令アドレスを確定させる条件分岐対応プログラムカウンタ。',
  },
  inst_dec: {
    domain: 'control',
    role: '命令デコード',
    fn: '固定ビット幅のオペコードを解読し、ALU演算種別・レジスタ書込・分岐許可などの制御信号束へ展開する組合せ回路。',
  },
  ark4_sys: {
    domain: 'system',
    role: '自律計算機',
    fn: 'プログラムROMとCPUコアを接続し、外部からの手動操作なしにメモリ上の命令列を逐次読み出して実行する4ビット・ノイマン型計算機。',
  },
  asm_enc: {
    domain: 'io_phys',
    role: '入力符号化',
    fn: '人が選ぶ命令ボタン（4種）を CPU が解釈可能な 2ビットのバイナリ・オペコードへ変換するエンコーダ。人間可読表現と機械語を結ぶ境界回路。',
  },
  rom_4w: {
    domain: 'memory',
    role: '読取専用記憶',
    fn: 'アドレス入力（2ビット）をデコードし、事前に焼き込まれた4語分の命令ワードを出力する不揮発プログラムメモリ。',
  },
  assembly: {
    domain: 'software',
    role: '言語抽象層',
    fn: 'バイナリのオペコード列と 1対1 で対応する人間可読な記号命令（LDI / ADD / SUB / JNZ 等）。機械語を保ったまま制御構造を記述するための最下層言語。',
  },

  // === 8-bit Hardware & Writable Memory (ACT VIII–XI) ===
  mux4_4b: {
    domain: 'control',
    role: 'バス選択',
    fn: '2ビット選択信号で4系統の4ビットデータバスのうち1系統を選択出力する4入力マルチプレクサ。',
  },
  ram_4w: {
    domain: 'memory',
    role: '書換可能記憶',
    fn: 'アドレス指定で4語×4ビットの任意の値を読み書きできる同期型SRAM。実行時にデータや状態を動的に更新する基盤。',
  },
  add_8b: {
    domain: 'compute',
    role: '多ビット演算',
    fn: '4ビット加算器を2段連結して構成した8ビット加算器。和の8ビット出力と上位キャリー出力（COUT）を算出する。',
  },
  reg_8b: {
    domain: 'memory',
    role: '同期レジスタ',
    fn: '書込許可（LOAD）と物理リセット（RST）を備えた8ビット記憶レジスタ。電源投入や例外時の初期状態をハードウェアで保証する。',
  },
  xor_4b: {
    domain: 'compute',
    role: 'ビット演算',
    fn: '制御ビット（INV）が 1 のとき4ビット入力を全反転、0 のとき素通しする条件反転器。2の補数減算（A + ~B + 1）の切替に使用する。',
  },
  alu_8b: {
    domain: 'compute',
    role: '算術論理演算器',
    fn: '8ビットの算術・論理演算を実行し、結果とともに Zero / Carry などの状態フラグを出力する汎用ALU。',
  },
  mux4_8b: {
    domain: 'control',
    role: 'バス選択',
    fn: '2ビット選択信号により4系統の8ビットデータバスから1つを選んで出力するマルチプレクサ。',
  },
  regfile_4: {
    domain: 'memory',
    role: 'レジスタファイル',
    fn: '4本の独立した8ビット汎用レジスタ（R0〜R3）をアドレスで選択して読み書きできるCPU内部の高速作業領域。',
  },
  ram4_8b: {
    domain: 'memory',
    role: 'メモリバンク',
    fn: '4バイト×8ビットの読み書き可能なSRAMバンク。より大容量の主記憶を構成するモジュール単位。',
  },
  sram_16b: {
    domain: 'memory',
    role: '主記憶メモリ',
    fn: '4バイトバンクを4つ階層接続し、4ビットアドレス（0x0〜0xF）で16バイトを直接読み書きできる主記憶SRAM。',
  },
  pc_8b: {
    domain: 'control',
    role: '制御レジスタ',
    fn: '256バイト空間（8ビットアドレス）を走査し、逐次インクリメント・条件ジャンプ・リセットを行うプログラムカウンタ。',
  },
  asm_enc8: {
    domain: 'io_phys',
    role: '入力符号化',
    fn: '8種類の命令入力を3ビットのバイナリ・オペコードへ符号化するエンコーダ。8ビットISA用の機械語生成窓口。',
  },
  inst_dec8: {
    domain: 'control',
    role: '命令デコード',
    fn: '3ビット・オペコード（8命令）を解読し、Load/Store型CPUのレジスタ・ALU・メモリ書込・分岐制御信号へ変換する。',
  },
  ark8_sys: {
    domain: 'system',
    role: '8ビット計算機',
    fn: '8ビットALU・レジスタファイル・16バイトSRAM・PCを統合した Load/Store アーキテクチャの自律計算機。',
  },

  // === OS-Ready Hardware & Protection (ACT XII–XIII) ===
  mem_bus8: {
    domain: 'control',
    role: 'バス調停',
    fn: '命令メモリ・データRAM・周辺機器を共通の8ビットアドレス空間とデータ線上で接続する統一メモリバス。',
  },
  mmio_dec: {
    domain: 'control',
    role: 'I/Oアドレス空間',
    fn: '上位メモリアドレス帯を通常のRAMではなく周辺機器（CRT・キーボード・ディスク・タイマー）の制御レジスタへ振り分けるアドレスデコーダ。',
  },
  stack_ptr: {
    domain: 'control',
    role: '実行環境支援',
    fn: '関数呼び出しや割込時の退避先アドレスを管理するスタックポインタ（SP）レジスタ。PUSHで減算、POPで加算を行うLIFO管理回路。',
  },
  cmp_8b: {
    domain: 'compute',
    role: '境界比較',
    fn: '2つの8ビット符号なし整数を比較し、大小・一致関係（LT / EQ 等）を出力する比較器。ループ終端判定とメモリ保護境界チェックの両方で使われる。',
  },
  tmr_irq: {
    domain: 'control',
    role: '非同期割込源',
    fn: '指定周期でカウントダウンし、0到達時に自動再装填するとともにCPUへ割込要求（IRQ）を発生させるハードウェアタイマー。プリエンプティブ制御の起点。',
  },
  mmu_8b: {
    domain: 'control',
    role: 'メモリ保護',
    fn: 'Base（開始番地）と Limit（上限幅）によるアドレス変換と境界検証を実行し、範囲外アクセスをハードウェアで遮断・トラップする管理ユニット。',
  },
  priv_ctrl: {
    domain: 'control',
    role: '特権モード制御',
    fn: 'カーネルモードとユーザーモードの特権レベルを保持し、ユーザー空間からの特権命令・保護領域アクセスを例外トラップへ遷移させる制御回路。',
  },
  irq_vec: {
    domain: 'control',
    role: '割込制御',
    fn: '例外・割込発生時に現在のPCを退避（EPC）し、登録済みのカーネル処理ベクタ番地へ原子的に制御を移すシーケンサ。',
  },
  inst_dec16: {
    domain: 'control',
    role: '命令デコード',
    fn: '4ビット・オペコード（16命令フルISA）を解読し、スタック操作・システムコール・特権復帰まで含む全制御信号を生成するデコーダ。',
  },
  ark8_os_hw: {
    domain: 'system',
    role: 'OS対応実機',
    fn: 'MMIO・スタック・タイマー割込・MMU・特権リング・割込ベクタを統合した完全体8ビットCPU。OSカーネルを物理制約のもとで実行するための最終ハードウェア。',
  },

  // === OS Kernel Core (ACT XIV) ===
  boot_loader: {
    domain: 'software',
    role: '起動シーケンス',
    fn: 'リセット直後の最小状態からディスク上のカーネル領域を主記憶へ読み込み、制御をカーネル初期化エントリへ引き渡す起動コード。',
  },
  stack_abi: {
    domain: 'software',
    role: '呼出規約',
    fn: '関数呼出の前後で戻り番地・引数・保存すべきレジスタの配置規則（ABI）をスタック上に維持し、任意のネスト呼出を安全に成立させる。',
  },
  malloc_strdup: {
    domain: 'software',
    role: '動的メモリ管理',
    fn: '実行時に可変サイズのヒープ領域を確保・解放（malloc/free）し、文字列を動的領域へ複製（strdup）するメモリアロケータ抽象。',
  },
  kalloc_map: {
    domain: 'software',
    role: '物理メモリ管理',
    fn: '物理メモリを固定スロット単位のビットマップで追跡し、空きスロットの割当と回収を漏れなく管理するカーネルアロケータ。',
  },
  heap_sbrk: {
    domain: 'software',
    role: '空間保護',
    fn: '上方へ伸長するヒープ領域と下方へ伸長するスタック領域の境界を監視し、両者の衝突（メモリ破壊）を未然に検知・拒否する。',
  },
  syscall_mux: {
    domain: 'software',
    role: '特権境界窓口',
    fn: 'ユーザープロセスからのシステムコール番号を受け取り、対応するカーネル内部ハンドラへ安全にディスパッチする単一の入口テーブル。',
  },
  pcb_ctx: {
    domain: 'software',
    role: '実行状態抽象',
    fn: 'プロセスのレジスタ一式・PC・SP・状態をプロセス制御ブロック（PCB）へ退避／復元し、複数の実行文脈をシームレスに切り替える。',
  },
  rr_sched: {
    domain: 'software',
    role: 'スケジューリング',
    fn: 'タイマー割込を契機に実行可能プロセスを一定時間枠で順番に切り替え、単一CPU上で疑似的な並列実行を実現するスケジューラ。',
  },
  fault_isolate: {
    domain: 'software',
    role: '耐障害・隔離',
    fn: '暴走や境界違反を起こしたプロセスをトラップで捕捉し、他プロセスやカーネルを巻き込まずに強制終了・資源回収する隔離機構。',
  },
  ark_kernel_core: {
    domain: 'system',
    role: 'マイクロカーネル',
    fn: '物理割当・システムコール・コンテキストスイッチ・スケジューラ・障害隔離を統合したOSの中核基盤。',
  },

  // === UNIX Environment & Filesystem (ACT XV) ===
  fork_clone: {
    domain: 'software',
    role: 'プロセス生成',
    fn: '呼び出し元プロセスのメモリバンクと実行状態を新しいスロットへ複製し、親子で異なる戻り値を返して分岐させる fork() 抽象。',
  },
  wait_io: {
    domain: 'software',
    role: '同期・待機',
    fn: '入力待ちや子プロセス完了などのイベントが満たされるまでプロセスを休眠キューへ移し、CPU時間を他プロセスへ譲るブロッキング制御。',
  },
  exec_wait: {
    domain: 'software',
    role: 'プログラム実行',
    fn: 'fork で作った子プロセスの空間を別バイナリで置換（exec）し、親プロセスが終了状態を受け取って回収（wait）するUNIX実行モデル。',
  },
  fs_inode: {
    domain: 'software',
    role: 'ファイル抽象',
    fn: 'パス名をディレクトリ経由で inode 番号へ解決し、オープン中のファイル記述子（FD）テーブルを通じて統一的な読み書きハンドルを返す。',
  },
  fs_rw_close: {
    domain: 'software',
    role: '永続ストレージ',
    fn: 'ファイル記述子に対する連続 read / write と close をデータブロックへ反映し、再起動後も内容を保持する永続ファイル操作。',
  },
  arksh_cat: {
    domain: 'system',
    role: '対話シェル',
    fn: '入力コマンドを解釈し、fork / exec / wait / open / read / write のシステムコール群を組み合わせて実行するユーザー空間の対話インターフェース。',
  },

  // === Optional Peripherals (EX-1..EX-3) ===
  key_ascii: {
    domain: 'io_phys',
    role: '入力周辺回路',
    fn: '物理キーマトリクスの押下番号を標準化された ASCII バイトコードへ符号化するエンコーダ。外部入力と文字データ表現を結ぶ。',
  },
  font_rom: {
    domain: 'memory',
    role: '表示データROM',
    fn: '文字コード（ASCII）と行番号を入力に、その行のドットパターン（ビットマップ）を返す読取専用メモリ。文字を画像へ変換する辞書。',
  },
  crt_core: {
    domain: 'io_phys',
    role: '表示コントローラ',
    fn: 'テキストVRAMへの書込み内容を走査位置と同期してフォントROMから展開し、CRT画面上のピクセル列として連続出力する表示コア。',
  },

  // === Self-Hosting & Mini-C Compiler (ACT XVI–XVII) ===
  lex_token: {
    domain: 'software',
    role: '字句解析',
    fn: '生の文字列ストリームを空白や記号で区切り、識別子・演算子・数値リテラル（atoi変換含む）のトークン列へ分解するコンパイラ前段。',
  },
  asm_self: {
    domain: 'software',
    role: 'セルフホスト',
    fn: 'アセンブリソース文字列を自機CPU上のプログラム自身で機械語バイト列へ変換する自己アセンブラ。外部ホスト依存からの脱却点。',
  },
  expr_calc: {
    domain: 'software',
    role: '構文評価',
    fn: '演算子優先順位と括弧を含む数式トークン列をスタックを用いて評価・変換し、実行可能な演算手順へ落とす評価器。',
  },
  mini_c_var: {
    domain: 'software',
    role: 'コンパイラ前段',
    fn: '変数宣言・代入・算術式を解析し、シンボルテーブルでメモリ番地を割り当てて対応するアセンブリ列へ変換するコード生成部。',
  },
  mini_c_loop: {
    domain: 'software',
    role: '制御構文生成',
    fn: 'if / while などの構造化制御文をラベルと条件分岐命令（JNZ / JMP）へ展開し、高水準コードを実行可能な機械語フローへ変換する。',
  },
  ark_cc_ls: {
    domain: 'system',
    role: 'オンボード開発環境',
    fn: '実機上で動作するミニCコンパイラ（cc）でUNIXコマンド（ls）をコンパイル・保存・実行する、ハードウェアから言語処理系までの垂直統合。',
  },

  // === Mini-C Completion & UNIX Pipelines (ACT XVIII–XIX) ===
  c_func_frame: {
    domain: 'software',
    role: '関数呼出',
    fn: '引数と戻り番地をスタック上に確保・復元（PUSH / CALL / POP / RET）し、処理を再利用可能な単位へ分割する実行規約。',
  },
  c_ptr_array: {
    domain: 'software',
    role: '間接参照',
    fn: '先頭アドレスと増分演算により連続メモリ領域（配列・文字列・バッファ）を走査・更新するポインタ抽象。',
  },
  c_struct_def: {
    domain: 'software',
    role: 'データ構造',
    fn: '複数フィールドを連続領域へ配置し、メンバ名を「先頭番地 + 固定オフセット」へコンパイル時展開する構造体抽象。',
  },
  pipe_ring: {
    domain: 'software',
    role: 'IPCバッファ',
    fn: '書き込み端（head）と読み出し端（tail）を分離し、生産者と消費者を FIFO 順序で結合するリングバッファ。',
  },
  pipe_rw_eof: {
    domain: 'software',
    role: 'ストリーム終端',
    fn: 'EOF（0）境界までデータを連続読込・計数し、通信終了を確実に伝達するパイプ入出力契約。',
  },
  arksh_pipe_wc: {
    domain: 'system',
    role: 'シェルパイプライン',
    fn: '対話シェル arksh 上で ls の出力を struct pipe 経由で wc へ連結し、小さなコマンド同士を合成実行する統合環境。',
  },
};
