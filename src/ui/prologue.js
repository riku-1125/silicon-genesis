/**
 * SILICON GENESIS — Full-Screen Title & Atmospheric Story Prologue Overlay
 */

import { CHARACTERS } from '../data/characters.js';
import { PROLOGUE_STEPS } from '../data/prologue.js?v=57';
import { STAGES, SUB_STAGES } from '../data/stages.js?v=57';
import { collectTermIdsFromTexts } from '../data/glossary.js?v=57';
import {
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
} from '../state/storage.js?v=57';
import { sound } from '../audio/sound.js?v=57';
import {
  mountRichText,
  updateRichTextProgress,
  bindGlossaryDelegation,
  glossaryPopover,
} from './glossaryPopover.js?v=57';
import { EndingSceneCanvas } from './endingCanvas.js?v=57';
import { svgIcon } from './icons.js?v=57';

export class PrologueOverlay {
  constructor(
    rootEl,
    {
      onFinish,
      onContinue,
      onStartChapter2,
      onStartChapter3,
      onStartChapter4,
      onStartChapter5,
      onStartChapter6,
      onStartChapter7,
      onReplayEnding1,
      onReplayEnding2,
      onReplayEnding3,
      onReplayEnding4,
      onReplayEnding5,
      onReplayEnding6,
    }
  ) {
    this.root = rootEl;
    this.onFinish = onFinish;
    this.onContinue = onContinue;
    this.onStartChapter2 = onStartChapter2;
    this.onStartChapter3 = onStartChapter3;
    this.onStartChapter4 = onStartChapter4;
    this.onStartChapter5 = onStartChapter5;
    this.onStartChapter6 = onStartChapter6;
    this.onStartChapter7 = onStartChapter7;
    this.onReplayEnding1 = onReplayEnding1;
    this.onReplayEnding2 = onReplayEnding2;
    this.onReplayEnding3 = onReplayEnding3;
    this.onReplayEnding4 = onReplayEnding4;
    this.onReplayEnding5 = onReplayEnding5;
    this.onReplayEnding6 = onReplayEnding6;

    this.titleScreen = rootEl.querySelector('#title-screen');
    this.storyScreen = rootEl.querySelector('#prologue-story');
    this.btnStartNew = rootEl.querySelector('#btn-title-start');
    this.btnContinue = rootEl.querySelector('#btn-title-continue');
    this.chaptersWrap = rootEl.querySelector('#title-chapters-wrap');
    this.btnChapter2 = rootEl.querySelector('#btn-title-chapter2');
    this.btnChapter3 = rootEl.querySelector('#btn-title-chapter3');
    this.btnChapter4 = rootEl.querySelector('#btn-title-chapter4');
    this.btnChapter5 = rootEl.querySelector('#btn-title-chapter5');
    this.btnChapter6 = rootEl.querySelector('#btn-title-chapter6');
    this.btnChapter7 = rootEl.querySelector('#btn-title-chapter7');
    this.btnReplayPrologue = rootEl.querySelector('#btn-title-prologue');
    this.endingReplaysWrap = rootEl.querySelector('#title-ending-replays');
    this.btnReplayEnd1 = rootEl.querySelector('#btn-title-end1');
    this.btnReplayEnd2 = rootEl.querySelector('#btn-title-end2');
    this.btnReplayEnd3 = rootEl.querySelector('#btn-title-end3');
    this.btnReplayEnd4 = rootEl.querySelector('#btn-title-end4');
    this.btnReplayEnd5 = rootEl.querySelector('#btn-title-end5');
    this.btnReplayEnd6 = rootEl.querySelector('#btn-title-end6');
    this.titleProgressMeta = rootEl.querySelector('#title-progress-meta');

    this.bgImg = rootEl.querySelector('#pro-bg');
    this.endingCanvas = new EndingSceneCanvas(rootEl.querySelector('#pro-ending-canvas'));
    this.moodLayer = rootEl.querySelector('#pro-mood');
    this.datelineEl = rootEl.querySelector('#pro-dateline');
    this.chapterCard = rootEl.querySelector('#pro-chapter-card');
    this.relicCard = rootEl.querySelector('#pro-nand-relic');
    this.stepCounter = rootEl.querySelector('#pro-step-counter');
    this.btnSkip = rootEl.querySelector('#btn-pro-skip');
    this.portraitWrap = rootEl.querySelector('#pro-portrait-wrap');
    this.portraitImg = rootEl.querySelector('#pro-portrait');
    this.speakerName = rootEl.querySelector('#pro-speaker');
    this.speakerRole = rootEl.querySelector('#pro-role');
    this.textEl = rootEl.querySelector('#pro-text');
    this.termHintEl = rootEl.querySelector('#pro-term-hint');
    this.btnPrev = rootEl.querySelector('#btn-pro-prev');
    this.btnNext = rootEl.querySelector('#btn-pro-next');
    this.choicesWrap = rootEl.querySelector('#pro-choices');
    this.storyTapArea = rootEl.querySelector('#pro-tap-area');
    this.progressFill = rootEl.querySelector('#pro-progress-fill');

    this.activeSteps = PROLOGUE_STEPS;
    this.activeEndLabel = 'ミッション開始 ▸';
    this.activeOnComplete = null;
    this.activeInPrologue = true;
    this.stepIdx = 0;
    this.fullText = '';
    this.charIdx = 0;
    this.typing = false;
    this._richNodes = [];
    this.awaitingChoice = false;
    this.pendingReply = null;
    this._timer = null;

    this._bindEvents();
  }

  _bindEvents() {
    this.btnStartNew.addEventListener('click', () => {
      sound.playPowerUp();
      this.startStory();
    });

    this.btnContinue.addEventListener('click', () => {
      sound.playSwitch(true);
      this.hide();
      this.onContinue?.();
    });

    this.btnChapter2?.addEventListener('click', () => {
      if (this.btnChapter2.classList.contains('locked')) {
        sound.playSwitch(false);
        this.onStartChapter2?.();
        return;
      }
      sound.playPowerUp();
      this.hide();
      this.onStartChapter2?.();
    });

    this.btnChapter3?.addEventListener('click', () => {
      if (this.btnChapter3.classList.contains('locked')) {
        sound.playSwitch(false);
        this.onStartChapter3?.();
        return;
      }
      sound.playPowerUp();
      this.hide();
      this.onStartChapter3?.();
    });

    this.btnChapter4?.addEventListener('click', () => {
      if (this.btnChapter4.classList.contains('locked')) {
        sound.playSwitch(false);
        this.onStartChapter4?.();
        return;
      }
      sound.playPowerUp();
      this.hide();
      this.onStartChapter4?.();
    });

    this.btnChapter5?.addEventListener('click', () => {
      if (this.btnChapter5.classList.contains('locked')) {
        sound.playSwitch(false);
        this.onStartChapter5?.();
        return;
      }
      sound.playPowerUp();
      this.hide();
      this.onStartChapter5?.();
    });

    this.btnChapter6?.addEventListener('click', () => {
      if (this.btnChapter6.classList.contains('locked')) {
        sound.playSwitch(false);
        this.onStartChapter6?.();
        return;
      }
      sound.playPowerUp();
      this.hide();
      this.onStartChapter6?.();
    });

    this.btnChapter7?.addEventListener('click', () => {
      if (this.btnChapter7.classList.contains('locked')) {
        sound.playSwitch(false);
        this.onStartChapter7?.();
        return;
      }
      sound.playPowerUp();
      this.hide();
      this.onStartChapter7?.();
    });

    this.btnReplayPrologue.addEventListener('click', () => {
      sound.playPowerUp();
      this.startStory();
    });

    this.btnReplayEnd1?.addEventListener('click', () => {
      sound.playPowerUp();
      this.onReplayEnding1?.();
    });

    this.btnReplayEnd2?.addEventListener('click', () => {
      sound.playPowerUp();
      this.onReplayEnding2?.();
    });

    this.btnReplayEnd3?.addEventListener('click', () => {
      sound.playPowerUp();
      this.onReplayEnding3?.();
    });

    this.btnReplayEnd4?.addEventListener('click', () => {
      sound.playPowerUp();
      this.onReplayEnding4?.();
    });

    this.btnReplayEnd5?.addEventListener('click', () => {
      sound.playPowerUp();
      this.onReplayEnding5?.();
    });

    this.btnReplayEnd6?.addEventListener('click', () => {
      sound.playPowerUp();
      this.onReplayEnding6?.();
    });

    this.btnSkip.addEventListener('click', (e) => {
      e.stopPropagation();
      sound.playSwitch(false);
      this._finishStory();
    });

    this.btnPrev.addEventListener('click', (e) => {
      e.stopPropagation();
      this._goBack();
    });

    this.btnNext.addEventListener('click', (e) => {
      e.stopPropagation();
      if (this.awaitingChoice) return;
      this._advance();
    });

    this._downX = 0;
    this._downY = 0;
    this.storyTapArea.addEventListener('pointerdown', (e) => {
      this._downX = e.clientX;
      this._downY = e.clientY;
    });
    this.storyTapArea.addEventListener('click', (e) => {
      if (e.target.closest('button')) return;
      if (this.awaitingChoice) return;
      if (Math.hypot(e.clientX - this._downX, e.clientY - this._downY) > 12) return;
      this._advance();
    });

    bindGlossaryDelegation(this.textEl, () => this._finishTypingNow());
  }

  showTitle(save) {
    this._stopTimer();
    const hasProgress = Boolean(
      save.seenPrologue || (save.clearedStages && save.clearedStages.length > 0)
    );
    const clearedCount = STAGES.filter((s) => (save.clearedStages || []).includes(s.id)).length;
    const curStage = STAGES.find((s) => s.id === save.currentStageId)
      || SUB_STAGES.find((s) => s.id === save.currentStageId)
      || STAGES[0];
    const allChips = Object.values(save.customChips || {});
    const provisionedCount = allChips.filter((c) => c?.provisioned).length;
    const forgedCount = allChips.length - provisionedCount;

    this.root.classList.remove('hidden');
    this.titleScreen.classList.remove('hidden');
    this.storyScreen.classList.add('hidden');
    sound.setBgmTrack('title');

    if (hasProgress) {
      this.btnStartNew.classList.add('hidden');
      this.btnContinue.classList.remove('hidden');
      this.btnContinue.innerHTML = `${svgIcon('play', 'xs')} <span>つづきから（STAGE ${curStage.code}）</span>`;
      this.titleProgressMeta.textContent =
        provisionedCount > 0
          ? `自作クリア: ${clearedCount} / ${STAGES.length} · チップ: 自作 ${forgedCount}種 / 支給品 ${provisionedCount}種`
          : `復興進捗: ${clearedCount} / ${STAGES.length} 回路復元済 · 自作チップ ${forgedCount}種`;
      this.titleProgressMeta.classList.remove('hidden');
    } else {
      this.btnStartNew.classList.remove('hidden');
      this.btnContinue.classList.add('hidden');
      this.titleProgressMeta.classList.add('hidden');
    }

    // Keep Home screen clean: Prologue & Ending replays live in Mission Map / Glass Menu
    this.btnReplayPrologue?.classList.add('hidden');
    this.endingReplaysWrap?.classList.add('hidden');

    // Only reveal Chapter 2..6 jump buttons once each chapter is unlocked!
    const clearedSet = new Set(save.clearedStages || []);
    const chapterSpecs = [
      {
        btn: this.btnChapter2,
        open: isChapter2Unlocked(save),
        chapter: 2,
        icon: 'sun',
        name: '第二章：青空への帰還',
        firstCode: '18',
      },
      {
        btn: this.btnChapter3,
        open: isChapter3Unlocked(save),
        chapter: 3,
        icon: 'radio',
        name: '第三章：記憶の大地',
        firstCode: '27',
      },
      {
        btn: this.btnChapter4,
        open: isChapter4Unlocked(save),
        chapter: 4,
        icon: 'monitor',
        name: '第四章：OS対応PCハード',
        firstCode: '43',
      },
      {
        btn: this.btnChapter5,
        open: isChapter5Unlocked(save),
        chapter: 5,
        icon: 'bolt',
        name: '第五章：OSカーネル中核',
        firstCode: '55',
      },
      {
        btn: this.btnChapter6,
        open: isChapter6Unlocked(save),
        chapter: 6,
        icon: 'shell',
        name: '第六章：UNIX / ARK-OS',
        firstCode: '63',
      },
      {
        btn: this.btnChapter7,
        open: isChapter7Unlocked(save),
        chapter: 7,
        icon: 'terminal',
        name: '第七章：アセンブラ＆ミニC',
        firstCode: '69',
      },
    ];

    let anyChapterBtnVisible = false;
    for (const spec of chapterSpecs) {
      if (!spec.btn) continue;
      spec.btn.classList.toggle('hidden', !spec.open);
      spec.btn.classList.toggle('locked', !spec.open);
      spec.btn.setAttribute('aria-disabled', spec.open ? 'false' : 'true');
      if (spec.open) {
        anyChapterBtnVisible = true;
        const chStages = STAGES.filter((s) => s.chapter === spec.chapter);
        const anyCleared = chStages.some((s) => clearedSet.has(s.id));
        const nextSt = chStages.find((s) => !clearedSet.has(s.id)) || chStages[chStages.length - 1];
        const codeStr = anyCleared && nextSt ? nextSt.code : spec.firstCode;
        spec.btn.innerHTML = `${svgIcon(spec.icon, 'xs')} <span>${spec.name}（${codeStr}〜）</span>`;
      }
    }
    this.chaptersWrap?.classList.toggle('hidden', !anyChapterBtnVisible);
  }

  startStory() {
    this.playSequence(PROLOGUE_STEPS, {
      endBtnLabel: 'ミッション開始 ▸',
      onComplete: this.onFinish,
      inPrologue: true,
    });
  }

  playEnding(steps, { endBtnLabel = '達成レコードへ ▸', onComplete = null } = {}) {
    this.playSequence(steps, {
      endBtnLabel,
      onComplete,
      inPrologue: false,
    });
  }

  playSequence(steps, { endBtnLabel = '次へ ▸', onComplete = null, inPrologue = false } = {}) {
    this._stopTimer();
    this.endingCanvas.stop();
    this.activeSteps = Array.isArray(steps) && steps.length > 0 ? steps : PROLOGUE_STEPS;
    this.activeEndLabel = endBtnLabel;
    this.activeOnComplete = onComplete;
    this.activeInPrologue = Boolean(inPrologue);

    this.root.classList.remove('hidden');
    this.titleScreen.classList.add('hidden');
    this.storyScreen.classList.remove('hidden');
    this.stepIdx = 0;
    this.pendingReply = null;
    this.awaitingChoice = false;
    this._renderStep(0);
  }

  isStoryOpen() {
    return (
      !this.root.classList.contains('hidden') &&
      !this.storyScreen.classList.contains('hidden')
    );
  }

  advanceByKey() {
    if (!this.isStoryOpen() || this.awaitingChoice) return;
    this._advance();
  }

  goBackByKey() {
    if (!this.isStoryOpen()) return;
    this._goBack();
  }

  hide() {
    this._stopTimer();
    this.endingCanvas.setScene(null);
    glossaryPopover.close();
    glossaryPopover.setActiveStoryContext({ activeTerms: null, inPrologue: false });
    this.root.classList.add('hidden');
  }

  _renderStep(idx, { instant = false } = {}) {
    const steps = this.activeSteps || PROLOGUE_STEPS;
    const step = steps[idx];
    if (!step) {
      this._finishStory();
      return;
    }

    // Strict position-based unlocking in prologue; in endings allow all terms unlocked by current save!
    const seenTexts = steps.slice(0, idx + 1).map((s) => s.text);
    const save = this.activeInPrologue ? null : glossaryPopover.getSave();
    const activeTerms = collectTermIdsFromTexts(seenTexts, save);
    glossaryPopover.setActiveStoryContext({ activeTerms, inPrologue: this.activeInPrologue });

    this.awaitingChoice = false;
    this.pendingReply = false;
    this.choicesWrap.classList.add('hidden');
    this.choicesWrap.innerHTML = '';
    this.btnPrev.disabled = idx <= 0;
    this.btnNext.disabled = false;

    // Live 16-bit Pixel-Art Ending Scene Canvas OR Backdrop Image
    if (step.canvasScene) {
      this.endingCanvas.setScene(step.canvasScene, { phase: step.canvasPhase || 0 });
    } else {
      this.endingCanvas.setScene(null);
    }

    // Backdrop transition (also stays underneath as fallback)
    if (step.scene && this.bgImg.getAttribute('src') !== step.scene) {
      this.bgImg.classList.remove('bg-fade-in');
      void this.bgImg.offsetWidth;
      this.bgImg.src = step.scene;
      this.bgImg.classList.add('bg-fade-in');
    }

    // Mood lighting & optional screen shake
    this.moodLayer.className = `pro-mood mood-${step.mood || 'dim'}`;
    this.storyScreen.classList.remove('pro-shake');
    if (step.fx === 'shake' && !instant) {
      void this.storyScreen.offsetWidth;
      this.storyScreen.classList.add('pro-shake');
    }

    // SFX & director-curated BGM mood cues (resolves accurately even when stepping backward!)
    sound.setBgmTrack(this._resolveStepBgm(idx));

    if (!instant) {
      if (step.sfx === 'alarm') sound.playAlarm();
      else if (step.sfx === 'powerup') sound.playPowerUp();
    }

    // Dateline, step counter & visual progress bar
    this.datelineEl.textContent = step.dateline || '';
    this.stepCounter.textContent = `${idx + 1} / ${steps.length}`;
    if (this.progressFill) {
      this.progressFill.style.width = `${Math.round(((idx + 1) / Math.max(1, steps.length)) * 100)}%`;
    }

    // Cinematic chapter / ending interstitial banner
    if (this.chapterCard) {
      if (step.chapterCard) {
        const cc = step.chapterCard;
        this.chapterCard.innerHTML = `
          <div class="ch-roman">${cc.roman}</div>
          <div class="ch-title">${cc.title}</div>
          <div class="ch-sub">${cc.sub}</div>
        `;
        this.chapterCard.classList.remove('hidden');
      } else {
        this.chapterCard.classList.add('hidden');
      }
    }

    // NAND relic showcase card
    this.relicCard.classList.toggle('hidden', !step.showNandRelic);

    // Speaker & portrait
    this._applySpeaker(step.speaker);
    if (this.textEl) this.textEl.scrollTop = 0;
    const afterText = () => {
      if (step.choices && step.choices.length > 0) {
        this._showChoices(step.choices);
      }
    };
    if (instant) {
      this._stopTimer();
      this.fullText = step.text;
      const mounted = mountRichText(this.textEl, step.text, { instant: true });
      this._richNodes = mounted.nodes;
      if (this.termHintEl) this.termHintEl.classList.toggle('hidden', !mounted.hasTerms);
      this.typing = false;
      this.btnNext.textContent =
        this.stepIdx >= steps.length - 1 ? this.activeEndLabel : '次へ ▸';
      afterText();
    } else {
      this._typeText(step.text, step.speaker, afterText);
    }
  }

  _applySpeaker(speakerKey) {
    if (!speakerKey) {
      this.portraitWrap.classList.add('hidden');
      this.speakerName.textContent = 'SYSTEM ARCHIVE';
      this.speakerName.style.color = '#b88a48';
      this.speakerRole.textContent = '地下シェルター記録ログ';
      this.storyScreen.style.setProperty('--pro-accent', '#b88a48');
      return;
    }
    const ch = CHARACTERS[speakerKey] || CHARACTERS.kagari;
    this.portraitWrap.classList.remove('hidden');
    this.portraitImg.src = ch.portrait;
    this.portraitImg.alt = ch.name;
    this.speakerName.textContent = ch.name;
    this.speakerName.style.color = ch.color;
    this.speakerRole.textContent = ch.role;
    this.storyScreen.style.setProperty('--pro-accent', ch.color);
  }

  _typeText(text, speakerKey, onDone = null) {
    this._stopTimer();
    this.fullText = text;
    this.charIdx = 0;
    this.typing = true;
    const mounted = mountRichText(this.textEl, text, { instant: false });
    this._richNodes = mounted.nodes;
    if (this.termHintEl) this.termHintEl.classList.toggle('hidden', !mounted.hasTerms);
    const steps = this.activeSteps || PROLOGUE_STEPS;
    this.btnNext.textContent =
      this.stepIdx >= steps.length - 1 ? this.activeEndLabel : '次へ ▸';
    this._onTypeDone = onDone;

    const pitch =
      speakerKey === 'mina'
        ? 560
        : speakerKey === 'ren'
          ? 475
          : speakerKey === 'kagari'
            ? 420
            : speakerKey === 'kai'
              ? 355
              : speakerKey === 'hako'
                ? 310
                : 370;

    this._timer = setInterval(() => {
      this.charIdx += 2;
      if (this.charIdx >= this.fullText.length) {
        this._finishTypingNow();
      } else {
        updateRichTextProgress(this._richNodes, this.charIdx);
        if (this.charIdx % 6 === 0) sound.playBlip(pitch);
      }
    }, 24);
  }

  _finishTypingNow() {
    if (!this.typing) return;
    this._stopTimer();
    this.charIdx = this.fullText.length;
    updateRichTextProgress(this._richNodes, this.charIdx);
    this.typing = false;
    if (this._onTypeDone) {
      const cb = this._onTypeDone;
      this._onTypeDone = null;
      cb();
    }
  }

  _showChoices(choices) {
    this.awaitingChoice = true;
    this.btnNext.disabled = true;
    this.btnNext.textContent = '返答を選択';
    this.choicesWrap.innerHTML = '';
    this.choicesWrap.classList.remove('hidden');

    choices.forEach((choice) => {
      const btn = document.createElement('button');
      btn.className = 'pro-choice-btn';
      btn.textContent = choice.label;
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        sound.playWireConnect();
        this.awaitingChoice = false;
        this.btnNext.disabled = false;
        this.choicesWrap.classList.add('hidden');
        this.pendingReply = true;
        this._applySpeaker(choice.replySpeaker);
        this._typeText(choice.replyText, choice.replySpeaker);
      });
      this.choicesWrap.appendChild(btn);
    });
  }

  _goBack() {
    this._stopTimer();
    if (this.pendingReply) {
      // Return from choice reaction back to the choice prompt cleanly!
      sound.playSwitch(false);
      this._renderStep(this.stepIdx, { instant: true });
      return;
    }
    if (this.stepIdx <= 0) return;
    sound.playSwitch(false);
    this.stepIdx--;
    this._renderStep(this.stepIdx, { instant: true });
  }

  _advance() {
    if (this.typing) {
      this._finishTypingNow();
      return;
    }

    const steps = this.activeSteps || PROLOGUE_STEPS;
    sound.playSwitch(true);
    this.pendingReply = false;
    this.stepIdx++;
    if (this.stepIdx >= steps.length) {
      this._finishStory();
    } else {
      this._renderStep(this.stepIdx);
    }
  }

  _finishStory() {
    const doneCb = this.activeOnComplete || this.onFinish;
    this.activeOnComplete = null;
    this.hide();
    doneCb?.();
  }

  _resolveStepBgm(idx) {
    const steps = this.activeSteps || PROLOGUE_STEPS;
    for (let i = idx; i >= 0; i--) {
      if (steps[i]?.bgm) return steps[i].bgm;
    }
    const mood = steps[idx]?.mood;
    if (mood === 'alert') return 'crisis';
    if (mood === 'amber' || mood === 'dawn' || mood === 'bluesky') return 'finale';
    if (mood === 'calm') return 'story';
    return 'title';
  }

  _stopTimer() {
    if (this._timer) {
      clearInterval(this._timer);
      this._timer = null;
    }
  }
}
