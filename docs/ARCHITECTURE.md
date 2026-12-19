# ARCHITECTURE

`SILICON GENESIS` はビルドツールを使わず、ES Modules でそのまま動作する Vanilla JS アプリケーションです。本書では構成・データフロー・永続化・キャッシュ運用をまとめます。

## 1. モジュール責務と依存関係

```mermaid
flowchart TD
  Main["src/main.js (SiliconGenesisApp)"]
  Lab["src/lab/freeLabMethods.js"]
  UI["src/ui/* (盤面 / IDE / モーダル / 図鑑 / 図解 / セマンティックズーム)"]
  Audio["src/audio/sound.js"]
  State["src/state/storage.js"]
  Engine["src/engine/* (回路 / シミュレータ / 評価 / ランナー / 設計図)"]
  Data["src/data/* (ステージ / 用語 / CS史 / 物語 / プリセット)"]

  Main --> Lab
  Main --> UI
  Main --> Audio
  Main --> State
  Main --> Engine
  Main --> Data
  Lab --> Engine
  Lab --> State
  Lab --> Data
  UI --> Engine
  UI --> Data
  UI --> State
  UI --> Audio
  State --> Data
  Engine --> Data
```

| ディレクトリ / ファイル | 主な責務 |
| --- | --- |
| `src/main.js` | `SiliconGenesisApp`。DOM配線・ステージ読込・編集操作（Undo/Redo・配線）・テスト実行・クリア演出 |
| `src/lab/freeLabMethods.js` | 自由実験室（回路 / `ARK-4` / `ARK-8` / OS・UNIX の4モード）と `arksh` 実機連携。`Object.assign(SiliconGenesisApp.prototype, freeLabMethods)` で統合 |
| `src/engine/circuit.js` | 回路データモデル、`PRIMITIVE_CHIPS`、`CHIP_BUS_PORTS`、バス変換・配線編集・メトリクス計算 |
| `src/engine/simulator.js` | `compileCircuit()`。再帰フラット化・CSR波動伝播・発振検知 |
| `src/engine/evaluator.js` | `evaluateStage()`。使用可能部品チェック、`combinational` / `sequential` 検証 |
| `src/engine/blueprints.js` | 標準回路（`STANDARD_BLUEPRINTS`）、スターター盤面（`STARTER_BOARDS`）、`provisionStandardChips()` |
| `src/engine/pinGuide.js` | ヒント連動ピンナビゲーション（`hasPinGuide` / `computePinGuideStep`） |
| `src/engine/romRunner.js` / `romRunner8.js` / `osHwRunner.js` | `ARK-4` / `ARK-8` / `ARK8_OS_HW` の実機シミュレーション実行・評価 |
| `src/engine/siliconExport.js` | 実ネットリストの Verilog HDL 出力（`exportSiliconBlueprint()`） |
| `src/data/*` | 宣言的データ（`stages.js` が全7章を結合し、`SUB_STAGES` を別エクスポート） |
| `src/ui/modals.js` / `codexModalMethods.js` | 仕様・ヒント・診断・勝利認定証・マップ・設定・実験室モーダル。図鑑 `openCodex()` は `codexModalMethods.js` へ分離 |
| `src/ui/storyDiagram.js` / `storyDiagramGoalSpecs.js` | 動く解説キャンバス（`StoryDiagramPlayer` / `StoryDiagramGroup`）と目標図解データ `GOAL_SPECS` |
| `src/ui/semanticZoom.js` | 実回路 `customChips` の入れ子を1:1光学ポータルで連続拡大するビューア（ピンチ／ホイール／タップ潜入対応） |
| `src/ui/workbenchCanvas.js` / `physicsLab.js` / `assemblyIde.js` / `ark8Ide.js` / `ark8OsIde.js` | ステージ種別ごとの操作UI |
| `src/audio/sound.js` | Web Audio 効果音・BGM制御 |
| `src/state/storage.js` | `localStorage` の読み書き、章・ステージ解放判定、実験室スロット操作 |

## 2. 回路データモデルと評価の流れ

```text
[プレイヤーの編集]
  createEmptyCircuit(inputs, outputs, { busMode })
  connectWire(circuit, from, to) / removeNode / removeWire
        │
        ▼
[使用可能部品チェック + コンパイル]
  evaluateStage(stage, circuit, customChips)
    ├─ allowedPrimitives / allowedCustomChips で未解放部品を拒否
    └─ compileCircuit(circuit, customChips)
         ├─ customChips.NAND.circuit があれば SW(MOSFET) + PULL まで再帰フラット化
         ├─ 最大ネスト深度 MAX_NESTING_DEPTH = 28
         └─ CSR二重バッファ波動伝播 + 奇数段ループ発振検知
        │
        ▼
[テスト評価]
  ├─ mode: 'combinational'  各テストケースを独立評価
  └─ mode: 'sequential'     sim.reset() 後に initSteps → tests[] で内部状態を維持
```

- **基本素子（`PRIMITIVE_CHIPS`）**: `NAND`（1N / 2 SW / 1 PULL）、`CONST_0`、`CONST_1`、`SW`（物理MOSFET）、`PULL`（プルアップ抵抗＋排水TR）、およびバスアダプタ（`SPLIT4` / `JOIN4` / `SPLIT8` / `JOIN8`）。
- **バス表現**: `ADDR[7:0]` のようにピン名末尾の `[hi:lo]` でビット幅を宣言し、`parsePinSpec` / `getPinWidth` / `packBusVector` / `unpackBusVector` で変換します。
- **カスタムチップ**: ステージクリア時に `save.customChips[chipId]` へ実回路（`circuit`）ごと保存され、上位ステージから再利用・`semanticZoom.js` で再帰表示されます。
- **プログラム系ステージ（第2〜7章）**: `romRunner.js` / `romRunner8.js` / `osHwRunner.js` がプレイヤーのコンパイル済みハードウェア上で命令を実行・検証します。

## 3. セーブデータと互換性方針

- **保存先**: `localStorage` キー `silicon_genesis_save_v2`（`STORAGE_KEY` / `version: 2`）
- **生成・読込**: `createDefaultSave()` / `loadSaveData()` / `persistSaveData()` / `resetSaveData()`（`src/state/storage.js`）
- **主要フィールド**:
  - `currentStageId`: 現在のステージID（未解放なら `loadSaveData()` 内で解放済みのステージへ補正）
  - `clearedStages`: クリア済みステージIDの配列（本編・任意サブミッション共通）
  - `customChips`: 自作／支給チップ定義のマップ（`circuit` を保持）
  - `drafts` / `physicsDrafts`: ステージごとの作業途中データ
  - `bestNandCounts`: ステージごとの最小NAND記録
  - `unlockedCodex` / `discoveredTerms`: 解放済みCS歴史アーカイブ・会話内用語ID
  - `seenPrologue` / `chapter2Unlocked`〜`chapter7Unlocked` / `seenIntroStages` / `seenTheaterStages`: 進行・演出フラグ
  - `soundEnabled` / `soundVolume` / `bgmEnabled` / `bgmVolume` / `droneEnabled` / `sceneCollapsed`: ユーザー設定
  - `labSlots` / `labState`: 自由実験室の保存スロットとアクティブモード・端子構成・`arkshFs`
- **互換性方針**:
  - `version < 2` の旧セーブは `loadSaveData()` で破棄し、`createDefaultSave()` にフォールバックします。
  - 新しい設定・配列を追加する際は `loadSaveData()` で `defaults` とマージし、既存ユーザーのセーブを壊さないようにします。
  - 本編クリア数と任意サブミッション（`SUB_STAGES`）クリア数は `countClearedMainStages()` / `countClearedSubStages()` で分離集計します。
  - ステージ解放判定（`isStageUnlocked()`）は、本編は前ステージクリア、任意サブミッションは `unlockAfterStageId` クリアを条件にします。

## 4. キャッシュバスター（`?v=N`）と Service Worker 運用

- **Service Worker（`sw.js`）**:
  - キャッシュ名: `CACHE_NAME = 'silicon-genesis-v63'`（現在は `v63`）
  - プリキャッシュ対象: `ASSETS` 配列に列挙されたHTML・CSS・JS・画像
  - 配信戦略:
    - `/assets/` 配下: **cache-first**（画像高速読込）
    - コード・HTML: **network-first（`cache: 'reload'`）**、オフライン時のみキャッシュへフォールバック（GitHub Pages のHTTPキャッシュを回避）
- **`?v=N` 運用**:
  - ES Modules をバンドラーなしで配信しているため、更新時は `npm run bump -- <番号>` で `index.html`・`sw.js`・`src/`・`tests/` 内の `silicon-genesis-vN` と `?v=N` を一括更新します。
  - 更新漏れ確認は `npm run check:version` で行えます。
  - 新しい `.js` ファイルを追加した場合は、`sw.js` の `ASSETS` にも追加してください。
