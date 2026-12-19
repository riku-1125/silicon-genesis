# ADDING_A_STAGE

新しいステージ（本編・任意サブミッション）を追加するための最小手順です。

## 1. 追加先ファイルを選ぶ

| ステージ種別 | 定義ファイル | エクスポート |
| --- | --- | --- |
| 第1〜2章（本編） | `src/data/stages.js` | `STAGES` |
| 第3章（本編・バス/8bit） | `src/data/chapter3Stages.js` | `CHAPTER3_STAGES` → `STAGES` に結合 |
| 第4章（本編・OS対応HW） | `src/data/chapter4Stages.js` | `CHAPTER4_STAGES` → `STAGES` に結合 |
| 第5章（本編・カーネル） | `src/data/chapter5Stages.js` | `CHAPTER5_STAGES` → `STAGES` に結合 |
| 第6章（本編・UNIX） | `src/data/chapter6Stages.js` | `CHAPTER6_STAGES` → `STAGES` に結合 |
| 第7章（本編・アセンブラ/ミニC） | `src/data/chapter7Stages.js` | `CHAPTER7_STAGES` → `STAGES` に結合 |
| 任意サブミッション | `src/data/subStages.js` | `SUB_STAGES`（`STAGES` とは分離） |

> 新しい章ファイルを追加した場合は、`src/data/stages.js` で import して `STAGES`（または別エクスポート）へ結合し、`sw.js` の `ASSETS` にも追記します。

## 2. ステージ定義の主要フィールド

### 共通フィールド

| フィールド | 説明 |
| --- | --- |
| `id` | 一意のID（例: `'stage_44'`, `'sub_key_ascii'`）。セーブの `clearedStages` に保存されるため既存IDは変更しない |
| `number` | 並び・表示用の数値 |
| `act` | 所属する `ACTS` の `id`（`src/data/stages.js` の `ACTS` 定義） |
| `chapter` | 所属する章番号（`1`〜`7`） |
| `code` | マップ・ヘッダ表示用コード（例: `'44'`, `'EX-1'`） |
| `title` / `revealedTitle` | クリア前タイトル / クリア後の正体タイトル |
| `scene` / `storyBgm` | 背景シーンキー（`src/data/characters.js`）/ 再生BGMキー |
| `widget` | 右上モニタなどのウィジェット識別子 |
| `mode` | `'combinational'` / `'sequential'` / `'physics'` |
| `inputs` / `outputs` | 入力・出力ピン名配列。バスは `'ADDR[7:0]'` のように `[hi:lo]` 形式で指定 |
| `pinHelp` | `{ inputs: [...], outputs: [...] }` のピン解説（任意） |
| `allowedPrimitives` | 使用を許可する基本素子（例: `['NAND', 'CONST_0', 'CONST_1']`） |
| `allowedCustomChips` | 使用を許可するカスタムチップID配列（`null` で全解放チップ許可） |
| `plainGoal` / `beginnerNote` | 目標文・初心者向け補足 |
| `incidentBrief` | `{ where, trouble, condition, shortRule, stakes }` の障害概要 |
| `introDialogue` / `outroDialogue` | 開始時・クリア後の会話配列（`visualCard.anim` で図解を指定可） |
| `hints` | 段階的に開くヒント文字列配列 |
| `tests` | 回路テストケース配列（下記参照） |
| `rewardChip` | クリア時に登録されるチップ定義（`id`, `name`, `shortName`, `titleJa`, `descJa`, `color`, `accent`。プログラム系は `isLabReward: true`） |
| `codexUnlock` | クリア時に解放する `CODEX_ENTRIES` のID配列 |

### 回路ステージ用（任意）

- `busMode: true`: 4/8bitバス束線モードを有効化し、`SPLIT4` / `JOIN4` / `SPLIT8` / `JOIN8` を許可。
- `hasClock: true`: クロックパルスボタンを表示する順序回路ステージ用。
- `initSteps`: `mode: 'sequential'` で `tests` 実行前に静かに流す初期化ステップ配列。
- `tests[]` の主な形式:
  - 1bit組合せ: `{ label, input: [...], expected: [...] }`
  - バス組合せ: `{ label, busInput: [...], busExpected: [...] }`
  - 順序回路（`phases` / `busPhases`）: `{ label, displayInput, phases: [...], expected: [...] }` または `busDisplayInput` / `busPhases` / `busExpected`

### プログラムステージ用（`kind`）

- `kind: 'assembly_program'`（`ARK-4`）/ `'ark8_program'`（`ARK-8`）/ `'ark8_os_program'`（`ARK8_OS_HW`）
- `asmProgramSpec`: 目標出力（`targetCrt`, `altCrt`）、初期RAM・ディスク（`initialRam`, `diskFs`）、編集スロット（`rows`）、固定カーネル命令（`kernelLib`）などを定義。評価ロジックは `src/engine/osHwRunner.js`（または `romRunner.js` / `romRunner8.js`）で分岐します。

### 任意サブミッション用（`src/data/subStages.js`）

- `optional: true`: 本編進行・章クリア数から分離。
- `unlockAfterStageId`: 解放トリガーとなるステージID（例: `'stage_44'`）。
- `unlockHint`: 未解放時にミッションマップへ表示する説明文。

## 3. 周辺ファイルの更新チェックリスト

1. **標準回路・スターター盤面（回路ステージの場合）**: `src/engine/blueprints.js` の `STANDARD_BLUEPRINTS`（必要に応じて `STARTER_BOARDS`）に追加。
2. **図鑑・CS歴史アーカイブ**:
   - `src/data/glossary.js` に用語を追加し、モジュール図鑑に載せる場合は `MODULE_ENCYCLOPEDIA_IDS` にも追記。
   - `src/data/codex.js` の `CODEX_ENTRIES` に記事を追加（`codexUnlock` とIDを一致させる）。
3. **動く図解**: `visualCard.anim` や図鑑の `anim` を新設した場合は `src/ui/storyDiagram.js` の `switch`（または `src/ui/storyDiagramGoalSpecs.js` の `GOAL_SPECS`）に追加。
4. **テスト追加**: `tests/engine.test.mjs` に、標準回路の `evaluateStage()`（または `evaluateArk8OsStage()`）合格確認、解放条件、図鑑・図解の存在確認を追加。
   - 本編 `STAGES` に追加した場合は、同テスト内の `STAGES.length` や `MODULE_ENCYCLOPEDIA_IDS.length` の件数アサーションも確認・更新する。
5. **Service Worker / バージョン更新**:
   - 新規 `.js` ファイルを作った場合は `sw.js` の `ASSETS` に追加。
   - `npm run bump -- <番号>` でキャッシュ番号を更新。

## 4. 完了前確認

```bash
npm run check:version
npm test
```

すべて通過することを確認したうえで、`npm run dev`（`http://127.0.0.1:4173`）から実画面（PC / スマホ幅）で解放表示・盤面・ヒント・テスト実行・クリア演出を確認してください。
