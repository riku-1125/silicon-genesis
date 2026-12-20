/**
 * SILICON GENESIS — Codex / Module Encyclopedia Modal (openCodex)
 *
 * Extracted from src/ui/modals.js for readability and maintainability.
 * Attached onto ModalManager.prototype via Object.assign.
 */

import { ACTS, STAGES } from '../data/stages.js?v=72';
import { CODEX_ENTRIES } from '../data/codex.js?v=72';
import { HISTORY_ERAS, CODEX_HISTORY_META } from '../data/codexHistoryMeta.js?v=72';
import { MODULE_DOMAINS, MODULE_DOMAIN_MAP, MODULE_FUNCTION_SPECS } from '../data/moduleSpecs.js?v=72';
import {
  MODULE_ENCYCLOPEDIA_IDS,
  getGlossaryTerm,
  getModulesForCodexId,
  isGlossaryTermUnlocked,
  isModuleEncyclopediaUnlocked,
} from '../data/glossary.js?v=72';
import { computeCircuitMetrics } from '../engine/circuit.js';
import { isChapter1Cleared, isChapter4Cleared } from '../state/storage.js?v=72';
import { sound } from '../audio/sound.js?v=72';
import { glossaryPopover } from './glossaryPopover.js?v=72';
import { buildSemanticZoomChain } from './semanticZoom.js?v=72';
import { svgIcon } from './icons.js?v=72';

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function resolveSiliconStats(defOrMetrics, circuit = null, customChips = {}) {
  const calc = circuit ? computeCircuitMetrics(circuit, customChips) : null;
  const nandCount = defOrMetrics?.nandCount ?? calc?.nandCount ?? 0;
  const isNandChip = defOrMetrics?.id === 'NAND';
  const swCount = defOrMetrics?.swCount ?? calc?.swCount ?? (isNandChip ? 2 : nandCount * 2);
  const pullCount = defOrMetrics?.pullCount ?? calc?.pullCount ?? (isNandChip ? 1 : nandCount);
  return { nandCount, swCount, pullCount };
}

export const codexModalMethods = {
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
      {
        id: 8,
        short: '第8章',
        title: '第八章：ミニC拡張＆パイプ',
        color: '#38bdf8',
        actIds: [18, 19],
        actLabels: ['ACT XVIII', 'ACT XIX'],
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
    let historySort = 'timeline'; // 'timeline' | 'chapter'
    let moduleSort = 'domain'; // 'domain' | 'chapter'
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
        const modSortBarHtml = `
          <div class="cdx-hist-sortbar" role="group" aria-label="モジュールの並び順">
            <button type="button" class="cdx-hist-sort-btn ${moduleSort === 'domain' ? 'active' : ''}" data-mod-sort="domain">${svgIcon('layers', 'xs')} <span>役割分類順</span></button>
            <button type="button" class="cdx-hist-sort-btn ${moduleSort === 'chapter' ? 'active' : ''}" data-mod-sort="chapter">${svgIcon('book', 'xs')} <span>ゲームの章順</span></button>
          </div>
        `;

        const renderModRow = (term, accentColor, showDomainPill = false) => {
          const metric = getCompactMetric(term);
          const spec = MODULE_FUNCTION_SPECS[term.id];
          const dom = spec ? MODULE_DOMAIN_MAP[spec.domain] : null;
          const cleanCat = String(term.category || '').replace(/^ACT\s+[0-9IVX]+\s*·\s*/i, '');
          const subLine = [spec?.role || cleanCat, term.reading].filter(Boolean).join(' · ');
          const domPill =
            showDomainPill && dom
              ? `<span class="cdx-domain-pill" style="--dom-c:${esc(dom.color)}">${esc(dom.label)}</span>`
              : '';
          return `
            <button
              type="button"
              class="cdx-row"
              data-open-module="${esc(term.id)}"
              data-module-id="${esc(term.id)}"
              style="--row-accent:${esc(accentColor)}"
            >
              <span class="cdx-row-bar"></span>
              <span class="cdx-row-main">
                <span class="cdx-row-title">${esc(term.title)} ${domPill}</span>
                <span class="cdx-row-sub">${esc(subLine || term.summary)}</span>
              </span>
              <span class="cdx-row-right">
                <span class="cdx-metric-pill ${metric.cls}">${esc(metric.text)}</span>
                <span class="cdx-chevron">›</span>
              </span>
            </button>
          `;
        };

        let sectionsHtml = '';
        if (moduleSort === 'domain') {
          const chFilter =
            selectedChapter === 'all' ? null : ARCHIVE_CHAPTERS.find((c) => c.id === selectedChapter);
          sectionsHtml = MODULE_DOMAINS.map((dom) => {
            const inDom = moduleEntries
              .filter((m) => (MODULE_FUNCTION_SPECS[m.id]?.domain || 'system') === dom.id)
              .filter((m) => !chFilter || chFilter.actIds.includes(m.act ?? 0));
            const unlockedInDom = inDom.filter((m) => isModuleUnlocked(m));
            const lockedInDom = inDom.filter((m) => !isModuleUnlocked(m));
            const matchedUnlocked = unlockedInDom.filter((m) => matchesModule(m, q));
            const includeLocked = !unlockedOnly && !q && lockedInDom.length > 0;
            if (matchedUnlocked.length === 0 && !includeLocked) return '';
            shownUnlocked += matchedUnlocked.length;
            if (includeLocked) shownLocked += lockedInDom.length;

            const rowsHtml = matchedUnlocked.map((term) => renderModRow(term, dom.color, false)).join('');
            const lockedSummaryHtml = includeLocked
              ? `<div class="cdx-locked-summary"><span class="cdx-locked-ico">${svgIcon('lock', 'xs')}</span><span class="cdx-locked-msg">未解放モジュール あと${lockedInDom.length}件（進行で解放）</span></div>`
              : '';

            return `
              <section class="cdx-group" data-domain-group="${dom.id}">
                <div class="cdx-group-head">
                  <span class="cdx-group-roman" style="color:${esc(dom.color)}">${esc(dom.label)}</span>
                  <span class="cdx-group-title">${esc(dom.desc)}</span>
                  <span class="cdx-group-cnt ${unlockedInDom.length > 0 ? 'has-unlocked' : ''}">${unlockedInDom.length}/${inDom.length}</span>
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
        } else {
          const visibleActs = ACTS.filter((act) => {
            if (selectedChapter !== 'all' && getChapterForActId(act.id).id !== selectedChapter) return false;
            return moduleEntries.some((m) => (m.act ?? 0) === act.id);
          });

          sectionsHtml = visibleActs
            .map((act) => {
              const actMods = moduleEntries.filter((m) => (m.act ?? 0) === act.id);
              const unlockedInAct = actMods.filter((m) => isModuleUnlocked(m));
              const lockedInAct = actMods.filter((m) => !isModuleUnlocked(m));

              const matchedUnlocked = unlockedInAct.filter((m) => matchesModule(m, q));
              const includeLocked = !unlockedOnly && !q && lockedInAct.length > 0;

              if (matchedUnlocked.length === 0 && !includeLocked) return '';

              shownUnlocked += matchedUnlocked.length;
              if (includeLocked) shownLocked += lockedInAct.length;

              const rowsHtml = matchedUnlocked.map((term) => renderModRow(term, act.color, true)).join('');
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
        }

        metaCountEl.textContent = q
          ? `「${searchQuery.trim()}」の検索結果：${shownUnlocked}件`
          : selectedChapter === 'all'
            ? `モジュール ${unlockedModuleCount}/${moduleEntries.length} 取得済${unlockedOnly ? '（取得済のみ）' : ''}`
            : `${ARCHIVE_CHAPTERS.find((c) => c.id === selectedChapter)?.short || ''} · ${shownUnlocked}件取得済${shownLocked > 0 ? ` / 未解放${shownLocked}件` : ''}`;

        listHostEl.innerHTML =
          modSortBarHtml +
          (sectionsHtml ||
            `
              <div class="cdx-empty">
                <div class="cdx-empty-title">${q ? `「${esc(searchQuery.trim())}」に一致するモジュールがありません` : '該当する取得済モジュールがありません'}</div>
                <button type="button" class="cdx-empty-reset" id="btn-cdx-reset-filter">フィルタをリセット</button>
              </div>
            `);

        listHostEl.querySelectorAll('[data-mod-sort]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const nextSort = btn.dataset.modSort;
            if (!nextSort || nextSort === moduleSort) return;
            sound.playSwitch(true);
            moduleSort = nextSort;
            renderListHost();
          });
        });
      } else {
        // CS History Directory: Chronological Timeline (`年表順`) OR Chapter (`章順`)
        let shownUnlocked = 0;
        let shownLocked = 0;
        const sortBarHtml = `
          <div class="cdx-hist-sortbar" role="group" aria-label="CS歴史の並び順">
            <button type="button" class="cdx-hist-sort-btn ${historySort === 'timeline' ? 'active' : ''}" data-hist-sort="timeline">${svgIcon('clock', 'xs')} <span>時代年表順</span></button>
            <button type="button" class="cdx-hist-sort-btn ${historySort === 'chapter' ? 'active' : ''}" data-hist-sort="chapter">${svgIcon('book', 'xs')} <span>ゲームの章順</span></button>
          </div>
        `;

        const renderHistRow = (entry, accentColor, isTimeline = false) => {
          const isNew = highlightSet.has(entry.id);
          const meta = CODEX_HISTORY_META[entry.id];
          const peopleLine = meta?.people?.length
            ? meta.people.map((p) => p.name).join('・')
            : '';
          const subLine = isTimeline
            ? [peopleLine, entry.subtitle].filter(Boolean).join(' · ')
            : `${entry.act} · ${entry.subtitle}`;
          return `
            <button
              type="button"
              class="cdx-row ${isTimeline ? 'is-timeline' : ''} ${isNew ? 'is-new' : ''}"
              data-open-codex="${esc(entry.id)}"
              data-codex-id="${esc(entry.id)}"
              style="--row-accent:${esc(accentColor)}"
            >
              ${
                isTimeline
                  ? `<span class="cdx-tl-rail" aria-hidden="true"><span class="cdx-tl-year">${meta?.sortYear ?? ''}</span><span class="cdx-tl-dot"></span></span>`
                  : `<span class="cdx-row-bar"></span>`
              }
              <span class="cdx-row-main">
                <span class="cdx-row-title">${esc(entry.term)}${isNew ? ' <span class="codex-new-badge">NEW!</span>' : ''}</span>
                <span class="cdx-row-sub">${esc(subLine)}</span>
              </span>
              <span class="cdx-row-right">
                ${isTimeline ? '' : `<span class="cdx-metric-pill is-year">${esc(entry.year)}</span>`}
                <span class="cdx-chevron">›</span>
              </span>
            </button>
          `;
        };

        let sectionsHtml = '';
        if (historySort === 'timeline') {
          const chFilter =
            selectedChapter === 'all' ? null : ARCHIVE_CHAPTERS.find((c) => c.id === selectedChapter);
          sectionsHtml = HISTORY_ERAS.map((era) => {
            const inEra = allHistoryEntries
              .filter((e) => (CODEX_HISTORY_META[e.id]?.era || 'modern') === era.id)
              .filter((e) => !chFilter || chFilter.actLabels.includes(e.act))
              .sort((a, b) => (CODEX_HISTORY_META[a.id]?.sortYear ?? 9999) - (CODEX_HISTORY_META[b.id]?.sortYear ?? 9999));
            const unlockedInEra = inEra.filter((e) => unlockedSet.has(e.id));
            const lockedInEra = inEra.filter((e) => !unlockedSet.has(e.id));
            const matchedUnlocked = unlockedInEra.filter((e) => matchesHistory(e, q));
            const includeLocked = !unlockedOnly && !q && lockedInEra.length > 0;
            if (matchedUnlocked.length === 0 && !includeLocked) return '';
            shownUnlocked += matchedUnlocked.length;
            if (includeLocked) shownLocked += lockedInEra.length;

            const rowsHtml = matchedUnlocked.map((e) => renderHistRow(e, era.color, true)).join('');
            const lockedSummaryHtml = includeLocked
              ? `<div class="cdx-locked-summary"><span class="cdx-locked-ico">${svgIcon('lock', 'xs')}</span><span class="cdx-locked-msg">未解読アーカイブ あと${lockedInEra.length}件（対応回路のクリアで解放）</span></div>`
              : '';
            return `
              <section class="cdx-group cdx-tl-era" data-era-group="${era.id}">
                <div class="cdx-group-head">
                  <span class="cdx-group-roman" style="color:${esc(era.color)}">${esc(era.label)}</span>
                  <span class="cdx-group-title">${esc(era.title)}</span>
                  <span class="cdx-group-cnt ${unlockedInEra.length > 0 ? 'has-unlocked' : ''}">${unlockedInEra.length}/${inEra.length}</span>
                </div>
                <div class="cdx-group-rows cdx-tl-rows">
                  ${rowsHtml}
                  ${lockedSummaryHtml}
                </div>
              </section>
            `;
          })
            .filter(Boolean)
            .join('');
        } else {
          const visibleChapters =
            selectedChapter === 'all' ? ARCHIVE_CHAPTERS : ARCHIVE_CHAPTERS.filter((c) => c.id === selectedChapter);

          sectionsHtml = visibleChapters
            .map((ch) => {
              const entriesInCh = allHistoryEntries.filter((e) => ch.actLabels.includes(e.act));
              const unlockedInCh = entriesInCh.filter((e) => unlockedSet.has(e.id));
              const lockedInCh = entriesInCh.filter((e) => !unlockedSet.has(e.id));

              const matchedUnlocked = unlockedInCh.filter((e) => matchesHistory(e, q));
              const includeLocked = !unlockedOnly && !q && lockedInCh.length > 0;

              if (matchedUnlocked.length === 0 && !includeLocked) return '';

              shownUnlocked += matchedUnlocked.length;
              if (includeLocked) shownLocked += lockedInCh.length;

              const rowsHtml = matchedUnlocked.map((e) => renderHistRow(e, ch.color, false)).join('');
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
        }

        metaCountEl.textContent = q
          ? `「${searchQuery.trim()}」の検索結果：${shownUnlocked}件`
          : selectedChapter === 'all'
            ? `CS歴史アーカイブ ${unlockedHistoryCount}/${allHistoryEntries.length} 解読済${unlockedOnly ? '（解読済のみ）' : ''}`
            : `${ARCHIVE_CHAPTERS.find((c) => c.id === selectedChapter)?.short || ''} · ${shownUnlocked}件解読済${shownLocked > 0 ? ` / 未解読${shownLocked}件` : ''}`;

        listHostEl.innerHTML =
          sortBarHtml +
          (sectionsHtml ||
            `
              <div class="cdx-empty">
                <div class="cdx-empty-title">${q ? `「${esc(searchQuery.trim())}」に一致するアーカイブがありません` : '該当する解読済アーカイブがありません'}</div>
                <button type="button" class="cdx-empty-reset" id="btn-cdx-reset-filter">フィルタをリセット</button>
              </div>
            `);

        listHostEl.querySelectorAll('[data-hist-sort]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const nextSort = btn.dataset.histSort;
            if (!nextSort || nextSort === historySort) return;
            sound.playSwitch(true);
            historySort = nextSort;
            renderListHost();
          });
        });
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
      this.inlineSemanticZoom.close({ silent: true });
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
      this.inlineSemanticZoom.close({ silent: true });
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

        // Unified "あなたが作った回路" + inline paused Semantic Zoom section
        // Works for ALL forged circuit chips (including 1-layer NAND) AND Ch.5–7 OS/UNIX/Compiler software on ARK8_OS_HW!
        let szTargetChip = null;
        let szCrtText = '';
        let szSectionLabel = 'あなたが作った回路';
        let szHint = '';
        const chipChain = term.chipId ? buildSemanticZoomChain(term.chipId, customChips) : [];
        if (chipChain.length >= 1) {
          szTargetChip = term.chipId;
          szSectionLabel = isProvisionedOnly
            ? `標準支給回路（${forged?.name || term.chipId}）`
            : `あなたが作った回路（${forged?.name || term.chipId}）`;
          szHint = chipChain.length >= 2 ? 'ドラッグで移動・タップで深層へ' : 'ドラッグでチップ移動・配線確認';
        } else if ((term.act ?? 0) >= 12 && customChips?.ARK8_OS_HW?.circuit) {
          szTargetChip = 'ARK8_OS_HW';
          const modStage = STAGES.find((s) => s.id === term.stageId);
          szCrtText = modStage?.asmProgramSpec?.targetCrt || term.title.split('（')[0];
          szSectionLabel = 'このソフトが動く実機（ARK8_OS_HW）';
          szHint = 'ドラッグで移動・タップで深層へ';
        }

        const szSectionHtml = szTargetChip
          ? `
            <div class="cdx-detail-section sz-inline-section">
              <div class="cdx-sec-lbl sz-inline-sec-lbl">
                <span>${svgIcon('cpu', 'xs')} ${esc(szSectionLabel)}</span>
                ${szHint ? `<span class="sz-inline-hint">${esc(szHint)}</span>` : ''}
              </div>
              <div class="sz-inline-host" id="cdx-sz-inline-host"></div>
            </div>
          `
          : '';

        const modSpec = MODULE_FUNCTION_SPECS[term.id] || null;
        const modDom = modSpec ? MODULE_DOMAIN_MAP[modSpec.domain] : null;
        const cleanDetailCat = String(term.category || '').replace(/^ACT\s+[0-9IVX]+\s*·\s*/i, '');
        detailHostEl.innerHTML = `
          <article class="cdx-article" data-module-id="${esc(term.id)}" style="--art-accent:${esc(modDom?.color || act.color)}">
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
              modSpec?.fn || term.analogy
                ? `
                  <div class="cdx-fn-card">
                    <div class="cdx-fn-head">
                      <span class="cdx-fn-lbl">${svgIcon('layers', 'xs')} モジュールとしての機能</span>
                      <span class="cdx-fn-badges">
                        ${modDom ? `<span class="cdx-domain-pill is-lg" style="--dom-c:${esc(modDom.color)}">${esc(modDom.label)}</span>` : ''}
                        ${modSpec?.role ? `<span class="cdx-fn-role">${esc(modSpec.role)}</span>` : ''}
                      </span>
                    </div>
                    <p class="cdx-fn-text">${esc(modSpec?.fn || term.analogy)}</p>
                  </div>
                `
                : ''
            }

            ${szSectionHtml}
            ${codexCrossLinkHtml}
            ${relatedHtml}
            ${pagerHtml}
          </article>
        `;

        // Mount ONLY this single article's live interactive canvas!
        this.diagramGroup.mountAll(detailHostEl);

        // Mount unified inline real-circuit semantic zoom viewer (starts PAUSED by default!)
        const szInlineHost = detailHostEl.querySelector('#cdx-sz-inline-host');
        if (szInlineHost && szTargetChip) {
          this.inlineSemanticZoom.mountInline(szInlineHost, szTargetChip, customChips, {
            contextTitle: term.title,
            crtText: szCrtText,
            boardSwCount: szTargetChip === 'ARK8_OS_HW' ? 19446 : null,
            onExpand: () => {
              this.semanticZoom.open(szTargetChip, customChips, {
                contextTitle: term.title,
                crtText: szCrtText,
                boardSwCount: szTargetChip === 'ARK8_OS_HW' ? 19446 : null,
                closeLabel: '図鑑へ戻る',
              });
            },
            onInspect:
              forged && term.chipId
                ? () => {
                    this.openChipInspector(term.chipId, customChips, {
                      onBack: () => {
                        this.openCodex(saveOrUnlockedIds, {
                          highlightIds,
                          initialTab: 'modules',
                          initialModuleId: term.id,
                          onNextStage,
                          nextStageLabel,
                          onBackToVictory,
                          onExportSilicon,
                          onToast,
                        });
                      },
                    });
                  }
                : null,
          });
        }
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
        const hMeta = CODEX_HISTORY_META[entry.id] || null;
        const hEra = HISTORY_ERAS.find((er) => er.id === hMeta?.era);

        // Reuse the linked unlocked module's live animated diagram inside the history reader!
        const firstAnimMod = linkedModules.find((m) => isModuleUnlocked(m) && m.anim);
        const histDiagramHtml = firstAnimMod
          ? `
            <div class="vc-live-wrap codex-diagram-wrap cdx-hist-diagram">
              <canvas class="vc-live-canvas codex-live-canvas" data-anim="${esc(firstAnimMod.anim)}" aria-label="${esc(firstAnimMod.title)} 動く図解"></canvas>
            </div>
          `
          : '';

        const histCardsHtml = hMeta
          ? `
            <div class="cdx-hist-cards">
              ${
                hMeta.wall
                  ? `<div class="cdx-hist-card is-wall">
                      <div class="cdx-hist-card-lbl">当時の壁（なぜ必要だったか）</div>
                      <p>${esc(hMeta.wall)}</p>
                    </div>`
                  : ''
              }
              ${
                hMeta.modern
                  ? `<div class="cdx-hist-card is-modern">
                      <div class="cdx-hist-card-lbl">現代のどこで生きているか</div>
                      <p>${esc(hMeta.modern)}</p>
                    </div>`
                  : ''
              }
            </div>
          `
          : '';

        const wikiChips = [];
        if (hMeta?.people?.length) {
          for (const p of hMeta.people) {
            wikiChips.push(
              `<a class="cdx-wiki-chip" href="${esc(p.wiki)}" target="_blank" rel="noopener noreferrer">${svgIcon('externalLink', 'xs')}<span>${esc(p.name)}（${esc(p.role)}）</span></a>`
            );
          }
        }
        if (hMeta?.wiki?.url) {
          wikiChips.push(
            `<a class="cdx-wiki-chip is-topic" href="${esc(hMeta.wiki.url)}" target="_blank" rel="noopener noreferrer">${svgIcon('bookOpen', 'xs')}<span>Wikipedia: ${esc(hMeta.wiki.label)}</span></a>`
          );
        }
        const wikiBoxHtml = wikiChips.length
          ? `
            <div class="cdx-wiki-box">
              <div class="cdx-wiki-lbl">人物・参考文献（Wikipedia）</div>
              <div class="cdx-wiki-list">${wikiChips.join('')}</div>
            </div>
          `
          : '';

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
          <article class="cdx-article is-history" data-codex-id="${esc(entry.id)}" style="--art-accent:${esc(hEra?.color || ch.color)}">
            <header class="cdx-art-head">
              <div class="cdx-art-kicker">
                <span class="cdx-art-act" style="color:${esc(hEra?.color || ch.color)}">${esc(hEra ? hEra.title : entry.act)}</span>
                <span class="cdx-metric-pill is-year">${esc(entry.year)}</span>
                ${isNew ? '<span class="codex-new-badge">NEW!</span>' : ''}
              </div>
              <h3 class="cdx-art-title">${esc(entry.term)}</h3>
              ${entry.subtitle ? `<div class="cdx-art-subtitle">${esc(entry.subtitle)}</div>` : ''}
            </header>

            ${histCardsHtml}
            ${histDiagramHtml}

            <div class="cdx-art-prose">
              ${entry.body.map((p) => `<p>${esc(p)}</p>`).join('')}
            </div>

            ${wikiBoxHtml}
            ${moduleCrossLinkHtml}
            ${pagerHtml}
          </article>
        `;

        if (firstAnimMod) {
          this.diagramGroup.mountAll(detailHostEl);
        }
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
};
