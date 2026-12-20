/**
 * SILICON GENESIS — CS History Timeline, Study Cards & Wikipedia Links
 *
 * Enriches all 55 entries in `CODEX_ENTRIES` with:
 *   - `sortYear`: numeric chronological year for timeline ordering
 *   - `era`: 'logic' | 'birth' | 'os_arch' | 'modern'
 *   - `wall`: 「当時の壁」（歴史的背景・制約）
 *   - `modern`: 「現代のどこで生きているか」（スマホ・PC・OS・Webとの接続）
 *   - `people`: [{ name, role, wiki }] — verified Japanese Wikipedia links
 *   - `wiki`: { label, url } — primary concept Wikipedia link
 */

export const HISTORY_ERAS = [
  { id: 'logic', label: '1700–1939', title: '数学と論理の礎', color: '#ffbe6b' },
  { id: 'birth', label: '1940–1959', title: '計算機と半導体の誕生', color: '#52e3b6' },
  { id: 'os_arch', label: '1960–1979', title: '汎用機・OS・UNIX・C言語', color: '#7ee8ff' },
  { id: 'modern', label: '現代 / 2094', title: '現代技術とARK統合', color: '#ff8cb0' },
];

const W = (slug) => `https://ja.wikipedia.org/wiki/${encodeURIComponent(slug)}`;

export const CODEX_HISTORY_META = {
  half_adder_binary: {
    era: 'logic', sortYear: 1703,
    wall: '10進数は歯車10個が必要で精密工作が難しく、電気回路のON/OFF（2状態）とは噛み合わなかった。',
    modern: '現代のすべてのCPU・GPU・通信・画像・AIモデルが、内部では2進数のビット列だけで動いている。',
    people: [{ name: 'ライプニッツ', role: '2進法を体系化', wiki: W('ゴットフリート・ライプニッツ') }],
    wiki: { label: '二進法', url: W('二進法') },
  },
  pullup_resistor: {
    era: 'logic', sortYear: 1827,
    wall: '電源と接地を直結すると大電流でショートし、スイッチOFF時の出力電圧も不安定（フローティング）になっていた。',
    modern: 'マイコン（Arduino / Raspberry Pi）のボタン入力端子や I2C バスに必ず組み込まれている。',
    people: [{ name: 'ゲオルク・オーム', role: 'オームの法則', wiki: W('ゲオルク・ジーモン・オーム') }],
    wiki: { label: 'プルアップ抵抗', url: W('プルアップ抵抗') },
  },
  zero_flag_branch: {
    era: 'logic', sortYear: 1837,
    wall: '同じ手順を毎回くり返すだけでは「計算機付き電卓」にとどまり、状況に応じた自動判断ができなかった。',
    modern: 'あらゆるプログラミング言語の if 文・while ループ・for ループは最終的に条件分岐命令へ翻訳される。',
    people: [{ name: 'チャールズ・バベッジ', role: '解析機関を構想', wiki: W('チャールズ・バベッジ') }],
    wiki: { label: '分岐_(コンピュータ)', url: W('分岐_(コンピュータ)') },
  },
  software_algorithm: {
    era: 'logic', sortYear: 1843,
    wall: '計算機がまだ完成していない時代、「機械の配線を変えずに手順（カード）だけ取り替える」発想そのものが未知だった。',
    modern: 'スマホのアプリやWebサービスすべてが「同じハード上で動く交換可能なアルゴリズム」で成り立つ。',
    people: [{ name: 'エイダ・ラブレス', role: '世界初のプログラマ', wiki: W('エイダ・ラブレス') }],
    wiki: { label: 'エイダ・ラブレス', url: W('エイダ・ラブレス') },
  },
  or_demorgan: {
    era: 'logic', sortYear: 1847,
    wall: '回路設計で複雑な否定（NOT）と論理和（OR）が入り乱れ、部品数と配線を減らす規則がなかった。',
    modern: 'コンパイラの条件式最適化や半導体の論理合成ツール（RTL→ゲート変換）で毎秒自動適用されている。',
    people: [{ name: 'ド・モルガン', role: 'ド・モルガンの法則', wiki: W('オーガスタス・ド・モルガン') }],
    wiki: { label: 'ド・モルガンの法則', url: W('ド・モルガンの法則') },
  },
  not_gate: {
    era: 'logic', sortYear: 1854,
    wall: '人間の「推論」や「否定」は言葉の領域とされ、数式で機械的に計算できるとは考えられていなかった。',
    modern: 'CPU内の数十億個の CMOS インバータ（NOT）が、信号反転・クロック整形・電圧増幅を担っている。',
    people: [{ name: 'ジョージ・ブール', role: 'ブール代数を創始', wiki: W('ジョージ・ブール') }],
    wiki: { label: 'ブール代数', url: W('ブール代数') },
  },
  nand_origin: {
    era: 'logic', sortYear: 1913,
    wall: '多様な論理演算をすべて別々の物理部品として製造・保守するのはコストと信頼性の面で不利だった。',
    modern: 'NAND型フラッシュメモリ（SSD・スマホ記憶領域）や標準セルASIC設計の基盤として現役。',
    people: [{ name: 'ヘンリー・シェファー', role: 'シェファーの棒記号', wiki: W('ヘンリー・モーリス・シェファー') }],
    wiki: { label: 'NANDゲート', url: W('NANDゲート') },
  },
  sr_latch: {
    era: 'logic', sortYear: 1918,
    wall: '電気信号は電源を切ったり入力を離したりすると一瞬で消え、「1つ前の結果」を覚えておけなかった。',
    modern: 'CPUの高速レジスタやキャッシュ（SRAM）の最下層は、いまも双安定ラッチの応用で構成されている。',
    people: [{ name: 'エクルズ & ジョーダン', role: '双安定回路を発明', wiki: W('フリップフロップ') }],
    wiki: { label: 'フリップフロップ', url: W('フリップフロップ') },
  },
  and_gate: {
    era: 'logic', sortYear: 1937,
    wall: '電話交換機の膨大なリレー配線は職人の勘と経験で設計されており、数式による検証ができなかった。',
    modern: 'あらゆる論理回路・デジタル通信・情報理論の出発点となった歴史的論文。',
    people: [{ name: 'クロード・シャノン', role: '情報理論の父', wiki: W('クロード・シャノン') }],
    wiki: { label: 'クロード・シャノン', url: W('クロード・シャノン') },
  },
  full_adder: {
    era: 'logic', sortYear: 1937,
    wall: '1桁ずつの足し算はできても、下位桁からの桁上がり（キャリー）を受け継いで多桁計算する標準部品がなかった。',
    modern: '現代の64ビットCPUの加算器も、全加算器＋キャリールックアヘッド（高速桁上げ）の拡張形。',
    people: [{ name: 'ジョージ・スティビッツ', role: 'リレー加算器を試作', wiki: W('ジョージ・スティビッツ') }],
    wiki: { label: '加算器', url: W('加算器') },
  },
  xor_gate: {
    era: 'birth', sortYear: 1940,
    wall: '2進数加算の「1の位」と「桁違いの検出」、さらに簡潔な暗号化を単一の規則で扱う回路が必要だった。',
    modern: 'RAIDのパリティ復旧、CRC誤り検出、AES暗号・通信スクランブルの中核演算。',
    wiki: { label: '排他的論理和', url: W('排他的論理和') },
  },
  ripple_adder: {
    era: 'birth', sortYear: 1941,
    wall: '機械式リレーや真空管は大きく壊れやすいため、少数種類の部品を横に並べて桁数を伸ばす設計が不可欠だった。',
    modern: '入門FPGA教材から低電力マイコンまで使われる最も素直な加算構造。高速CPUでは桁上げ遅延を並列短縮する。',
    people: [{ name: 'コンラート・ツーゼ', role: 'Z3 計算機を開発', wiki: W('コンラート・ツーゼ') }],
    wiki: { label: 'Z3_(コンピュータ)', url: W('Z3_(コンピュータ)') },
  },
  register_4bit: {
    era: 'birth', sortYear: 1945,
    wall: '主記憶（RAM）は演算速度に対して遅すぎるため、計算途中の値をCPUすぐ隣に置く超高速の作業机が必須だった。',
    modern: '現代CPUの汎用レジスタ（x86-64のRAX等やARM64のX0〜X30）は1クロック未満で読み書きされる。',
    people: [{ name: 'フォン・ノイマン', role: '内蔵プログラム方式', wiki: W('ジョン・フォン・ノイマン') }],
    wiki: { label: 'レジスタ_(コンピュータ)', url: W('レジスタ_(コンピュータ)') },
  },
  alu_twos_comp: {
    era: 'birth', sortYear: 1945,
    wall: '加算回路と減算回路を別々に作ると、高価な真空管やトランジスタの数が倍増してしまった。',
    modern: '世界中のほぼすべてのCPU（Intel / Apple Silicon / ARM / RISC-V）が負数を2の補数で表現する。',
    people: [{ name: 'フォン・ノイマン', role: 'EDVAC報告書', wiki: W('ジョン・フォン・ノイマン') }],
    wiki: { label: '2の補数', url: W('2の補数') },
  },
  program_counter: {
    era: 'birth', sortYear: 1945,
    wall: '計算手順を毎回人間がボタンや配線で指示していては、数千回の繰り返し計算に耐えられなかった。',
    modern: 'すべてのCPUに PC（ARM/RISC-V）または RIP（x86-64）として内蔵されている。',
    wiki: { label: 'プログラムカウンタ', url: W('プログラムカウンタ') },
  },
  ark4_cpu: {
    era: 'birth', sortYear: 1945,
    wall: '演算装置と記憶装置を別々の箱で動かしていたため、処理のたびに人間の手作業が挟まっていた。',
    modern: 'フェッチ→デコード→実行→書戻しの基本サイクルは、現代の超高速マルチコアCPUでも原理は同じ。',
    wiki: { label: 'CPU', url: W('Central_Processing_Unit') },
  },
  von_neumann_complete: {
    era: 'birth', sortYear: 1945,
    wall: '計算内容を変えるたびに物理的な配線（パッチケーブル）を抜き差しする再配線作業に数日かかっていた。',
    modern: 'PC・スマホ・ゲーム機すべてが、メモリ上のプログラムを読み替えるだけでどんな用途にも変身する。',
    people: [{ name: 'フォン・ノイマン', role: 'ノイマン型を提案', wiki: W('ジョン・フォン・ノイマン') }],
    wiki: { label: 'ノイマン型', url: W('ノイマン型') },
  },
  transistor_nand: {
    era: 'birth', sortYear: 1947,
    wall: '真空管は巨大な発熱・消費電力・球切れの塊で、ENIACは1日平均数本が焼き切れていた。',
    modern: '最新スマホSoCには100億個以上のトランジスタが爪ほどのシリコンに集積されている。',
    people: [
      { name: 'バーディーン', role: 'トランジスタ発明', wiki: W('ジョン・バーディーン') },
      { name: 'ブラッテン', role: 'トランジスタ発明', wiki: W('ウォルター・ブラッテン') },
      { name: 'ショックレー', role: 'ベル研究所チーム', wiki: W('ウィリアム・ショックレー') },
    ],
    wiki: { label: 'トランジスタ', url: W('トランジスタ') },
  },
  machine_code_asm: {
    era: 'birth', sortYear: 1949,
    wall: '0と1の機械語を紙に書いて暗記・手計算していたため、1ビットの写し間違いだけで原因不明の暴走が起きた。',
    modern: 'OSの起動直後やデバイスドライバ、パフォーマンス最優先箇所では今もアセンブリ言語が使われる。',
    people: [{ name: 'モーリス・ウィルクス', role: 'EDSACで初期命令', wiki: W('モーリス・ウィルクス') }],
    wiki: { label: 'アセンブリ言語', url: W('アセンブリ言語') },
  },
  self_hosting_assembler: {
    era: 'birth', sortYear: 1949,
    wall: '人間が1行ずつ2進数を手打ちして機械語へ翻訳する方法は、プログラムが大きくなるほど破綻した。',
    modern: 'LLVM / GCC / Rust コンパイラはすべて「自分自身をコンパイルする（セルフホスティング）」文化を受け継ぐ。',
    people: [{ name: 'モーリス・ウィルクス', role: 'Initial Orders', wiki: W('EDSAC') }],
    wiki: { label: 'ブートストラッピング_(コンパイラ)', url: W('ブートストラッピング_(コンパイラ)') },
  },
  mux_selector: {
    era: 'birth', sortYear: 1950,
    wall: '回路内のすべての計算機とメモリを個別配線すると、線が網目のように爆発してチップに収まらなかった。',
    modern: 'CPU内のデータパス切替、メモリバンク選択、通信回線の多重化で不可欠な部品。',
    wiki: { label: 'マルチプレクサ', url: W('マルチプレクサ') },
  },
  decoder: {
    era: 'birth', sortYear: 1950,
    wall: '少ないビット数の番号（命令コードやアドレス）から、多数の部品のうち1つだけを誤りなく起こす必要があった。',
    modern: 'CPUの命令デコーダや、DRAMの行・列アドレス選択回路にそのまま内蔵されている。',
    wiki: { label: 'デコーダ_(電子回路)', url: W('デコーダ') },
  },
  d_latch: {
    era: 'birth', sortYear: 1950,
    wall: 'SRラッチは S=1, R=1 の禁止状態があり、不用意な入力変化で記憶が壊れる危険があった。',
    modern: '1つのデータ線 D と書込許可 WE だけで安全に記憶できる構造が、メモリセルの標準になった。',
    wiki: { label: 'フリップフロップ', url: W('フリップフロップ') },
  },
  d_ff_clock: {
    era: 'birth', sortYear: 1950,
    wall: '信号がゲートを通る速度のズレ（グリッチ）で、前の計算が終わらないうちに次の記憶が上書きされてしまった。',
    modern: 'CPUの「3.5GHz」などの動作周波数は、まさにこのクロックが1秒間に刻む同期パルスの回数。',
    wiki: { label: 'クロック同期設計', url: W('クロック_(コンピュータ)') },
  },
  disk_bootloader: {
    era: 'birth', sortYear: 1950,
    wall: '電源を切るたびにRAMのOSが消え、再起動のたびに人間がフロントパネルのスイッチで手動入力していた。',
    modern: 'PCの電源ON直後に動く UEFI / BIOS → ブートローダ（GRUB・macOS Boot）がこの仕組みそのもの。',
    wiki: { label: 'ブートローダ', url: W('ブートローダ') },
  },
  lexer_atoi: {
    era: 'birth', sortYear: 1950,
    wall: 'テキストの数字 "65" は文字コードの並びにすぎず、CPUがそのまま足し算や即値として扱えなかった。',
    modern: 'JSONパーサ、プログラミング言語のコンパイラ、シェル入力処理の最初のステージ（Lexer）はすべて同じ。',
    wiki: { label: '字句解析', url: W('字句解析') },
  },
  stack_machine_rpn: {
    era: 'birth', sortYear: 1954,
    wall: 'カッコや優先順位のある数式を、少ないCPUレジスタだけで直接計算するのは設計が非常に複雑だった。',
    modern: 'Java仮想マシン（JVM）、Pythonバイトコード、WebAssembly（Wasm）がスタックマシン方式を採用。',
    wiki: { label: '逆ポーランド記法', url: W('逆ポーランド記法') },
  },
  timer_irq_privilege: {
    era: 'birth', sortYear: 1956,
    wall: '1つのバグあるアプリが無限ループすると、コンピュータ全体が固まって再起動するしかなかった。',
    modern: 'macOS / Windows / Linux のマルチタスクと Ring 0 / Ring 3 保護はすべてこのハードウェア機構が守る。',
    wiki: { label: '割り込み_(コンピュータ)', url: W('割り込み_(コンピュータ)') },
  },
  hardware_stack_call: {
    era: 'birth', sortYear: 1957,
    wall: '関数の中から別の関数を呼ぶ（ネストや再帰）と、1つしかない戻り番地レジスタが上書きされて戻れなくなった。',
    modern: '現代のすべてのプログラムで、ローカル変数と関数呼び出しの履歴はコールスタックに積まれている。',
    wiki: { label: 'コールスタック', url: W('コールスタック') },
  },
  mosfet_physics: {
    era: 'birth', sortYear: 1959,
    wall: '初期のバイポーラトランジスタは微細化と省電力に限界があり、数百万個を1チップに載せられなかった。',
    modern: '現代のスマホ・PC・データセンターの半導体はほぼすべて MOSFET の超微細進化版（FinFET / GAAFET）。',
    people: [
      { name: 'モハメド・アタラ', role: 'MOSFET共同発明', wiki: W('モハメド・アタラ') },
      { name: 'ダウォン・カーン', role: 'MOSFET共同発明', wiki: W('ダウォン・カーン') },
    ],
    wiki: { label: 'MOSFET', url: W('MOSFET') },
  },
  encoder_rom: {
    era: 'os_arch', sortYear: 1960,
    wall: '電源を切っても消えない固定プログラムを、宇宙船や組み込み機器へ確実に焼き込む必要があった。',
    modern: 'CPUのブートROM、ファームウェア格納、キーボードのマトリクスエンコーダに活用されている。',
    wiki: { label: 'Read_Only_Memory', url: W('Read_Only_Memory') },
  },
  calling_convention_stack: {
    era: 'os_arch', sortYear: 1960,
    wall: '別々の人が書いた関数同士が、レジスタや引数の渡し方を取り決めないと上書きし合って壊れてしまった。',
    modern: 'System V AMD64 ABI や ARM64 AAPCS のおかげで、C / Rust / Python の部品同士が連携できる。',
    wiki: { label: '呼び出し規約', url: W('呼び出し規約') },
  },
  memory_allocator_heap: {
    era: 'os_arch', sortYear: 1960,
    wall: '起動時に必要なメモリ量が分からないアプリに、固定番地を決め打ちで割り当てると不足や衝突が起きた。',
    modern: 'OSの仮想メモリ管理（mmap / sbrk）とカーネルのページアロケータが同じ考え方で動いている。',
    wiki: { label: '動的メモリ確保', url: W('動的メモリ確保') },
  },
  preemptive_microkernel: {
    era: 'os_arch', sortYear: 1961,
    wall: '1つのアプリの暴走や異常終了でOSカーネル全体が道連れに停止する危険が常にあった。',
    modern: 'Linux / macOS / Windows のスケジューラや、航空宇宙・組込系マイクロカーネルの基礎。',
    people: [{ name: 'アンドリュー・タネンバウム', role: 'MINIXを設計', wiki: W('アンドリュー・タネンバウム') }],
    wiki: { label: 'マイクロカーネル', url: W('マイクロカーネル') },
  },
  mmu_os_ready_hw: {
    era: 'os_arch', sortYear: 1962,
    wall: '他のプログラムのメモリを勝手に書き換えるバグや攻撃を、ソフトウェアの約束事だけでは防げなかった。',
    modern: 'ブラウザのタブ分離やコンテナ（Docker）の安全性も、MMUによる物理的な空間隔離が支えている。',
    wiki: { label: 'メモリ管理ユニット', url: W('メモリ管理ユニット') },
  },
  ascii_encoding: {
    era: 'os_arch', sortYear: 1963,
    wall: 'メーカーごとに文字コードがバラバラで、別のコンピュータへ文章を送ると文字化けして読めなかった。',
    modern: '現在のWebの標準 UTF-8 でも、最初の128文字（英数字・記号）は ASCII と完全互換のまま。',
    wiki: { label: 'ASCII', url: W('ASCII') },
  },
  bus_ribbon: {
    era: 'os_arch', sortYear: 1964,
    wall: '機種ごとに1文字のビット幅が6bit/7bit/9bitとバラバラで、ソフトの流用が困難だった。',
    modern: '「1バイト＝8ビット」が世界標準となり、現在のファイルサイズ（KB/MB/GB）の単位になった。',
    wiki: { label: 'IBM_System/360', url: W('IBM_System/360') },
  },
  unix_wait_io: {
    era: 'os_arch', sortYear: 1965,
    wall: 'キーボード待ちの間もCPUが空回り（ビジーループ）し続け、他の処理に時間を譲れなかった。',
    modern: 'OSのブロッキングI/Oや epoll / async-await の原点は「待機中はCPUを他へ譲る」思想。',
    wiki: { label: 'Multics', url: W('Multics') },
  },
  sram_memory: {
    era: 'os_arch', sortYear: 1969,
    wall: '磁気コアメモリは職人による手編みで高価かつ大型だったが、高速で集積できる半導体メモリが求められた。',
    modern: '現代CPU内部の L1 / L2 / L3 キャッシュは、すべて超高速な SRAM で作られている。',
    wiki: { label: 'Static_Random_Access_Memory', url: W('Static_Random_Access_Memory') },
  },
  byte_alu_flags: {
    era: 'os_arch', sortYear: 1970,
    wall: '計算結果がゼロか・桁溢れしたか・負数かを毎回読み直して判定するのは遅く複雑だった。',
    modern: 'x86 の EFLAGS や ARM の NZCV フラグレジスタが、すべての比較・分岐命令を支えている。',
    wiki: { label: 'ステータスレジスタ', url: W('ステータスレジスタ') },
  },
  regfile_load_store: {
    era: 'os_arch', sortYear: 1970,
    wall: 'メモリに直接演算命令をかける設計は回路が肥大化し、パイプライン高速化が難しかった。',
    modern: 'ARM（Apple Silicon / スマホ）や RISC-V の基本設計である Load/Store アーキテクチャそのもの。',
    wiki: { label: 'RISC', url: W('RISC') },
  },
  mmio_peripherals: {
    era: 'os_arch', sortYear: 1970,
    wall: '画面・キーボード・ディスクごとに専用のCPU命令を増やすと、命令セットが際限なく複雑化した。',
    modern: 'GPU・SSDコントローラ・各種センサーも、ほとんどがメモリマップドI/O空間を通して制御される。',
    wiki: { label: 'PDP-11', url: W('PDP-11') },
  },
  font_rom_vram_crt: {
    era: 'os_arch', sortYear: 1970,
    wall: 'CPUが送る数値（65など）だけでは画面に文字の形を描けず、表示用の専用メモリと字形表が必要だった。',
    modern: 'VT100端末からファミコンのPPU、現代のGPUフレームバッファとフォントレンダリングへ直結している。',
    wiki: { label: 'VT100', url: W('VT100') },
  },
  user_heap_malloc_strdup: {
    era: 'os_arch', sortYear: 1970,
    wall: '関数のローカル変数は return した瞬間に消えるため、長生きする文字列やデータを置く領域が必要だった。',
    modern: 'Cの malloc/free や、Python / JavaScript / Go の自動ガベージコレクション（ヒープ）の基礎。',
    wiki: { label: 'malloc', url: W('Malloc') },
  },
  data_bus: {
    era: 'os_arch', sortYear: 1971,
    wall: 'ピン数を際限なく増やすことはできず、複数の部品で信号線を共有する「共通道路（バス）」が必要だった。',
    modern: 'PCIe・DDRメモリバス・USB・AMBAなど、現代の基板内通信はすべてバス規格の進化形。',
    wiki: { label: 'バス_(コンピュータ)', url: W('バス_(コンピュータ)') },
  },
  syscall_abi_dispatch: {
    era: 'os_arch', sortYear: 1971,
    wall: '一般アプリにハードウェア直操作を許すと危険だが、一切できなければ文字も出せず何もできない。',
    modern: 'Linux の約400個以上のシステムコール（read / write / open / exit 等）と同じ窓口構造。',
    wiki: { label: 'システムコール', url: W('システムコール') },
  },
  unix_bank_fork: {
    era: 'os_arch', sortYear: 1971,
    wall: '新しいコマンドを動かすたびに安全で独立したメモリ空間をどう用意するかが大きな課題だった。',
    modern: 'macOS や Linux のターミナルでコマンドを1発打つたびに、内部で fork 系の仕組みが動いている。',
    people: [{ name: 'ケン・トンプソン', role: 'UNIX共同設計者', wiki: W('ケン・トンプソン') }],
    wiki: { label: 'Fork_(システムコール)', url: W('Fork_(システムコール)') },
  },
  unix_exec_wait: {
    era: 'os_arch', sortYear: 1971,
    wall: 'プロセス生成と別プログラム起動を1つの巨大命令にすると、リダイレクトやパイプを自在に差し込めなかった。',
    modern: 'fork / exec / wait の3分離のおかげで、シェルのパイプ（`|`）やリダイレクト（`>`）が極めて簡潔に実現できた。',
    wiki: { label: 'Exec_(UNIX)', url: W('Exec') },
  },
  unix_inode_fs: {
    era: 'os_arch', sortYear: 1971,
    wall: 'ディスク番地を人間が暗記して扱う方式では、ファイルが増えるだけで上書き事故が多発した。',
    modern: 'Linux の ext4 や macOS の APFS も、ディレクトリ・メタデータ（inode）・データブロックの分離を継承。',
    people: [
      { name: 'ケン・トンプソン', role: 'UNIX FS 設計', wiki: W('ケン・トンプソン') },
      { name: 'デニス・リッチー', role: 'UNIX 共同設計', wiki: W('デニス・リッチー') },
    ],
    wiki: { label: 'inode', url: W('Iノード') },
  },
  unix_fd_persistence: {
    era: 'os_arch', sortYear: 1971,
    wall: '揮発性メモリは電源を切ると消えるうえ、アプリが毎回ファイル名と位置を渡すのは煩雑だった。',
    modern: 'POSIXの標準入力(0)・標準出力(1)・標準エラー(2)やソケット通信まで、同じ FD 番号で統一されている。',
    wiki: { label: 'ファイル記述子', url: W('ファイル記述子') },
  },
  unix_arksh_philosophy: {
    era: 'os_arch', sortYear: 1971,
    wall: 'コマンド解釈をOSカーネルの中に閉じ込めると、ユーザーが使いやすい対話画面へ自由に差し替えられなかった。',
    modern: 'bash / zsh / fish など、好みのシェルを誰でも選べるオープンな設計の原点。',
    wiki: { label: 'UNIX哲学', url: W('UNIX哲学') },
  },
  mini_c_compiler: {
    era: 'os_arch', sortYear: 1972,
    wall: 'アセンブリはCPUごとに書き直す必要があり、人間が番地やレジスタ配置を管理する負担が大きすぎた。',
    modern: 'OSカーネル・データベース・ブラウザエンジン・組込機器の中核は半世紀後も C / C++ が主力。',
    people: [{ name: 'デニス・リッチー', role: 'C言語を開発', wiki: W('デニス・リッチー') }],
    wiki: { label: 'C言語', url: W('C言語') },
  },
  unix_v4_c_rewrite: {
    era: 'os_arch', sortYear: 1973,
    wall: 'OS本体をアセンブリで書き続ける限り、新しいハードウェアへ移植できず進化が止まってしまった。',
    modern: 'Linux・macOS・Windows・Android・iOS のすべてが「高級言語で書かれた移植可能なOS」の系譜にある。',
    people: [
      { name: 'デニス・リッチー', role: 'UNIXをCで再実装', wiki: W('デニス・リッチー') },
      { name: 'ケン・トンプソン', role: 'UNIX共同開発', wiki: W('ケン・トンプソン') },
    ],
    wiki: { label: 'UNIX', url: W('UNIX') },
  },
  von_neumann_bus: {
    era: 'os_arch', sortYear: 1974,
    wall: '命令用メモリとデータ用メモリを物理的に分けると、外部から届いたコードをプログラムとして実行できなかった。',
    modern: 'アプリをダウンロードして実行できるスマホやPCの「プログラム＝データ」の性質は統一メモリのおかげ。',
    wiki: { label: 'ノイマン型', url: W('ノイマン型') },
  },
  ark8_horizon: {
    era: 'modern', sortYear: 2094,
    wall: '4ビット固定ROMの計算機では、通信・ファイル処理・OS開発に不可欠な記憶容量と汎用命令が不足していた。',
    modern: '本編第3章の集大成──自作 MOSFET 上で動く 8bit データ × 16bit 命令の汎用計算機。',
    wiki: { label: '8ビット', url: W('8ビット') },
  },
};
