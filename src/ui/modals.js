/**
 * SILICON GENESIS — Industrial CRT Modals
 * Spec/Truth Table, Progressive Hints, Test Debugger, Chip Forging Victory,
 * Campaign Map, CS History Codex, and Custom Chip Internal Schematic Inspector.
 */

import { ACTS, STAGES, SUB_STAGES, SANDBOX_STAGE } from '../data/stages.js?v=62';
import { CODEX_ENTRIES } from '../data/codex.js?v=62';
import {
  ARK4_ISA_TABLE,
  ARK8_ISA_TABLE,
  ARK8_OS_ISA_TABLE,
  getStageSymbolReferences,
  stageUsesIsaTable,
  stageUsesArk8IsaTable,
  stageUsesArk8OsIsaTable,
} from '../data/symbolReference.js?v=62';
import {
  GLOSSARY_TERMS,
  MODULE_ENCYCLOPEDIA_IDS,
  getGlossaryTerm,
  getGlossaryTermForChip,
  getModulesForCodexId,
  isGlossaryTermUnlocked,
  isModuleEncyclopediaUnlocked,
} from '../data/glossary.js?v=62';
import { PRIMITIVE_CHIPS, getChipDef, computeCircuitMetrics, parsePinSpec } from '../engine/circuit.js';
import { hasStarterBoard, getStarterBoardMeta } from '../engine/blueprints.js?v=62';
import { hasPinGuide } from '../engine/pinGuide.js?v=62';
import { exportSiliconBlueprint } from '../engine/siliconExport.js?v=62';
import {
  isStageUnlocked,
  countClearedMainStages,
  countClearedSubStages,
  isChapter1Cleared,
  isChapter2Unlocked,
  isChapter2Cleared,
  isChapter3Unlocked,
  isChapter3Cleared,
  isChapter4Unlocked,
  isChapter4Cleared,
  isChapter5Unlocked,
  isChapter5Cleared,
  isChapter6Unlocked,
  isChapter6Cleared,
  isChapter7Unlocked,
  isChapter7Cleared,
} from '../state/storage.js?v=62';
import { sound } from '../audio/sound.js?v=62';
import { StoryDiagramGroup } from './storyDiagram.js?v=62';
import { SemanticZoomModal, buildSemanticZoomChain } from './semanticZoom.js?v=62';
import { glossaryPopover } from './glossaryPopover.js?v=62';
import { renderMiniSchematicSvg, startMiniSchematicLoop } from './miniSchematic.js?v=62';
import { svgIcon } from './icons.js?v=62';

function resolveSiliconStats(defOrMetrics, circuit = null, customChips = {}) {
  const calc = circuit ? computeCircuitMetrics(circuit, customChips) : null;
  const nandCount = defOrMetrics?.nandCount ?? calc?.nandCount ?? 0;
  const isNandChip = defOrMetrics?.id === 'NAND';
  const swCount =
    defOrMetrics?.swCount ??
    calc?.swCount ??
    (isNandChip ? 2 : nandCount * 2);
  const pullCount =
    defOrMetrics?.pullCount ??
    calc?.pullCount ??
    (isNandChip ? 1 : nandCount);
  return { nandCount, swCount, pullCount };
}

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatBits(bits) {
  if (!bits) return '-';
  return bits.map((b) => (b === null || b === undefined ? '×' : String(b))).join('');
}

function formatBusRow(vals, pinSpecs = []) {
  if (!Array.isArray(vals)) return '-';
  return vals
    .map((v, i) => {
      if (v === null || v === undefined) return '×';
      const spec = pinSpecs[i] ? parsePinSpec(pinSpecs[i]) : null;
      return spec && spec.width > 1 ? `${spec.base}=${v}` : String(v);
    })
    .join(', ');
}

function formatComparedBusActual(actual, expected, pinSpecs = []) {
  if (!Array.isArray(actual)) return '-';
  return actual
    .map((v, i) => {
      const spec = pinSpecs[i] ? parsePinSpec(pinSpecs[i]) : null;
      const lbl = spec && spec.width > 1 ? `${spec.base}=${v ?? '?'}` : String(v ?? '×');
      const exp = expected ? expected[i] : undefined;
      const isDiff = exp !== null && exp !== undefined && v !== exp;
      if (!isDiff) return `<span>${esc(lbl)}</span>`;
      const pinName = pinSpecs[i] || `OUT${i}`;
      return `<span class="bit-diff-badge" title="${esc(pinName)}: 期待=${exp} / 実測=${v ?? '?'}">${esc(lbl)}</span>`;
    })
    .join(', ');
}

function formatComparedActualBits(actual, expected, outputNames = []) {
  if (!actual) return '-';
  return actual
    .map((b, i) => {
      const valStr = b === null || b === undefined ? '×' : String(b);
      const exp = expected ? expected[i] : undefined;
      const isDiff = exp !== null && exp !== undefined && b !== exp;
      if (!isDiff) return `<span>${esc(valStr)}</span>`;
      const pinLbl = outputNames[i] || `OUT${i}`;
      return `<span class="bit-diff-badge" title="${esc(pinLbl)}: 期待=${exp} / 実測=${valStr}">${esc(valStr)}</span>`;
    })
    .join('');
}

function buildPinDiffSummary(actual, expected, outputNames = []) {
  if (!actual || !expected) return '';
  const diffs = [];
  for (let i = 0; i < expected.length; i++) {
    const exp = expected[i];
    if (exp === null || exp === undefined) continue;
    const act = actual[i];
    if (act !== exp) {
      const pinLbl = outputNames[i] || `OUT${i}`;
      diffs.push(`<b>${esc(pinLbl)}</b> (期待<code>${exp}</code>≠実測<code class="bad">${act ?? '?'}</code>)`);
    }
  }
  if (diffs.length === 0) return '';
  return `<div class="diag-pin-diffs">不一致出力: ${diffs.join(' · ')}</div>`;
}

export class ModalManager {
  constructor(backdropEl) {
    this.backdrop = backdropEl;
    this.panel = backdropEl.querySelector('#modal-panel');
    this.titleEl = backdropEl.querySelector('#modal-title');
    this.bodyEl = backdropEl.querySelector('#modal-body');
    this.footerEl = backdropEl.querySelector('#modal-footer');
    this.closeBtn = backdropEl.querySelector('#modal-close');
    this.diagramGroup = new StoryDiagramGroup();
    this.semanticZoom = new SemanticZoomModal();
    this._miniSimHandle = null;

    this.closeBtn.addEventListener('click', () => this.close());
    this.backdrop.addEventListener('click', (e) => {
      if (e.target === this.backdrop) this.close();
    });
  }

  _stopMiniSchematicLoop() {
    if (this._miniSimHandle) {
      this._miniSimHandle.stop();
      this._miniSimHandle = null;
    }
  }

  open({ title, bodyHtml, footerHtml = '' }) {
    this._stopMiniSchematicLoop();
    this.diagramGroup.unmountAll();
    this.titleEl.textContent = title;
    this.bodyEl.innerHTML = bodyHtml;
    this.bodyEl.scrollTop = 0;
    this.footerEl.innerHTML = footerHtml;
    this.backdrop.classList.remove('hidden');
  }

  close() {
    this._stopMiniSchematicLoop();
    this.diagramGroup.unmountAll();
    this.backdrop.classList.add('hidden');
  }

  /**
   * Industrial CRT in-app confirmation modal (replaces jarring native window.confirm()).
   */
  openConfirm({
    title = '確認',
    message = '',
    subMessage = '',
    confirmLabel = '実行する',
    cancelLabel = 'キャンセル',
    danger = false,
    onConfirm = null,
    onCancel = null,
  }) {
    this.open({
      title,
      bodyHtml: `
        <div class="callout ${danger ? 'callout-crimson' : 'callout-amber'}">
          <div style="font-weight:800;font-size:13.5px;line-height:1.55;">${esc(message)}</div>
          ${subMessage ? `<div style="margin-top:6px;font-size:12px;opacity:0.88;line-height:1.5;">${esc(subMessage)}</div>` : ''}
        </div>
      `,
      footerHtml: `
        <button class="btn btn-ghost" id="btn-confirm-cancel">${esc(cancelLabel)}</button>
        <button class="btn ${danger ? 'btn-danger-solid' : 'btn-amber'}" id="btn-confirm-ok">${esc(confirmLabel)}</button>
      `,
    });
    this.footerEl.querySelector('#btn-confirm-cancel')?.addEventListener('click', () => {
      sound.playSwitch(false);
      this.close();
      onCancel?.();
    });
    this.footerEl.querySelector('#btn-confirm-ok')?.addEventListener('click', () => {
      this.close();
      onConfirm?.();
    });
  }

  // ===========================================================================
  // 1. SPEC & TRUTH TABLE MODAL (CLEAN TABBED HARDWARE DATASHEET)
  // ===========================================================================
  openSpec(stage, isCleared) {
    const parsePinItem = (line, dirClass) => {
      const s = String(line || '').trim();
      const colonMatch = s.match(/^([^:：]+)[:：]\s*(.+)$/);
      if (colonMatch) {
        return `
          <div class="spec-pin-item">
            <span class="spec-pin-chip ${dirClass}">${esc(colonMatch[1].trim())}</span>
            <span class="spec-pin-desc">${esc(colonMatch[2].trim())}</span>
          </div>
        `;
      }
      const parenMatch = s.match(/^([^\s（(]+)\s*[（(](.+)[）)]$/);
      if (parenMatch) {
        return `
          <div class="spec-pin-item">
            <span class="spec-pin-chip ${dirClass}">${esc(parenMatch[1].trim())}</span>
            <span class="spec-pin-desc">${esc(parenMatch[2].trim())}</span>
          </div>
        `;
      }
      return `
        <div class="spec-pin-item">
          <span class="spec-pin-chip ${dirClass}">${esc(s)}</span>
        </div>
      `;
    };

    const pinInputsList = stage.pinHelp?.inputs || stage.inputs || [];
    const pinOutputsList = stage.pinHelp?.outputs || stage.outputs || [];
    const pinInputsHtml = pinInputsList.map((line) => parsePinItem(line, 'in')).join('');
    const pinOutputsHtml = pinOutputsList.map((line) => parsePinItem(line, 'out')).join('');

    const rowsHtml = stage.tests
      .map((t, idx) => {
        const isBusRow = Boolean(stage.busMode && (t.busDisplayInput || t.busInput || t.busExpected));
        const inpStr = isBusRow
          ? formatBusRow(t.busDisplayInput || t.busInput, stage.inputs)
          : formatBits(t.displayInput || t.input);
        const expStr = isBusRow
          ? formatBusRow(t.busExpected, stage.outputs)
          : formatBits(t.expected);
        return `
          <tr>
            <td class="mono dim">${idx + 1}</td>
            <td>${esc(t.label)}</td>
            <td class="mono amber">${esc(inpStr)}</td>
            <td class="mono emerald">${esc(expStr)}</td>
          </tr>
        `;
      })
      .join('');

    const asmSpecCard =
      stage.kind === 'assembly_program' && stage.asmProgramSpec
        ? `
      <div class="spec-card spec-card-em">
        <div class="spec-card-head">${svgIcon('target', 'sm')}<span>採点ルール（自作CPU ARK4_SYS 実機検証）</span></div>
        <div class="spec-kv-list">
          <div class="spec-kv-row"><span class="spec-kv-k">開始</span><span class="spec-kv-v"><code>PC=0</code> / <code>ACC=0 (0000)</code> からスタート</span></div>
          <div class="spec-kv-row"><span class="spec-kv-k">手順</span><span class="spec-kv-v">${esc(
            stage.id === 'stage_22'
              ? '0番地で基準内圧 5 をセット（ACC=5）し、加圧(+7)と減圧(-4)を実行（順序不問）'
              : stage.id === 'stage_23'
                ? '0〜2番地の加算で 3×4=12（ACC=12）を作り、3番地で 12 を引いて Z=1 (ACC=0) にする'
                : '0番地で初期値 3 をセットし、1〜2番地ループ（SUB 1 → JNZ 1）で 3→2→1→0 にして3番地へ脱出'
          )}</span></div>
          <div class="spec-kv-row"><span class="spec-kv-k">合格</span><span class="spec-kv-v">${esc(
            stage.id === 'stage_22'
              ? '3命令完了時に ACC=8 (1000)、次PC=3番地'
              : stage.id === 'stage_23'
                ? '4番地の JNZ 0 を不発通過し、ACC=0 のまま次PC=5番地へ到達'
                : 'ループ脱出後に3番地で全開信号 ACC=15 (1111)、次PC=4番地を出力'
          )}</span></div>
        </div>
      </div>
    `
        : stage.kind === 'ark8_program' && stage.asmProgramSpec
          ? `
      <div class="spec-card spec-card-em">
        <div class="spec-card-head">${svgIcon('target', 'sm')}<span>採点ルール（8bit計算機 ARK8_SYS 実機検証）</span></div>
        <div class="spec-kv-list">
          <div class="spec-kv-row"><span class="spec-kv-k">開始</span><span class="spec-kv-v">リセット後 <code>PC=0, R0〜R3=0</code>、初期値を <code>SRAM[0], SRAM[1]</code> に配置</span></div>
          <div class="spec-kv-row"><span class="spec-kv-k">汎用</span><span class="spec-kv-v">${esc(
            stage.id === 'stage_41'
              ? '180 − 115 = 65 に加え、別データ（210 − 90 = 120）でも合格する LOAD → SUB → STOR 手順'
              : '22 × 11 = 242 に加え、別データ（15 × 6 = 90）でも合格する LOAD → JNZループ加算 → STOR 手順'
          )}</span></div>
          <div class="spec-kv-row"><span class="spec-kv-k">合格</span><span class="spec-kv-v">結果を <code>RAM[2]</code> へ保存し、<code>HALT</code> で停止</span></div>
        </div>
      </div>
    `
          : stage.kind === 'ark8_os_program' && stage.asmProgramSpec
            ? `
      <div class="spec-card spec-card-em">
        <div class="spec-card-head">${svgIcon('target', 'sm')}<span>採点ルール（ARK8_OS_HW 実機検証）</span></div>
        <div class="spec-kv-list">
          <div class="spec-kv-row"><span class="spec-kv-k">実機</span><span class="spec-kv-v">${
            stage.asmProgramSpec.bankedRam
              ? '<code>ARK8_OS_HW</code>（12,588 FET）＋ <code>RAM_BANK</code>（2×256B物理バンクRAM）'
              : '<code>ARK8_OS_HW</code>（12,588 FET）＋ <code>MMIO_DEC / TMR_IRQ / MMU_8B</code> ＋ 256B統一RAM'
          }</span></div>
          <div class="spec-kv-row"><span class="spec-kv-k">MMIO</span><span class="spec-kv-v"><code>F0</code> CRT · <code>F1</code> KB · <code>F2</code> DISK · <code>F3</code> TMR · <code>F4/F5</code> MMU · <code>F6</code> SP · <code>F7</code> EPC · <code>F8</code> DPTR · <code>F9</code> CAUSE${
            stage.asmProgramSpec.bankedRam ? ' · <code>FA</code> BANK' : ''
          }</span></div>
          ${
            Array.isArray(stage.asmProgramSpec.kernelLib) && stage.asmProgramSpec.kernelLib.length > 0
              ? `<div class="spec-kv-row"><span class="spec-kv-k">基盤</span><span class="spec-kv-v">前ステージまでのカーネル共通 <code>${stage.asmProgramSpec.kernelLib.length}命令</code> が同時稼働</span></div>`
              : ''
          }
          <div class="spec-kv-row"><span class="spec-kv-k">合格</span><span class="spec-kv-v">${esc(
            stage.id === 'stage_53'
              ? 'CALL/RET と LDR Rd,[Rs] で 0x60〜 の0終端文字列を 0xF0 CRT へ出力（主検証 "ARK5:SOS" ＋ 汎用 "HI,ARK7!"）'
              : stage.id === 'stage_54'
                ? '3大トラップ（0x04 IRQ / 0x08 SYSCALL / 0x0C FAULT）を記述し、主検証 "A5!" ＋ 別データ "OK!" の両方で合格'
                : `${stage.asmProgramSpec.goalTitle || stage.plainGoal}${stage.asmProgramSpec.targetCrt ? `（CRT "${stage.asmProgramSpec.targetCrt}"${stage.asmProgramSpec.altCrt ? ` ＋ 別データ "${stage.asmProgramSpec.altCrt}"` : ''}）` : ''}`
          )}</span></div>
        </div>
      </div>
    `
            : '';

    const physicsStage00Card = `
      <div class="spec-card spec-card-amber">
        <div class="spec-card-head">${svgIcon('cpu', 'sm')}<span>Stage 00-C の3つの部品</span></div>
        <div class="spec-kv-list">
          <div class="spec-kv-row"><span class="spec-kv-k">でんち</span><span class="spec-kv-v">常に <code>1</code> を出す電源。2個のじゃぐちを通る電気のスタート地点</span></div>
          <div class="spec-kv-row"><span class="spec-kv-k">じゃぐち</span><span class="spec-kv-v"><code>ひねり=1</code> のときだけ栓が開き、<code>いり</code> → <code>でぐち</code> へ通電</span></div>
          <div class="spec-kv-row"><span class="spec-kv-k">はいすい</span><span class="spec-kv-v">普段は <code>でぐち=1</code>、<code>ぬけ=1</code> が届いた瞬間だけ地面へ抜けて <code>でぐち=0</code></span></div>
        </div>
      </div>
    `;

    const nandRuleStrip = `
      <div class="spec-card spec-card-amber">
        <div class="spec-card-head">${svgIcon('cpu', 'sm')}<span>NAND の基本ルール（両方1のときだけ0）</span></div>
        <div class="nand-mini-table">
          <span>0 & 0 → <b>1</b></span>
          <span>0 & 1 → <b>1</b></span>
          <span>1 & 0 → <b>1</b></span>
          <span class="zero">1 & 1 → <b>0</b></span>
        </div>
      </div>
    `;

    const storyDetailsHtml = stage.incidentBrief
      ? `
        <details class="spec-story-details">
          <summary>トラブル背景・ストーリー条件を見る</summary>
          <div class="spec-story-body">
            <div class="inc-row"><span class="inc-lbl bad">異常</span><span>${esc(stage.incidentBrief.trouble)}</span></div>
            <div class="inc-row"><span class="inc-lbl ok">条件</span><span class="inc-cond">${esc(stage.incidentBrief.condition)}</span></div>
            ${stage.incidentBrief.stakes ? `<div class="inc-row"><span class="inc-lbl goal">目的</span><span>${esc(stage.incidentBrief.stakes)}</span></div>` : ''}
          </div>
        </details>
      `
      : '';

    const showArk8OsIsa = stageUsesArk8OsIsaTable(stage);
    const showArk8Isa = !showArk8OsIsa && stageUsesArk8IsaTable(stage);
    const showIsa = !showArk8OsIsa && !showArk8Isa && stageUsesIsaTable(stage);
    const activeIsaRows = showArk8OsIsa
      ? ARK8_OS_ISA_TABLE
      : showArk8Isa
        ? ARK8_ISA_TABLE
        : showIsa
          ? ARK4_ISA_TABLE
          : null;
    const isaTitle = showArk8OsIsa
      ? 'ARK-8 OS対応 16ビット命令一覧（全16命令）'
      : showArk8Isa
        ? 'ARK-8 16ビット命令一覧（8命令・Load/Store）'
        : 'ARK-4 命令一覧（ニモニック・意味）';

    const isaTabHtml = activeIsaRows
      ? `
        <div class="spec-ref-card isa" style="margin:0;">
          <div class="spec-ref-title">${esc(isaTitle)}</div>
          <div class="spec-ref-sub">命令の意味は仕様です（並べ方・配線が課題です）</div>
          <div class="spec-isa-list">
            ${activeIsaRows
              .map(
                (row) => `
                  <div class="spec-isa-card">
                    <div class="spec-isa-top">
                      <span class="spec-isa-mn">${esc(row.mnemonic)}</span>
                      <span class="spec-isa-en">${esc(row.en)}</span>
                      <span class="spec-isa-bits">${esc(row.bits)}</span>
                    </div>
                    <div class="spec-isa-eff">${esc(row.effect)}</div>
                  </div>
                `
              )
              .join('')}
          </div>
        </div>
      `
      : '';

    const isaKeys = new Set(
      showArk8OsIsa
        ? [
            'LDI', 'ADD', 'SUB', 'JNZ', 'LOAD', 'STOR', 'ADDI', 'HALT',
            'POP', 'RET', 'PUSH', 'CALL', 'LDR', 'STR', 'SYSCALL', 'IRET',
          ]
        : showArk8Isa
          ? ['LDI', 'ADD', 'SUB', 'JNZ', 'LOAD', 'STOR', 'ADDI', 'HALT']
          : ['LDI', 'ADD', 'SUB', 'JNZ']
    );
    const symRefs = getStageSymbolReferences(stage).filter(
      (item) => !((showIsa || showArk8Isa || showArk8OsIsa) && isaKeys.has(item.key))
    );
    const physicsPartsList = stage.mode === 'physics' && Array.isArray(stage.physicsParts) ? stage.physicsParts : [];
    const totalRefCount = symRefs.length + physicsPartsList.length;

    const refsTabHtml =
      totalRefCount > 0
        ? `
          ${
            physicsPartsList.length > 0
              ? `
                <div class="spec-card spec-card-amber" style="margin-bottom:10px;">
                  <div class="spec-card-head">${svgIcon('cpu', 'sm')}<span>${stage.kind === 'assembly_program' ? '使うアセンブリ命令カード（ROM）' : '使う材料・物理部品'}</span></div>
                  <div class="spec-kv-list">
                    ${physicsPartsList
                      .map(
                        (p) => `
                          <div class="spec-kv-row">
                            <span class="spec-kv-k">${esc(p.name)}</span>
                            <span class="spec-kv-v">${esc(p.rule)} <span class="dim">（${esc(p.meta)}）</span></span>
                          </div>
                        `
                      )
                      .join('')}
                  </div>
                </div>
              `
              : ''
          }
          ${
            symRefs.length > 0
              ? `
                <div class="spec-ref-card" style="margin:0;">
                  <div class="spec-ref-title">このステージの略語・記号リファレンス</div>
                  <div class="spec-ref-list">
                    ${symRefs
                      .map(
                        (item) => `
                          <div class="spec-ref-row">
                            <span class="spec-ref-sym">${esc(item.key)}</span>
                            <div class="spec-ref-body">
                              <div class="spec-ref-en">${esc(item.en)}</div>
                              <div class="spec-ref-ja">${esc(item.ja)}</div>
                            </div>
                          </div>
                        `
                      )
                      .join('')}
                  </div>
                </div>
              `
              : ''
          }
        `
        : '';

    const specTabs = [{ id: 'overview', label: '要点・テスト', icon: 'fileText' }];
    if (activeIsaRows) specTabs.push({ id: 'isa', label: '命令表', count: activeIsaRows.length, icon: 'code' });
    if (totalRefCount > 0) specTabs.push({ id: 'refs', label: '記号・部品', count: totalRefCount, icon: 'bookOpen' });

    const tabsBarHtml =
      specTabs.length > 1
        ? `
          <div class="cdx-seg spec-seg" role="tablist" aria-label="仕様カテゴリ" style="grid-template-columns:repeat(${specTabs.length}, 1fr);">
            ${specTabs
              .map(
                (t, idx) => `
                  <button type="button" class="cdx-seg-btn ${idx === 0 ? 'active' : ''}" data-spec-tab="${t.id}" role="tab" aria-selected="${idx === 0 ? 'true' : 'false'}">
                    ${svgIcon(t.icon, 'xs')}
                    <span>${esc(t.label)}</span>
                    ${t.count ? `<span class="cdx-seg-cnt">${t.count}</span>` : ''}
                  </button>
                `
              )
              .join('')}
          </div>
        `
        : '';

    const overviewHtml = `
      <div class="spec-hero-card">
        ${stage.incidentBrief?.where ? `<div class="spec-hero-kicker">${esc(stage.incidentBrief.where)}</div>` : ''}
        <div class="spec-hero-goal">${esc(stage.plainGoal)}</div>
        ${stage.beginnerNote ? `<p class="spec-hero-note">${esc(stage.beginnerNote)}</p>` : ''}
        ${storyDetailsHtml}
      </div>

      ${asmSpecCard}
      ${stage.mode !== 'physics' && stage.number === 0 ? physicsStage00Card : stage.mode !== 'physics' && stage.number > 0 && stage.number <= 4 ? nandRuleStrip : ''}

      ${
        pinInputsList.length > 0 || pinOutputsList.length > 0
          ? `
            <div class="spec-io-grid">
              <div class="spec-io-col">
                <div class="spec-io-head in">INPUT（左ピン）</div>
                <div class="spec-pin-list">${pinInputsHtml}</div>
              </div>
              <div class="spec-io-col">
                <div class="spec-io-head out">OUTPUT（右ピン）</div>
                <div class="spec-pin-list">${pinOutputsHtml}</div>
              </div>
            </div>
          `
          : ''
      }

      ${
        stage.tests.length > 0
          ? `
            <div class="spec-table-block">
              <div class="spec-table-head">
                <span class="spec-table-title">テスト判定パターン</span>
                <span class="cdx-metric-pill">${stage.mode === 'sequential' ? '時系列・記憶あり' : `全${stage.tests.length}パターン`}</span>
              </div>
              <div class="table-wrap">
                <table class="crt-table">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>条件</th>
                      <th>入力 (${esc(stage.inputs.join(','))})</th>
                      <th>期待出力 (${esc(stage.outputs.join(','))})</th>
                    </tr>
                  </thead>
                  <tbody>${rowsHtml}</tbody>
                </table>
              </div>
            </div>
          `
          : ''
      }
    `;

    this.open({
      title: `仕様 · STAGE ${stage.code}「${isCleared ? stage.revealedTitle : stage.title}」`,
      bodyHtml: `
        ${tabsBarHtml}
        <div class="spec-pane" data-spec-pane="overview">${overviewHtml}</div>
        ${activeIsaRows ? `<div class="spec-pane hidden" data-spec-pane="isa">${isaTabHtml}</div>` : ''}
        ${totalRefCount > 0 ? `<div class="spec-pane hidden" data-spec-pane="refs">${refsTabHtml}</div>` : ''}
      `,
      footerHtml: `<button class="btn btn-primary" data-close-modal>作業台へ戻る</button>`,
    });

    this.bodyEl.querySelectorAll('[data-spec-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextTab = btn.dataset.specTab;
        if (!nextTab) return;
        sound.playSwitch(true);
        this.bodyEl.querySelectorAll('[data-spec-tab]').forEach((b) => {
          const on = b.dataset.specTab === nextTab;
          b.classList.toggle('active', on);
          b.setAttribute('aria-selected', on ? 'true' : 'false');
        });
        this.bodyEl.querySelectorAll('[data-spec-pane]').forEach((pane) => {
          pane.classList.toggle('hidden', pane.dataset.specPane !== nextTab);
        });
        this.bodyEl.scrollTop = 0;
      });
    });

    this.footerEl.querySelector('[data-close-modal]')?.addEventListener('click', () => this.close());
  }

  // ===========================================================================
  // 2. PROGRESSIVE 3-TIER HINT MODAL (+ PIN NAVIGATION & STARTER BOARD)
  // ===========================================================================
  openHints(stage, revealedCount, onRevealMore, options = {}) {
    const hints = stage.hints || [];
    const pinGuideSupported = Boolean(stage && hasPinGuide(stage.id));
    const starterMeta = stage && hasStarterBoard(stage.id) ? getStarterBoardMeta(stage.id) : null;
    let guideActive = Boolean(options?.pinGuideActive);

    const renderBody = (count) => {
      const items = hints
        .map((h, i) => {
          if (i < count) {
            const isFinalHint = i === hints.length - 1;
            const pinGuideBoxHtml =
              isFinalHint && pinGuideSupported
                ? `
                  <div class="hint-pin-guide-box">
                    <div class="hint-pin-guide-desc">文字だけで迷ったら、盤面上で「次につなぐ部品・ピン」を1本ずつ光らせて案内します。</div>
                    <button type="button" class="btn-pin-guide-toggle ${guideActive ? 'active' : ''}" id="btn-hint-pin-guide">
                      ${guideActive ? `${svgIcon('check', 'xs')} 盤面ピンガイド稼働中（OFFにする）` : `${svgIcon('compass', 'xs')} 盤面ピンガイドをONにして作業台へ`}
                    </button>
                  </div>
                `
                : '';
            return `
              <div class="hint-card revealed">
                <div class="hint-badge">HINT LEVEL ${i + 1}</div>
                <p>${esc(h)}</p>
                ${pinGuideBoxHtml}
              </div>
            `;
          }
          return `
            <div class="hint-card locked">
              <div class="hint-badge">HINT LEVEL ${i + 1}（未解放）</div>
              <p class="dim">必要なときだけ下のボタンで段階的に開けます。</p>
            </div>
          `;
        })
        .join('');

      const starterCardHtml = starterMeta
        ? `
          <div class="starter-board-card">
            <div class="starter-board-head">${svgIcon('wrench', 'xs')} 大規模回路サポート：スターター基板（既習土台＋解説）</div>
            ${
              starterMeta.title
                ? `<div class="starter-board-title">${esc(starterMeta.title)}${
                    starterMeta.subtitle
                      ? `<span class="starter-board-sub">${esc(starterMeta.subtitle)}</span>`
                      : ''
                  }</div>`
                : ''
            }
            ${starterMeta.summary ? `<p class="starter-board-summary">${esc(starterMeta.summary)}</p>` : ''}
            <div class="starter-board-cols">
              <div class="starter-board-sec foundation">
                <div class="starter-sec-title">${svgIcon('check', 'xs')} 土台に組んである既習部分（${starterMeta.foundationWireCount}本）</div>
                <ul class="starter-sec-list">
                  ${(starterMeta.foundationPoints || []).map((pt) => `<li>${esc(pt)}</li>`).join('')}
                </ul>
              </div>
              <div class="starter-board-sec core">
                <div class="starter-sec-title">${svgIcon('zap', 'xs')} あなたが仕上げる核心配線（残り ${starterMeta.coreWireCount}本）</div>
                <ul class="starter-sec-list">
                  ${(starterMeta.coreGoalPoints || []).map((pt) => `<li>${esc(pt)}</li>`).join('')}
                </ul>
              </div>
            </div>
            <div class="starter-board-note">※ 全${starterMeta.totalWireCount}本のうち既習の土台部分のみ盤面にセットします（左上の「↶ 戻す」で元の盤面へ戻せます）。</div>
            <div class="starter-board-actions">
              <button type="button" class="btn btn-amber starter-btn" id="btn-hint-load-starter">${svgIcon('wrench', 'xs')} スターター基板を盤面にセット</button>
              ${
                count >= hints.length
                  ? `<button type="button" class="btn btn-emerald starter-btn" id="btn-hint-starter-guide">${svgIcon('wrench', 'xs')} 土台セット ＋ ${svgIcon('compass', 'xs')} ピンガイド開始</button>`
                  : ''
              }
            </div>
          </div>
        `
        : '';

      this.open({
        title: `段階ヒント · STAGE ${stage.code}`,
        bodyHtml: `
          <p class="spec-note">いきなり答えを見ずに、まずは「考え方」から少しずつひらめきを探そう！</p>
          <div class="hint-list">${items}</div>
          ${starterCardHtml}
        `,
        footerHtml: `
          ${
            count < hints.length
              ? `<button class="btn btn-amber" id="btn-reveal-hint">次のヒントを見る (${count}/${hints.length})</button>`
              : ''
          }
          <button class="btn btn-ghost" data-close-modal>閉じる</button>
        `,
      });

      this.bodyEl.querySelector('#btn-hint-pin-guide')?.addEventListener('click', () => {
        const nextEnable = !guideActive;
        guideActive = nextEnable;
        sound.playSwitch(nextEnable);
        if (nextEnable) {
          this.close();
          options?.onTogglePinGuide?.(true);
        } else {
          options?.onTogglePinGuide?.(false);
          renderBody(count);
        }
      });

      this.bodyEl.querySelector('#btn-hint-load-starter')?.addEventListener('click', () => {
        this.close();
        options?.onLoadStarterBoard?.(false);
      });

      this.bodyEl.querySelector('#btn-hint-starter-guide')?.addEventListener('click', () => {
        this.close();
        options?.onLoadStarterBoard?.(true);
      });

      this.footerEl.querySelector('#btn-reveal-hint')?.addEventListener('click', () => {
        const next = Math.min(hints.length, count + 1);
        onRevealMore?.(next);
        renderBody(next);
      });
      this.footerEl.querySelector('[data-close-modal]')?.addEventListener('click', () => this.close());
    };

    renderBody(Math.max(1, revealedCount));
  }

  // ===========================================================================
  // 3. TEST FAILURE / DIAGNOSTIC DEBUGGER MODAL
  // ===========================================================================
  openTestDiagnostics(stage, evalResult, onLoadCase) {
    const outNames = stage?.outputs || [];
    const inNames = stage?.inputs || [];
    const rowsHtml = evalResult.results
      .map((r) => {
        const cls = r.passed ? 'row-pass' : 'row-fail';
        const status = r.unstable
          ? `${svgIcon('alert', 'xs')} 発振`
          : r.passed
            ? '✓ OK'
            : '× NG';
        const isBus = Boolean(stage?.busMode && Array.isArray(r.busExpected));
        const pinDiffHtml =
          !r.passed && !r.unstable
            ? isBus
              ? buildPinDiffSummary(r.busActual, r.busExpected, outNames)
              : buildPinDiffSummary(r.actual, r.expected, outNames)
            : '';
        const inputStr = isBus ? esc(formatBusRow(r.busInput, inNames)) : formatBits(r.input);
        const expStr = isBus ? esc(formatBusRow(r.busExpected, outNames)) : formatBits(r.expected);
        const actualHtml = r.unstable
          ? 'ERR'
          : isBus
            ? r.passed
              ? esc(formatBusRow(r.busActual, outNames))
              : formatComparedBusActual(r.busActual, r.busExpected, outNames)
            : r.passed
              ? formatBits(r.actual)
              : formatComparedActualBits(r.actual, r.expected, outNames);
        return `
          <tr class="${cls}" data-case-idx="${r.index}">
            <td class="mono">${r.index + 1}</td>
            <td>
              <div>${esc(r.label)}</div>
              ${pinDiffHtml}
              ${!r.passed ? `<button class="mini-inspect-btn" data-load-idx="${r.index}">${svgIcon('search', 'xs')} この入力を盤面で調べる ▸</button>` : ''}
            </td>
            <td class="mono">${inputStr}</td>
            <td class="mono emerald">${expStr}</td>
            <td class="mono ${r.passed ? 'emerald' : 'crimson'}">${actualHtml}</td>
            <td class="mono bold">${status}</td>
          </tr>
        `;
      })
      .join('');

    const diagTip =
      stage?.kind === 'ark8_os_program'
        ? `不合格の行にある <b>「${svgIcon('search', 'xs')} この入力を盤面で調べる」</b> を押すと、その拍の CRT出力・K/Uモード・PC/SP/EPC・TRAP種別・カーネル実メモリ（PCB/ビットマップ/ヒープ/ディスク）が実機モニタに再現されます。実機パネルの <b>${svgIcon('search', 'xs')}MMU / ${svgIcon('search', 'xs')}PRIV / ${svgIcon('search', 'xs')}CPU</b> から内部配線もいつでも調べられます！`
        : stage?.kind === 'ark8_program'
          ? `不合格の行にある <b>「${svgIcon('search', 'xs')} この入力を盤面で調べる」</b> を押すと、その拍の R0〜R3 と SRAM[0..15] が実機モニタに再現されます。実機パネルの <b>${svgIcon('search', 'xs')}ENC8 / ${svgIcon('search', 'xs')}SRAM / ${svgIcon('search', 'xs')}CPU</b> から内部配線もいつでも調べられます！`
          : stage?.kind === 'assembly_program'
          ? `不合格の行にある <b>「${svgIcon('search', 'xs')} この入力を盤面で調べる」</b> を押すと、そのステップの実行状態が実機モニタに再現されます。実機パネルの <b>${svgIcon('search', 'xs')}ENC / ${svgIcon('search', 'xs')}ROM / ${svgIcon('search', 'xs')}CPU</b> から内部配線もいつでも調べられます！`
          : stage?.mode === 'physics'
            ? `不合格の行にある <b>「${svgIcon('search', 'xs')} この入力を盤面で調べる」</b> を押すと、その条件のスイッチ状態が実験台に再現されます。枠をタップして材料を入れ替えてみよう！`
            : `不合格の行にある <b>「${svgIcon('search', 'xs')} この入力を盤面で調べる」</b> を押すと、そのステップの入力と記憶状態がそのまま作業台に再現されます（赤枠の数字が期待値と異なる出力ビットです）。盤面上のチップを選んで <b>「${svgIcon('bookOpen', 'xs')} 解説・内部」</b> を開けば、内部配線もそのまま調べられます！`;

    this.open({
      title: `ハコ診断レポート：${evalResult.passedCount} / ${evalResult.totalCount} 合格`,
      bodyHtml: `
        ${
          evalResult.error
            ? `<div class="callout callout-crimson">${svgIcon('alert', 'xs')} ${esc(evalResult.error)}</div>`
            : ''
        }
        <div class="callout callout-amber">
          ${diagTip}
        </div>
        <div class="table-wrap">
          <table class="crt-table">
            <thead>
              <tr>
                <th>#</th>
                <th>テストケース</th>
                <th>入力</th>
                <th>期待値</th>
                <th>実測値</th>
                <th>判定</th>
              </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        </div>
      `,
      footerHtml: `<button class="btn btn-primary" data-close-modal>回路を修正する</button>`,
    });

    this.bodyEl.querySelectorAll('[data-load-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.loadIdx);
        onLoadCase(idx);
        this.close();
      });
    });
    this.footerEl.querySelector('[data-close-modal]')?.addEventListener('click', () => this.close());
  }

  // ===========================================================================
  // 4. VICTORY & CUSTOM CHIP FORGING MODAL
  // ===========================================================================
  openVictory(
    stage,
    chipDef,
    metrics,
    hasNextStage,
    { onNext, onOpenCodex, onStay, onReplayEnding, onExportSilicon = null, onSemanticZoom = null, journeyStats = null }
  ) {
    const codexCards = (stage.codexUnlock || [])
      .map((cid) => CODEX_ENTRIES[cid])
      .filter(Boolean)
      .map(
        (entry) => `
          <div class="codex-preview">
            <div class="codex-tag">${svgIcon('bookOpen', 'xs')} CS史アーカイブ解放 · ${esc(entry.year)}</div>
            <div class="codex-term">${esc(entry.term)}</div>
            <p>${esc(entry.body[0])}</p>
          </div>
        `
      )
      .join('');

    const metricSw = metrics?.swCount ?? (stage.id === 'stage_00' ? 2 : (metrics?.nandCount || 0) * 2);
    const metricPull = metrics?.pullCount ?? (stage.id === 'stage_00' ? 1 : metrics?.nandCount || 0);

    const isCh5Finale = Boolean(stage.isChapter5Finale || stage.id === 'stage_62');
    const isCh6Finale = Boolean(stage.isChapter6Finale || stage.id === 'stage_68');
    const isCh7Finale = Boolean(stage.isChapter7Finale || stage.id === 'stage_74');

    let finaleBanner = '';
    if (isCh7Finale) {
      const osNand = journeyStats?.ark8OsNandCount ?? metrics.nandCount ?? 6294;
      const boardSw = journeyStats?.bankedBoardSwCount ?? 19446;
      const boardNand = journeyStats?.bankedBoardNandCount ?? 9723;
      const forgedCount = journeyStats?.forgedChipCount ?? 45;
      const clearedCount = journeyStats?.clearedCount ?? STAGES.length;
      finaleBanner = `
        <div class="victory-cert-card grand-finale">
          <div class="vcert-eyebrow">${svgIcon('trophy', 'xs')} SILICON GENESIS // TRUE GRAND FINALE — ALL 7 CHAPTERS COMPLETE!!</div>
          <div class="vcert-title">全7章・全${STAGES.length}ステージ真・完全制覇 — 自作Cコンパイラ cc ＆ 本物の UNIX ls 稼働！！</div>
          <p class="vcert-desc">1粒の砂（MOSFET物理スイッチ）から CPU・OS・UNIX 対話シェル <code>arksh</code>、そして自分の上で動くセルフホスト・アセンブラとミニCコンパイラ <code>cc</code>・本物の <code>ls</code> コマンドまで、計算機科学の全階層をごまかしゼロで完全制覇しました！ 自由実験室の <code>arksh</code> にも本物の実機 <code>ls</code> が解禁されました！</p>
          <div class="vcert-grid">
            <div class="vcert-stat"><span class="vcert-lbl">真・最高称号</span><strong>シリコン＆言語創世・最高アーキテクト</strong></div>
            <div class="vcert-stat"><span class="vcert-lbl">実機シリコン</span><strong>${boardSw.toLocaleString()} FET</strong><small>CPU ${osNand.toLocaleString()}N · 拡張基板 ${boardNand.toLocaleString()}N</small></div>
            <div class="vcert-stat"><span class="vcert-lbl">真・完全制覇</span><strong>${clearedCount} / ${STAGES.length}</strong><small>全7章 · 自作チップ ${forgedCount}種</small></div>
          </div>
          <div class="vcert-chain">砂(MOSFET) → NAND → CPU → OS → UNIX(arksh) → セルフホストASM → ミニC(cc) → ${svgIcon('terminal', 'xs')}ls</div>
          ${
            onExportSilicon
              ? `<div class="vcert-export-row">
                  <button type="button" class="btn-silicon-pill cert" id="btn-victory-cert-verilog">${svgIcon('save', 'xs')} 完全制覇 ARK-OS 実シリコン設計図 (Verilog HDL) を書き出す</button>
                </div>`
              : ''
          }
        </div>`;
    } else if (isCh6Finale) {
      const osNand = journeyStats?.ark8OsNandCount ?? metrics.nandCount ?? 6294;
      const boardSw = journeyStats?.bankedBoardSwCount ?? 19446;
      const boardNand = journeyStats?.bankedBoardNandCount ?? 9723;
      const forgedCount = journeyStats?.forgedChipCount ?? 45;
      const clearedCount = journeyStats?.clearedCount ?? STAGES.length;
      finaleBanner = `
        <div class="victory-cert-card grand-finale">
          <div class="vcert-eyebrow">${svgIcon('trophy', 'xs')} SILICON GENESIS // GRAND FINALE — ALL 6 CHAPTERS COMPLETE!!</div>
          <div class="vcert-title">全6章・全${STAGES.length}ステージ完全制覇 — UNIX環境『ARK-OS』＆ 対話シェル arksh 稼働！！</div>
          <p class="vcert-desc">1粒の砂（MOSFET物理スイッチ）から <code>NAND</code>・<code>ARK-4</code>・<code>ARK-8</code>・<code>ARK8_OS_HW</code>・<code>RAM_BANK (REG_8B)</code> を積み上げ、ついに <code>fork</code>・<code>wait</code>・<code>exec</code>・<code>inode</code>・<code>fd</code>・電源断永続化・対話シェル <code>arksh</code>（<code>cat log</code>）の全系統を自作シリコン実機上で完全統合しました！ ゼロから人類の計算機文明を創り上げた偉業ここに完結！！</p>
          <div class="vcert-grid">
            <div class="vcert-stat"><span class="vcert-lbl">最高称号</span><strong>シリコン創世・最高アーキテクト</strong></div>
            <div class="vcert-stat"><span class="vcert-lbl">実機シリコン</span><strong>${boardSw.toLocaleString()} FET</strong><small>CPU ${osNand.toLocaleString()}N · 拡張基板 ${boardNand.toLocaleString()}N</small></div>
            <div class="vcert-stat"><span class="vcert-lbl">完全制覇</span><strong>${clearedCount} / ${STAGES.length}</strong><small>全6章 · 自作チップ ${forgedCount}種</small></div>
          </div>
          <div class="vcert-chain">砂(MOSFET) → NAND → ARK-4 → ARK-8 → ARK8_OS_HW(19,446FET) → カーネル → fork/exec/inode → ${svgIcon('shell', 'xs')}arksh</div>
          ${
            onExportSilicon
              ? `<div class="vcert-export-row">
                  <button type="button" class="btn-silicon-pill cert" id="btn-victory-cert-verilog">${svgIcon('save', 'xs')} 完全制覇 ARK-OS 実シリコン＋UNIX設計図 (Verilog HDL) を書き出す</button>
                </div>`
              : ''
          }
        </div>`;
    } else if (isCh5Finale) {
      const osNand = journeyStats?.ark8OsNandCount ?? metrics.nandCount ?? 6294;
      const osSw = journeyStats?.ark8OsSwCount ?? osNand * 2;
      const osPull = journeyStats?.ark8OsPullCount ?? osNand;
      const forgedCount = journeyStats?.forgedChipCount ?? 45;
      const clearedCount = journeyStats?.clearedCount ?? STAGES.length;
      finaleBanner = `
        <div class="victory-cert-card kernel-core">
          <div class="vcert-eyebrow">${svgIcon('bolt', 'xs')} SILICON GENESIS // CHAPTER V COMPLETE (OS KERNEL CORE)</div>
          <div class="vcert-title">第五章完結 — ARK-OS マイクロカーネル中核稼働！！</div>
          <p class="vcert-desc">ディスク起動（Bootloader）・物理メモリ管理（<code>kalloc/kfree</code>）・動的ヒープ衝突ガード（<code>sbrk</code>）・マルチ <code>SYSCALL</code>・<code>PCB</code>＋<code>vDSO</code> 文脈切替・<code>TMR_IRQ</code> 強制プリエンプション・暴走プロセス隔離のすべてを自作 <code>ARK8_OS_HW</code> 実シリコン上で統合稼働させ、328名全員を磁気嵐から守り抜きました！ 次はいよいよ最終章・第6章「ファイルシステム <code>inode</code> ＆ 対話シェル <code>arksh</code>」へ！</p>
          <div class="vcert-grid">
            <div class="vcert-stat"><span class="vcert-lbl">最終称号</span><strong>ARK-OS カーネル主任設計官</strong></div>
            <div class="vcert-stat"><span class="vcert-lbl">実機シリコン</span><strong>${osNand.toLocaleString()} NAND</strong><small>MOSFET ${osSw.toLocaleString()}個 ＋ 抵抗 ${osPull.toLocaleString()}本</small></div>
            <div class="vcert-stat"><span class="vcert-lbl">復元レコード</span><strong>${clearedCount} / ${STAGES.length}</strong><small>自作チップ ${forgedCount}種</small></div>
          </div>
          <div class="vcert-chain">砂(MOSFET) → ARK8_OS_HW → Boot/kalloc/sbrk/SYSCALL → PCB/RR/隔離 → ${svgIcon('bolt', 'xs')}ARK-OS中核 → 第6章 inode＆arksh</div>
          ${
            onExportSilicon
              ? `<div class="vcert-export-row">
                  <button type="button" class="btn-silicon-pill cert" id="btn-victory-cert-verilog">${svgIcon('save', 'xs')} ARK-OS実シリコン＋カーネル設計図 (Verilog HDL) を書き出す</button>
                </div>`
              : ''
          }
        </div>`;
    } else if (stage.isChapter4Finale) {
      const osNand = journeyStats?.ark8OsNandCount ?? metrics.nandCount ?? 6294;
      const osSw = journeyStats?.ark8OsSwCount ?? osNand * 2;
      const osPull = journeyStats?.ark8OsPullCount ?? osNand;
      const forgedCount = journeyStats?.forgedChipCount ?? 45;
      const clearedCount = journeyStats?.clearedCount ?? STAGES.length;
      finaleBanner = `
        <div class="victory-cert-card os-crt">
          <div class="vcert-eyebrow">${svgIcon('monitor', 'xs')} SILICON GENESIS // CHAPTER IV COMPLETE (HARDWARE HALF FINALE)</div>
          <div class="vcert-title">第四章完結 — OS対応PCハードウェア完全起動！！</div>
          <p class="vcert-desc">統一256Bメモリ・MMIO緑色CRT・スタック・周期タイマー割込・MMU砂箱・K/U特権保護・割込ベクタをすべて自作シリコンで結集した <code>ARK8_OS_HW</code> が、正規 <code>SYSCALL</code>・<code>TMR_IRQ</code>・不正攻撃遮断 <code>FAULT</code> の3大トラップを完全制圧しました！ ハードウェア編4部作ここに完結——次はいよいよ第5章「OSカーネル中核」へ！</p>
          <div class="vcert-grid">
            <div class="vcert-stat"><span class="vcert-lbl">最終称号</span><strong>ホライズン OS基板統括官</strong></div>
            <div class="vcert-stat"><span class="vcert-lbl">OS対応CPU</span><strong>${osNand.toLocaleString()} NAND</strong><small>MOSFET ${osSw.toLocaleString()}個 ＋ 抵抗 ${osPull.toLocaleString()}本</small></div>
            <div class="vcert-stat"><span class="vcert-lbl">復元レコード</span><strong>${clearedCount} / ${STAGES.length}</strong><small>自作チップ ${forgedCount}種</small></div>
          </div>
          <div class="vcert-chain">砂(MOSFET) → NAND → ARK4 → ARK8 → 統一RAM/MMIO/STACK → TMR/MMU/PRIV/VEC → ${svgIcon('monitor', 'xs')}ARK8_OS_HW → 第5章カーネル</div>
          ${
            onExportSilicon
              ? `<div class="vcert-export-row">
                  <button type="button" class="btn-silicon-pill cert" id="btn-victory-cert-verilog">${svgIcon('save', 'xs')} OS対応PC実シリコン設計図 (Verilog HDL) を書き出す</button>
                </div>`
              : ''
          }
        </div>`;
    } else if (stage.isChapter3Finale) {
      const sysNand = journeyStats?.ark8SysNandCount ?? metrics.nandCount ?? 7403;
      const sysSw = journeyStats?.ark8SysSwCount ?? sysNand * 2;
      const sysPull = journeyStats?.ark8SysPullCount ?? sysNand;
      const forgedCount = journeyStats?.forgedChipCount ?? 35;
      const clearedCount = journeyStats?.clearedCount ?? STAGES.length;
      finaleBanner = `
        <div class="victory-cert-card horizon">
          <div class="vcert-eyebrow">${svgIcon('radio', 'xs')} SILICON GENESIS // CHAPTER III COMPLETE</div>
          <div class="vcert-title">第三章完結 — 記憶の大地と8ビット汎用計算機！！</div>
          <p class="vcert-desc">1万4千個超の自作MOSFETからなる新世代8ビット計算機 <code>ARK8_SYS</code> と書き換え可能な <code>SRAM_16B</code> 上で、真の汎用ループ乗算（22×11＝242）が完全動作しました！ 次はいよいよ第4章の統一RAM・スタック・MMIO・MMU、第5章のカーネル、第6章のUNIX系OS『ARK-OS』へ（全6章）！</p>
          <div class="vcert-grid">
            <div class="vcert-stat"><span class="vcert-lbl">最終称号</span><strong>ホライズン 総括設計主任</strong></div>
            <div class="vcert-stat"><span class="vcert-lbl">8bit自作機</span><strong>${sysNand.toLocaleString()} NAND</strong><small>MOSFET ${sysSw.toLocaleString()}個 ＋ 抵抗 ${sysPull.toLocaleString()}本</small></div>
            <div class="vcert-stat"><span class="vcert-lbl">復元レコード</span><strong>${clearedCount} / ${STAGES.length}</strong><small>自作チップ ${forgedCount}種</small></div>
          </div>
          <div class="vcert-chain">砂(MOSFET) → NAND → 4bit → 8bit ALU/SRAM → ARK8_SYS → 統一RAM・MMU → カーネル → ARK-OS</div>
          ${
            onExportSilicon
              ? `<div class="vcert-export-row">
                  <button type="button" class="btn-silicon-pill cert" id="btn-victory-cert-verilog">${svgIcon('save', 'xs')} 8bit実シリコン設計図 (Verilog HDL) を書き出す</button>
                </div>`
              : ''
          }
        </div>`;
    } else if (stage.isChapter2Finale) {
      const sysNand = journeyStats?.ark4SysNandCount ?? metrics.nandCount ?? 480;
      const sysSw = journeyStats?.ark4SysSwCount ?? sysNand * 2;
      const sysPull = journeyStats?.ark4SysPullCount ?? sysNand;
      const forgedCount = journeyStats?.forgedChipCount ?? 21;
      const clearedCount = journeyStats?.clearedCount ?? STAGES.length;
      finaleBanner = `
        <div class="victory-cert-card sky">
          <div class="vcert-eyebrow">${svgIcon('sun', 'xs')} SILICON GENESIS // CHAPTER II COMPLETE</div>
          <div class="vcert-title">第二章完結 — 42年ぶりの青空への帰還！！</div>
          <p class="vcert-desc">砂（シリコン）から鍛えた <code>ARK4_SYS</code> と純粋4命令アセンブリが地上大ハッチを開き、118人全員を青空へ導きました！ <b>${svgIcon('radio', 'xs')} 第三章「記憶の大地」（STAGE 27〜42）</b> が解放されました！</p>
          <div class="vcert-grid">
            <div class="vcert-stat"><span class="vcert-lbl">昇格称号</span><strong>アーク7 最高主任技師</strong></div>
            <div class="vcert-stat"><span class="vcert-lbl">自作計算機</span><strong>${sysNand} NAND</strong><small>MOSFET ${sysSw}個 ＋ 抵抗 ${sysPull}本</small></div>
            <div class="vcert-stat"><span class="vcert-lbl">復元レコード</span><strong>${clearedCount} / ${STAGES.length}</strong><small>自作チップ ${forgedCount}種</small></div>
          </div>
          <div class="vcert-chain">砂(MOSFET) → NAND → 加算器 → ラッチ → CPU → ENC＋ROM → アセンブリ → ${svgIcon('sun', 'xs')}青空</div>
          ${
            onExportSilicon
              ? `<div class="vcert-export-row">
                  <button type="button" class="btn-silicon-pill cert" id="btn-victory-cert-verilog">${svgIcon('save', 'xs')} 実シリコン設計図 (Verilog HDL) を書き出す</button>
                </div>`
              : ''
          }
        </div>`;
    } else if (stage.isFinale) {
      const cpuNand = journeyStats?.ark4NandCount ?? metrics.nandCount ?? 240;
      const cpuSw = journeyStats?.ark4SwCount ?? cpuNand * 2;
      const cpuPull = journeyStats?.ark4PullCount ?? cpuNand;
      const forgedCount = journeyStats?.forgedChipCount ?? 18;
      finaleBanner = `
        <div class="victory-cert-card">
          <div class="vcert-eyebrow">${svgIcon('star', 'xs')} CHAPTER I COMPLETE // HELLO, WORLD.</div>
          <div class="vcert-title">第一章完結 — 自作CPU『ARK-4』稼働開始！</div>
          <p class="vcert-desc">地上ビーコンから <code>"HELLO, WORLD."</code> が届き、生存シェルター『アーク3』と繋がりました！ <b>${svgIcon('sun', 'xs')} 第二章「青空への帰還」（STAGE 18〜26）</b> が解放されました！</p>
          <div class="vcert-grid">
            <div class="vcert-stat"><span class="vcert-lbl">昇格称号</span><strong>アーク7 主任技師</strong></div>
            <div class="vcert-stat"><span class="vcert-lbl">自作CPU規模</span><strong>${cpuNand} NAND</strong><small>MOSFET ${cpuSw}個 ＋ 抵抗 ${cpuPull}本</small></div>
            <div class="vcert-stat"><span class="vcert-lbl">鍛えたチップ</span><strong>${forgedCount} 種</strong><small>全${MODULE_ENCYCLOPEDIA_IDS.length}図鑑連動</small></div>
          </div>
          <div class="vcert-chain">砂(MOSFET) → NAND → 論理ゲート → 4bit加算器 → 記憶回路 → ${svgIcon('cpu', 'xs')}ARK-4</div>
        </div>`;
    }

    const metaText =
      stage.id === 'stage_00a'
        ? `半導体構造：<b>N型×2 ＋ ガラス ＋ 金属電極</b>`
        : stage.id === 'stage_00b'
          ? `物理回路：<b>プルアップ抵抗 ＋ 接地スイッチ</b>`
          : stage.id === 'stage_00'
            ? `物理シリコン：<b>MOSFET ${metricSw}個 ＋ 抵抗 ${metricPull}本</b>`
            : stage.kind === 'ark8_os_program'
              ? `OS対応16bit命令数: <b>${metrics.nodeCount}行</b> <span class="dim">(ARK8_OS_HW ${metrics.nandCount.toLocaleString()}N · MOSFET ${metricSw.toLocaleString()}個＋抵抗 ${metricPull.toLocaleString()}本)</span>`
              : stage.kind === 'ark8_program'
                ? `16bit ROM命令数: <b>${metrics.nodeCount}行</b> <span class="dim">(ARK8_SYS ${metrics.nandCount.toLocaleString()}N · MOSFET ${metricSw.toLocaleString()}個＋抵抗 ${metricPull.toLocaleString()}本)</span>`
                : stage.kind === 'assembly_program'
                  ? `ROM命令数: <b>${metrics.nodeCount}行</b> <span class="dim">(ARK4_SYS ${metrics.nandCount}N · MOSFET ${metricSw}個＋抵抗 ${metricPull}本)</span>`
                  : `実効NAND: <b>${metrics.nandCount.toLocaleString()}</b>個 <span class="dim">(MOSFET ${metricSw.toLocaleString()}個 ＋ 抵抗 ${metricPull.toLocaleString()}本)</span>`;

    const forgedCaption =
      stage.id === 'stage_00a'
        ? `砂から創り上げた物理スイッチ <b>[じゃぐち（トランジスタ）]</b> の製法を習得しました！`
        : stage.id === 'stage_00b'
          ? `ショートを防ぎ安全に反転する <b>[はいすい（プルアップ抵抗）]</b> の製法を習得しました！ いよいよNANDを組もう！`
          : stage.id === 'stage_00'
            ? `物理スイッチから組み上げた原板 <b>[NAND]</b> をB4焼付け機へセットしました！ これ以降はこの <b>NAND</b> だけを量産して上位回路を創り上げます。`
            : stage.kind === 'ark8_os_program'
              ? stage.chapter === 6
                ? `あなたの拡張OS対応PC実機 <b>[ARK8_OS_HW + RAM_BANK]</b>（19,446 MOSFET）の上で、最終章UNIXモジュール <b>[${esc(chipDef.name)}]</b> が完全動作しました！`
                : stage.chapter === 5
                  ? `あなたのOS対応PC実機 <b>[ARK8_OS_HW]</b> の上で、第5章OSカーネルモジュール <b>[${esc(chipDef.name)}]</b> が完全動作しました！`
                  : `あなたのOS対応PC実機 <b>[ARK8_OS_HW]</b>（MMU・特権保護・割込ベクタ・緑色CRT搭載）の上で、16命令OSプログラム <b>[${esc(chipDef.name)}]</b> が完全動作しました！`
              : stage.kind === 'ark8_program'
                ? `あなたの8ビット汎用計算機 <b>[ARK8_SYS]</b> と書き換え可能な <b>[SRAM_16B]</b> の上で、16ビットアセンブリ <b>[${esc(chipDef.name)}]</b> が完全動作しました！`
                : stage.kind === 'assembly_program'
                  ? `あなたのノイマン型計算機 <b>[ARK4_SYS]</b> の上で、アセンブリ言語プログラム <b>[${esc(chipDef.name)}]</b> が完全動作しました！`
                  : `あなたの回路をカスタムICチップ <b>[${esc(chipDef.name)}]</b> としてパレットに永続登録しました！`;

    const nextBtnLabel =
      stage.id === 'stage_17'
        ? `${svgIcon('sun', 'xs')} 第二章「青空への帰還」(STAGE 18) へ進む ▸`
        : stage.id === 'stage_24'
          ? `${svgIcon('radio', 'xs')} 第三章「記憶の大地」(STAGE 27) へ進む ▸`
          : stage.id === 'stage_42'
            ? `${svgIcon('monitor', 'xs')} 第四章「OS対応PCハード完結」(STAGE 43) へ進む ▸`
            : stage.id === 'stage_54'
              ? `${svgIcon('bolt', 'xs')} 第五章「OSカーネル中核」(STAGE 55) へ進む ▸`
              : stage.id === 'stage_62'
                ? `${svgIcon('shell', 'xs')} 第六章「UNIX環境 ARK-OS」(STAGE 63) へ進む ▸`
                : stage.id === 'stage_68'
                  ? `${svgIcon('terminal', 'xs')} 第七章「言葉の解放・アセンブラ＆ミニC」(STAGE 69) へ進む ▸`
                  : '次のミッションへ進む ▸';

    this.open({
      title: isCh7Finale
        ? 'SILICON GENESIS — 全7章・真の完全制覇！！'
        : isCh6Finale
          ? 'SILICON GENESIS — 第六章・UNIX環境『ARK-OS』完結！！'
        : isCh5Finale
          ? 'SILICON GENESIS — 第五章・OSカーネル中核 完結！！'
          : stage.isChapter4Finale
            ? 'SILICON GENESIS — 第四章・OS対応PCハード 完結！！'
            : stage.isChapter3Finale
              ? 'SILICON GENESIS — 第三章・記憶の大地 完結！！'
              : stage.isChapter2Finale
                ? 'SILICON GENESIS — 第二章・青空への帰還 完結！！'
                : stage.isFinale
                  ? '第一章完結 — 文明再起動完了！'
                  : `✓ STAGE ${stage.code} クリア！`,
      bodyHtml: `
        ${finaleBanner}
        <div class="victory-chip-stage">
          <div class="forged-chip" style="--chip-color:${esc(chipDef.color)}; --chip-accent:${esc(chipDef.accent)}">
            <div class="forged-chip-head">${esc(chipDef.name)}</div>
            <div class="forged-chip-body">
              <div class="forged-pins-col">
                ${chipDef.inputs.slice(0, 6).map((p) => `<span>● ${esc(p)}</span>`).join('')}
                ${chipDef.inputs.length > 6 ? `<span>+${chipDef.inputs.length - 6}</span>` : ''}
              </div>
              <div class="forged-chip-center">
                <div class="forged-title">${esc(stage.revealedTitle)}</div>
                <div class="forged-meta">${metaText}</div>
              </div>
              <div class="forged-pins-col right">
                ${chipDef.outputs.slice(0, 6).map((p) => `<span>${esc(p)} ●</span>`).join('')}
              </div>
            </div>
          </div>
          <p class="forged-caption">${forgedCaption}</p>
          ${
            onSemanticZoom
              ? `<button type="button" class="sz-launch-btn" id="btn-victory-semantic-zoom">
                  ${svgIcon('search', 'xs')} <span>実回路セマンティックズーム（MOSFETまで潜る）</span>
                </button>`
              : ''
          }
        </div>
        ${codexCards}
      `,
      footerHtml: `
        ${
          hasNextStage
            ? `<button class="btn btn-emerald" id="btn-victory-next">${nextBtnLabel}</button>`
            : `<button class="btn btn-emerald" id="btn-victory-sandbox">自由実験室（FREE LAB）へ ▸</button>`
        }
        ${
          onReplayEnding
            ? `<button class="btn btn-sky" id="btn-victory-ending">${
                isCh7Finale
                  ? `${svgIcon('trophy', 'xs')} 真・最終章エンディングをもう一度観る`
                  : isCh6Finale
                    ? `${svgIcon('shell', 'xs')} 第六章エンディングをもう一度観る`
                  : isCh5Finale
                    ? `${svgIcon('bolt', 'xs')} 第五章エンディングをもう一度観る`
                    : stage.isChapter4Finale
                      ? `${svgIcon('monitor', 'xs')} 第四章エンディングをもう一度観る`
                      : stage.isChapter3Finale
                        ? `${svgIcon('radio', 'xs')} 第三章エンディングをもう一度観る`
                        : stage.isChapter2Finale
                          ? `${svgIcon('sun', 'xs')} 第二章エンディングをもう一度観る`
                          : `${svgIcon('film', 'xs')} 第一章エンディングをもう一度観る`
              }</button>`
            : ''
        }
        ${
          onExportSilicon
            ? `<button class="btn btn-silicon" id="btn-victory-verilog">${svgIcon('save', 'xs')} 設計図(Verilog)</button>`
            : ''
        }
        <button class="btn btn-amber" id="btn-victory-codex">${svgIcon('bookOpen', 'xs')} CS図鑑を読む</button>
        <button class="btn btn-ghost" id="btn-victory-stay">この回路に留まる</button>
      `,
    });

    this.bodyEl.querySelector('#btn-victory-cert-verilog')?.addEventListener('click', () => {
      sound.playSwitch(true);
      onExportSilicon?.();
    });
    this.bodyEl.querySelector('#btn-victory-semantic-zoom')?.addEventListener('click', () => {
      onSemanticZoom?.();
    });
    this.footerEl.querySelector('#btn-victory-verilog')?.addEventListener('click', () => {
      sound.playSwitch(true);
      onExportSilicon?.();
    });
    this.footerEl.querySelector('#btn-victory-next')?.addEventListener('click', () => {
      this.close();
      onNext();
    });
    this.footerEl.querySelector('#btn-victory-sandbox')?.addEventListener('click', () => {
      this.close();
      onNext('sandbox');
    });
    this.footerEl.querySelector('#btn-victory-ending')?.addEventListener('click', () => {
      this.close();
      onReplayEnding?.();
    });
    this.footerEl.querySelector('#btn-victory-codex')?.addEventListener('click', () => {
      this.close();
      onOpenCodex();
    });
    this.footerEl.querySelector('#btn-victory-stay')?.addEventListener('click', () => {
      this.close();
      onStay?.();
    });
  }

  // ===========================================================================
  // 5. CAMPAIGN STAGE MAP & SAVE MANAGEMENT MODAL (CHAPTER-FILTERED DIRECTORY)
  // ===========================================================================
  openMap(
    save,
    currentStageId,
    {
      onSelectStage,
      onReplayPrologue,
      onReplayEnding1,
      onReplayEnding2,
      onReplayEnding3,
      onReplayEnding4,
      onReplayEnding5,
      onReplayEnding6,
      onReplayEnding7,
      onGoHome,
      onResetSave,
    }
  ) {
    const chOpenMap = {
      1: true,
      2: isChapter2Unlocked(save),
      3: isChapter3Unlocked(save),
      4: isChapter4Unlocked(save),
      5: isChapter5Unlocked(save),
      6: isChapter6Unlocked(save),
      7: isChapter7Unlocked(save),
    };
    const clearedSet = new Set(save.clearedStages || []);

    const mapChapters = [
      {
        id: 1,
        short: '第1章',
        range: '00〜17',
        title: '第一章：地下シェルターと論理回路',
        color: '#ffbe6b',
        actIds: [0, 1, 2, 3, 4, 5],
        btnId: 'btn-map-jump-ch1',
        cls: '',
        op: {
          id: 'btn-map-prologue',
          code: 'OP',
          title: 'プロローグ「地下400メートルの沈黙」',
          sub: 'オープニング物語を再生',
          handler: () => onReplayPrologue?.(),
        },
        ed: {
          id: 'btn-map-end1',
          code: 'ED 1',
          title: '第一章エンディング「最初の産声 — "HELLO, WORLD."」',
          lockedSub: 'STAGE 17 クリアで解放',
          unlocked: isChapter1Cleared(save),
          handler: () => onReplayEnding1?.(),
        },
      },
      {
        id: 2,
        short: '第2章',
        range: '18〜26',
        title: '第二章：青空への帰還（ノイマン型＆ASM）',
        color: '#56ccf2',
        actIds: [6, 7],
        btnId: 'btn-map-jump-ch2',
        cls: 'ch2',
        ed: {
          id: 'btn-map-end2',
          code: 'ED 2',
          title: '第二章エンディング「青空への帰還」',
          lockedSub: 'STAGE 26 クリアで解放',
          unlocked: isChapter2Cleared(save),
          handler: () => onReplayEnding2?.(),
        },
      },
      {
        id: 3,
        short: '第3章',
        range: '27〜42',
        title: '第三章：記憶の大地（SRAM・8bit汎用機）',
        color: '#52e3b6',
        actIds: [8, 9],
        btnId: 'btn-map-jump-ch3',
        cls: 'ch3',
        ed: {
          id: 'btn-map-end3',
          code: 'ED 3',
          title: '第三章エンディング「記憶の大地 — 8bit計算機完成」',
          lockedSub: 'STAGE 42 クリアで解放',
          unlocked: isChapter3Cleared(save),
          handler: () => onReplayEnding3?.(),
        },
      },
      {
        id: 4,
        short: '第4章',
        range: '43〜54',
        title: '第四章：OS対応PCハード完結',
        color: '#ff8cb0',
        actIds: [10, 11],
        btnId: 'btn-map-jump-ch4',
        cls: 'ch4',
        ed: {
          id: 'btn-map-end4',
          code: 'ED 4',
          title: '第四章エンディング「鉄壁の箱庭、光の対話」',
          lockedSub: 'STAGE 54 クリアで解放',
          unlocked: isChapter4Cleared(save),
          handler: () => onReplayEnding4?.(),
        },
      },
      {
        id: 5,
        short: '第5章',
        range: '55〜62',
        title: '第五章：OSカーネル中核',
        color: '#ff9f5a',
        actIds: [12, 13],
        btnId: 'btn-map-jump-ch5',
        cls: 'ch5',
        ed: {
          id: 'btn-map-end5',
          code: 'ED 5',
          title: '第五章エンディング「嵐を越えた魂 — OSカーネル中核」',
          lockedSub: 'STAGE 62 クリアで解放',
          unlocked: isChapter5Cleared(save),
          handler: () => onReplayEnding5?.(),
        },
      },
      {
        id: 6,
        short: '第6章',
        range: '63〜68',
        title: '第六章：UNIX環境 ARK-OS',
        color: '#ffd166',
        actIds: [14, 15],
        btnId: 'btn-map-jump-ch6',
        cls: 'ch6',
        ed: {
          id: 'btn-map-end6',
          code: 'ED 6',
          title: '第六章エンディング「新生シリコン文明の夜明け」',
          lockedSub: 'STAGE 68 クリアで解放',
          unlocked: isChapter6Cleared(save),
          handler: () => onReplayEnding6?.(),
        },
      },
      {
        id: 7,
        short: '第7章',
        range: '69〜74',
        title: '第七章：言葉の解放・アセンブラ＆ミニC（真・最終章）',
        color: '#ff8cb0',
        actIds: [16, 17],
        btnId: 'btn-map-jump-ch7',
        cls: 'ch7',
        ed: {
          id: 'btn-map-end7',
          code: 'ED 7',
          title: '真・最終章エンディング「言葉を取り戻した文明」',
          lockedSub: 'STAGE 74 クリアで解放',
          unlocked: isChapter7Cleared(save),
          handler: () => onReplayEnding7?.(),
        },
      },
    ];

    const getStageChapter = (st) => {
      if (!st) return 1;
      if (st.chapter) return st.chapter;
      const found = mapChapters.find((c) => c.actIds.includes(st.act));
      return found ? found.id : 1;
    };

    const currentStageObj = STAGES.find((s) => s.id === currentStageId)
      || SUB_STAGES.find((s) => s.id === currentStageId)
      || null;
    const currentChapter = currentStageObj ? getStageChapter(currentStageObj) : 'all';
    let selectedChapter = currentChapter;

    const sandboxUnlocked = isStageUnlocked(save, 'sandbox');
    const clearedTotal = countClearedMainStages(save);
    const clearedSubTotal = countClearedSubStages(save);
    const progressPct = Math.round((clearedTotal / Math.max(1, STAGES.length)) * 100);

    const chapterPillsHtml = mapChapters
      .map((ch) => {
        const chStages = STAGES.filter((s) => ch.actIds.includes(s.act));
        const chCleared = chStages.filter((s) => clearedSet.has(s.id)).length;
        const unlocked = chOpenMap[ch.id];
        return `
          <button
            type="button"
            class="cdx-ch-pill map-ch-filter-btn ${ch.cls} ${selectedChapter === ch.id ? 'active' : ''} ${!unlocked ? 'is-locked' : ''}"
            id="${ch.btnId}"
            data-map-ch="${ch.id}"
            style="--ch-accent:${ch.color}"
          >
            <span class="cdx-ch-dot"></span>
            <span>${ch.short}</span>
            <span class="cdx-ch-cnt">${chCleared}/${chStages.length}</span>
          </button>
        `;
      })
      .join('');

    this.open({
      title: `ミッションマップ（${clearedTotal} / ${STAGES.length}）`,
      bodyHtml: `
        <div class="map-progress-wrap">
          <div class="map-progress-meta">
            <span>復興進捗 <b>${clearedTotal} / ${STAGES.length}</b> ステージ${
              clearedSubTotal > 0 ? ` <small class="map-sub-prog">＋ 任意サブ ${clearedSubTotal}/${SUB_STAGES.length}</small>` : ''
            }</span>
            <span class="mono emerald bold">${progressPct}%</span>
          </div>
          <div class="map-progress-track"><div class="map-progress-fill" style="width:${progressPct}%"></div></div>
        </div>

        <div class="map-quick-row map-quick-row-2">
          <button type="button" class="map-quick-btn" id="btn-map-home">${svgIcon('home', 'xs')}<span>タイトル</span></button>
          <button type="button" class="map-quick-btn lab ${currentStageId === 'sandbox' ? 'active' : ''} ${!sandboxUnlocked ? 'locked' : ''}" data-stage-id="sandbox" ${!sandboxUnlocked ? 'disabled' : ''}>
            ${sandboxUnlocked ? `${svgIcon('flask', 'xs')}<span>自由実験室</span>` : `${svgIcon('lock', 'xs')}<span>自由実験室</span>`}
          </button>
        </div>

        <div class="cdx-chapter-rail map-chapter-rail" role="tablist" aria-label="章フィルタ">
          ${
            currentStageObj
              ? `<button type="button" class="cdx-ch-pill map-cur-pill" id="btn-map-jump-cur">${svgIcon('mapPin', 'xs')}<span>現在</span></button>`
              : ''
          }
          <button type="button" class="cdx-ch-pill map-ch-filter-btn ${selectedChapter === 'all' ? 'active' : ''}" data-map-ch="all">
            <span>すべて</span>
            <span class="cdx-ch-cnt">${clearedTotal}/${STAGES.length}</span>
          </button>
          ${chapterPillsHtml}
        </div>

        <div id="map-stages-host" class="map-stages-host"></div>

        <div class="danger-zone">
          <button class="btn btn-danger-outline" id="btn-reset-save">セーブデータを初期化</button>
        </div>
      `,
      footerHtml: `<button class="btn btn-ghost" data-close-modal>閉じる</button>`,
    });

    const stagesHost = this.bodyEl.querySelector('#map-stages-host');

    const renderMapStages = ({ scrollToActive = false } = {}) => {
      const visibleChapters =
        selectedChapter === 'all' ? mapChapters : mapChapters.filter((c) => c.id === selectedChapter);

      const html = visibleChapters
        .map((ch) => {
          const chOpen = chOpenMap[ch.id];
          const chStages = STAGES.filter((s) => ch.actIds.includes(s.act));
          const chCleared = chStages.filter((s) => clearedSet.has(s.id)).length;
          const bannerHtml = `
            <div id="map-ch${ch.id}-anchor" class="map-dir-ch-banner ${chOpen ? '' : 'locked'}" style="--ch-accent:${ch.color}">
              <span class="map-dir-ch-title">${chOpen ? '' : `${svgIcon('lock', 'xs')} `}${esc(ch.title)}</span>
              <span class="cdx-metric-pill">${chCleared}/${chStages.length}</span>
            </div>
          `;

          const opHtml = ch.op
            ? `
              <button
                type="button"
                class="map-stage-btn map-story-btn is-op"
                id="${ch.op.id}"
                data-map-story="${ch.op.id}"
                style="--ch-accent:${ch.color}"
              >
                <span class="map-code map-story-code">${esc(ch.op.code)}</span>
                <span class="map-info">
                  <span class="map-name">${esc(ch.op.title)}</span>
                  <span class="map-sub">${svgIcon('film', 'xs')}<span>${esc(ch.op.sub)}</span></span>
                </span>
                <span class="map-row-right">
                  <span class="cdx-metric-pill is-story">再生</span>
                  <span class="cdx-chevron">›</span>
                </span>
              </button>
            `
            : '';

          const actsHtml = ch.actIds
            .map((actId) => {
              const act = ACTS.find((a) => a.id === actId);
              if (!act) return '';
              const stagesInAct = STAGES.filter((s) => s.act === act.id);
              const cards = stagesInAct
                .map((st) => {
                  const unlocked = isStageUnlocked(save, st.id);
                  const cleared = clearedSet.has(st.id);
                  const active = st.id === currentStageId;
                  const nandBest = save.bestNandCounts[st.id];
                  const chipObj = st.rewardChip?.id ? save.customChips?.[st.rewardChip.id] : null;
                  const isProvisioned = Boolean(!cleared && chipObj?.provisioned);

                  const rightMetric = cleared
                    ? st.id === 'stage_00a' || st.id === 'stage_00b' || st.id === 'stage_00'
                      ? '物理'
                      : st.kind === 'ark8_os_program' || st.kind === 'ark8_program' || st.kind === 'assembly_program'
                        ? '稼働済'
                        : `${(nandBest ?? chipObj?.nandCount ?? '?').toLocaleString()} N`
                    : isProvisioned
                      ? '支給品'
                      : unlocked
                        ? '挑戦可'
                        : null;

                  const subText = cleared
                    ? st.id === 'stage_00a'
                      ? '自作クリア済 · じゃぐち / MOSFET'
                      : st.id === 'stage_00b'
                        ? '自作クリア済 · はいすい / プルアップ抵抗'
                        : st.id === 'stage_00'
                          ? '自作原板登録済 · NAND 物理スイッチ'
                          : st.kind === 'ark8_os_program'
                            ? st.chapter === 6
                              ? `UNIX環境稼働済 · ${st.rewardChip?.name || 'ARK-OS'}`
                              : st.chapter === 5
                                ? `カーネル稼働済 · ${st.rewardChip?.name || 'KERNEL'}`
                                : `OS対応16命令稼働済 · ${st.rewardChip?.name || 'ARK8_OS'}`
                            : st.kind === 'ark8_program'
                              ? `16bitプログラム稼働済 · ${st.rewardChip?.name || 'ARK8'}`
                              : st.kind === 'assembly_program'
                                ? `ROMプログラム稼働済 · ${st.rewardChip?.name || 'ASM'}`
                                : `自作チップ登録済 · ${st.rewardChip?.name || st.code}`
                    : isProvisioned
                      ? `支給品 [${st.rewardChip?.name}] で稼働中（自作可）`
                      : unlocked
                        ? 'タップして挑戦'
                        : '前のステージをクリアで解放';

                  return `
                    <button
                      type="button"
                      class="map-stage-btn ${cleared ? 'cleared' : isProvisioned ? 'provisioned' : ''} ${active ? 'active' : ''} ${!unlocked ? 'locked' : ''}"
                      data-stage-id="${st.id}"
                      ${!unlocked ? 'disabled' : ''}
                    >
                      <span class="map-code">${st.code}</span>
                      <span class="map-info">
                        <span class="map-name">${esc(cleared ? st.revealedTitle : st.title)}</span>
                        <span class="map-sub">${esc(subText)}</span>
                      </span>
                      <span class="map-row-right">
                        <span class="cdx-metric-pill ${cleared ? 'is-ok' : isProvisioned ? 'is-prov' : ''}">${rightMetric === null ? svgIcon('lock', 'xs') : esc(rightMetric)}</span>
                        ${unlocked ? '<span class="cdx-chevron">›</span>' : ''}
                      </span>
                    </button>
                  `;
                })
                .join('');

              return `
                <div class="map-act-group">
                  <div class="map-act-header" style="border-left-color:${act.color}">
                    <span class="map-act-roman" style="color:${act.color}">${act.roman}</span>
                    <span class="map-act-title">${esc(act.title)}</span>
                    <span class="map-act-sub">${esc(act.subtitle)}</span>
                  </div>
                  <div class="map-stage-list">${cards}</div>
                </div>
              `;
            })
            .join('');

          const edHtml = ch.ed
            ? `
              <button
                type="button"
                class="map-stage-btn map-story-btn is-ed ${ch.ed.unlocked ? '' : 'locked'}"
                id="${ch.ed.id}"
                data-map-story="${ch.ed.id}"
                style="--ch-accent:${ch.color}"
                ${ch.ed.unlocked ? '' : 'disabled'}
              >
                <span class="map-code map-story-code">${esc(ch.ed.code)}</span>
                <span class="map-info">
                  <span class="map-name">${esc(ch.ed.unlocked ? ch.ed.title : `${ch.short}エンディング`)}</span>
                  <span class="map-sub">${
                    ch.ed.unlocked
                      ? `${svgIcon('film', 'xs')}<span>エンディング物語を再生</span>`
                      : `${svgIcon('lock', 'xs')}<span>${esc(ch.ed.lockedSub)}</span>`
                  }</span>
                </span>
                <span class="map-row-right">
                  <span class="cdx-metric-pill ${ch.ed.unlocked ? 'is-story' : ''}">${ch.ed.unlocked ? '再生' : svgIcon('lock', 'xs')}</span>
                  ${ch.ed.unlocked ? '<span class="cdx-chevron">›</span>' : ''}
                </span>
              </button>
            `
            : '';

          const subStagesInCh = SUB_STAGES.filter((s) => s.chapter === ch.id);
          const subHtml = subStagesInCh.length
            ? (() => {
                const subCleared = subStagesInCh.filter((s) => clearedSet.has(s.id)).length;
                const subCards = subStagesInCh
                  .map((st) => {
                    const unlocked = isStageUnlocked(save, st.id);
                    const cleared = clearedSet.has(st.id);
                    const active = st.id === currentStageId;
                    const nandBest = save.bestNandCounts[st.id];
                    const chipObj = st.rewardChip?.id ? save.customChips?.[st.rewardChip.id] : null;
                    const rightMetric = cleared
                      ? `${(nandBest ?? chipObj?.nandCount ?? '?').toLocaleString()} N`
                      : unlocked
                        ? '任意'
                        : null;
                    const subText = cleared
                      ? `自作換装済 · ${st.rewardChip?.name || st.code}`
                      : unlocked
                        ? '任意挑戦可 · 本編進行には不要'
                        : st.unlockHint || '条件を満たすと解放';
                    return `
                      <button
                        type="button"
                        class="map-stage-btn is-sub ${cleared ? 'cleared' : ''} ${active ? 'active' : ''} ${!unlocked ? 'locked' : ''}"
                        data-stage-id="${st.id}"
                        ${!unlocked ? 'disabled' : ''}
                      >
                        <span class="map-code map-sub-code">${st.code}</span>
                        <span class="map-info">
                          <span class="map-name">${esc(cleared ? st.revealedTitle : st.title)}</span>
                          <span class="map-sub">${esc(subText)}</span>
                        </span>
                        <span class="map-row-right">
                          <span class="cdx-metric-pill ${cleared ? 'is-ok' : unlocked ? 'is-sub' : ''}">${rightMetric === null ? svgIcon('lock', 'xs') : esc(rightMetric)}</span>
                          ${unlocked ? '<span class="cdx-chevron">›</span>' : ''}
                        </span>
                      </button>
                    `;
                  })
                  .join('');
                return `
                  <div class="map-act-group is-sub">
                    <div class="map-act-header is-sub" style="border-left-color:#ffd166">
                      <span class="map-act-roman" style="color:#ffd166">EXTRA</span>
                      <span class="map-act-title">任意サブミッション：周辺機器の自作（${subCleared}/${subStagesInCh.length}）</span>
                      <span class="map-act-sub">キーボードASCII・フォントROM・VRAM/CRTを完全自作</span>
                    </div>
                    <div class="map-stage-list">${subCards}</div>
                  </div>
                `;
              })()
            : '';

          return `${bannerHtml}${opHtml}${actsHtml}${subHtml}${edHtml}`;
        })
        .join('');

      stagesHost.innerHTML = html;

      // Update active pill highlight
      this.bodyEl.querySelectorAll('.map-ch-filter-btn').forEach((btn) => {
        const val = btn.dataset.mapCh === 'all' ? 'all' : Number(btn.dataset.mapCh);
        btn.classList.toggle('active', val === selectedChapter);
      });

      // Bind stage buttons inside host
      stagesHost.querySelectorAll('[data-stage-id]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const sid = btn.dataset.stageId;
          this.close();
          onSelectStage(sid);
        });
      });

      // Bind chapter OP / ED cinematic cards inside host
      const storyHandlers = {};
      for (const ch of mapChapters) {
        if (ch.op) storyHandlers[ch.op.id] = ch.op.handler;
        if (ch.ed) storyHandlers[ch.ed.id] = ch.ed.handler;
      }
      stagesHost.querySelectorAll('[data-map-story]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = btn.dataset.mapStory;
          const fn = storyHandlers[id];
          if (!fn) return;
          this.close();
          fn();
        });
      });

      if (scrollToActive) {
        requestAnimationFrame(() => {
          stagesHost.querySelector('.map-stage-btn.active')?.scrollIntoView({ behavior: 'auto', block: 'center' });
        });
      }
    };

    renderMapStages({ scrollToActive: true });

    // Bind Chapter filter pills
    this.bodyEl.querySelectorAll('.map-ch-filter-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const raw = btn.dataset.mapCh;
        const next = raw === 'all' ? 'all' : Number(raw);
        if (next === selectedChapter) return;
        sound.playSwitch(true);
        selectedChapter = next;
        renderMapStages({ scrollToActive: false });
      });
    });

    this.bodyEl.querySelector('#btn-map-jump-cur')?.addEventListener('click', () => {
      sound.playSwitch(true);
      if (currentStageObj) {
        selectedChapter = getStageChapter(currentStageObj);
        renderMapStages({ scrollToActive: false });
      }
      requestAnimationFrame(() => {
        stagesHost.querySelector('.map-stage-btn.active')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
    });

    // Bind Sandbox button in quick row
    this.bodyEl.querySelector('.map-quick-row [data-stage-id="sandbox"]')?.addEventListener('click', () => {
      this.close();
      onSelectStage('sandbox');
    });

    this.bodyEl.querySelector('#btn-map-home')?.addEventListener('click', () => {
      this.close();
      onGoHome?.();
    });

    this.bodyEl.querySelector('#btn-reset-save')?.addEventListener('click', () => {
      sound.playSwitch(false);
      this.openConfirm({
        title: 'セーブデータの初期化',
        message: '進行状況と自作チップをすべて初期化して最初から始めますか？',
        subMessage: 'この操作は元に戻せません。プロローグから再スタートします。',
        confirmLabel: '初期化する',
        cancelLabel: 'やめる',
        danger: true,
        onConfirm: () => onResetSave(),
      });
    });
    this.footerEl.querySelector('[data-close-modal]')?.addEventListener('click', () => this.close());
  }

  // ===========================================================================
  // 6. ARCHIVE & ENCYCLOPEDIA: DIRECTORY LIST + FOCUSED DETAIL READER
  // ===========================================================================
  openCodex(
    saveOrUnlockedIds = [],
    {
      highlightIds = [],
      initialTab = null,
      initialModuleId = null,
      initialCodexId = null,
      onNextStage = null,
      nextStageLabel = '次のミッションへ進む ▸',
      onBackToVictory = null,
      onExportSilicon = null,
      onToast = null,
    } = {}
  ) {
    const isSaveObj = saveOrUnlockedIds && !Array.isArray(saveOrUnlockedIds) && typeof saveOrUnlockedIds === 'object';
    const save = isSaveObj
      ? saveOrUnlockedIds
      : {
          unlockedCodex: Array.isArray(saveOrUnlockedIds) ? saveOrUnlockedIds : [],
          clearedStages: [],
          customChips: {},
        };

    const unlockedSet = new Set(save.unlockedCodex || []);
    const clearedSet = new Set(save.clearedStages || []);
    const customChips = save.customChips || {};
    const highlightSet = new Set(highlightIds);

    const allHistoryEntries = Object.values(CODEX_ENTRIES);
    const unlockedHistoryEntries = allHistoryEntries.filter((e) => unlockedSet.has(e.id));
    const unlockedHistoryCount = unlockedHistoryEntries.length;

    const moduleEntries = MODULE_ENCYCLOPEDIA_IDS.map((id) => getGlossaryTerm(id)).filter(Boolean);
    const isModuleUnlocked = (term) => isModuleEncyclopediaUnlocked(term.id, isSaveObj ? save : null);
    const unlockedModules = moduleEntries.filter((m) => isModuleUnlocked(m));
    const unlockedModuleCount = unlockedModules.length;

    const ARCHIVE_CHAPTERS = [
      {
        id: 1,
        short: '第1章',
        title: '第一章：物理〜4bit CPU',
        color: '#ffbe6b',
        actIds: [0, 1, 2, 3, 4, 5],
        actLabels: ['PROLOGUE', 'ACT 0', 'ACT I', 'ACT II', 'ACT III', 'ACT IV', 'ACT V'],
      },
      {
        id: 2,
        short: '第2章',
        title: '第二章：青空とASM',
        color: '#56ccf2',
        actIds: [6, 7],
        actLabels: ['ACT VI', 'ACT VII'],
      },
      {
        id: 3,
        short: '第3章',
        title: '第三章：SRAM・8bit汎用機',
        color: '#52e3b6',
        actIds: [8, 9],
        actLabels: ['ACT VIII', 'ACT IX'],
      },
      {
        id: 4,
        short: '第4章',
        title: '第四章：OS対応PCハード',
        color: '#ff8cb0',
        actIds: [10, 11],
        actLabels: ['ACT X', 'ACT XI'],
      },
      {
        id: 5,
        short: '第5章',
        title: '第五章：OSカーネル中核',
        color: '#ff9f5a',
        actIds: [12, 13],
        actLabels: ['ACT XII', 'ACT XIII'],
      },
      {
        id: 6,
        short: '第6章',
        title: '第六章：UNIX / ARK-OS',
        color: '#ffd166',
        actIds: [14, 15],
        actLabels: ['ACT XIV', 'ACT XV'],
      },
      {
        id: 7,
        short: '第7章',
        title: '第七章：アセンブラ＆ミニC',
        color: '#ff8cb0',
        actIds: [16, 17],
        actLabels: ['ACT XVI', 'ACT XVII'],
      },
    ];

    const getChapterForActId = (actId) =>
      ARCHIVE_CHAPTERS.find((c) => c.actIds.includes(actId ?? 0)) || ARCHIVE_CHAPTERS[0];
    const getChapterForHistoryAct = (actLabel) =>
      ARCHIVE_CHAPTERS.find((c) => c.actLabels.includes(actLabel)) || ARCHIVE_CHAPTERS[0];
    const getActObj = (actId) => ACTS.find((a) => a.id === (actId ?? 0)) || ACTS[0];

    const canExportSilicon = Boolean(
      isChapter1Cleared(save) ||
        isChapter4Cleared(save) ||
        clearedSet.has('stage_21') ||
        clearedSet.has('stage_40') ||
        clearedSet.has('stage_52') ||
        clearedSet.has('stage_62') ||
        clearedSet.has('stage_68') ||
        customChips?.ARK4_CORE ||
        customChips?.ARK4_SYS ||
        customChips?.ARK8_SYS ||
        customChips?.ARK8_OS_HW
    );

    // Determine initial tab & whether to launch directly into Detail Reader
    let activeTab = initialTab || (highlightIds.length > 0 || initialCodexId ? 'history' : 'modules');
    let view = 'list';
    let selectedId = null;
    let selectedChapter = 'all';
    let searchQuery = '';
    let unlockedOnly = false;
    let savedListScrollTop = 0;

    if (initialModuleId) {
      const initMod = getGlossaryTerm(initialModuleId);
      if (initMod && isModuleUnlocked(initMod)) {
        activeTab = 'modules';
        view = 'detail';
        selectedId = initMod.id;
      }
    } else if (initialCodexId && unlockedSet.has(initialCodexId)) {
      activeTab = 'history';
      view = 'detail';
      selectedId = initialCodexId;
    } else if (highlightIds.length > 0) {
      const firstHit = highlightIds.find((hid) => unlockedSet.has(hid));
      if (firstHit) {
        activeTab = 'history';
        view = 'detail';
        selectedId = firstHit;
      }
    }

    // Unified cross-tab navigation history stack: Array<{ tab: 'modules'|'history', id: string, label: string }>
    const navHistory = [];

    const normalizeQuery = (q) => String(q || '').trim().toLowerCase();

    const matchesModule = (term, q) => {
      if (!q) return true;
      const act = getActObj(term.act);
      const hay = [
        term.id,
        term.title,
        term.reading,
        term.category,
        term.chipId,
        term.summary,
        term.analogy,
        act?.roman,
        act?.title,
        act?.subtitle,
        ...(term.pins?.inputs || []),
        ...(term.pins?.outputs || []),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    };

    const matchesHistory = (entry, q) => {
      if (!q) return true;
      const hay = [entry.id, entry.term, entry.subtitle, entry.year, entry.act, ...(entry.body || [])]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    };

    const getCompactMetric = (term) => {
      const cleared = term.stageId ? clearedSet.has(term.stageId) : true;
      const forged = term.chipId ? customChips[term.chipId] : null;
      const isProvisionedOnly = Boolean(!cleared && forged?.provisioned);
      if (isProvisionedOnly) return { text: '支給品', cls: 'is-prov' };
      if (forged) {
        const stats = resolveSiliconStats(forged, forged.circuit || null, customChips);
        if (term.chipId === 'NAND') return { text: `${stats.swCount} FET`, cls: 'is-ok' };
        if (stats.nandCount > 0) return { text: `${stats.nandCount.toLocaleString()} N`, cls: 'is-ok' };
        return { text: '自作済', cls: 'is-ok' };
      }
      if (cleared) return { text: '習得済', cls: 'is-ok' };
      return { text: '図解', cls: '' };
    };

    const footerHtml = onNextStage
      ? `
        <button class="btn btn-emerald" id="btn-codex-next">${esc(nextStageLabel)}</button>
        ${onBackToVictory ? `<button class="btn btn-ghost" id="btn-codex-back">クリア画面へ戻る</button>` : ''}
        <button class="btn btn-ghost" data-close-modal>閉じる</button>
      `
      : `<button class="btn btn-primary" data-close-modal>閉じる</button>`;

    // Render static shell ONCE so search input NEVER loses focus or breaks Japanese IME!
    const shellHtml = `
      <div id="codex-list-view" class="cdx-list-view ${view === 'list' ? '' : 'hidden'}">
        <div class="cdx-top-bar">
          <div class="cdx-seg" role="tablist" aria-label="図鑑カテゴリ">
            <button type="button" class="cdx-seg-btn ${activeTab === 'modules' ? 'active' : ''}" data-codex-tab="modules" role="tab" aria-selected="${activeTab === 'modules' ? 'true' : 'false'}">
              ${svgIcon('cpu', 'xs')}<span>モジュール</span><span class="cdx-seg-cnt">${unlockedModuleCount}/${moduleEntries.length}</span>
            </button>
            <button type="button" class="cdx-seg-btn ${activeTab === 'history' ? 'active' : ''}" data-codex-tab="history" role="tab" aria-selected="${activeTab === 'history' ? 'true' : 'false'}">
              ${svgIcon('scroll', 'xs')}<span>CS歴史</span><span class="cdx-seg-cnt">${unlockedHistoryCount}/${allHistoryEntries.length}</span>
            </button>
          </div>
          ${
            canExportSilicon
              ? `<button type="button" id="btn-codex-export-silicon" class="cdx-verilog-btn" title="Verilog HDL 実ネットリストを出力">${svgIcon('code', 'xs')}<span>Verilog</span></button>`
              : ''
          }
        </div>

        <div class="cdx-search-wrap">
          <span class="cdx-search-ico" aria-hidden="true">${svgIcon('search', 'xs')}</span>
          <input
            type="search"
            id="codex-search-input"
            class="cdx-search-input"
            placeholder="検索（MMU, NAND, fork, 1969...）"
            autocomplete="off"
            spellcheck="false"
          />
          <button type="button" id="btn-codex-search-clear" class="cdx-search-clear hidden" aria-label="検索をクリア">${svgIcon('x', 'xs')}</button>
        </div>

        <div id="codex-chapter-rail" class="cdx-chapter-rail" role="tablist" aria-label="章フィルタ"></div>

        <div class="cdx-meta-bar">
          <span id="codex-meta-count" class="cdx-meta-count"></span>
          <button type="button" id="btn-codex-unlocked-only" class="cdx-filter-toggle" aria-pressed="false">
            <span class="cdx-toggle-dot"></span>取得済のみ
          </button>
        </div>

        <div id="codex-list-host" class="cdx-list-host"></div>
      </div>

      <div id="codex-detail-view" class="cdx-detail-view ${view === 'detail' ? '' : 'hidden'}">
        <div id="codex-reader-nav" class="cdx-reader-nav"></div>
        <div id="codex-detail-host" class="cdx-detail-host"></div>
      </div>
    `;

    this.open({
      title: `アーク7 技術・歴史図鑑`,
      bodyHtml: shellHtml,
      footerHtml,
    });

    const listViewEl = this.bodyEl.querySelector('#codex-list-view');
    const detailViewEl = this.bodyEl.querySelector('#codex-detail-view');
    const chapterRailEl = this.bodyEl.querySelector('#codex-chapter-rail');
    const metaCountEl = this.bodyEl.querySelector('#codex-meta-count');
    const listHostEl = this.bodyEl.querySelector('#codex-list-host');
    const readerNavEl = this.bodyEl.querySelector('#codex-reader-nav');
    const detailHostEl = this.bodyEl.querySelector('#codex-detail-host');
    const searchInputEl = this.bodyEl.querySelector('#codex-search-input');
    const searchClearBtn = this.bodyEl.querySelector('#btn-codex-search-clear');
    const unlockedToggleBtn = this.bodyEl.querySelector('#btn-codex-unlocked-only');

    const getOrderedUnlockedIdsForTab = (tab) => {
      const q = normalizeQuery(searchQuery);
      if (tab === 'modules') {
        return moduleEntries
          .filter((term) => {
            if (!isModuleUnlocked(term)) return false;
            if (selectedChapter !== 'all' && getChapterForActId(term.act).id !== selectedChapter) return false;
            return matchesModule(term, q);
          })
          .map((m) => m.id);
      }
      return allHistoryEntries
        .filter((entry) => {
          if (!unlockedSet.has(entry.id)) return false;
          if (selectedChapter !== 'all' && getChapterForHistoryAct(entry.act).id !== selectedChapter) return false;
          return matchesHistory(entry, q);
        })
        .map((e) => e.id);
    };

    const renderChapterRail = () => {
      const isModTab = activeTab === 'modules';
      const totalUnlocked = isModTab ? unlockedModuleCount : unlockedHistoryCount;
      const totalAll = isModTab ? moduleEntries.length : allHistoryEntries.length;

      const pillsHtml = [
        `
          <button type="button" class="cdx-ch-pill ${selectedChapter === 'all' ? 'active' : ''}" data-cdx-ch="all">
            <span>すべて</span>
            <span class="cdx-ch-cnt">${totalUnlocked}/${totalAll}</span>
          </button>
        `,
        ...ARCHIVE_CHAPTERS.map((ch) => {
          const items = isModTab
            ? moduleEntries.filter((m) => ch.actIds.includes(m.act ?? 0))
            : allHistoryEntries.filter((e) => ch.actLabels.includes(e.act));
          const uCnt = isModTab
            ? items.filter((m) => isModuleUnlocked(m)).length
            : items.filter((e) => unlockedSet.has(e.id)).length;
          return `
            <button
              type="button"
              class="cdx-ch-pill ${selectedChapter === ch.id ? 'active' : ''} ${uCnt === 0 ? 'is-locked' : ''}"
              data-cdx-ch="${ch.id}"
              style="--ch-accent:${ch.color}"
            >
              <span class="cdx-ch-dot"></span>
              <span>${ch.short}</span>
              <span class="cdx-ch-cnt">${uCnt}/${items.length}</span>
            </button>
          `;
        }),
      ].join('');

      chapterRailEl.innerHTML = pillsHtml;
      chapterRailEl.querySelectorAll('[data-cdx-ch]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const raw = btn.dataset.cdxCh;
          const next = raw === 'all' ? 'all' : Number(raw);
          if (next === selectedChapter) return;
          sound.playSwitch(true);
          selectedChapter = next;
          renderChapterRail();
          renderListHost();
        });
      });
    };

    const renderListHost = () => {
      const q = normalizeQuery(searchQuery);
      searchClearBtn.classList.toggle('hidden', q.length === 0);
      unlockedToggleBtn.classList.toggle('active', unlockedOnly);
      unlockedToggleBtn.setAttribute('aria-pressed', unlockedOnly ? 'true' : 'false');

      // Update segmented tab active state
      this.bodyEl.querySelectorAll('[data-codex-tab]').forEach((btn) => {
        const isAct = btn.dataset.codexTab === activeTab;
        btn.classList.toggle('active', isAct);
        btn.setAttribute('aria-selected', isAct ? 'true' : 'false');
      });

      if (activeTab === 'modules') {
        let shownUnlocked = 0;
        let shownLocked = 0;
        const visibleActs = ACTS.filter((act) => {
          if (selectedChapter !== 'all' && getChapterForActId(act.id).id !== selectedChapter) return false;
          return moduleEntries.some((m) => (m.act ?? 0) === act.id);
        });

        const sectionsHtml = visibleActs
          .map((act) => {
            const actMods = moduleEntries.filter((m) => (m.act ?? 0) === act.id);
            const unlockedInAct = actMods.filter((m) => isModuleUnlocked(m));
            const lockedInAct = actMods.filter((m) => !isModuleUnlocked(m));

            const matchedUnlocked = unlockedInAct.filter((m) => matchesModule(m, q));
            const includeLocked = !unlockedOnly && !q && lockedInAct.length > 0;

            if (matchedUnlocked.length === 0 && !includeLocked) return '';

            shownUnlocked += matchedUnlocked.length;
            if (includeLocked) shownLocked += lockedInAct.length;

            const rowsHtml = matchedUnlocked
              .map((term) => {
                const metric = getCompactMetric(term);
                const cleanCat = String(term.category || '').replace(/^ACT\s+[0-9IVX]+\s*·\s*/i, '');
                const subLine = [cleanCat, term.reading].filter(Boolean).join(' · ');
                return `
                  <button
                    type="button"
                    class="cdx-row"
                    data-open-module="${esc(term.id)}"
                    data-module-id="${esc(term.id)}"
                    style="--row-accent:${esc(act.color)}"
                  >
                    <span class="cdx-row-bar"></span>
                    <span class="cdx-row-main">
                      <span class="cdx-row-title">${esc(term.title)}</span>
                      <span class="cdx-row-sub">${esc(subLine || term.summary)}</span>
                    </span>
                    <span class="cdx-row-right">
                      <span class="cdx-metric-pill ${metric.cls}">${esc(metric.text)}</span>
                      <span class="cdx-chevron">›</span>
                    </span>
                  </button>
                `;
              })
              .join('');

            const lockedSummaryHtml = includeLocked
              ? `
                <div class="cdx-locked-summary">
                  <span class="cdx-locked-ico">${svgIcon('lock', 'xs')}</span>
                  <span class="cdx-locked-msg">
                    ${
                      unlockedInAct.length === 0
                        ? `未解放モジュール ${lockedInAct.length}件（${esc(lockedInAct[0]?.unlockLabel || '進行で解放')}）`
                        : `未解放モジュール あと${lockedInAct.length}件（進行で解放）`
                    }
                  </span>
                </div>
              `
              : '';

            return `
              <section class="cdx-group" data-act-group="${act.id}">
                <div class="cdx-group-head">
                  <span class="cdx-group-roman" style="color:${esc(act.color)}">${esc(act.roman)}</span>
                  <span class="cdx-group-title">${esc(act.title)}</span>
                  <span class="cdx-group-cnt ${unlockedInAct.length > 0 ? 'has-unlocked' : ''}">${unlockedInAct.length}/${actMods.length}</span>
                </div>
                <div class="cdx-group-rows">
                  ${rowsHtml}
                  ${lockedSummaryHtml}
                </div>
              </section>
            `;
          })
          .filter(Boolean)
          .join('');

        metaCountEl.textContent = q
          ? `「${searchQuery.trim()}」の検索結果：${shownUnlocked}件`
          : selectedChapter === 'all'
            ? `モジュール ${unlockedModuleCount}/${moduleEntries.length} 取得済${unlockedOnly ? '（取得済のみ）' : ''}`
            : `${ARCHIVE_CHAPTERS.find((c) => c.id === selectedChapter)?.short || ''} · ${shownUnlocked}件取得済${shownLocked > 0 ? ` / 未解放${shownLocked}件` : ''}`;

        listHostEl.innerHTML =
          sectionsHtml ||
          `
            <div class="cdx-empty">
              <div class="cdx-empty-title">${q ? `「${esc(searchQuery.trim())}」に一致するモジュールがありません` : '該当する取得済モジュールがありません'}</div>
              <button type="button" class="cdx-empty-reset" id="btn-cdx-reset-filter">フィルタをリセット</button>
            </div>
          `;
      } else {
        // CS History Directory grouped by Chapter
        let shownUnlocked = 0;
        let shownLocked = 0;
        const visibleChapters =
          selectedChapter === 'all' ? ARCHIVE_CHAPTERS : ARCHIVE_CHAPTERS.filter((c) => c.id === selectedChapter);

        const sectionsHtml = visibleChapters
          .map((ch) => {
            const entriesInCh = allHistoryEntries.filter((e) => ch.actLabels.includes(e.act));
            const unlockedInCh = entriesInCh.filter((e) => unlockedSet.has(e.id));
            const lockedInCh = entriesInCh.filter((e) => !unlockedSet.has(e.id));

            const matchedUnlocked = unlockedInCh.filter((e) => matchesHistory(e, q));
            const includeLocked = !unlockedOnly && !q && lockedInCh.length > 0;

            if (matchedUnlocked.length === 0 && !includeLocked) return '';

            shownUnlocked += matchedUnlocked.length;
            if (includeLocked) shownLocked += lockedInCh.length;

            const rowsHtml = matchedUnlocked
              .map((entry) => {
                const isNew = highlightSet.has(entry.id);
                return `
                  <button
                    type="button"
                    class="cdx-row ${isNew ? 'is-new' : ''}"
                    data-open-codex="${esc(entry.id)}"
                    data-codex-id="${esc(entry.id)}"
                    style="--row-accent:${esc(ch.color)}"
                  >
                    <span class="cdx-row-bar"></span>
                    <span class="cdx-row-main">
                      <span class="cdx-row-title">${esc(entry.term)}${isNew ? ' <span class="codex-new-badge">NEW!</span>' : ''}</span>
                      <span class="cdx-row-sub">${esc(entry.act)} · ${esc(entry.subtitle)}</span>
                    </span>
                    <span class="cdx-row-right">
                      <span class="cdx-metric-pill is-year">${esc(entry.year)}</span>
                      <span class="cdx-chevron">›</span>
                    </span>
                  </button>
                `;
              })
              .join('');

            const lockedSummaryHtml = includeLocked
              ? `
                <div class="cdx-locked-summary">
                  <span class="cdx-locked-ico">${svgIcon('lock', 'xs')}</span>
                  <span class="cdx-locked-msg">
                    ${
                      unlockedInCh.length === 0
                        ? `未解読アーカイブ ${lockedInCh.length}件（対応回路のクリアで解放）`
                        : `未解読アーカイブ あと${lockedInCh.length}件（対応回路のクリアで解放）`
                    }
                  </span>
                </div>
              `
              : '';

            return `
              <section class="cdx-group" data-ch-group="${ch.id}">
                <div class="cdx-group-head">
                  <span class="cdx-group-roman" style="color:${esc(ch.color)}">${esc(ch.short)}</span>
                  <span class="cdx-group-title">${esc(ch.title.replace(/^第.+章：/, ''))}</span>
                  <span class="cdx-group-cnt ${unlockedInCh.length > 0 ? 'has-unlocked' : ''}">${unlockedInCh.length}/${entriesInCh.length}</span>
                </div>
                <div class="cdx-group-rows">
                  ${rowsHtml}
                  ${lockedSummaryHtml}
                </div>
              </section>
            `;
          })
          .filter(Boolean)
          .join('');

        metaCountEl.textContent = q
          ? `「${searchQuery.trim()}」の検索結果：${shownUnlocked}件`
          : selectedChapter === 'all'
            ? `CS歴史アーカイブ ${unlockedHistoryCount}/${allHistoryEntries.length} 解読済${unlockedOnly ? '（解読済のみ）' : ''}`
            : `${ARCHIVE_CHAPTERS.find((c) => c.id === selectedChapter)?.short || ''} · ${shownUnlocked}件解読済${shownLocked > 0 ? ` / 未解読${shownLocked}件` : ''}`;

        listHostEl.innerHTML =
          sectionsHtml ||
          `
            <div class="cdx-empty">
              <div class="cdx-empty-title">${q ? `「${esc(searchQuery.trim())}」に一致するアーカイブがありません` : '該当する解読済アーカイブがありません'}</div>
              <button type="button" class="cdx-empty-reset" id="btn-cdx-reset-filter">フィルタをリセット</button>
            </div>
          `;
      }

      // Bind row clicks inside list host
      listHostEl.querySelectorAll('[data-open-module]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = btn.dataset.openModule;
          if (!id) return;
          sound.playSwitch(true);
          savedListScrollTop = this.bodyEl.scrollTop;
          navHistory.length = 0;
          activeTab = 'modules';
          selectedId = id;
          openDetailView();
        });
      });

      listHostEl.querySelectorAll('[data-open-codex]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = btn.dataset.openCodex;
          if (!id) return;
          sound.playSwitch(true);
          savedListScrollTop = this.bodyEl.scrollTop;
          navHistory.length = 0;
          activeTab = 'history';
          selectedId = id;
          openDetailView();
        });
      });

      listHostEl.querySelector('#btn-cdx-reset-filter')?.addEventListener('click', () => {
        sound.playSwitch(false);
        searchQuery = '';
        searchInputEl.value = '';
        selectedChapter = 'all';
        unlockedOnly = false;
        renderChapterRail();
        renderListHost();
      });
    };

    const openListView = ({ restoreScroll = true } = {}) => {
      this.diagramGroup.unmountAll();
      view = 'list';
      detailViewEl.classList.add('hidden');
      listViewEl.classList.remove('hidden');
      renderChapterRail();
      renderListHost();
      if (restoreScroll) {
        requestAnimationFrame(() => {
          this.bodyEl.scrollTop = savedListScrollTop;
        });
      }
    };

    const openDetailView = () => {
      this.diagramGroup.unmountAll();
      view = 'detail';
      listViewEl.classList.add('hidden');
      detailViewEl.classList.remove('hidden');

      const prevNav = navHistory.length > 0 ? navHistory[navHistory.length - 1] : null;
      readerNavEl.innerHTML = `
        <button type="button" id="btn-codex-to-list" class="cdx-nav-btn">◂ 一覧へ</button>
        ${
          prevNav
            ? `<button type="button" id="btn-codex-history-back" class="cdx-nav-btn is-prev">↩ ${svgIcon(prevNav.tab === 'modules' ? 'zap' : 'scroll', 'xs')} ${esc(prevNav.label)}</button>`
            : `<span class="cdx-nav-crumb">${activeTab === 'modules' ? `${svgIcon('zap', 'xs')} モジュール図鑑` : `${svgIcon('scroll', 'xs')} CS歴史アーカイブ`}</span>`
        }
      `;

      // Compute neighbor stepper list (filtered first, fallback to full unlocked list)
      let orderedIds = getOrderedUnlockedIdsForTab(activeTab);
      if (!orderedIds.includes(selectedId)) {
        orderedIds =
          activeTab === 'modules' ? unlockedModules.map((m) => m.id) : unlockedHistoryEntries.map((e) => e.id);
      }
      const curIdx = orderedIds.indexOf(selectedId);
      const prevNeighborId = curIdx > 0 ? orderedIds[curIdx - 1] : null;
      const nextNeighborId = curIdx >= 0 && curIdx < orderedIds.length - 1 ? orderedIds[curIdx + 1] : null;

      const getShortLabel = (tab, id) => {
        if (!id) return '';
        if (tab === 'modules') {
          const t = getGlossaryTerm(id);
          return t ? t.title.split('（')[0] : id;
        }
        const e = CODEX_ENTRIES[id];
        return e ? e.term.split('（')[0] : id;
      };

      const pagerHtml =
        prevNeighborId || nextNeighborId
          ? `
            <div class="cdx-detail-pager">
              ${
                prevNeighborId
                  ? `<button type="button" class="cdx-pager-btn" data-step-id="${esc(prevNeighborId)}">
                      <span class="cdx-pager-dir">◂ 前へ</span>
                      <span class="cdx-pager-lbl">${esc(getShortLabel(activeTab, prevNeighborId))}</span>
                    </button>`
                  : `<span class="cdx-pager-spacer"></span>`
              }
              ${
                nextNeighborId
                  ? `<button type="button" class="cdx-pager-btn is-next" data-step-id="${esc(nextNeighborId)}">
                      <span class="cdx-pager-dir">次へ ▸</span>
                      <span class="cdx-pager-lbl">${esc(getShortLabel(activeTab, nextNeighborId))}</span>
                    </button>`
                  : `<span class="cdx-pager-spacer"></span>`
              }
            </div>
          `
          : '';

      if (activeTab === 'modules') {
        const term = getGlossaryTerm(selectedId);
        if (!term || !isModuleUnlocked(term)) {
          openListView({ restoreScroll: false });
          return;
        }
        const act = getActObj(term.act);
        const cleared = term.stageId ? clearedSet.has(term.stageId) : true;
        const forged = term.chipId ? customChips[term.chipId] : null;
        const isProvisionedOnly = Boolean(!cleared && forged?.provisioned);
        const forgedSilicon = forged ? resolveSiliconStats(forged, forged.circuit || null, customChips) : null;

        const detailBadge = isProvisionedOnly
          ? `<span class="mod-status-badge provisioned">${svgIcon('box', 'xs')} 標準支給品（未自作）</span>`
          : forged
            ? `<span class="mod-status-badge forged">${svgIcon('check', 'xs')} 自作チップ登録済</span>`
            : cleared
              ? `<span class="mod-status-badge cleared">${svgIcon('check', 'xs')} クリア・習得済</span>`
              : `<span class="mod-status-badge">${svgIcon('bookOpen', 'xs')} 動的図解</span>`;

        const siliconSpecsHtml = forgedSilicon
          ? `
            <div class="cdx-bom-grid">
              ${
                term.chipId !== 'NAND'
                  ? `<div class="cdx-bom-cell"><span class="cdx-bom-k">実効ゲート</span><span class="cdx-bom-v">${forgedSilicon.nandCount.toLocaleString()} <small>NAND</small></span></div>`
                  : ''
              }
              <div class="cdx-bom-cell"><span class="cdx-bom-k">MOSFET</span><span class="cdx-bom-v is-em">${forgedSilicon.swCount.toLocaleString()} <small>個</small></span></div>
              <div class="cdx-bom-cell"><span class="cdx-bom-k">プルアップ抵抗</span><span class="cdx-bom-v">${forgedSilicon.pullCount.toLocaleString()} <small>本</small></span></div>
            </div>
          `
          : '';

        const pinsHtml = term.pins
          ? `
            <div class="gp-pins-wrap cdx-detail-pins">
              <span class="gp-pin-pill in">入力: <b>${esc((term.pins.inputs || []).join(', '))}</b></span>
              <span class="gp-pin-pill out">出力: <b>${esc((term.pins.outputs || []).join(', '))}</b></span>
            </div>
          `
          : '';

        const diagramHtml = term.anim
          ? `
            <div class="cdx-detail-section">
              <div class="cdx-sec-lbl">${svgIcon('zap', 'xs')} 動作アニメーション図解</div>
              <div class="vc-live-wrap codex-diagram-wrap">
                <canvas class="vc-live-canvas codex-live-canvas" data-anim="${esc(term.anim)}" aria-label="${esc(term.title)} 動く図解"></canvas>
              </div>
            </div>
          `
          : '';

        const inspectBtnHtml =
          forged && term.chipId
            ? `
              <div class="codex-inspect-row">
                <button type="button" class="mini-inspect-btn" data-inspect-chip="${esc(term.chipId)}" data-from-module="${esc(term.id)}">
                  ${svgIcon('search', 'xs')} あなたが設計した [${esc(forged.name || term.chipId)}] の内部回路を見る ▸
                </button>
              </div>
            `
            : '';

        const linkedCodexEntries = (term.codexIds || []).map((cid) => CODEX_ENTRIES[cid]).filter(Boolean);
        const codexCrossLinkHtml =
          linkedCodexEntries.length > 0
            ? `
              <div class="codex-crosslink-box">
                <div class="codex-crosslink-lbl">${svgIcon('scroll', 'xs')} CS歴史図鑑（歴史・物理アーカイブ）</div>
                <div class="codex-crosslink-list">
                  ${linkedCodexEntries
                    .map((entry) => {
                      const isHistoryOpen = unlockedSet.has(entry.id);
                      if (!isHistoryOpen) {
                        return `<div class="cdx-locked-summary"><span class="cdx-locked-ico">${svgIcon('lock', 'xs')}</span><span class="cdx-locked-msg">[${esc(entry.act)}] 未解読アーカイブ（対応回路クリアで解放）</span></div>`;
                      }
                      return `
                        <button
                          type="button"
                          class="codex-crosslink-btn to-history"
                          data-jump-codex="${esc(entry.id)}"
                          data-from-module="${esc(term.id)}"
                        >
                          ${svgIcon('scroll', 'xs')} ${esc(entry.term)} (${esc(entry.year)}) を読む ▸
                        </button>
                      `;
                    })
                    .join('')}
                </div>
              </div>
            `
            : '';

        const relatedTerms = (term.related || []).map((rid) => getGlossaryTerm(rid)).filter(Boolean);
        const relatedHtml =
          relatedTerms.length > 0
            ? `
              <div class="codex-related-row">
                <span class="codex-related-lbl">関連解説：</span>
                ${relatedTerms
                  .map((rel) => {
                    const isMod = MODULE_ENCYCLOPEDIA_IDS.includes(rel.id);
                    const relOpen = isMod
                      ? isModuleUnlocked(rel)
                      : isGlossaryTermUnlocked(rel.id, isSaveObj ? save : null);
                    if (!relOpen) {
                      return `<span class="gp-related-chip locked">${svgIcon('lock', 'xs')} 未取得（${esc(rel.unlockLabel || '進行で解放')}）</span>`;
                    }
                    return `
                      <button type="button" class="gp-related-chip" data-jump-term="${esc(rel.id)}" data-from-module="${esc(term.id)}">
                        ${svgIcon(isMod ? 'zap' : 'bookOpen', 'xs')} ${esc(rel.title.split('（')[0])}
                      </button>
                    `;
                  })
                  .join('')}
              </div>
            `
            : '';

        // Direct 1-tap Semantic Zoom button for both forged circuit chips (>=2 layers)
        // AND Chapter 5–7 OS/UNIX/Compiler software modules running on live ARK8_OS_HW!
        let szBtnHtml = '';
        let szTargetChip = null;
        let szCrtText = '';
        if (term.chipId && buildSemanticZoomChain(term.chipId, customChips).length >= 2) {
          szTargetChip = term.chipId;
          szBtnHtml = `<button type="button" class="sz-launch-btn" data-cdx-sz="${esc(szTargetChip)}">${svgIcon('search', 'xs')} <span>このチップの実回路をセマンティックズーム（MOSFETまで潜る）</span></button>`;
        } else if ((term.act ?? 0) >= 12 && customChips?.ARK8_OS_HW?.circuit) {
          szTargetChip = 'ARK8_OS_HW';
          const modStage = STAGES.find((s) => s.id === term.stageId);
          szCrtText = modStage?.asmProgramSpec?.targetCrt || term.title.split('（')[0];
          szBtnHtml = `<button type="button" class="sz-launch-btn" data-cdx-sz="${esc(szTargetChip)}" data-cdx-sz-crt="${esc(szCrtText)}">${svgIcon('search', 'xs')} <span>このソフトが動く実機 ARK8_OS_HW をセマンティックズーム（MOSFETまで潜る）</span></button>`;
        }

        const cleanDetailCat = String(term.category || '').replace(/^ACT\s+[0-9IVX]+\s*·\s*/i, '');
        detailHostEl.innerHTML = `
          <article class="cdx-article" data-module-id="${esc(term.id)}" style="--art-accent:${esc(act.color)}">
            <header class="cdx-art-head">
              <div class="cdx-art-kicker">
                <span class="cdx-art-act" style="color:${esc(act.color)}">${esc(act.roman)}</span>
                ${cleanDetailCat ? `<span class="cdx-art-cat">${esc(cleanDetailCat)}</span>` : ''}
                ${detailBadge}
              </div>
              <h3 class="cdx-art-title">${esc(term.title)}</h3>
              ${term.reading ? `<div class="cdx-art-reading">${esc(term.reading)}</div>` : ''}
            </header>

            ${siliconSpecsHtml}
            ${pinsHtml}
            ${diagramHtml}

            <div class="cdx-art-prose">
              <p>${esc(term.summary)}</p>
            </div>

            ${
              term.analogy
                ? `
                  <div class="gp-analogy-wrap cdx-art-analogy">
                    <div class="gp-analogy-lbl">${svgIcon('lightbulb', 'xs')} たとえるなら</div>
                    <div class="gp-analogy">${esc(term.analogy)}</div>
                  </div>
                `
                : ''
            }

            ${szBtnHtml}
            ${inspectBtnHtml}
            ${codexCrossLinkHtml}
            ${relatedHtml}
            ${pagerHtml}
          </article>
        `;

        // Mount ONLY this single article's live interactive canvas!
        this.diagramGroup.mountAll(detailHostEl);
      } else {
        // CS History Detail Reader
        const entry = CODEX_ENTRIES[selectedId];
        if (!entry || !unlockedSet.has(entry.id)) {
          openListView({ restoreScroll: false });
          return;
        }
        const ch = getChapterForHistoryAct(entry.act);
        const isNew = highlightSet.has(entry.id);
        const linkedModules = getModulesForCodexId(entry.id);

        const moduleCrossLinkHtml =
          linkedModules.length > 0
            ? `
              <div class="codex-crosslink-box">
                <div class="codex-crosslink-lbl">${svgIcon('zap', 'xs')} 対応モジュール（動く図解・回路仕様）</div>
                <div class="codex-crosslink-list">
                  ${linkedModules
                    .map((mod) => {
                      const modOpen = isModuleUnlocked(mod);
                      if (!modOpen) {
                        return `<span class="gp-related-chip locked">${svgIcon('lock', 'xs')} ${esc(mod.unlockLabel || '未取得モジュール')}</span>`;
                      }
                      return `
                        <button
                          type="button"
                          class="codex-crosslink-btn to-module"
                          data-jump-module="${esc(mod.id)}"
                          data-from-codex="${esc(entry.id)}"
                        >
                          ${svgIcon('zap', 'xs')} ${esc(mod.title)}（動的図解を見る）▸
                        </button>
                      `;
                    })
                    .join('')}
                </div>
              </div>
            `
            : '';

        detailHostEl.innerHTML = `
          <article class="cdx-article is-history" data-codex-id="${esc(entry.id)}" style="--art-accent:${esc(ch.color)}">
            <header class="cdx-art-head">
              <div class="cdx-art-kicker">
                <span class="cdx-art-act" style="color:${esc(ch.color)}">${esc(entry.act)}</span>
                <span class="cdx-metric-pill is-year">${esc(entry.year)}</span>
                ${isNew ? '<span class="codex-new-badge">NEW!</span>' : ''}
              </div>
              <h3 class="cdx-art-title">${esc(entry.term)}</h3>
              ${entry.subtitle ? `<div class="cdx-art-subtitle">${esc(entry.subtitle)}</div>` : ''}
            </header>

            <div class="cdx-art-prose">
              ${entry.body.map((p) => `<p>${esc(p)}</p>`).join('')}
            </div>

            ${moduleCrossLinkHtml}
            ${pagerHtml}
          </article>
        `;
      }

      // Bind Reader Nav buttons
      readerNavEl.querySelector('#btn-codex-to-list')?.addEventListener('click', () => {
        sound.playSwitch(false);
        navHistory.length = 0;
        openListView({ restoreScroll: true });
      });

      readerNavEl.querySelector('#btn-codex-history-back')?.addEventListener('click', () => {
        if (navHistory.length === 0) return;
        sound.playSwitch(false);
        const prev = navHistory.pop();
        activeTab = prev.tab;
        selectedId = prev.id;
        openDetailView();
      });

      // Bind Prev/Next Article Stepper
      detailHostEl.querySelectorAll('[data-step-id]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const nextId = btn.dataset.stepId;
          if (!nextId) return;
          sound.playSwitch(true);
          selectedId = nextId;
          openDetailView();
        });
      });

      // Bind Cross-Link: Module -> CS History Codex ([data-jump-codex])
      detailHostEl.querySelectorAll('[data-jump-codex]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const targetCodexId = btn.dataset.jumpCodex;
          const fromModuleId = btn.dataset.fromModule;
          if (!targetCodexId || !unlockedSet.has(targetCodexId)) return;
          sound.playSwitch(true);
          if (fromModuleId) {
            const fromTerm = getGlossaryTerm(fromModuleId);
            navHistory.push({
              tab: 'modules',
              id: fromModuleId,
              label: fromTerm ? fromTerm.title.split('（')[0] : fromModuleId,
            });
          }
          activeTab = 'history';
          selectedId = targetCodexId;
          openDetailView();
        });
      });

      // Bind Cross-Link: CS History Codex -> Module ([data-jump-module])
      detailHostEl.querySelectorAll('[data-jump-module]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const targetModuleId = btn.dataset.jumpModule;
          const fromCodexId = btn.dataset.fromCodex;
          const targetTerm = getGlossaryTerm(targetModuleId);
          if (!targetTerm || !isModuleUnlocked(targetTerm)) return;
          sound.playSwitch(true);
          if (fromCodexId) {
            const fromEntry = CODEX_ENTRIES[fromCodexId];
            navHistory.push({
              tab: 'history',
              id: fromCodexId,
              label: fromEntry ? fromEntry.term.split('（')[0] : fromCodexId,
            });
          }
          activeTab = 'modules';
          selectedId = targetModuleId;
          openDetailView();
        });
      });

      // Bind Related Module / Glossary Term jump chips ([data-jump-term])
      detailHostEl.querySelectorAll('[data-jump-term]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const targetId = btn.dataset.jumpTerm;
          const fromId = btn.dataset.fromModule;
          if (!targetId) return;
          sound.playSwitch(true);
          if (MODULE_ENCYCLOPEDIA_IDS.includes(targetId)) {
            const targetTerm = getGlossaryTerm(targetId);
            if (!targetTerm || !isModuleUnlocked(targetTerm)) return;
            if (fromId && fromId !== targetId) {
              const fromTerm = getGlossaryTerm(fromId);
              navHistory.push({
                tab: 'modules',
                id: fromId,
                label: fromTerm ? fromTerm.title.split('（')[0] : fromId,
              });
            }
            activeTab = 'modules';
            selectedId = targetId;
            openDetailView();
          } else {
            if (!isGlossaryTermUnlocked(targetId, isSaveObj ? save : null)) return;
            glossaryPopover.open(targetId);
          }
        });
      });

      // Bind direct 1-tap Semantic Zoom button in Module Encyclopedia detail view
      detailHostEl.querySelectorAll('[data-cdx-sz]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const rootChipId = btn.dataset.cdxSz;
          const crtText = btn.dataset.cdxSzCrt || '';
          const mod = getGlossaryTerm(selectedId);
          if (!rootChipId) return;
          this.semanticZoom.open(rootChipId, customChips, {
            contextTitle: mod?.title || rootChipId,
            crtText,
            boardSwCount: rootChipId === 'ARK8_OS_HW' ? 19446 : null,
            closeLabel: '図鑑へ戻る',
          });
        });
      });

      // Bind "自分の設計回路を見る" button
      detailHostEl.querySelectorAll('[data-inspect-chip]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const chipId = btn.dataset.inspectChip;
          const fromModuleId = btn.dataset.fromModule;
          if (!chipId) return;
          sound.playSwitch(true);
          this.openChipInspector(chipId, customChips, {
            onBack: () => {
              this.openCodex(saveOrUnlockedIds, {
                highlightIds,
                initialTab: 'modules',
                initialModuleId: fromModuleId || null,
                onNextStage,
                nextStageLabel,
                onBackToVictory,
                onExportSilicon,
                onToast,
              });
            },
          });
        });
      });

      this.bodyEl.scrollTop = 0;
    };

    // Bind static shell events ONCE
    this.bodyEl.querySelector('#btn-codex-export-silicon')?.addEventListener('click', () => {
      sound.playSwitch(true);
      if (onExportSilicon) {
        onExportSilicon();
      } else {
        this.openSiliconExport(customChips, {
          onToast,
          backLabel: '◂ 図鑑へ戻る',
          onBack: () => {
            this.openCodex(saveOrUnlockedIds, {
              highlightIds,
              initialTab: activeTab,
              initialModuleId: view === 'detail' && activeTab === 'modules' ? selectedId : null,
              initialCodexId: view === 'detail' && activeTab === 'history' ? selectedId : null,
              onNextStage,
              nextStageLabel,
              onBackToVictory,
              onExportSilicon,
              onToast,
            });
          },
        });
      }
    });

    this.bodyEl.querySelectorAll('[data-codex-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextTab = btn.dataset.codexTab;
        if (!nextTab || nextTab === activeTab) return;
        sound.playSwitch(true);
        activeTab = nextTab;
        savedListScrollTop = 0;
        renderChapterRail();
        renderListHost();
      });
    });

    searchInputEl?.addEventListener('input', () => {
      searchQuery = searchInputEl.value;
      renderListHost();
    });

    searchClearBtn?.addEventListener('click', () => {
      sound.playSwitch(false);
      searchQuery = '';
      searchInputEl.value = '';
      renderListHost();
      searchInputEl.focus();
    });

    unlockedToggleBtn?.addEventListener('click', () => {
      sound.playSwitch(!unlockedOnly);
      unlockedOnly = !unlockedOnly;
      renderListHost();
    });

    this.footerEl.querySelector('#btn-codex-next')?.addEventListener('click', () => {
      this.close();
      onNextStage?.();
    });
    this.footerEl.querySelector('#btn-codex-back')?.addEventListener('click', () => {
      onBackToVictory?.();
    });
    this.footerEl.querySelector('[data-close-modal]')?.addEventListener('click', () => this.close());

    // Initial render
    if (view === 'detail' && selectedId) {
      openDetailView();
    } else {
      openListView({ restoreScroll: false });
    }
  }

  // ===========================================================================
  // 7. WORKBENCH MODULE & CUSTOM CHIP INSPECTOR (LIVE DIAGRAM + LIVE INTERNAL CIRCUIT)
  // ===========================================================================
  openPhysicsPartInfo(part) {
    if (!part) return;
    const term = getGlossaryTermForChip(part.id);
    const animKey =
      term?.anim ||
      (['N_SILICON', 'P_SILICON', 'INSULATOR', 'GATE_METAL', 'METAL_GATE'].includes(part.id)
        ? 'mosfet_bridge'
        : part.id === 'WIRE'
          ? 'short_spark'
          : ['VCC', 'RESISTOR', 'DRAIN_VALVE', 'DRAIN_SW', 'GND'].includes(part.id)
            ? 'pullup_drain'
            : null);

    const diagramHtml = animKey
      ? `
        <div class="inspector-func-card">
          <div class="inspector-section-tag">${svgIcon('zap', 'xs')} この部品の働き（自動アニメーション図解）</div>
          <div class="vc-live-wrap codex-diagram-wrap">
            <canvas class="vc-live-canvas codex-live-canvas" data-anim="${esc(animKey)}" aria-label="${esc(part.name)} 動く図解"></canvas>
          </div>
        </div>
      `
      : '';

    this.open({
      title: `物理材料メモ · ${part.name}`,
      bodyHtml: `
        ${diagramHtml}
        <div class="callout callout-amber">
          <div class="callout-title">${esc(part.name)}（${esc(part.meta)}）</div>
          <div>${esc(part.rule)}</div>
        </div>
        <p class="spec-note">${esc(part.descJa || term?.summary || '')}</p>
        ${
          term?.analogy
            ? `<div class="gp-analogy-wrap" style="margin-top:8px;">
                <div class="gp-analogy-lbl">${svgIcon('lightbulb', 'xs')} たとえるなら</div>
                <div class="gp-analogy">${esc(term.analogy)}</div>
              </div>`
            : ''
        }
      `,
      footerHtml: `<button class="btn btn-primary" data-close-modal>閉じる</button>`,
    });
    this.diagramGroup.mountAll(this.bodyEl);
    this.footerEl.querySelector('[data-close-modal]')?.addEventListener('click', () => this.close());
  }

  openChipInspector(
    chipType,
    customChips,
    {
      onBack = null,
      backLabel = '◂ モジュール図鑑へ戻る',
      liveInputs = null,
      breadcrumb = [],
    } = {}
  ) {
    const def = getChipDef(chipType, customChips);
    if (!def) return;

    const term = getGlossaryTermForChip(chipType);
    const animKey = term?.anim || null;
    const customNandCircuit = chipType === 'NAND' ? customChips?.NAND?.circuit : null;
    const circuitToShow = customNandCircuit || def.circuit;
    const isProvisioned = Boolean(
      (chipType === 'NAND' ? customChips?.NAND?.provisioned : def.provisioned)
    );

    const siliconStats = resolveSiliconStats(
      chipType === 'NAND' ? { ...def, id: 'NAND' } : def,
      circuitToShow || null,
      customChips
    );
    const hasSiliconCount = siliconStats.swCount > 0 || siliconStats.pullCount > 0;

    const trail = [...breadcrumb, def.name];
    const breadcrumbHtml =
      trail.length > 1
        ? `<div class="inspector-breadcrumb">${svgIcon('search', 'xs')} 配線調査経路: ${trail.map((t) => `<span>${esc(t)}</span>`).join(' ▸ ')}</div>`
        : '';

    const functionalSectionHtml = `
      ${breadcrumbHtml}
      <div class="inspector-func-card">
        <div class="inspector-section-tag">
          ${svgIcon('zap', 'xs')} このモジュールができること（自動で動く図解）
          ${
            isProvisioned
              ? `<span class="mod-status-badge provisioned" style="margin-left:6px;">${svgIcon('box', 'xs')} 支給品（標準回路）</span>`
              : circuitToShow
                ? `<span class="mod-status-badge forged" style="margin-left:6px;">${svgIcon('check', 'xs')} 自作回路</span>`
                : ''
          }
        </div>
        ${
          animKey
            ? `
              <div class="vc-live-wrap codex-diagram-wrap">
                <canvas class="vc-live-canvas codex-live-canvas" data-anim="${esc(animKey)}" aria-label="${esc(def.name)} 動く図解"></canvas>
              </div>
            `
            : ''
        }
        <p class="inspector-summary-text">${esc(term?.summary || def.descJa || '')}</p>
        ${
          term?.analogy
            ? `
              <div class="gp-analogy-wrap" style="margin-top:8px;">
                <div class="gp-analogy-lbl">${svgIcon('lightbulb', 'xs')} たとえるなら</div>
                <div class="gp-analogy">${esc(term.analogy)}</div>
              </div>
            `
            : ''
        }
        <div class="chip-stats-row" style="margin-top:10px;margin-bottom:0;">
          <div class="stat-pill">入力: <b>${def.inputs.length}</b> (${esc(def.inputs.join(', ') || 'なし')})</div>
          <div class="stat-pill">出力: <b>${def.outputs.length}</b> (${esc(def.outputs.join(', '))})</div>
          <div class="stat-pill">実効NAND: <b>${siliconStats.nandCount}</b></div>
          ${
            hasSiliconCount
              ? `<div class="stat-pill silicon">物理素子: <b>MOSFET ${siliconStats.swCount}個 ＋ 抵抗 ${siliconStats.pullCount}本</b></div>`
              : ''
          }
          <div class="stat-pill">抽象階層: <b>Lv.${def.depth ?? 0}</b></div>
        </div>
      </div>
    `;

    let schematicHtml = '';
    if (circuitToShow) {
      const heading = isProvisioned
        ? `${svgIcon('box', 'xs')} 標準支給回路の内部配線（${circuitToShow.nodes.length}チップ / ${siliconStats.nandCount}N · MOSFET ${siliconStats.swCount}個＋抵抗 ${siliconStats.pullCount}本）`
        : chipType === 'NAND'
          ? `${svgIcon('wrench', 'xs')} あなたが物理スイッチから創り上げた NAND 原板（MOSFET ${siliconStats.swCount}個 ＋ 抵抗 ${siliconStats.pullCount}本）`
          : `${svgIcon('wrench', 'xs')} あなたが設計した内部回路（${circuitToShow.nodes.length}チップ / ${siliconStats.nandCount}N · MOSFET ${siliconStats.swCount}個＋抵抗 ${siliconStats.pullCount}本）`;

      // Sub-chip drill-down buttons so player can trace signals deeper into sub-modules!
      const drillableNodes = circuitToShow.nodes.filter((n) => {
        if (n.type === 'NAND') return Boolean(customChips?.NAND?.circuit);
        const subDef = getChipDef(n.type, customChips);
        return Boolean(subDef?.circuit);
      });

      const drillDownHtml =
        drillableNodes.length > 0
          ? `
            <div class="inspector-drilldown-box">
              <div class="codex-crosslink-lbl">${svgIcon('search', 'xs')} 内部で使われている下位チップの配線をさらに調べる（現在の信号状態を引き継ぎます）：</div>
              <div class="codex-crosslink-list">
                ${drillableNodes
                  .map((n, idx) => {
                    const subDef = getChipDef(n.type, customChips);
                    return `
                      <button
                        type="button"
                        class="codex-crosslink-btn to-module"
                        data-drill-node-id="${esc(n.id)}"
                        data-drill-chip-type="${esc(n.type)}"
                      >
                        ${svgIcon('wrench', 'xs')} ${esc(subDef?.name || n.type)} #${idx + 1} の内部配線を調べる ▸
                      </button>
                    `;
                  })
                  .join('')}
              </div>
            </div>
          `
          : '';

      const canSemanticZoom = buildSemanticZoomChain(chipType, customChips).length >= 2;
      const szBtnHtml = canSemanticZoom
        ? `<button type="button" class="sz-launch-btn compact" id="btn-inspector-semantic-zoom">
            ${svgIcon('search', 'xs')} <span>セマンティックズームで最深部(MOSFET)まで潜る</span>
          </button>`
        : '';

      schematicHtml = `
        <div class="inspector-schematic-card">
          <div class="inspector-schematic-head">
            <h4 class="section-heading" style="margin:0;">${heading}</h4>
            <div id="inspector-live-step-badge" class="inspector-live-step-badge">${svgIcon('zap', 'xs')} 自動稼働デモ中...</div>
          </div>
          ${this._renderMiniSchematicSvg(circuitToShow, customChips)}
          ${szBtnHtml}
          ${drillDownHtml}
        </div>
      `;
    } else if (def.isPrimitive) {
      schematicHtml = `
        <div class="callout callout-amber" style="margin-top:10px;">
          <b>基本物理素子（これ以上分解できません）</b><br>
          ${esc(def.descJa)}
        </div>
      `;
    }

    this.open({
      title: `モジュール解説・内部配線 · ${def.name}（${def.titleJa || term?.title || def.id}）`,
      bodyHtml: `
        ${functionalSectionHtml}
        ${schematicHtml}
      `,
      footerHtml: `
        ${onBack ? `<button class="btn btn-amber" id="btn-inspector-back">${esc(backLabel)}</button>` : ''}
        <button class="btn btn-primary" data-close-modal>${Array.isArray(liveInputs) ? '作業台（調査状態）へ戻る' : '閉じる'}</button>
      `,
    });

    // 1. Start the auto-playing functional diagram canvas at the top
    this.diagramGroup.mountAll(this.bodyEl);

    // 2. Start the live simulation on the internal circuit (locking onto liveInputs if provided!)
    let activeSim = null;
    if (circuitToShow) {
      activeSim = this._startMiniSchematicLoop(circuitToShow, customChips, chipType, liveInputs);
    }

    this.bodyEl.querySelector('#btn-inspector-semantic-zoom')?.addEventListener('click', () => {
      this.semanticZoom.open(chipType, customChips, {
        contextTitle: def?.titleJa || def?.name || chipType,
        closeLabel: '戻る',
      });
    });

    // 3. Wire sub-chip drill-down buttons with breadcrumb return!
    this.bodyEl.querySelectorAll('[data-drill-chip-type]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const subChipType = btn.dataset.drillChipType;
        const subNodeId = btn.dataset.drillNodeId;
        let subInputs = null;
        if (activeSim && subNodeId) {
          const pinVals = activeSim.getNodePinValues(subNodeId);
          if (Array.isArray(pinVals?.inputs) && pinVals.inputs.length > 0) {
            subInputs = [...pinVals.inputs];
          }
        }
        sound.playSwitch(true);
        this.openChipInspector(subChipType, customChips, {
          liveInputs: subInputs,
          breadcrumb: trail,
          backLabel: `◂ ${def.name} の内部配線へ戻る`,
          onBack: () => {
            this.openChipInspector(chipType, customChips, {
              onBack,
              backLabel,
              liveInputs,
              breadcrumb,
            });
          },
        });
      });
    });

    this.footerEl.querySelector('#btn-inspector-back')?.addEventListener('click', () => {
      sound.playSwitch(false);
      onBack?.();
    });
    this.footerEl.querySelector('[data-close-modal]')?.addEventListener('click', () => this.close());
  }

  // ===========================================================================
  // 8. REAL SILICON BLUEPRINT / VERILOG HDL EXPORT MODAL
  // ===========================================================================
  openSiliconExport(
    customChips = {},
    {
      romCircuit = null,
      romRows = null,
      romArch = 'auto',
      bankedRam = false,
      stageTitle = '',
      customCircuit = null,
      customCircuitName = 'FREE_LAB_CIRCUIT',
      customInputs = null,
      customOutputs = null,
      onToast = null,
      onBack = null,
      backLabel = '◂ 戻る',
    } = {}
  ) {
    const hasCustomCircuit = Boolean(customCircuit && Array.isArray(customCircuit.nodes));
    const chipsForExport = hasCustomCircuit
      ? {
          ...customChips,
          [customCircuitName]: {
            id: customCircuitName,
            name: customCircuitName,
            inputs: customInputs || customCircuit.inputs || [],
            outputs: customOutputs || customCircuit.outputs || [],
            circuit: customCircuit,
          },
        }
      : customChips;
    let exported = null;
    try {
      exported = exportSiliconBlueprint(chipsForExport, { romCircuit, romRows, romArch, bankedRam, stageTitle });
    } catch (err) {
      exported = {
        verilog: `// Verilog HDL Export Error: ${err?.message || 'unknown'}\n`,
        summaryJa: '設計図の生成中にエラーが発生しました。',
        stats: {
          cpuNandCount: 0,
          cpuSwCount: 0,
          cpuPullCount: 0,
          encNandCount: 0,
          encSwCount: 0,
          encPullCount: 0,
          romNandCount: 0,
          romSwCount: 0,
          romPullCount: 0,
          totalNandCount: 0,
          totalSwCount: 0,
          totalPullCount: 0,
          moduleCount: 0,
        },
      };
    }

    const verilog = String(exported?.verilog || '');
    const summaryJa = String(exported?.summaryJa || '');
    const stats = exported?.stats || {};
    const customMetrics = hasCustomCircuit ? computeCircuitMetrics(customCircuit, chipsForExport) : null;
    const totalNand = stats.totalNandCount || customMetrics?.nandCount || 0;
    const totalSw = stats.totalSwCount || customMetrics?.swCount || 0;
    const totalPull = stats.totalPullCount || customMetrics?.pullCount || 0;
    const moduleCount = stats.moduleCount ?? 0;
    const lineCount = verilog ? verilog.split('\n').length : 0;
    const sizeKb = (new Blob([verilog]).size / 1024).toFixed(1);
    const isAutoArch = !romArch || romArch === 'auto';
    const verilogFilename = hasCustomCircuit
      ? `${String(customCircuitName || 'free_lab_circuit').toLowerCase().replace(/[^a-z0-9_]+/g, '_')}.v`
      : romArch === 'ark8_os' || (isAutoArch && Boolean(customChips?.ARK8_OS_HW))
        ? 'ark8_os_silicon_genesis.v'
        : romArch === 'ark8' || (isAutoArch && Boolean(customChips?.ARK8_SYS))
          ? 'ark8_silicon_genesis.v'
          : 'ark4_silicon_genesis.v';

    const subPills = [];
    if (customMetrics && (customMetrics.nandCount > 0 || customMetrics.swCount > 0)) {
      subPills.push(
        `<span class="silicon-sub-pill cpu">LAB: <b>${customMetrics.nandCount}N</b> (${customMetrics.swCount}FET + ${customMetrics.pullCount}抵抗)</span>`
      );
    }
    if ((stats.cpuNandCount ?? 0) > 0) {
      subPills.push(
        `<span class="silicon-sub-pill cpu">CPU: <b>${stats.cpuNandCount}N</b> (${stats.cpuSwCount}FET + ${stats.cpuPullCount}抵抗)</span>`
      );
    }
    if ((stats.encNandCount ?? 0) > 0) {
      subPills.push(
        `<span class="silicon-sub-pill enc">ENC: <b>${stats.encNandCount}N</b> (${stats.encSwCount}FET)</span>`
      );
    }
    if ((stats.romNandCount ?? 0) > 0) {
      subPills.push(
        `<span class="silicon-sub-pill rom">ROM: <b>${stats.romNandCount}N</b> (${stats.romSwCount}FET)</span>`
      );
    }

    this.open({
      title: 'シリコン設計図（Verilog HDL ネットリスト）',
      bodyHtml: `
        <div class="silicon-bom-hero">
          <div class="silicon-bom-eyebrow">PHOTOLITHOGRAPHY &amp; FPGA READY // REAL VERILOG HDL</div>
          <div class="silicon-bom-tagline">このまま<button type="button" class="term-link" data-term-id="photolithography">半導体露光</button>・<button type="button" class="term-link" data-term-id="fpga">FPGA合成</button>に持ち込める<button type="button" class="term-link" data-term-id="netlist">実ネットリスト</button>（<button type="button" class="term-link" data-term-id="verilog_hdl">Verilog HDL</button>）</div>
          <div class="silicon-realworld-row">
            <span class="silicon-rw-hint">${svgIcon('lightbulb', 'xs')} 現実の半導体とどう繋がる？ タップで解説</span>
            <div class="silicon-rw-links">
              <button type="button" class="silicon-rw-link" data-term-id="verilog_hdl">${svgIcon('book', 'xs')} Verilogとは？</button>
              <button type="button" class="silicon-rw-link" data-term-id="netlist">${svgIcon('plug', 'xs')} 実ネットリストとは？</button>
              <button type="button" class="silicon-rw-link" data-term-id="fpga">${svgIcon('bolt', 'xs')} FPGAで実機動作</button>
              <button type="button" class="silicon-rw-link" data-term-id="photolithography">${svgIcon('layers', 'xs')} 半導体工場での露光</button>
            </div>
          </div>
          ${summaryJa ? `<p class="silicon-bom-summary">${esc(summaryJa)}</p>` : ''}
          <div class="silicon-bom-grid">
            <div class="silicon-bom-cell">
              <span class="bom-lbl">合計 NAND</span>
              <strong class="bom-val amber">${totalNand}</strong>
              <span class="bom-unit">ゲート</span>
            </div>
            <div class="silicon-bom-cell">
              <span class="bom-lbl">MOSFET (SW)</span>
              <strong class="bom-val emerald">${totalSw}</strong>
              <span class="bom-unit">個</span>
            </div>
            <div class="silicon-bom-cell">
              <span class="bom-lbl">プルアップ抵抗</span>
              <strong class="bom-val sky">${totalPull}</strong>
              <span class="bom-unit">本</span>
            </div>
            <div class="silicon-bom-cell">
              <span class="bom-lbl">モジュール階層</span>
              <strong class="bom-val">${moduleCount}</strong>
              <span class="bom-unit">種</span>
            </div>
          </div>
          ${subPills.length > 0 ? `<div class="silicon-sub-row">${subPills.join('')}</div>` : ''}
        </div>

        <div class="verilog-preview-wrap">
          <div class="verilog-preview-head">
            <span class="verilog-file-name">${svgIcon('fileText', 'xs')} ${verilogFilename}</span>
            <span class="verilog-file-meta">${lineCount}行 · ${sizeKb} KB</span>
          </div>
          <pre class="verilog-code-pre" id="verilog-code-pre"><code>${esc(verilog)}</code></pre>
        </div>
      `,
      footerHtml: `
        <button type="button" class="btn btn-amber" id="btn-verilog-copy">${svgIcon('copy', 'xs')} Verilogコピー</button>
        <button type="button" class="btn btn-emerald" id="btn-verilog-download">${svgIcon('download', 'xs')} .v ファイル保存</button>
        ${onBack ? `<button type="button" class="btn btn-ghost" id="btn-verilog-back">${esc(backLabel)}</button>` : ''}
        <button type="button" class="btn btn-ghost" data-close-modal>閉じる</button>
      `,
    });

    this.bodyEl.querySelectorAll('[data-term-id]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const tid = btn.dataset.termId;
        if (!tid) return;
        sound.playSwitch(true);
        glossaryPopover.open(tid);
      });
    });

    const copyBtn = this.footerEl.querySelector('#btn-verilog-copy');
    copyBtn?.addEventListener('click', async () => {
      let copied = false;
      try {
        if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
          await navigator.clipboard.writeText(verilog);
          copied = true;
        }
      } catch {
        copied = false;
      }
      if (!copied) {
        try {
          const ta = document.createElement('textarea');
          ta.value = verilog;
          ta.setAttribute('readonly', '');
          ta.style.position = 'fixed';
          ta.style.opacity = '0';
          document.body.appendChild(ta);
          ta.select();
          copied = document.execCommand('copy');
          ta.remove();
        } catch {
          copied = false;
        }
      }
      sound.playSwitch(copied);
      if (copied) {
        copyBtn.innerHTML = `${svgIcon('check', 'xs')} コピー完了！`;
        copyBtn.classList.add('is-copied');
        onToast?.('Verilog HDL 設計図をクリップボードにコピーしました！');
        setTimeout(() => {
          if (copyBtn.isConnected) {
            copyBtn.innerHTML = `${svgIcon('copy', 'xs')} Verilogコピー`;
            copyBtn.classList.remove('is-copied');
          }
        }, 2000);
      } else {
        onToast?.('コピーできませんでした。下のコードを選択してコピーしてください。');
      }
    });

    this.footerEl.querySelector('#btn-verilog-download')?.addEventListener('click', () => {
      try {
        const blob = new Blob([verilog], { type: 'text/plain;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = verilogFilename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        sound.playSwitch(true);
        onToast?.(`${verilogFilename} を保存しました！`);
      } catch {
        sound.playSwitch(false);
        onToast?.('ファイル保存に失敗しました。コピーボタンをお試しください。');
      }
    });

    this.footerEl.querySelector('#btn-verilog-back')?.addEventListener('click', () => {
      sound.playSwitch(false);
      onBack?.();
    });
    this.footerEl.querySelector('[data-close-modal]')?.addEventListener('click', () => this.close());
  }

  // ===========================================================================
  // 9. SETTINGS MODAL (AUDIO, VOLUME SLIDER, SOUND TEST, RESET SAVE)
  // ===========================================================================
  openSettings(
    save,
    audioStatusText,
    bgmTrackName,
    {
      onChangeBgmEnabled,
      onChangeBgmVolume,
      onChangeSoundEnabled,
      onChangeVolume,
      onChangeDrone,
      onTestSound,
      onReturnTitle,
      onReplayPrologue,
      onResetSave,
    }
  ) {
    const volPct = Math.round((save.soundVolume ?? 0.8) * 100);
    const bgmPct = Math.round((save.bgmVolume ?? 0.55) * 100);
    const clearedCount = countClearedMainStages(save);
    const chipCount = Object.keys(save.customChips || {}).length;

    this.open({
      title: 'システム設定（BGM・音量・セーブ）',
      bodyHtml: `
        <div class="settings-section">
          <div class="settings-heading">BGM・サウンド設定</div>
          <div id="set-bgm-now" class="bgm-now-pill">${svgIcon('music', 'xs')} BGM: ${esc(bgmTrackName || '待機中')}</div>

          <label class="setting-row">
            <span class="setting-info">
              <span class="setting-label">BGM（シンセ音楽）</span>
              <span class="setting-sub">場面に合わせて切り替わる専用サウンドトラック</span>
            </span>
            <input type="checkbox" id="set-bgm-enabled" class="setting-toggle" ${save.bgmEnabled !== false ? 'checked' : ''} />
          </label>

          <div class="setting-row setting-slider-row">
            <div class="setting-slider-head">
              <span class="setting-label">BGM 音量</span>
              <span id="set-bgm-vol-val" class="mono emerald bold">${bgmPct}%</span>
            </div>
            <input type="range" id="set-bgm-vol-range" class="setting-range" min="0" max="100" step="5" value="${bgmPct}" />
          </div>

          <label class="setting-row">
            <span class="setting-info">
              <span class="setting-label">効果音（SE）</span>
              <span class="setting-sub">スイッチ音・配線スナップ・会話音・クリア和音</span>
            </span>
            <input type="checkbox" id="set-sound-enabled" class="setting-toggle" ${save.soundEnabled ? 'checked' : ''} />
          </label>

          <div class="setting-row setting-slider-row">
            <div class="setting-slider-head">
              <span class="setting-label">効果音 音量</span>
              <span id="set-volume-val" class="mono amber bold">${volPct}%</span>
            </div>
            <input type="range" id="set-volume-range" class="setting-range" min="0" max="100" step="5" value="${volPct}" />
          </div>

          <label class="setting-row">
            <span class="setting-info">
              <span class="setting-label">地下シェルター環境音</span>
              <span class="setting-sub">わずかなCRT・発電炉の低音ハム音</span>
            </span>
            <input type="checkbox" id="set-drone-enabled" class="setting-toggle" ${save.droneEnabled ? 'checked' : ''} />
          </label>

          <div class="sound-test-box">
            <button type="button" id="btn-sound-test" class="btn btn-amber">${svgIcon('volume2', 'xs')} テスト音を鳴らす</button>
            <div id="set-audio-status" class="audio-status-note">音声エンジン: ${esc(audioStatusText)}</div>
            <div class="audio-status-tip">※ ゲーム音ON時はiPhoneのマナーモードでも再生されます。消音モードにすると他アプリ（Spotify / Apple Music等）の音楽と完全に共存し、アプリを裏へ回すと自動で停止します。</div>
          </div>
        </div>

        <div class="settings-section">
          <div class="settings-heading">セーブデータ・最初からプレイ</div>
          <div class="save-summary-box">
            <div>現在の進捗：<b>${clearedCount} / ${STAGES.length}</b> ステージクリア ／ 自作チップ <b>${chipCount}</b> 種</div>
          </div>
          <div class="settings-actions-col">
            ${
              onReturnTitle
                ? `<button type="button" id="btn-set-return-title" class="btn btn-primary">${svgIcon('home', 'xs')} タイトル画面（ホーム）へ戻る</button>`
                : ''
            }
            <button type="button" id="btn-set-replay-pro" class="btn btn-ghost">${svgIcon('film', 'xs')} プロローグをもう一度観る（データ保持）</button>
            <button type="button" id="btn-set-reset-save" class="btn btn-danger-solid">${svgIcon('trash', 'xs')} セーブデータを消して最初からプレイ</button>
          </div>
        </div>
      `,
      footerHtml: `<button class="btn btn-primary" data-close-modal>閉じる</button>`,
    });

    const chkBgm = this.bodyEl.querySelector('#set-bgm-enabled');
    const sliderBgm = this.bodyEl.querySelector('#set-bgm-vol-range');
    const lblBgm = this.bodyEl.querySelector('#set-bgm-vol-val');
    const bgmNowEl = this.bodyEl.querySelector('#set-bgm-now');
    const chkSound = this.bodyEl.querySelector('#set-sound-enabled');
    const sliderVol = this.bodyEl.querySelector('#set-volume-range');
    const lblVol = this.bodyEl.querySelector('#set-volume-val');
    const chkDrone = this.bodyEl.querySelector('#set-drone-enabled');
    const statusEl = this.bodyEl.querySelector('#set-audio-status');

    chkBgm?.addEventListener('change', () => {
      const name = onChangeBgmEnabled?.(chkBgm.checked);
      if (name && bgmNowEl) bgmNowEl.innerHTML = `${svgIcon('music', 'xs')} BGM: ${esc(name)}`;
    });

    sliderBgm?.addEventListener('input', () => {
      const pct = Number(sliderBgm.value);
      lblBgm.textContent = `${pct}%`;
      onChangeBgmVolume?.(pct / 100);
    });

    chkSound?.addEventListener('change', () => {
      onChangeSoundEnabled?.(chkSound.checked);
    });

    sliderVol?.addEventListener('input', () => {
      const pct = Number(sliderVol.value);
      lblVol.textContent = `${pct}%`;
      onChangeVolume?.(pct / 100);
    });
    sliderVol?.addEventListener('change', () => {
      const status = onTestSound?.();
      if (chkSound) chkSound.checked = true;
      if (status && statusEl) statusEl.textContent = `音声エンジン: ${status}`;
    });

    chkDrone?.addEventListener('change', () => {
      onChangeDrone?.(chkDrone.checked);
    });

    this.bodyEl.querySelector('#btn-sound-test')?.addEventListener('click', () => {
      const status = onTestSound?.();
      if (chkSound) chkSound.checked = true;
      if (status && statusEl) statusEl.textContent = `音声エンジン: ${status}`;
    });

    this.bodyEl.querySelector('#btn-set-return-title')?.addEventListener('click', () => {
      this.close();
      onReturnTitle?.();
    });

    this.bodyEl.querySelector('#btn-set-replay-pro')?.addEventListener('click', () => {
      this.close();
      onReplayPrologue?.();
    });

    this.bodyEl.querySelector('#btn-set-reset-save')?.addEventListener('click', () => {
      sound.playSwitch(false);
      this.openConfirm({
        title: 'セーブデータの完全初期化',
        message: 'セーブデータと自作チップをすべて消去して、最初から（プロローグから）やり直しますか？',
        subMessage: 'この操作は取り消せません。',
        confirmLabel: '消去して最初から',
        cancelLabel: 'キャンセル',
        danger: true,
        onConfirm: () => onResetSave?.(),
      });
    });

    this.footerEl.querySelector('[data-close-modal]')?.addEventListener('click', () => this.close());
  }

  // ===========================================================================
  // 10. FREE LAB MODALS (PRESETS, SLOTS, PIN CONFIG, TRUTH TABLE)
  // ===========================================================================
  openLabPresetsModal({ mode = 'circuit', presets = [], onSelect = null } = {}) {
    const modeMeta = {
      circuit: { label: '回路', icon: 'cpu' },
      ark4: { label: 'ARK-4', icon: 'code' },
      ark8: { label: 'ARK-8', icon: 'layers' },
      arkos: { label: 'OS・UNIX', icon: 'terminal' },
    }[mode] || { label: String(mode || '回路'), icon: 'bookOpen' };

    const itemsHtml =
      presets.length > 0
        ? presets
            .map((p, idx) => {
              const locked = Boolean(p.locked || p.disabled);
              const reqText =
                p.lockReason ||
                p.requiresLabel ||
                (p.minChapter ? `第${p.minChapter}章〜` : '') ||
                (Array.isArray(p.requiresChips) && p.requiresChips.length > 0
                  ? `必要: ${p.requiresChips.join(', ')}`
                  : '');
              return `
                <button
                  type="button"
                  class="lab-modal-card cdx-row ${locked ? 'is-locked' : ''}"
                  data-lab-preset-idx="${idx}"
                  ${locked ? 'disabled' : ''}
                >
                  <span class="cdx-row-bar"></span>
                  <span class="cdx-row-main">
                    <span class="cdx-row-title">${svgIcon(locked ? 'lock' : modeMeta.icon, 'xs')} ${esc(p.name || p.id || `プリセット ${idx + 1}`)}</span>
                    ${p.desc ? `<span class="cdx-row-sub">${esc(p.desc)}</span>` : ''}
                  </span>
                  <span class="cdx-row-right">
                    ${reqText ? `<span class="cdx-metric-pill ${locked ? '' : 'is-prov'}">${esc(reqText)}</span>` : ''}
                    ${locked ? '' : '<span class="cdx-chevron">›</span>'}
                  </span>
                </button>
              `;
            })
            .join('')
        : `<div class="spec-hero-card"><p class="spec-hero-note">このモードで利用できるプリセットはまだありません。</p></div>`;

    this.open({
      title: `プリセット読込 · ${modeMeta.label}`,
      bodyHtml: `
        <div class="spec-hero-card">
          <div class="spec-hero-goal">${svgIcon('bookOpen', 'xs')} サンプル構成を選んで自由実験室に読み込みます</div>
          <p class="spec-hero-note">現在の編集内容は上書きされます（回路モードでは「戻す」で復元できます）。</p>
        </div>
        <div class="lab-modal-list">${itemsHtml}</div>
      `,
      footerHtml: `<button type="button" class="btn btn-ghost" data-close-modal>閉じる</button>`,
    });

    this.bodyEl.querySelectorAll('[data-lab-preset-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const preset = presets[Number(btn.dataset.labPresetIdx)];
        if (!preset || preset.locked || preset.disabled) return;
        sound.playSwitch(true);
        this.close();
        onSelect?.(preset);
      });
    });
    this.footerEl.querySelector('[data-close-modal]')?.addEventListener('click', () => this.close());
  }

  openLabSlotsModal({
    mode = 'circuit',
    slots = [],
    currentName = '',
    onSave = null,
    onLoad = null,
    onDuplicate = null,
    onDelete = null,
  } = {}) {
    const modeLabel = (m) =>
      ({
        circuit: '回路',
        ark4: 'ARK-4',
        ark8: 'ARK-8',
        arkos: 'OS・UNIX',
      })[m] || String(m || '回路');

    const formatTime = (ts) => {
      if (!ts) return '';
      const d = new Date(ts);
      if (Number.isNaN(d.getTime())) return '';
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      const dd = String(d.getDate()).padStart(2, '0');
      const hh = String(d.getHours()).padStart(2, '0');
      const mi = String(d.getMinutes()).padStart(2, '0');
      return `${mm}/${dd} ${hh}:${mi}`;
    };

    let localSlots = Array.isArray(slots) ? [...slots] : [];
    let draftName = String(currentName || '');

    const renderSlotsModal = () => {
      const listHtml =
        localSlots.length > 0
          ? localSlots
              .map((slot) => {
                const when = formatTime(slot.updatedAt);
                const metaLine = [slot.meta ? String(slot.meta) : '', when].filter(Boolean).join(' · ');
                return `
                  <div class="lab-modal-card">
                    <div class="cdx-row-main">
                      <div class="cdx-row-title">
                        <span>${esc(slot.name || '無題の実験')}</span>
                        <span class="cdx-metric-pill is-prov">${esc(modeLabel(slot.mode))}</span>
                      </div>
                      ${metaLine ? `<div class="cdx-row-sub">${esc(metaLine)}</div>` : ''}
                    </div>
                    <div class="lab-slot-actions" style="display:flex;gap:6px;align-items:center;flex-wrap:nowrap;flex:0 0 auto;">
                      <button type="button" class="btn btn-emerald" data-lab-slot-load="${esc(slot.id)}">${svgIcon('play', 'xs')} 読込</button>
                      <button type="button" class="btn btn-ghost" data-lab-slot-dup="${esc(slot.id)}" aria-label="複製">${svgIcon('copy', 'xs')}</button>
                      <button type="button" class="btn btn-danger-outline" data-lab-slot-del="${esc(slot.id)}" aria-label="削除">${svgIcon('trash', 'xs')}</button>
                    </div>
                  </div>
                `;
              })
              .join('')
          : `<div class="spec-hero-card"><p class="spec-hero-note">まだ保存された実験スロットはありません。上の欄に名前を付けて保存できます。</p></div>`;

      this.open({
        title: `実験スロット保存・管理（${localSlots.length}）`,
        bodyHtml: `
          <div class="spec-hero-card">
            <div class="spec-hero-goal">${svgIcon('save', 'xs')} 現在の「${esc(modeLabel(mode))}」を名前付きで保存</div>
            <div class="lab-slot-save-row" style="display:flex;gap:8px;align-items:center;margin-top:8px;">
              <input
                type="text"
                id="lab-slot-name-input"
                class="cdx-search-input"
                maxlength="40"
                value="${esc(draftName)}"
                placeholder="例：8bit加算器テスト"
                autocomplete="off"
              />
              <button type="button" class="btn btn-amber" id="btn-lab-slot-save">${svgIcon('save', 'xs')} 保存</button>
            </div>
          </div>
          <div class="lab-modal-list">${listHtml}</div>
        `,
        footerHtml: `<button type="button" class="btn btn-ghost" data-close-modal>閉じる</button>`,
      });

      const nameInput = this.bodyEl.querySelector('#lab-slot-name-input');
      const doSave = () => {
        const cleanName = String(nameInput?.value || '').trim() || `${modeLabel(mode)}の実験`;
        draftName = cleanName;
        sound.playSwitch(true);
        const res = onSave?.(cleanName);
        if (Array.isArray(res)) {
          localSlots = [...res];
          renderSlotsModal();
        } else {
          this.close();
        }
      };

      nameInput?.addEventListener('input', () => {
        draftName = nameInput.value;
      });
      nameInput?.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          doSave();
        }
      });
      this.bodyEl.querySelector('#btn-lab-slot-save')?.addEventListener('click', doSave);

      this.bodyEl.querySelectorAll('[data-lab-slot-load]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const slot = localSlots.find((s) => s.id === btn.dataset.labSlotLoad);
          if (!slot) return;
          sound.playSwitch(true);
          this.close();
          onLoad?.(slot);
        });
      });

      this.bodyEl.querySelectorAll('[data-lab-slot-dup]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const slot = localSlots.find((s) => s.id === btn.dataset.labSlotDup);
          if (!slot) return;
          sound.playSwitch(true);
          const res = onDuplicate?.(slot);
          if (Array.isArray(res)) {
            localSlots = [...res];
            renderSlotsModal();
          } else {
            this.close();
          }
        });
      });

      this.bodyEl.querySelectorAll('[data-lab-slot-del]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = btn.dataset.labSlotDel;
          if (!id) return;
          sound.playSwitch(false);
          const res = onDelete?.(id);
          localSlots = Array.isArray(res) ? [...res] : localSlots.filter((s) => s.id !== id);
          renderSlotsModal();
        });
      });

      this.footerEl.querySelector('[data-close-modal]')?.addEventListener('click', () => this.close());
    };

    renderSlotsModal();
  }

  openLabPinConfigModal({
    profileId = 'basic',
    customInputs = ['IN0', 'IN1', 'IN2', 'IN3', 'A', 'B', 'CLK'],
    customOutputs = ['OUT0', 'OUT1', 'OUT2', 'OUT3', 'Q'],
    profiles = {},
    onApply = null,
  } = {}) {
    const profileList = Array.isArray(profiles)
      ? profiles
      : Object.entries(profiles || {}).map(([id, def]) => ({ id, ...(def || {}) }));
    if (profileList.length === 0) {
      profileList.push(
        { id: 'basic', label: '基本 1bit', inputs: ['IN0', 'IN1', 'IN2', 'IN3', 'A', 'B', 'CLK'], outputs: ['OUT0', 'OUT1', 'OUT2', 'OUT3', 'Q'] },
        { id: 'bus4', label: '4bit バス', inputs: ['A[3:0]', 'B[3:0]', 'CIN', 'CLK'], outputs: ['S[3:0]', 'COUT'] },
        { id: 'bus8', label: '8bit バス', inputs: ['A[7:0]', 'B[7:0]', 'CIN', 'CLK'], outputs: ['S[7:0]', 'COUT'] },
        { id: 'custom', label: 'カスタム' }
      );
    }

    const toEditablePin = (raw, fallback) => {
      const spec = parsePinSpec(raw || fallback);
      const width = spec.width === 8 ? 8 : spec.width === 4 ? 4 : 1;
      return { name: spec.base || fallback, width };
    };

    const formatPin = (pin, idx, prefix) => {
      const base =
        String(pin.name || '')
          .trim()
          .replace(/[^A-Za-z0-9_]/g, '_')
          .slice(0, 10) || `${prefix}${idx}`;
      return pin.width > 1 ? `${base}[${pin.width - 1}:0]` : base;
    };

    const ensureUniquePins = (pins, prefix) => {
      const used = new Set();
      return pins.map((pin, idx) => {
        const rawFormatted = formatPin(pin, idx, prefix);
        const spec = parsePinSpec(rawFormatted);
        let base = spec.base;
        if (used.has(base)) {
          let n = 2;
          while (used.has(`${base}${n}`)) n++;
          base = `${base}${n}`;
        }
        used.add(base);
        return spec.width > 1 ? `${base}[${spec.width - 1}:0]` : base;
      });
    };

    let selectedId = profileId || 'basic';
    let editInputs = (Array.isArray(customInputs) && customInputs.length > 0 ? customInputs : ['IN0', 'IN1']).map(
      (p, i) => toEditablePin(p, `IN${i}`)
    );
    let editOutputs = (Array.isArray(customOutputs) && customOutputs.length > 0 ? customOutputs : ['OUT0']).map(
      (p, i) => toEditablePin(p, `OUT${i}`)
    );

    const renderPinModal = () => {
      const activeProf = profileList.find((p) => p.id === selectedId) || profileList[0];
      const segHtml = profileList
        .map(
          (prof) => `
            <button
              type="button"
              class="cdx-seg-btn ${prof.id === selectedId ? 'active' : ''}"
              data-lab-prof="${esc(prof.id)}"
            >
              ${esc(prof.label || prof.name || prof.id)}
            </button>
          `
        )
        .join('');

      const renderPinRows = (list, side) =>
        list
          .map(
            (pin, idx) => `
              <div class="lab-pin-row">
                <input
                  type="text"
                  class="cdx-search-input lab-pin-name-input"
                  maxlength="10"
                  value="${esc(pin.name)}"
                  data-pin-side="${side}"
                  data-pin-idx="${idx}"
                  placeholder="${side === 'in' ? `IN${idx}` : `OUT${idx}`}"
                />
                <div class="lab-pin-widths" style="display:flex;gap:4px;align-items:center;flex:0 0 auto;">
                  ${[1, 4, 8]
                    .map(
                      (w) => `
                        <button
                          type="button"
                          class="btn ${pin.width === w ? 'btn-amber' : 'btn-ghost'}"
                          data-pin-width="${w}"
                          data-pin-side="${side}"
                          data-pin-idx="${idx}"
                        >${w}b</button>
                      `
                    )
                    .join('')}
                </div>
                <button
                  type="button"
                  class="btn btn-danger-outline"
                  data-pin-remove="${idx}"
                  data-pin-side="${side}"
                  aria-label="ピンを削除"
                  ${list.length <= 1 ? 'disabled' : ''}
                >${svgIcon('trash', 'xs')}</button>
              </div>
            `
          )
          .join('');

      const bodyDetailHtml =
        selectedId === 'custom'
          ? `
            <div class="lab-modal-list">
              <div class="spec-card">
                <div class="spec-card-head">${svgIcon('sliders', 'xs')}<span>入力ピン（${editInputs.length} / 8）</span></div>
                ${renderPinRows(editInputs, 'in')}
                <button type="button" class="btn btn-ghost" id="btn-lab-add-in" ${editInputs.length >= 8 ? 'disabled' : ''}>${svgIcon('plus', 'xs')} 入力ピンを追加</button>
              </div>
              <div class="spec-card">
                <div class="spec-card-head">${svgIcon('sliders', 'xs')}<span>出力ピン（${editOutputs.length} / 6）</span></div>
                ${renderPinRows(editOutputs, 'out')}
                <button type="button" class="btn btn-ghost" id="btn-lab-add-out" ${editOutputs.length >= 6 ? 'disabled' : ''}>${svgIcon('plus', 'xs')} 出力ピンを追加</button>
              </div>
            </div>
          `
          : `
            <div class="spec-io-grid">
              <div class="spec-io-col">
                <div class="spec-io-head in">INPUT（左ピン）</div>
                <div class="spec-pin-list">
                  ${(activeProf?.inputs || [])
                    .map((p) => `<div class="spec-pin-item"><span class="spec-pin-chip in">${esc(p)}</span></div>`)
                    .join('')}
                </div>
              </div>
              <div class="spec-io-col">
                <div class="spec-io-head out">OUTPUT（右ピン）</div>
                <div class="spec-pin-list">
                  ${(activeProf?.outputs || [])
                    .map((p) => `<div class="spec-pin-item"><span class="spec-pin-chip out">${esc(p)}</span></div>`)
                    .join('')}
                </div>
              </div>
            </div>
          `;

      this.open({
        title: 'ピン構成（入出力・ビット幅）',
        bodyHtml: `
          <div class="spec-hero-card">
            <div class="spec-hero-goal">${svgIcon('sliders', 'xs')} 回路実験室の入出力プロファイルを選択</div>
            <p class="spec-hero-note">適用すると盤面ピンが切り替わります（4bit/8bitバスを含む場合は自動でバス配線モードになります）。</p>
          </div>
          <div class="cdx-seg spec-seg" style="grid-template-columns:repeat(${profileList.length}, 1fr);margin-bottom:10px;">${segHtml}</div>
          ${bodyDetailHtml}
        `,
        footerHtml: `
          <button type="button" class="btn btn-emerald" id="btn-lab-pin-apply">${svgIcon('check', 'xs')} この構成を適用</button>
          <button type="button" class="btn btn-ghost" data-close-modal>キャンセル</button>
        `,
      });

      this.bodyEl.querySelectorAll('[data-lab-prof]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const next = btn.dataset.labProf;
          if (!next || next === selectedId) return;
          sound.playSwitch(true);
          selectedId = next;
          renderPinModal();
        });
      });

      this.bodyEl.querySelectorAll('.lab-pin-name-input').forEach((inp) => {
        inp.addEventListener('input', () => {
          const side = inp.dataset.pinSide;
          const idx = Number(inp.dataset.pinIdx);
          const target = side === 'in' ? editInputs : editOutputs;
          if (target[idx]) target[idx].name = inp.value;
        });
      });

      this.bodyEl.querySelectorAll('[data-pin-width]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const side = btn.dataset.pinSide;
          const idx = Number(btn.dataset.pinIdx);
          const w = Number(btn.dataset.pinWidth);
          const target = side === 'in' ? editInputs : editOutputs;
          if (!target[idx]) return;
          sound.playSwitch(true);
          target[idx].width = w;
          renderPinModal();
        });
      });

      this.bodyEl.querySelectorAll('[data-pin-remove]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const side = btn.dataset.pinSide;
          const idx = Number(btn.dataset.pinRemove);
          const target = side === 'in' ? editInputs : editOutputs;
          if (target.length <= 1) return;
          sound.playSwitch(false);
          target.splice(idx, 1);
          renderPinModal();
        });
      });

      this.bodyEl.querySelector('#btn-lab-add-in')?.addEventListener('click', () => {
        if (editInputs.length >= 8) return;
        sound.playSwitch(true);
        editInputs.push({ name: `IN${editInputs.length}`, width: 1 });
        renderPinModal();
      });

      this.bodyEl.querySelector('#btn-lab-add-out')?.addEventListener('click', () => {
        if (editOutputs.length >= 6) return;
        sound.playSwitch(true);
        editOutputs.push({ name: `OUT${editOutputs.length}`, width: 1 });
        renderPinModal();
      });

      this.footerEl.querySelector('#btn-lab-pin-apply')?.addEventListener('click', () => {
        sound.playSwitch(true);
        const formattedIns = ensureUniquePins(editInputs, 'IN');
        const formattedOuts = ensureUniquePins(editOutputs, 'OUT');
        this.close();
        onApply?.({
          profileId: selectedId,
          customInputs: formattedIns,
          customOutputs: formattedOuts,
        });
      });

      this.footerEl.querySelector('[data-close-modal]')?.addEventListener('click', () => this.close());
    };

    renderPinModal();
  }

  openLabTruthTableModal({
    title = '真理値表・状態スナップショット',
    inputs = [],
    outputs = [],
    rows = [],
    isSequential = false,
    summary = '',
  } = {}) {
    const formatCell = (val) => {
      if (val && typeof val === 'object') {
        const main = val.bin ?? val.value ?? val.hex ?? '';
        const extra = [val.hex && val.hex !== main ? val.hex : '', val.dec !== undefined ? `${val.dec}` : '']
          .filter(Boolean)
          .join(' / ');
        return extra ? `${esc(main)}<br><small class="dim">${esc(extra)}</small>` : esc(main);
      }
      if (val === null || val === undefined) return '×';
      return esc(String(val));
    };

    const headCols = [
      '<th>#</th>',
      ...inputs.map((name) => `<th>${esc(name)}</th>`),
      ...outputs.map((name) => `<th>${esc(name)}</th>`),
    ].join('');

    const bodyRows =
      rows.length > 0
        ? rows
            .map((row, idx) => {
              const rIns = Array.isArray(row?.inputs) ? row.inputs : Array.isArray(row?.in) ? row.in : [];
              const rOuts = Array.isArray(row?.outputs) ? row.outputs : Array.isArray(row?.out) ? row.out : [];
              return `
                <tr>
                  <td class="mono dim">${row?.label ? esc(row.label) : idx + 1}</td>
                  ${inputs.map((_, i) => `<td class="mono amber">${formatCell(rIns[i])}</td>`).join('')}
                  ${outputs.map((_, i) => `<td class="mono emerald">${formatCell(rOuts[i])}</td>`).join('')}
                </tr>
              `;
            })
            .join('')
        : `<tr><td colspan="${Math.max(1, 1 + inputs.length + outputs.length)}" class="dim">表示できる行がありません。</td></tr>`;

    const defaultSummary = isSequential
      ? '順序回路または多ビット構成のため、現在の入出力・状態スナップショットを表示しています。'
      : '全入力パターンのシミュレーション結果です。';

    this.open({
      title: String(title || '真理値表・状態スナップショット'),
      bodyHtml: `
        <div class="spec-hero-card">
          <div class="spec-hero-goal">${svgIcon('list', 'xs')} ${esc(summary || defaultSummary)}</div>
          <p class="spec-hero-note">入力 ${inputs.length}本 · 出力 ${outputs.length}本 · ${rows.length}行</p>
        </div>
        <div class="table-wrap">
          <table class="crt-table lab-tt-table">
            <thead><tr>${headCols}</tr></thead>
            <tbody>${bodyRows}</tbody>
          </table>
        </div>
      `,
      footerHtml: `<button type="button" class="btn btn-primary" data-close-modal>閉じる</button>`,
    });

    this.footerEl.querySelector('[data-close-modal]')?.addEventListener('click', () => this.close());
  }

  _renderMiniSchematicSvg(circuit, customChips) {
    return renderMiniSchematicSvg(circuit, customChips);
  }

  _startMiniSchematicLoop(circuit, customChips, chipType, liveInputs = null) {
    this._stopMiniSchematicLoop();
    const handle = startMiniSchematicLoop(this.bodyEl, circuit, customChips, chipType, {
      liveInputs,
      badgeSelector: '#inspector-live-step-badge',
    });
    this._miniSimHandle = handle;
    return handle?.sim || null;
  }
}
