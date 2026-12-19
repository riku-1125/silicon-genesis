# SILICON GENESIS（シリコン・ジェネシス）

砂（MOSFETトランジスタ）とプルアップ抵抗から出発し、`NAND` ゲート → 論理ゲート・加算器・記憶回路 → 4bit / 8bit CPU → OS対応PCハードウェア → OSカーネル → UNIX環境（`arksh`）→ セルフホスト・アセンブラ＆ミニCコンパイラ（`cc` → `ls`）までを、ボトムアップで組み立てていく論理回路パズルゲームです。

- **公開URL（GitHub Pages）**: https://riku-1125.github.io/silicon-genesis/
- **対応環境**: PC / スマートフォンブラウザ（PWA対応・タッチ操作／ピンチズーム対応）

## 章構成

本編 **全7章（79ステージ / `ACT 0`〜`ACT XVII`）** ＋ 任意サブミッション **3本（`EX-1`〜`EX-3`）** ＋ **自由実験室（4モード）** で構成されています。

| 章 | ACT | ステージ | 内容 |
| --- | --- | --- | --- |
| 第1章 | ACT 0〜V | `00-A`〜`17` | 物理（MOSFET・プルアップ抵抗・NAND）→ 論理ゲート → 加算器 → 記憶回路 → 4bit CPU `ARK-4` |
| 第2章 | ACT VI〜VII | `18`〜`26` | 条件分岐・機械語・ノイマン型統合 `ARK4_SYS`・アセンブリ言語 |
| 第3章 | ACT VIII〜IX | `27`〜`42` | バス束線・書換可能SRAM・8bit ALU・汎用計算機 `ARK-8` |
| 第4章 | ACT X〜XI | `43`〜`54` | 統一バス・MMIO・スタック・タイマー割込・MMU・特権リング・`ARK8_OS_HW` |
| 第5章 | ACT XII〜XIII | `55`〜`62` | ブート起動・呼出規約・メモリ管理・SYSCALL・マルチタスク・障害隔離 |
| 第6章 | ACT XIV〜XV | `63`〜`68` | `RAM_BANK`・`fork` / `wait` / `exec`・inode/fd・永続化・対話シェル `arksh` |
| 第7章 | ACT XVI〜XVII | `69`〜`74` | 字句解析（`atoi`）・セルフホスト・アセンブラ・数式スタック・ミニC（`cc`）→ `ls` |
| 任意 | ACT X 枠 | `EX-1`〜`EX-3` | `KEY_ASCII` / `FONT_ROM` / `CRT_CORE`（`stage_44` クリア後解放・本編進行と分離） |

## 技術構成

- **Vanilla JS（ES Modules）**: 外部ビルドツール・バンドラーなし（`package.json` の `"type": "module"`）
- **ホスティング**: GitHub Pages（`.nojekyll` 配置・そのまま静的配信可能）
- **PWA**: `manifest.json` ＋ Service Worker（`sw.js`）
- **テスト**: Node.js 標準の `node:test`（フレームワーク不要）

## コマンド一覧

```bash
# ローカル開発サーバー起動（http://127.0.0.1:4173）
npm run dev

# 自動テスト実行（node --test tests/*.test.mjs）
npm test

# キャッシュバスター（?v=N）と sw.js のバージョンを一括更新
npm run bump -- <新しい番号>

# index.html / sw.js / src/ 内の ?v= 番号が一致しているか検査
npm run check:version
```

> `?v=` と `sw.js` の整合チェックは `tests/` 内の履歴的な正規表現アサーションを除外して検査します。

## ディレクトリ構成

| パス | 役割 |
| --- | --- |
| `index.html` | エントリHTML（タイトル画面・作業台・ドック・モーダル枠） |
| `styles/main.css` | 全体スタイル・レスポンシブ・タッチ操作制御 |
| `manifest.json` / `sw.js` | PWA設定とService Worker（プリキャッシュ＆再検証） |
| `server.mjs` | ローカル確認用静的HTTPサーバー（`PORT` 既定 `4173`） |
| `assets/` | 背景・立ち絵・アイコンSVG |
| `src/main.js` | アプリ全体のオーケストレーション・イベント配線 |
| `src/lab/freeLabMethods.js` | 自由実験室（4モード Free Lab・`arksh` 連携） |
| `src/engine/` | 回路モデル・シミュレータ・評価・各CPUランナー・Verilog出力 |
| `src/data/` | ステージ定義・図鑑・CS歴史・物語・プリセット |
| `src/ui/` | 盤面描画・各種IDE・モーダル・図鑑・動く図解・セマンティックズーム |
| `src/audio/sound.js` | Web Audio 効果音・BGM管理 |
| `src/state/storage.js` | `localStorage` 永続化・解放判定 |
| `scripts/bump-version.mjs` | `?v=` バージョン一括更新・整合チェック |
| `tests/engine.test.mjs` | エンジン・全ステージ・UIフックの自動テスト（29件） |

## 関連ドキュメント

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — モジュール責務・回路モデル・セーブ形式・キャッシュ運用
- [docs/ADDING_A_STAGE.md](docs/ADDING_A_STAGE.md) — ステージ追加手順と定義フィールド解説
