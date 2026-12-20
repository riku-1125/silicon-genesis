/**
 * SILICON GENESIS — Main Application Orchestrator
 */

import { STAGES, SUB_STAGES, ACTS, getStageById } from './data/stages.js?v=72';
import {
  buildChapter1EndingSteps,
  buildChapter2EndingSteps,
  buildChapter3EndingSteps,
  buildChapter4EndingSteps,
  buildChapter5EndingSteps,
  buildChapter6EndingSteps,
  buildChapter7EndingSteps,
} from './data/endings.js?v=72';
import {
  PRIMITIVE_CHIPS,
  getChipDef,
  getPinWidth,
  getTotalPinBits,
  packBusVector,
  unpackBusVector,
  createEmptyCircuit,
  cloneCircuit,
  connectWire,
  removeNode,
  removeWire,
  computeCircuitMetrics,
} from './engine/circuit.js';
import { compileCircuit } from './engine/simulator.js';
import { evaluateStage, reproduceDiagnosticState, diagnoseFaultySubChips } from './engine/evaluator.js';
import {
  provisionStandardChips,
  hasStarterBoard,
  buildStarterCircuit,
} from './engine/blueprints.js?v=72';
import { hasPinGuide, computePinGuideStep } from './engine/pinGuide.js?v=72';
import {
  loadSaveData,
  persistSaveData,
  resetSaveData,
  isStageUnlocked,
  countClearedMainStages,
  countClearedSubStages,
  isChapter2Unlocked,
  isChapter3Unlocked,
  isChapter4Unlocked,
  isChapter5Unlocked,
  isChapter6Unlocked,
  isChapter7Unlocked,
  upsertLabSlot,
  deleteLabSlot,
} from './state/storage.js?v=72';
import {
  SANDBOX_PIN_PROFILES,
  CIRCUIT_LAB_PRESETS,
  ARK4_LAB_PRESETS,
  ARK8_LAB_PRESETS,
  ARKOS_LAB_PRESETS,
  buildSandboxStageConfig,
} from './data/sandboxPresets.js?v=72';
import { runArk8OsProgram, makeArk8OsInstruction } from './engine/osHwRunner.js?v=72';
import { sound } from './audio/sound.js?v=72';
import { SceneCanvas } from './ui/sceneCanvas.js?v=72';
import { WorkbenchCanvas } from './ui/workbenchCanvas.js?v=72';
import { PhysicsLabCanvas } from './ui/physicsLab.js?v=72';
import { AssemblyIdePanel } from './ui/assemblyIde.js?v=72';
import { Ark8IdePanel } from './ui/ark8Ide.js?v=72';
import { Ark8OsIdePanel } from './ui/ark8OsIde.js?v=72';
import { LabToolbar } from './ui/labBar.js?v=72';
import { ArkshTerminal } from './ui/arkshTerminal.js?v=72';
import { DialogueController } from './ui/dialogue.js?v=72';
import { ModalManager } from './ui/modals.js?v=72';
import { PrologueOverlay } from './ui/prologue.js?v=72';
import { glossaryPopover } from './ui/glossaryPopover.js?v=72';
import { LiquidGlassMenu } from './ui/glassMenu.js?v=72';
import { svgIcon } from './ui/icons.js?v=72';
import { freeLabMethods } from './lab/freeLabMethods.js?v=72';

class SiliconGenesisApp {
  constructor() {
    this.save = loadSaveData();
    glossaryPopover.setSaveProvider(() => this.save);
    sound.setEnabled(this.save.soundEnabled);
    sound.setVolume(this.save.soundVolume ?? 0.8);
    sound.setBgmEnabled(this.save.bgmEnabled !== false);
    sound.setBgmVolume(this.save.bgmVolume ?? 0.55);
    sound.setDroneEnabled(this.save.droneEnabled);

    this.stage = null;
    this.circuit = null;
    this.simulator = null;
    this.inputBits = [];
    this.undoStack = [];
    this.redoStack = [];
    this.hintLevel = 1;
    this.pinGuideActive = false;
    this._lastGuidePulseChip = null;
    this.isRunningTest = false;
    this._testRunToken = 0;
    this.lastEvalResult = null;
    this._pendingFinalClockResolve = null;
    this._labAutoClkHz = 0;
    this._labAutoClkTimer = null;
    this._labArkosPresetId = 'hello_crt';
    this._labArkshMounted = false;
    this.selection = { nodeId: null, wireId: null, pendingPin: null, armedChipType: null };

    this._cacheDom();
    this._initLabHosts();
    this.sceneCanvas = new SceneCanvas(this.dom.sceneCanvas);
    this.dialogue = new DialogueController(this.dom.dialogueBox, this.dom.storyTheater);
    this.modals = new ModalManager(this.dom.modalBackdrop);
    this.glassMenu = new LiquidGlassMenu();
    this.prologue = new PrologueOverlay(this.dom.prologueOverlay, {
      onFinish: () => {
        this.save.seenPrologue = true;
        persistSaveData(this.save);
        this.loadStage(this.save.currentStageId || 'stage_00a', { autoIntro: true });
        requestAnimationFrame(() => this._fitActiveCanvas());
      },
      onContinue: () => {
        this.loadStage(this.save.currentStageId || 'stage_00a', { autoIntro: true });
        requestAnimationFrame(() => this._fitActiveCanvas());
      },
      onStartChapter2: () => {
        this.startChapter2();
      },
      onStartChapter3: () => {
        this.startChapter3();
      },
      onStartChapter4: () => {
        this.startChapter4();
      },
      onStartChapter5: () => {
        this.startChapter5();
      },
      onStartChapter6: () => {
        this.startChapter6();
      },
      onStartChapter7: () => {
        this.startChapter7();
      },
      onReplayEnding1: () => {
        this._playChapterEnding(1, {
          endBtnLabel: 'タイトルへ戻る ▸',
          onComplete: () => this.prologue.showTitle(this.save),
        });
      },
      onReplayEnding2: () => {
        this._playChapterEnding(2, {
          endBtnLabel: 'タイトルへ戻る ▸',
          onComplete: () => this.prologue.showTitle(this.save),
        });
      },
      onReplayEnding3: () => {
        this._playChapterEnding(3, {
          endBtnLabel: 'タイトルへ戻る ▸',
          onComplete: () => this.prologue.showTitle(this.save),
        });
      },
      onReplayEnding4: () => {
        this._playChapterEnding(4, {
          endBtnLabel: 'タイトルへ戻る ▸',
          onComplete: () => this.prologue.showTitle(this.save),
        });
      },
      onReplayEnding5: () => {
        this._playChapterEnding(5, {
          endBtnLabel: 'タイトルへ戻る ▸',
          onComplete: () => this.prologue.showTitle(this.save),
        });
      },
      onReplayEnding6: () => {
        this._playChapterEnding(6, {
          endBtnLabel: 'タイトルへ戻る ▸',
          onComplete: () => this.prologue.showTitle(this.save),
        });
      },
    });
    this.workbench = new WorkbenchCanvas(this.dom.workbenchCanvas, {
      onPlaceChip: (type, x, y) => this.placeChip(type, x, y),
      onGrabChip: () => sound.haptic(8),
      onMoveChip: (nodeId, x, y) => this.moveChip(nodeId, x, y),
      onConnectWire: (from, to) => this.addWire(from, to),
      onWireError: (msg) => {
        sound.playTestStep(0, false);
        this.showToast(msg);
      },
      onDeleteWire: (wireId) => this.deleteWire(wireId),
      onToggleInput: (pinIdx, delta) => this.toggleInputBit(pinIdx, delta),
      onSelectionChange: (sel) => this.handleSelectionChange(sel),
    });
    this.physicsLab = new PhysicsLabCanvas(this.dom.physicsLabCanvas, {
      onArmedChange: (partId) => {
        this.selection = { ...this.selection, armedChipType: partId };
        this._highlightArmedPalette();
        this._renderSelectionToolbar();
      },
      onSlotsChange: (slots) => {
        if (!this.stage) return;
        this.save.physicsDrafts[this.stage.id] = slots;
        persistSaveData(this.save);
      },
      onPartPlaced: () => sound.playChipPlace(),
      onPartRemoved: () => sound.playDelete(),
      onToggleControl: (val) => sound.playSwitch(Boolean(val)),
      onFinalClockTriggered: () => {
        if (this._pendingFinalClockResolve) {
          const resolve = this._pendingFinalClockResolve;
          this._pendingFinalClockResolve = null;
          resolve();
        }
      },
      onLiveState: ({ inputs, outputs, unstable }) => {
        this.inputBits = inputs;
        if (unstable) sound.playAlarm();
        this.sceneCanvas.setState({
          stage: this.stage,
          inputs,
          outputs,
          cleared: this.save.clearedStages.includes(this.stage.id),
          testing: this.isRunningTest,
          unstable,
        });
      },
    });
    this.assemblyIde = new AssemblyIdePanel(this.dom.assemblyIde, this.dom.paletteScroll, {
      onSlotsChange: (slots) => {
        if (!this.stage) return;
        this.save.physicsDrafts[this._getDraftKey(this.stage)] = slots;
        persistSaveData(this.save);
      },
      onSound: (kind) => {
        if (kind === 'place') sound.playChipPlace();
        else if (kind === 'clock') sound.playClockPulse();
        else if (kind === 'error') sound.playTestStep(0, false);
        else sound.playSwitch(true);
      },
      onInspectChip: (chipId) => {
        const inspectChips = { ...this.save.customChips };
        if (!inspectChips[chipId]) {
          provisionStandardChips(inspectChips, { includeChapter2Hardware: true, provisioned: true });
        }
        this.modals.openChipInspector(chipId, inspectChips);
      },
      onExportSilicon: (payload) => {
        this._openSiliconExportModal(payload);
      },
      onOpenSpec: () => {
        const isCleared = this.stage ? this.save.clearedStages.includes(this.stage.id) : false;
        this.modals.openSpec(this.stage, isCleared);
      },
      onFinalClockTrigger: () => {
        if (this._pendingFinalClockResolve) {
          const resolve = this._pendingFinalClockResolve;
          this._pendingFinalClockResolve = null;
          resolve();
        }
      },
      onLiveState: ({ inputs, outputs, unstable }) => {
        this.inputBits = inputs;
        if (unstable) sound.playAlarm();
        this.sceneCanvas.setState({
          stage: this.stage,
          inputs,
          outputs,
          cleared: this.save.clearedStages.includes(this.stage.id),
          testing: this.isRunningTest,
          unstable,
        });
      },
    });
    this.ark8Ide = new Ark8IdePanel(this.dom.assemblyIde, this.dom.paletteScroll, {
      onSlotsChange: (slots) => {
        if (!this.stage) return;
        this.save.physicsDrafts[this._getDraftKey(this.stage)] = slots;
        persistSaveData(this.save);
      },
      onSound: (kind) => {
        if (kind === 'place') sound.playChipPlace();
        else if (kind === 'clock') sound.playClockPulse();
        else if (kind === 'error') sound.playTestStep(0, false);
        else sound.playSwitch(true);
      },
      onInspectChip: (chipId) => {
        const inspectChips = { ...this.save.customChips };
        if (!inspectChips[chipId]) {
          provisionStandardChips(inspectChips, { includeChapter3Hardware: true, provisioned: true });
        }
        this.modals.openChipInspector(chipId, inspectChips);
      },
      onExportSilicon: (payload) => {
        this._openSiliconExportModal(payload);
      },
      onOpenSpec: () => {
        const isCleared = this.stage ? this.save.clearedStages.includes(this.stage.id) : false;
        this.modals.openSpec(this.stage, isCleared);
      },
      onLiveState: ({ inputs, outputs, unstable }) => {
        this.inputBits = inputs;
        if (unstable) sound.playAlarm();
        this.sceneCanvas.setState({
          stage: this.stage,
          inputs,
          outputs,
          cleared: this.save.clearedStages.includes(this.stage.id),
          testing: this.isRunningTest,
          unstable,
        });
      },
    });

    this.ark8OsIde = new Ark8OsIdePanel(this.dom.assemblyIde, this.dom.paletteScroll, {
      onSlotsChange: (slots) => {
        if (!this.stage) return;
        this.save.physicsDrafts[this._getDraftKey(this.stage)] = slots;
        persistSaveData(this.save);
      },
      onSound: (kind) => {
        if (kind === 'place') sound.playChipPlace();
        else if (kind === 'clock') sound.playClockPulse();
        else if (kind === 'error') sound.playTestStep(0, false);
        else sound.playSwitch(true);
      },
      onInspectChip: (chipId) => {
        const inspectChips = { ...this.save.customChips };
        if (!inspectChips[chipId]) {
          provisionStandardChips(inspectChips, { includeChapter4Hardware: true, provisioned: true });
        }
        this.modals.openChipInspector(chipId, inspectChips);
      },
      onExportSilicon: (payload) => {
        this._openSiliconExportModal(payload);
      },
      onOpenSpec: () => {
        const isCleared = this.stage ? this.save.clearedStages.includes(this.stage.id) : false;
        this.modals.openSpec(this.stage, isCleared);
      },
      onLiveState: ({ inputs, outputs, unstable, osTelemetry }) => {
        this.inputBits = inputs;
        if (unstable) sound.playAlarm();
        this.sceneCanvas.setState({
          stage: this.stage,
          inputs,
          outputs,
          cleared: this.save.clearedStages.includes(this.stage.id),
          testing: this.isRunningTest,
          unstable,
          osTelemetry: osTelemetry || null,
        });
      },
    });

    this.labBar = new LabToolbar(this.dom.labBarHost, {
      onSelectMode: (mode) => this._switchLabMode(mode),
      onOpenPins: () => this._openLabPinConfig(),
      onToggleAutoClk: () => this._cycleLabAutoClk(),
      onOpenTruthTable: () => this._openLabTruthTable(),
      onExportVerilog: () => this._exportLabVerilog(),
      onOpenPresets: () => this._openLabPresets(),
      onOpenSlots: () => this._openLabSlots(),
      onToggleArksh: () => this._toggleArkshTerminal(),
    });
    this.arkshTerminal = new ArkshTerminal(this.dom.arkshTermHost, {
      onExecHw: (kind, arg) => this._execLabArkshHw(kind, arg),
      getTagStatus: () => {
        const tag = this._getSavedDiskTag();
        return tag ? `DISK[0x50]: "${tag}"` : 'DISK: log/sos';
      },
      getPeripheralStatus: () => ({
        crt: Boolean(this.save?.customChips?.CRT_CORE && !this.save.customChips.CRT_CORE.provisioned),
        kb: Boolean(this.save?.customChips?.KEY_ASCII && !this.save.customChips.KEY_ASCII.provisioned),
        ls: Boolean(this.save?.clearedStages?.includes('stage_74')),
      }),
      onRunRealBinary: () => this._runArkshRealBinary(),
      onClose: () => this._syncLabBar(),
    });

    this._bindUiEvents();
    this._syncQuickAudioButtons();
    this._applySceneCollapse(this.save.sceneCollapsed);

    this.sceneCanvas.start();
    this.workbench.start();
    this.physicsLab.start();

    this.loadStage(this.save.currentStageId || 'stage_00a', { autoIntro: false });
    this.prologue.showTitle(this.save);
    this._registerServiceWorker();
  }

  _cacheDom() {
    const $ = (id) => document.getElementById(id);
    this.dom = {
      app: $('app'),
      stagePill: $('btn-stage-pill'),
      stageActBadge: $('stage-act-badge'),
      stageTitleText: $('stage-title-text'),
      btnQuickAudio: $('btn-quick-audio'),
      iconQuickAudio: $('icon-quick-audio'),
      lblQuickAudio: $('lbl-quick-audio'),
      btnTitleAudio: $('btn-title-audio'),
      btnCodex: $('btn-codex'),
      btnSettings: $('btn-settings'),
      btnTitleSettings: $('btn-title-settings'),
      btnToggleScene: $('btn-toggle-scene'),
      storySection: $('story-section'),
      workbenchSection: document.querySelector('.workbench-section'),
      sceneCanvas: $('scene-canvas'),
      dialogueBox: $('dialogue-box'),
      storyTheater: $('story-theater'),
      workbenchCanvas: $('workbench-canvas'),
      physicsLabCanvas: $('physics-lab-canvas'),
      assemblyIde: $('assembly-ide'),
      wbToolsTl: $('wb-tools-tl'),
      selectionToolbar: $('selection-toolbar'),
      btnUndo: $('btn-undo'),
      btnZoomOut: $('btn-zoom-out'),
      btnResetView: $('btn-reset-view'),
      btnZoomIn: $('btn-zoom-in'),
      btnBoardShrink: $('btn-board-shrink'),
      btnBoardExpand: $('btn-board-expand'),
      btnClearBoard: $('btn-clear-board'),
      btnClockPulse: $('btn-clock-pulse'),
      btnNextStageQuick: $('btn-next-stage-quick'),
      pinGuideBar: $('pin-guide-bar'),
      pinGuideProgress: $('pin-guide-progress'),
      pinGuideText: $('pin-guide-text'),
      btnPinGuideHint: $('btn-pin-guide-hint'),
      btnPinGuideClose: $('btn-pin-guide-close'),
      paletteLabel: $('palette-label'),
      paletteScroll: $('palette-scroll'),
      btnSpec: $('btn-spec'),
      btnHint: $('btn-hint'),
      btnRunTest: $('btn-run-test'),
      testProgressBar: $('test-progress-bar'),
      testProgressLabel: $('test-progress-label'),
      prologueOverlay: $('prologue-overlay'),
      modalBackdrop: $('modal-backdrop'),
      toast: $('toast'),
    };
  }

  _bindUiEvents() {
    this.dom.stagePill.addEventListener('click', () => {
      sound.playSwitch(true);
      this.modals.openMap(this.save, this.stage.id, {
        onSelectStage: (sid) => this.loadStage(sid, { autoIntro: true }),
        onGoHome: () => {
          this._stopLabAutoClk();
          this.arkshTerminal?.close();
          this._saveDraft();
          this.dialogue.close();
          sound.playSwitch(false);
          this.prologue.showTitle(this.save);
        },
        onReplayPrologue: () => {
          this._stopLabAutoClk();
          this.arkshTerminal?.close();
          sound.playPowerUp();
          this.prologue.startStory();
        },
        onReplayEnding1: () => {
          this._playChapterEnding(1, {
            endBtnLabel: '作業台へ戻る ▸',
            onComplete: () => sound.setBgmTrack(this._getStageWorkBgm(this.stage)),
          });
        },
        onReplayEnding2: () => {
          this._playChapterEnding(2, {
            endBtnLabel: '作業台へ戻る ▸',
            onComplete: () => sound.setBgmTrack(this._getStageWorkBgm(this.stage)),
          });
        },
        onReplayEnding3: () => {
          this._playChapterEnding(3, {
            endBtnLabel: '作業台へ戻る ▸',
            onComplete: () => sound.setBgmTrack(this._getStageWorkBgm(this.stage)),
          });
        },
        onReplayEnding4: () => {
          this._playChapterEnding(4, {
            endBtnLabel: '作業台へ戻る ▸',
            onComplete: () => sound.setBgmTrack(this._getStageWorkBgm(this.stage)),
          });
        },
        onReplayEnding5: () => {
          this._playChapterEnding(5, {
            endBtnLabel: '作業台へ戻る ▸',
            onComplete: () => sound.setBgmTrack(this._getStageWorkBgm(this.stage)),
          });
        },
        onReplayEnding6: () => {
          this._playChapterEnding(6, {
            endBtnLabel: '作業台へ戻る ▸',
            onComplete: () => sound.setBgmTrack(this._getStageWorkBgm(this.stage)),
          });
        },
        onReplayEnding7: () => {
          this._playChapterEnding(7, {
            endBtnLabel: '作業台へ戻る ▸',
            onComplete: () => sound.setBgmTrack(this._getStageWorkBgm(this.stage)),
          });
        },
        onResetSave: () => {
          this._stopLabAutoClk();
          this.arkshTerminal?.close();
          this._labArkshMounted = false;
          this.save = resetSaveData();
          this.loadStage('stage_00a', { autoIntro: false });
          this.prologue.showTitle(this.save);
          this.showToast('セーブデータを初期化しました');
        },
      });
    });

    this.dom.btnQuickAudio?.addEventListener('click', () => this._cycleQuickAudioMode());
    this.dom.btnTitleAudio?.addEventListener('click', () => this._cycleQuickAudioMode());

    this.dom.btnCodex.addEventListener('click', () => {
      sound.playSwitch(true);
      this._openCodexModal();
    });

    const openSettingsHandler = (fromTitle = false) => {
      sound.unlock();
      sound.playSwitch(true);
      this.modals.openSettings(this.save, sound.getStateSummary(), sound.getCurrentTrackName(), {
        onChangeBgmEnabled: (enabled) => {
          this.save.bgmEnabled = enabled;
          sound.setBgmEnabled(enabled);
          this._syncQuickAudioButtons();
          persistSaveData(this.save);
          return sound.getCurrentTrackName();
        },
        onChangeBgmVolume: (vol) => {
          this.save.bgmVolume = vol;
          sound.setBgmVolume(vol);
          persistSaveData(this.save);
        },
        onChangeSoundEnabled: (enabled) => {
          this.save.soundEnabled = enabled;
          sound.setEnabled(enabled);
          if (enabled) sound.playSwitch(true);
          this._syncQuickAudioButtons();
          persistSaveData(this.save);
        },
        onChangeVolume: (vol) => {
          this.save.soundVolume = vol;
          sound.setVolume(vol);
          persistSaveData(this.save);
        },
        onChangeDrone: (enabled) => {
          this.save.droneEnabled = enabled;
          sound.setDroneEnabled(enabled);
          persistSaveData(this.save);
        },
        onTestSound: () => {
          if (!this.save.soundEnabled) {
            this.save.soundEnabled = true;
            sound.setEnabled(true);
            this._syncQuickAudioButtons();
            persistSaveData(this.save);
          }
          sound.playSoundTest();
          return sound.getStateSummary();
        },
        onReturnTitle: fromTitle
          ? null
          : () => {
              this._stopLabAutoClk();
              this.arkshTerminal?.close();
              this._saveDraft();
              this.dialogue.close();
              sound.playSwitch(false);
              this.prologue.showTitle(this.save);
            },
        onReplayPrologue: () => {
          this._stopLabAutoClk();
          this.arkshTerminal?.close();
          this.dialogue.close();
          sound.playPowerUp();
          this.prologue.startStory();
        },
        onResetSave: () => {
          this._stopLabAutoClk();
          this.arkshTerminal?.close();
          this._labArkshMounted = false;
          this.dialogue.close();
          this.save = resetSaveData();
          sound.setEnabled(this.save.soundEnabled);
          sound.setVolume(this.save.soundVolume);
          sound.setBgmEnabled(this.save.bgmEnabled);
          sound.setBgmVolume(this.save.bgmVolume);
          sound.setDroneEnabled(this.save.droneEnabled);
          this._syncQuickAudioButtons();
          this.loadStage('stage_00a', { autoIntro: false });
          this.prologue.showTitle(this.save);
          this.showToast('セーブデータを消去しました。最初から始められます！');
        },
      });
    };

    const openGlassSettingsMenu = (triggerEl, fromTitle = false) => {
      sound.unlock();
      sound.playSwitch(true);

      const clearedSet = new Set(this.save.clearedStages || []);
      const customChips = this.save.customChips || {};
      const canExportSilicon = Boolean(
        clearedSet.has('stage_17') ||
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
      const sandboxUnlocked = isStageUnlocked(this.save, 'sandbox');

      const navSubItems = [];
      if (!fromTitle) {
        navSubItems.push({
          type: 'action',
          id: 'lg-menu-home',
          iconSvg: svgIcon('home'),
          label: 'タイトル画面へ戻る',
          onSelect: () => {
            this._stopLabAutoClk();
            this.arkshTerminal?.close();
            this._saveDraft();
            this.dialogue.close();
            sound.playSwitch(false);
            this.prologue.showTitle(this.save);
          },
        });
      }
      navSubItems.push({
        type: 'action',
        id: 'lg-menu-prologue',
        iconSvg: svgIcon('film'),
        label: 'プロローグを観る',
        onSelect: () => {
          this._stopLabAutoClk();
          this.arkshTerminal?.close();
          this.dialogue.close();
          sound.playPowerUp();
          this.prologue.startStory();
        },
      });
      if (!fromTitle && sandboxUnlocked) {
        navSubItems.push({
          type: 'action',
          id: 'lg-menu-sandbox',
          iconSvg: svgIcon('flask'),
          label: '自由実験室ひらく',
          onSelect: () => {
            sound.playSwitch(true);
            this.loadStage('sandbox');
          },
        });
      }

      const items = [
        { type: 'label', text: 'サウンド' },
        {
          type: 'toggle',
          id: 'lg-menu-bgm',
          iconSvg: svgIcon('music'),
          label: 'BGM（シンセ音楽）',
          sub: sound.getCurrentTrackName() || '待機中',
          getSub: () => sound.getCurrentTrackName() || '待機中',
          checked: this.save.bgmEnabled !== false,
          onToggle: (enabled) => {
            this.save.bgmEnabled = enabled;
            sound.setBgmEnabled(enabled);
            this._syncQuickAudioButtons();
            persistSaveData(this.save);
            return enabled;
          },
        },
        {
          type: 'toggle',
          id: 'lg-menu-se',
          iconSvg: svgIcon('volume2'),
          label: '効果音（SE）',
          checked: Boolean(this.save.soundEnabled),
          onToggle: (enabled) => {
            this.save.soundEnabled = enabled;
            sound.setEnabled(enabled);
            if (enabled) sound.playSwitch(true);
            this._syncQuickAudioButtons();
            persistSaveData(this.save);
            return enabled;
          },
        },
        {
          type: 'action',
          id: 'lg-menu-full-settings',
          iconSvg: svgIcon('sliders'),
          label: '音量スライダー・詳細設定',
          hasArrow: true,
          onSelect: () => openSettingsHandler(fromTitle),
        },
        { type: 'divider' },
        ...(!fromTitle
          ? [
              {
                type: 'action',
                id: 'lg-menu-codex',
                iconSvg: svgIcon('bookOpen'),
                label: '技術・歴史図鑑',
                hasArrow: true,
                onSelect: () => {
                  sound.playSwitch(true);
                  this._openCodexModal();
                },
              },
            ]
          : []),
        ...(canExportSilicon && !fromTitle
          ? [
              {
                type: 'action',
                id: 'lg-menu-verilog',
                iconSvg: svgIcon('code'),
                label: 'シリコン設計図 (Verilog)',
                accent: true,
                onSelect: () => {
                  sound.playSwitch(true);
                  this._openSiliconExportModal();
                },
              },
            ]
          : []),
        {
          type: 'submenu',
          id: 'lg-menu-nav-sub',
          iconSvg: svgIcon('compass'),
          label: '移動・回想',
          items: navSubItems,
          onToggleExpand: (open) => sound.playSwitch(open),
        },
        { type: 'divider' },
        {
          type: 'action',
          id: 'lg-menu-reset',
          iconSvg: svgIcon('trash'),
          label: 'セーブデータを初期化',
          danger: true,
          onSelect: () => {
            sound.playSwitch(false);
            this.modals.openConfirm({
              title: 'セーブデータの完全初期化',
              message: 'セーブデータと自作チップをすべて消去して、最初から（プロローグから）やり直しますか？',
              subMessage: 'この操作は取り消せません。',
              confirmLabel: '消去して最初から',
              cancelLabel: 'キャンセル',
              danger: true,
              onConfirm: () => {
                this._stopLabAutoClk();
                this.arkshTerminal?.close();
                this._labArkshMounted = false;
                this.dialogue.close();
                this.save = resetSaveData();
                sound.setEnabled(this.save.soundEnabled);
                sound.setVolume(this.save.soundVolume);
                sound.setBgmEnabled(this.save.bgmEnabled);
                sound.setBgmVolume(this.save.bgmVolume);
                sound.setDroneEnabled(this.save.droneEnabled);
                this._syncQuickAudioButtons();
                this.loadStage('stage_00a', { autoIntro: false });
                this.prologue.showTitle(this.save);
                this.showToast('セーブデータを消去しました。最初から始められます！');
              },
            });
          },
        },
      ];

      this.glassMenu.open(triggerEl, { items });
    };

    this.dom.btnSettings.addEventListener('click', () => openGlassSettingsMenu(this.dom.btnSettings, false));
    this.dom.btnTitleSettings.addEventListener('click', () => openGlassSettingsMenu(this.dom.btnTitleSettings, true));

    this.dom.btnToggleScene.addEventListener('click', () => {
      this.save.sceneCollapsed = !this.save.sceneCollapsed;
      this._applySceneCollapse(this.save.sceneCollapsed);
      persistSaveData(this.save);
      sound.playSwitch(!this.save.sceneCollapsed);
      setTimeout(() => this._fitActiveCanvas(), 220);
    });

    this.dom.dialogueBox.addEventListener('replay-intro', () => {
      const act = ACTS.find((a) => a.id === this.stage.act) || ACTS[0];
      sound.playSwitch(true);
      sound.setBgmTrack(this._getStageStoryBgm(this.stage));
      this.dialogue.playLines(this.stage.introDialogue, {
        fallbackGoal: this.stage.plainGoal,
        incidentBrief: this.stage.incidentBrief || null,
        sceneKey: this.stage.scene,
        stageBadge: this.stage.isSandbox ? 'FREE LAB' : `${act.roman} · STAGE ${this.stage.code}`,
        endLabel:
          this._isAsmStage(this.stage)
            ? 'プログラムを組む ▸'
            : this.stage.mode === 'physics'
              ? '実験台へ ▸'
              : '回路を組む ▸',
        onComplete: () => {
          sound.setBgmTrack(this._getStageWorkBgm(this.stage));
        },
      });
    });

    this.dom.btnUndo.addEventListener('click', () => this.undo());
    this.dom.btnZoomOut?.addEventListener('click', () => {
      if (this.stage?.mode === 'physics') return;
      sound.playSwitch(false);
      this.workbench.zoomBy(0.82);
    });
    this.dom.btnResetView.addEventListener('click', () => {
      sound.playSwitch(true);
      this._fitActiveCanvas();
    });
    this.dom.btnZoomIn?.addEventListener('click', () => {
      if (this.stage?.mode === 'physics') return;
      sound.playSwitch(true);
      this.workbench.zoomBy(1.22);
    });
    this.dom.btnBoardShrink?.addEventListener('click', () => {
      if (this.stage?.mode === 'physics') return;
      const res = this.workbench.shrinkBoard(220, 180);
      sound.playSwitch(res.shrunk);
      this.showToast(
        res.shrunk
          ? `基板エリアを縮めました（${res.boardW}×${res.boardH}）`
          : res.atMin
            ? '基板エリアは最小サイズです'
            : '配置中の部品があるためこれ以上縮められません'
      );
    });
    this.dom.btnBoardExpand?.addEventListener('click', () => {
      if (this.stage?.mode === 'physics') return;
      const res = this.workbench.expandBoard(220, 180);
      sound.playSwitch(res.expanded);
      this.showToast(
        res.expanded
          ? `基板エリアを広げました（${res.boardW}×${res.boardH}）`
          : '基板エリアは最大サイズです'
      );
    });
    this.dom.btnClearBoard.addEventListener('click', () => {
      if (this._isAsmStage(this.stage)) {
        this._getActiveIde(this.stage).clearAll();
        sound.playDelete();
        return;
      }
      if (this.stage.mode === 'physics') {
        if (!Object.values(this.physicsLab.slots || {}).some(Boolean)) return;
        this.physicsLab.clearAll();
        sound.playDelete();
        return;
      }
      if (this.circuit.nodes.length === 0 && this.circuit.wires.length === 0) return;
      sound.playSwitch(false);
      this.modals.openConfirm({
        title: '盤面クリアの確認',
        message: '作業台の部品と配線をすべてクリアしますか？',
        subMessage: 'クリア後も左上の「↶ 戻す」ボタン（または Ctrl+Z）で元に戻せます。',
        confirmLabel: '✕ すべてクリア',
        cancelLabel: 'キャンセル',
        danger: true,
        onConfirm: () => {
          this._pushUndo();
          this.circuit = createEmptyCircuit(this.stage.inputs, this.stage.outputs, {
            busMode: Boolean(this.stage.busMode),
          });
          sound.playDelete();
          this._afterCircuitEdit();
          this.showToast('作業台をクリアしました（↶ で元に戻せます）');
        },
      });
    });

    this.dom.btnClockPulse.addEventListener('click', () => this.pulseClock());
    this.dom.btnNextStageQuick.addEventListener('click', () => {
      const next = this._getNextStage();
      sound.playSwitch(true);
      this.loadStage(next ? next.id : 'sandbox', { autoIntro: true });
    });

    this.dom.btnSpec.addEventListener('click', () => {
      sound.playSwitch(true);
      const isCleared = this.save.clearedStages.includes(this.stage.id);
      this.modals.openSpec(this.stage, isCleared);
    });

    this.dom.btnHint.addEventListener('click', () => {
      sound.playSwitch(true);
      this._openHintsModal();
    });

    this.dom.btnPinGuideHint?.addEventListener('click', () => {
      sound.playSwitch(true);
      this._openHintsModal();
    });

    this.dom.btnPinGuideClose?.addEventListener('click', () => {
      sound.playSwitch(false);
      this._setPinGuideActive(false);
      this.showToast('盤面ピンガイドをOFFにしました');
    });

    this.dom.btnRunTest.addEventListener('click', () => {
      if (this._pendingFinalClockResolve) {
        const resolve = this._pendingFinalClockResolve;
        this._pendingFinalClockResolve = null;
        resolve();
        return;
      }
      if (this.stage.isSandbox) {
        this._handleSandboxRunBtn();
        return;
      }
      if (this.isRunningTest) return;
      this.runAnimatedTestSuite();
    });

    // Keyboard shortcuts & layered Escape/Story navigation for desktop & keyboard players
    window.addEventListener('keydown', (e) => {
      // 1. Glossary Popover is always topmost (prevents Escape from double-closing underlying modal
      //    and prevents ArrowLeft/Backspace from firing twice across window listeners!)
      if (glossaryPopover.isOpen()) {
        if (e.key === 'Escape') {
          e.__sgGlossaryHandled = true;
          e.stopImmediatePropagation();
          e.preventDefault();
          sound.playSwitch(false);
          glossaryPopover.close();
        } else if ((e.key === 'ArrowLeft' || e.key === 'Backspace') && glossaryPopover.history.length > 0) {
          e.__sgGlossaryHandled = true;
          e.stopImmediatePropagation();
          e.preventDefault();
          glossaryPopover.goBack();
        }
        return;
      }

      // 2. Active Modal
      if (!this.dom.modalBackdrop.classList.contains('hidden')) {
        if (e.key === 'Escape') {
          e.preventDefault();
          sound.playSwitch(false);
          this.modals.close();
        }
        return;
      }

      const tag = e.target?.tagName;
      if (tag === 'TEXTAREA' || tag === 'INPUT' || e.target?.isContentEditable) {
        return;
      }

      // 3. Prologue / Cinematic Ending reader navigation
      if (this.prologue.isStoryOpen()) {
        if (e.key === 'ArrowRight' || (e.key === ' ' && tag !== 'BUTTON')) {
          e.preventDefault();
          this.prologue.advanceByKey();
        } else if (e.key === 'Enter' && tag !== 'BUTTON') {
          e.preventDefault();
          this.prologue.advanceByKey();
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          this.prologue.goBackByKey();
        }
        return;
      }

      // 4. Story Theater reader navigation
      if (this.dialogue.isOpen()) {
        if (e.key === 'ArrowRight' || (e.key === ' ' && tag !== 'BUTTON')) {
          e.preventDefault();
          this.dialogue.advance();
        } else if (e.key === 'Enter' && tag !== 'BUTTON') {
          e.preventDefault();
          this.dialogue.advance();
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          this.dialogue.goBack();
        }
        return;
      }

      // Ignore workbench shortcuts while Title Screen is open
      if (!this.dom.prologueOverlay.classList.contains('hidden')) {
        return;
      }

      // 5. Circuit Workbench shortcuts
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) this.redo();
        else this.undo();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        this.redo();
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        if (this.selection.nodeId) this.deleteSelectedNode();
        else if (this.selection.wireId) this.deleteWire(this.selection.wireId);
      } else if (e.key === 'Escape') {
        if (this.stage?.mode === 'physics') {
          this.physicsLab.setArmedPart(null);
        } else {
          this.workbench.setArmedChip(null);
          this.workbench.clearSelection();
        }
      } else if (this.stage?.mode !== 'physics' && (e.key === '+' || e.key === '=')) {
        this.workbench.zoomBy(1.18);
      } else if (this.stage?.mode !== 'physics' && e.key === '-') {
        this.workbench.zoomBy(0.84);
      } else if (this.stage?.mode !== 'physics' && e.key === '0') {
        this._fitActiveCanvas();
      }
    });

    const scheduleRefit = () => {
      this._fitActiveCanvas();
      requestAnimationFrame(() => this._fitActiveCanvas());
      clearTimeout(this._refitTimer);
      this._refitTimer = setTimeout(() => this._fitActiveCanvas(), 200);
    };
    window.addEventListener('resize', scheduleRefit);
    window.addEventListener('orientationchange', scheduleRefit);
    window.visualViewport?.addEventListener('resize', scheduleRefit);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this._stopLabAutoClk();
    });
  }

  _isAsmStage(stage = this.stage) {
    return (
      stage?.kind === 'assembly_program' ||
      stage?.kind === 'ark8_program' ||
      stage?.kind === 'ark8_os_program'
    );
  }

  _getActiveIde(stage = this.stage) {
    if (stage?.kind === 'ark8_os_program') return this.ark8OsIde;
    if (stage?.kind === 'ark8_program') return this.ark8Ide;
    return this.assemblyIde;
  }

  _fitActiveCanvas() {
    if (this._isAsmStage(this.stage)) {
      return;
    }
    if (this.stage?.mode === 'physics') {
      this.physicsLab.fitToView();
    } else {
      this.workbench.fitToView();
    }
  }

  _cycleQuickAudioMode() {
    const mode = sound.getAudioMode();
    if (mode === 'all' || mode === 'bgm_only') {
      // 1st tap: turn off game BGM so user can listen to Spotify / Apple Music, keep tactile SE!
      this.save.bgmEnabled = false;
      this.save.soundEnabled = true;
      sound.setBgmEnabled(false);
      sound.setEnabled(true);
      sound.playSwitch(false);
      this.showToast('BGMをOFFにしました（効果音のみ・別アプリ音楽と併用OK）');
    } else if (mode === 'se_only') {
      // 2nd tap: full mute (suspends AudioContext completely)
      this.save.bgmEnabled = false;
      this.save.soundEnabled = false;
      sound.setBgmEnabled(false);
      sound.setEnabled(false);
      this.showToast('ゲーム音をすべてミュートにしました');
    } else {
      // 3rd tap: restore BGM + SE
      this.save.bgmEnabled = true;
      this.save.soundEnabled = true;
      sound.setEnabled(true);
      sound.setBgmEnabled(true);
      sound.playSwitch(true);
      this.showToast('BGM・効果音をONにしました');
    }
    this._syncQuickAudioButtons();
    persistSaveData(this.save);
  }

  _syncQuickAudioButtons() {
    const mode = sound.getAudioMode();
    const isSeOnly = mode === 'se_only';
    const isMuted = mode === 'muted';
    const isBgmOnly = mode === 'bgm_only';

    const iconName = isMuted ? 'volumeX' : isSeOnly ? 'volume1' : isBgmOnly ? 'music' : 'volume2';
    const statusLabel = isMuted
      ? '消音中（タップで音ON）'
      : isSeOnly
        ? '効果音のみ（タップで消音）'
        : isBgmOnly
          ? 'BGMのみ（タップで切替）'
          : 'BGM+SE ON（タップでSEのみ）';

    const btn = this.dom.btnQuickAudio;
    if (btn) {
      btn.classList.toggle('is-se-only', isSeOnly);
      btn.classList.toggle('is-muted', isMuted);
      btn.title = statusLabel;
      btn.setAttribute('aria-label', statusLabel);
      if (this.dom.iconQuickAudio) {
        this.dom.iconQuickAudio.innerHTML = svgIcon(iconName);
      }
      if (this.dom.lblQuickAudio) {
        this.dom.lblQuickAudio.textContent = statusLabel;
      }
    }

    const tbtn = this.dom.btnTitleAudio;
    if (tbtn) {
      tbtn.classList.toggle('is-se-only', isSeOnly);
      tbtn.classList.toggle('is-muted', isMuted);
      tbtn.title = statusLabel;
      tbtn.setAttribute('aria-label', statusLabel);
      tbtn.innerHTML = svgIcon(iconName);
    }
  }

  _applySceneCollapse(collapsed) {
    this.dom.storySection.classList.toggle('collapsed', Boolean(collapsed));
    this.dom.btnToggleScene.innerHTML = collapsed
      ? `${svgIcon('chevronDown', 'xs')}<span>物語を開く</span>`
      : `${svgIcon('chevronUp', 'xs')}<span>回路を広く</span>`;
    this.dom.btnToggleScene.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
  }

  // ===========================================================================
  // STAGE LOADING & PALETTE
  // ===========================================================================
  loadStage(stageId, { autoIntro = false } = {}) {
    this._testRunToken++;
    this._pendingFinalClockResolve = null;
    this._stopLabAutoClk();
    this.isRunningTest = false;
    this.lastEvalResult = null;
    const isSandboxTarget = stageId === 'sandbox';
    if (isSandboxTarget) {
      const mode = this._getLabMode();
      this.stage = this._buildCurrentSandboxStage(mode);
      this.save.currentStageId = 'sandbox';
    } else {
      this.stage = getStageById(stageId);
      this.save.currentStageId = this.stage.id;
      this.labBar?.hide();
      this.arkshTerminal?.close();
    }
    this.hintLevel = 1;
    this.pinGuideActive = false;
    this._lastGuidePulseChip = null;
    this.undoStack = [];
    this.redoStack = [];

    // Restore saved draft, stage initialCircuit (e.g. Stage 11 direct-wire demo), or start clean
    const savedDraft = this.save.drafts[this.stage.id];
    const pinsMatch = (a, b) =>
      Array.isArray(a) &&
      Array.isArray(b) &&
      a.length === b.length &&
      a.every((p, idx) => p === b[idx]);
    if (
      savedDraft &&
      pinsMatch(savedDraft.inputs, this.stage.inputs) &&
      pinsMatch(savedDraft.outputs, this.stage.outputs)
    ) {
      this.circuit = cloneCircuit(savedDraft);
      this.circuit.busMode = Boolean(this.stage.busMode);
    } else if (this.stage.initialCircuit) {
      this.circuit = cloneCircuit(this.stage.initialCircuit);
      this.circuit.busMode = Boolean(this.stage.busMode);
    } else {
      this.circuit = createEmptyCircuit(this.stage.inputs, this.stage.outputs, {
        busMode: Boolean(this.stage.busMode),
      });
    }

    this.inputBits = new Array(getTotalPinBits(this.stage.inputs)).fill(0);

    // Header badge & title
    const act = ACTS.find((a) => a.id === this.stage.act) || ACTS[0];
    const isCleared = this.save.clearedStages.includes(this.stage.id);
    this.dom.stageActBadge.textContent = this.stage.isSandbox ? 'FREE LAB' : `${act.roman} · ${this.stage.code}`;
    this.dom.stageActBadge.style.borderColor = act.color;
    this.dom.stageActBadge.style.color = act.color;
    this.dom.stageTitleText.textContent = isCleared ? this.stage.revealedTitle : this.stage.title;

    // Clock pulse & quick next-stage button visibility
    const hasClk = this.stage.inputs.includes('CLK') && this.stage.mode !== 'physics';
    this.dom.btnClockPulse.classList.toggle('hidden', !hasClk);
    this._syncNextStageQuickBtn();

    // Test button label (reflects Chief Engineer promotion in Chapter 2!)
    this.dom.btnRunTest.disabled = false;
    this.dom.btnRunTest.classList.remove('final-clock-ready');
    this._setRunBtnContent();
    this.dom.testProgressBar.classList.add('hidden');

    // Dialogue: guarantee full-screen Story Theater opens at least once per stage!
    const theaterKey = this.stage.id === 'stage_00' ? 'stage_00_guided' : this.stage.id;
    const alreadyShownTheater = this.save.seenTheaterStages.includes(theaterKey);
    const openingTheater = autoIntro && !alreadyShownTheater && this.stage.introDialogue.length > 0;
    if (openingTheater) {
      this.save.seenTheaterStages.push(theaterKey);
      this.dialogue.playLines(this.stage.introDialogue, {
        fallbackGoal: this.stage.plainGoal,
        incidentBrief: this.stage.incidentBrief || null,
        sceneKey: this.stage.scene,
        stageBadge: this.stage.isSandbox ? 'FREE LAB' : `${act.roman} · STAGE ${this.stage.code}`,
        endLabel:
          this._isAsmStage(this.stage)
            ? 'プログラムを組む ▸'
            : this.stage.mode === 'physics'
              ? '実験台へ ▸'
              : '回路を組む ▸',
        onComplete: () => {
          if (this.dom.prologueOverlay.classList.contains('hidden')) {
            sound.setBgmTrack(this._getStageWorkBgm(this.stage));
          }
        },
      });
    } else {
      this.dialogue.close();
      this.dialogue.showGoal(this.stage.plainGoal, 'hako', this.stage.incidentBrief || null);
    }

    const isAssembly = this._isAsmStage(this.stage);
    const isPhysics = this.stage.mode === 'physics';
    const isPhysicsCanvas = isPhysics && !isAssembly;

    this.dom.app.classList.toggle('mode-assembly', isAssembly);
    this.dom.workbenchCanvas.classList.toggle('hidden', isPhysics);
    this.dom.physicsLabCanvas.classList.toggle('hidden', !isPhysicsCanvas);
    this.dom.assemblyIde.classList.toggle('hidden', !isAssembly);
    this.dom.wbToolsTl?.classList.toggle('hidden', isAssembly);
    if (this.dom.paletteLabel) {
      this.dom.paletteLabel.textContent = isAssembly ? '命令' : '部品';
    }
    this.dom.btnUndo.classList.toggle('hidden', isPhysics);
    this.dom.btnZoomOut?.classList.toggle('hidden', isPhysics);
    this.dom.btnZoomIn?.classList.toggle('hidden', isPhysics);
    this.dom.btnBoardShrink?.classList.toggle('hidden', isPhysics);
    this.dom.btnBoardExpand?.classList.toggle('hidden', isPhysics);
    this.selection = { nodeId: null, wireId: null, pendingPin: null, armedChipType: null };
    this._renderSelectionToolbar();

    if (isSandboxTarget) {
      const unlocks = this._getLabUnlocks();
      const labMode = this._getLabMode();
      this.labBar?.show();
      if (labMode !== 'arkos' || !unlocks.arksh) {
        this.arkshTerminal?.close();
      }
      this._syncLabBar();
    }

    if (isAssembly) {
      this.simulator = null;
      this._getActiveIde(this.stage).setStage(
        this.stage,
        this.save.physicsDrafts?.[this._getDraftKey(this.stage)] || null,
        this.save.customChips,
        { allowTextMode: Boolean(this.save?.clearedStages?.includes('stage_70')) }
      );
    } else if (isPhysicsCanvas) {
      this._renderPalette();
      this.simulator = null;
      this.physicsLab.setStage(
        this.stage,
        this.save.physicsDrafts?.[this._getDraftKey(this.stage)] || null,
        this.save.customChips
      );
      requestAnimationFrame(() => this.physicsLab.fitToView());
    } else {
      this._renderPalette();
      this._rebuildSimulator({ reset: true });
      this.workbench.setContext({
        stage: this.stage,
        circuit: this.circuit,
        customChips: this.save.customChips,
        simulator: this.simulator,
        inputBits: this.inputBits,
        fit: true,
      });
      this._syncSceneCanvas();
    }

    // Match BGM smoothly to whether we're reading the Story Theater scene or working on the board!
    if (this.dom.prologueOverlay.classList.contains('hidden')) {
      sound.setBgmTrack(
        openingTheater ? this._getStageStoryBgm(this.stage) : this._getStageWorkBgm(this.stage)
      );
    }

    this._syncUndoBtn();
    this._refreshPinGuide();
    persistSaveData(this.save);
  }

  _getDefaultRunBtnLabel() {
    if (this.stage?.isSandbox) {
      return this._getLabMode() === 'circuit' ? 'CLK脈動' : '自由実行';
    }
    if (this.stage?.chapter === 6) return 'UNIX実機テスト';
    if (this.stage?.chapter === 5) return 'カーネル実機テスト';
    if (this.stage?.chapter === 4) return 'OS実機テスト実行';
    if (this.stage?.chapter === 3) return '実機テスト実行';
    if (this.stage?.chapter === 2) return '主任決裁・テスト実行';
    return 'テスト実行';
  }

  _setRunBtnContent(customText = null, customIcon = null) {
    const label = customText || this._getDefaultRunBtnLabel();
    const iconName =
      customIcon ||
      (this.stage?.isSandbox && this._getLabMode() === 'circuit' ? 'zap' : 'play');
    this.dom.btnRunTest.innerHTML = `${svgIcon(iconName, 'sm')}<span>${label}</span>`;
  }

  _getStageStoryBgm(stage) {
    if (!stage) return 'story';
    if (stage.storyBgm) return stage.storyBgm;
    return stage.isFinale ? 'finale' : 'story';
  }

  _getStageWorkBgm(stage) {
    if (!stage) return 'workbench';
    return stage.isFinale || stage.isSandbox ? 'finale' : 'workbench';
  }

  _getNextStage() {
    if (!this.stage || this.stage.isSandbox) return null;
    if (this.stage.optional) {
      const subIdx = SUB_STAGES.findIndex((s) => s.id === this.stage.id);
      if (subIdx >= 0 && subIdx < SUB_STAGES.length - 1) {
        const nextSub = SUB_STAGES[subIdx + 1];
        return isStageUnlocked(this.save, nextSub.id) ? nextSub : null;
      }
      return null;
    }
    const curIdx = STAGES.findIndex((s) => s.id === this.stage.id);
    return curIdx >= 0 && curIdx < STAGES.length - 1 ? STAGES[curIdx + 1] : null;
  }

  _syncNextStageQuickBtn() {
    if (!this.stage || this.stage.isSandbox) {
      this.dom.btnNextStageQuick.classList.add('hidden');
      return;
    }
    const isCleared = this.save.clearedStages.includes(this.stage.id);
    const next = this._getNextStage();
    this.dom.btnNextStageQuick.classList.toggle('hidden', !isCleared);
    if (isCleared) {
      this.dom.btnNextStageQuick.textContent = next ? `次へ (${next.code}) ▸` : '自由実験室 ▸';
    }
  }

  _getAvailableChipIds() {
    const list = [...(this.stage.allowedPrimitives || ['NAND'])];
    if (this.stage.busMode) {
      for (const busId of ['SPLIT4', 'JOIN4', 'SPLIT8', 'JOIN8']) {
        if (!list.includes(busId)) list.push(busId);
      }
    }
    const orderedCustomIds = [...STAGES, ...SUB_STAGES].map((s) => s.rewardChip?.id).filter(Boolean);

    for (const cid of orderedCustomIds) {
      if (list.includes(cid)) continue;
      if (!this.save.customChips[cid]) continue;
      if (this.stage.allowedCustomChips === null || this.stage.allowedCustomChips.includes(cid)) {
        list.push(cid);
      }
    }
    return list;
  }

  _renderPalette() {
    this.dom.paletteScroll.innerHTML = '';

    // Physics Lab Stages (00-A: MOSFET Silicon, 00-B: Pull-Up Resistor)
    if (this.stage.mode === 'physics' && Array.isArray(this.stage.physicsParts)) {
      for (const part of this.stage.physicsParts) {
        const wrap = document.createElement('div');
        wrap.className = 'palette-chip-wrap';

        const btn = document.createElement('button');
        btn.className = 'palette-chip';
        btn.dataset.chipId = part.id;
        btn.style.setProperty('--chip-color', part.color || '#567');
        btn.style.setProperty('--chip-accent', part.accent || '#abc');
        btn.innerHTML = `
          <span class="pchip-name">${part.name}</span>
          <span class="pchip-meta">${part.meta}</span>
        `;

        btn.addEventListener('click', () => {
          if (this.selection.armedChipType === part.id) {
            sound.playChipPlace();
            this.physicsLab.autoPlacePart(part.id);
          } else {
            sound.playSwitch(true);
            this.physicsLab.setArmedPart(part.id);
          }
          this._highlightArmedPalette();
        });

        const infoBtn = document.createElement('button');
        infoBtn.className = 'pchip-info';
        infoBtn.textContent = 'i';
        infoBtn.title = `${part.name} の説明を見る`;
        infoBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          sound.playSwitch(true);
          this.modals.openPhysicsPartInfo(part);
        });

        wrap.appendChild(btn);
        wrap.appendChild(infoBtn);
        this.dom.paletteScroll.appendChild(wrap);
      }
      this._highlightArmedPalette();
      return;
    }

    const ids = this._getAvailableChipIds();

    for (const id of ids) {
      const def = getChipDef(id, this.save.customChips);
      if (!def) continue;

      const isProv = Boolean(def.provisioned);
      const metaLabel =
        id === 'NAND'
          ? '基本'
          : id === 'SW'
            ? 'スイッチ'
            : id === 'PULL'
              ? '抜けると0'
              : id === 'CONST_1'
                ? 'いつも1'
                : id === 'CONST_0'
                  ? 'いつも0'
                  : id === 'SPLIT4'
                    ? '4→1×4'
                    : id === 'JOIN4'
                      ? '1×4→4'
                      : id === 'SPLIT8'
                        ? '8→4×2'
                        : id === 'JOIN8'
                          ? '4×2→8'
                          : isProv
                            ? `${def.nandCount}N·支給`
                            : `${def.nandCount}N`;

      const wrap = document.createElement('div');
      wrap.className = 'palette-chip-wrap';

      const btn = document.createElement('button');
      btn.className = 'palette-chip';
      btn.dataset.chipId = id;
      btn.style.setProperty('--chip-color', def.color || '#567');
      btn.style.setProperty('--chip-accent', def.accent || '#abc');
      btn.innerHTML = `
        <span class="pchip-name">${def.name}</span>
        <span class="pchip-meta">${metaLabel}</span>
      `;

      // Tap once to arm tap-to-place; tap a second time while armed to auto-place cleanly!
      btn.addEventListener('click', () => {
        if (this.selection.armedChipType === id) {
          const spot = this.workbench.findOpenSpot(id);
          this.workbench.setArmedChip(null);
          this.placeChip(id, spot.x, spot.y);
        } else {
          sound.playSwitch(true);
          this.workbench.setArmedChip(id);
        }
        this._highlightArmedPalette();
      });

      const infoBtn = document.createElement('button');
      infoBtn.className = 'pchip-info';
      infoBtn.textContent = 'i';
      infoBtn.title = `${def.name} の詳細を見る`;
      infoBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        sound.playSwitch(true);
        this.modals.openChipInspector(id, this.save.customChips);
      });

      wrap.appendChild(btn);
      wrap.appendChild(infoBtn);
      this.dom.paletteScroll.appendChild(wrap);
    }

    this._highlightArmedPalette();
  }

  _highlightArmedPalette() {
    const armed = this.selection.armedChipType;
    this.dom.paletteScroll.querySelectorAll('.palette-chip').forEach((el) => {
      el.classList.toggle('armed', el.dataset.chipId === armed);
    });
  }

  // ===========================================================================
  // CIRCUIT EDITING & LIVE SIMULATION
  // ===========================================================================
  _pushUndo() {
    this.undoStack.push(cloneCircuit(this.circuit));
    if (this.undoStack.length > 40) this.undoStack.shift();
    this.redoStack = [];
    this._syncUndoBtn();
  }

  undo() {
    if (this.undoStack.length === 0) return;
    this.redoStack.push(cloneCircuit(this.circuit));
    this.circuit = this.undoStack.pop();
    this._syncSandboxStagePinsFromCircuit();
    sound.playDelete();
    this.workbench.clearSelection();
    this._afterCircuitEdit();
  }

  redo() {
    if (this.redoStack.length === 0) return;
    this.undoStack.push(cloneCircuit(this.circuit));
    this.circuit = this.redoStack.pop();
    this._syncSandboxStagePinsFromCircuit();
    sound.playChipPlace();
    this.workbench.clearSelection();
    this._afterCircuitEdit();
  }

  _syncUndoBtn() {
    this.dom.btnUndo.disabled = this.undoStack.length === 0;
  }

  placeChip(type, x, y) {
    this._pushUndo();
    const node = {
      id: `n_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      type,
      x,
      y,
    };
    this.circuit.nodes.push(node);
    const dim = this.workbench.getChipDimensions(type);
    this.workbench.spawnBurst(x + dim.w / 2, y + dim.h / 2, '#ffd166', 12);
    sound.playChipPlace();
    this._afterCircuitEdit();
  }

  moveChip(nodeId, x, y) {
    // Save updated position to draft
    this._saveDraft();
  }

  addWire(from, to) {
    this._pushUndo();
    this.circuit = connectWire(this.circuit, from, to);
    sound.playWireConnect();
    this._afterCircuitEdit();
  }

  deleteWire(wireId) {
    this._pushUndo();
    this.circuit = removeWire(this.circuit, wireId);
    sound.playDelete();
    this.workbench.clearSelection();
    this._afterCircuitEdit();
  }

  deleteSelectedNode() {
    if (!this.selection.nodeId) return;
    this._pushUndo();
    this.circuit = removeNode(this.circuit, this.selection.nodeId);
    sound.playDelete();
    this.workbench.clearSelection();
    this._afterCircuitEdit();
  }

  duplicateSelectedNode() {
    if (!this.selection.nodeId) return;
    const orig = this.circuit.nodes.find((n) => n.id === this.selection.nodeId);
    if (!orig) return;
    this.placeChip(orig.type, orig.x + 24, orig.y + 32);
  }

  toggleInputBit(pinIdx, delta = 1) {
    const inputs = this.stage?.inputs || [];
    if (pinIdx < 0 || pinIdx >= inputs.length) return;
    const width = getPinWidth(inputs[pinIdx]);
    if (width <= 1 && !this.stage?.busMode) {
      this.inputBits[pinIdx] = this.inputBits[pinIdx] ? 0 : 1;
      sound.playSwitch(Boolean(this.inputBits[pinIdx]));
      this._evaluateLive();
      return;
    }

    const vals = unpackBusVector(inputs, this.inputBits);
    const cur = vals[pinIdx] || 0;
    const next =
      width <= 1
        ? cur ? 0 : 1
        : ((cur + (delta || 1)) % (1 << width) + (1 << width)) % (1 << width);
    vals[pinIdx] = next;
    this.inputBits = packBusVector(inputs, vals);
    sound.playSwitch(next > 0);
    this._evaluateLive();
  }

  pulseClock() {
    const inputs = this.stage?.inputs || [];
    const clkPinIdx = inputs.indexOf('CLK');
    if (clkPinIdx < 0) return;
    let clkBitOffset = 0;
    for (let i = 0; i < clkPinIdx; i++) {
      clkBitOffset += getPinWidth(inputs[i]);
    }
    sound.playClockPulse();
    // Clean rising-edge pulse: settle at 0 -> rise to 1 -> fall to 0
    this.inputBits[clkBitOffset] = 0;
    this._evaluateLive();
    this.inputBits[clkBitOffset] = 1;
    this._evaluateLive();
    this.workbench.triggerTestFlash();
    const targetStageId = this.stage.id;
    setTimeout(() => {
      if (this.stage?.id === targetStageId && this.stage.inputs[clkPinIdx] === 'CLK') {
        this.inputBits[clkBitOffset] = 0;
        this._evaluateLive();
      }
    }, 180);
  }

  handleSelectionChange(sel) {
    this.selection = sel;
    this._highlightArmedPalette();
    this._renderSelectionToolbar();
  }

  _renderSelectionToolbar() {
    const bar = this.dom.selectionToolbar;
    bar.innerHTML = '';

    if (this.selection.nodeId) {
      const node = this.circuit.nodes.find((n) => n.id === this.selection.nodeId);
      if (!node) {
        bar.classList.add('hidden');
        return;
      }
      const def = getChipDef(node.type, this.save.customChips);
      bar.classList.remove('hidden');
      bar.innerHTML = `
        <span class="sel-label">${def?.name || node.type}</span>
        <button class="sel-btn" id="sel-dup">${svgIcon('copy', 'xs')}<span>複製</span></button>
        <button class="sel-btn" id="sel-inspect">${svgIcon('bookOpen', 'xs')}<span>解説・内部</span></button>
        <button class="sel-btn danger" id="sel-del">${svgIcon('trash', 'xs')}<span>削除</span></button>
      `;
      bar.querySelector('#sel-dup').addEventListener('click', () => this.duplicateSelectedNode());
      bar.querySelector('#sel-inspect').addEventListener('click', () => {
        sound.playSwitch(true);
        const liveNodeInputs = this.simulator
          ? this.simulator.getNodePinValues(node.id)?.inputs || null
          : null;
        this.modals.openChipInspector(node.type, this.save.customChips, {
          liveInputs: liveNodeInputs,
          backLabel: '◂ 調査中の盤面へ戻る',
        });
      });
      bar.querySelector('#sel-del').addEventListener('click', () => this.deleteSelectedNode());
    } else if (this.selection.wireId) {
      bar.classList.remove('hidden');
      bar.innerHTML = `
        <span class="sel-label">配線を選択中</span>
        <button class="sel-btn danger" id="sel-cut">${svgIcon('scissors', 'xs')}<span>配線を切る</span></button>
      `;
      bar.querySelector('#sel-cut').addEventListener('click', () => this.deleteWire(this.selection.wireId));
    } else if (this.selection.pendingPin || this.selection.armedChipType) {
      const armedType = this.selection.armedChipType;
      const armedDef = armedType && this.stage?.mode !== 'physics' ? getChipDef(armedType, this.save.customChips) : null;
      bar.classList.remove('hidden');
      bar.innerHTML = `
        <span class="sel-label">${armedDef ? `${armedDef.name} を配置` : armedType ? '配置モード' : '配線モード'}</span>
        ${armedDef ? `<button class="sel-btn" id="sel-armed-inspect">${svgIcon('bookOpen', 'xs')}<span>解説・内部</span></button>` : ''}
        <button class="sel-btn" id="sel-cancel">キャンセル</button>
      `;
      bar.querySelector('#sel-armed-inspect')?.addEventListener('click', () => {
        sound.playSwitch(true);
        this.modals.openChipInspector(armedType, this.save.customChips);
      });
      bar.querySelector('#sel-cancel').addEventListener('click', () => {
        if (this.stage?.mode === 'physics') {
          this.physicsLab.setArmedPart(null);
        } else {
          this.workbench.setArmedChip(null);
          this.workbench.clearSelection();
        }
      });
    } else {
      bar.classList.add('hidden');
    }
  }

  _afterCircuitEdit() {
    this._saveDraft();
    this._rebuildSimulator({ reset: this.stage.mode !== 'sequential' });
    this.workbench.setContext({
      circuit: this.circuit,
      simulator: this.simulator,
      inputBits: this.inputBits,
    });
    this._syncUndoBtn();
    this._refreshPinGuide();
  }

  // ===========================================================================
  // PIN NAVIGATION GUIDE & STARTER BOARD SUPPORT (v45)
  // ===========================================================================
  _openHintsModal() {
    if (!this.stage) return;
    this.modals.openHints(
      this.stage,
      this.hintLevel,
      (next) => {
        this.hintLevel = next;
      },
      {
        pinGuideActive: this.pinGuideActive,
        onTogglePinGuide: (enable) => {
          this._setPinGuideActive(Boolean(enable));
          if (enable) {
            this.modals.close();
            this.showToast('盤面ピンガイドをONにしました（光る手順どおりに組めます）');
          } else {
            this.showToast('盤面ピンガイドをOFFにしました');
          }
        },
        onLoadStarterBoard: (alsoStartPinGuide) => {
          this.modals.close();
          this._loadStarterBoard({ startPinGuide: Boolean(alsoStartPinGuide) });
        },
      }
    );
  }

  _setPinGuideActive(active) {
    const canGuide =
      Boolean(active) &&
      Boolean(this.stage) &&
      this.stage.mode !== 'physics' &&
      !this._isAsmStage(this.stage) &&
      hasPinGuide(this.stage.id);
    this.pinGuideActive = canGuide;
    if (!canGuide) {
      this._lastGuidePulseChip = null;
    }
    this._refreshPinGuide({ scrollPalette: canGuide });
  }

  _refreshPinGuide({ scrollPalette = false } = {}) {
    const bar = this.dom.pinGuideBar;
    const isCircuitStage =
      Boolean(this.stage) &&
      this.stage.mode !== 'physics' &&
      !this._isAsmStage(this.stage) &&
      Boolean(this.circuit);

    if (!this.pinGuideActive || !isCircuitStage || !hasPinGuide(this.stage.id)) {
      this.workbench?.setPinGuide(null);
      if (bar) {
        bar.classList.add('hidden');
        bar.classList.remove('is-place', 'is-wire', 'is-complete');
      }
      this.dom.paletteScroll?.querySelectorAll('.palette-chip.guide-pulse').forEach((el) => {
        el.classList.remove('guide-pulse');
      });
      this._lastGuidePulseChip = null;
      return;
    }

    const step = computePinGuideStep(this.stage, this.circuit, this.save.customChips);
    if (!step || !step.supported) {
      this.workbench?.setPinGuide(null);
      if (bar) {
        bar.classList.add('hidden');
        bar.classList.remove('is-place', 'is-wire', 'is-complete');
      }
      this.dom.paletteScroll?.querySelectorAll('.palette-chip.guide-pulse').forEach((el) => {
        el.classList.remove('guide-pulse');
      });
      this._lastGuidePulseChip = null;
      return;
    }

    this.workbench.setPinGuide(step);

    if (bar) {
      bar.classList.remove('hidden');
      bar.classList.toggle('is-place', step.kind === 'place_node');
      bar.classList.toggle('is-wire', step.kind === 'wire');
      bar.classList.toggle('is-complete', step.kind === 'complete');
      if (this.dom.pinGuideProgress) {
        const done = step.doneWires ?? 0;
        const total = step.totalWires ?? 0;
        this.dom.pinGuideProgress.innerHTML =
          step.kind === 'complete'
            ? `${svgIcon('check', 'xs')} <span>${done}/${total}</span>`
            : `${svgIcon('compass', 'xs')} <span>${done}/${total}</span>`;
      }
      if (this.dom.pinGuideText) {
        let guideMsg = step.messageJa || '';
        if (step.kind === 'complete' && this.circuit?.nodes?.length) {
          const faulty = diagnoseFaultySubChips(this.circuit, this.save.customChips, [...STAGES, ...SUB_STAGES]);
          if (faulty.length > 0) {
            const root = faulty[0];
            guideMsg = `盤面配線は完了していますが、自作チップ ${root.chipName}（Stage ${root.stageCode}）の内部に不具合があります！「▶ テスト実行」で確認しよう`;
          }
        }
        this.dom.pinGuideText.textContent = guideMsg;
        this.dom.pinGuideText.title = step.detailJa || guideMsg;
      }
    }

    const targetChipId = step.kind === 'place_node' ? step.chipType : null;
    this.dom.paletteScroll?.querySelectorAll('.palette-chip').forEach((el) => {
      const match = Boolean(targetChipId && el.dataset.chipId === targetChipId);
      el.classList.toggle('guide-pulse', match);
      if (match && (scrollPalette || this._lastGuidePulseChip !== targetChipId)) {
        el.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
      }
    });
    this._lastGuidePulseChip = targetChipId;
  }

  _loadStarterBoard({ startPinGuide = false } = {}) {
    if (!this.stage || !hasStarterBoard(this.stage.id)) return;
    const starter = buildStarterCircuit(this.stage);
    if (!starter) return;
    starter.busMode = Boolean(this.stage.busMode);

    this._pushUndo();
    this.circuit = starter;
    this.workbench.setArmedChip(null);
    this.workbench.clearSelection();
    this._saveDraft();
    this._rebuildSimulator({ reset: true });
    this.workbench.setContext({
      stage: this.stage,
      circuit: this.circuit,
      customChips: this.save.customChips,
      simulator: this.simulator,
      inputBits: this.inputBits,
      fit: true,
    });
    this.workbench.fitToView();
    this._syncUndoBtn();

    if (startPinGuide && hasPinGuide(this.stage.id)) {
      this.pinGuideActive = true;
      this._lastGuidePulseChip = null;
    }
    this._refreshPinGuide({ scrollPalette: Boolean(startPinGuide) });

    sound.playChipPlace();
    this.showToast(
      startPinGuide
        ? 'スターター基板をセット＋ピンガイドを開始しました！（↶ 戻すで元に戻せます）'
        : 'スターター基板（既習土台）を盤面にセットしました！（↶ 戻すで元に戻せます）'
    );
  }

  _saveDraft() {
    if (!this.stage || this._isAsmStage(this.stage) || !this.circuit) return;
    this.save.drafts[this.stage.id] = cloneCircuit(this.circuit);
    persistSaveData(this.save);
  }

  _rebuildSimulator({ reset = false } = {}) {
    try {
      this.simulator = compileCircuit(this.circuit, this.save.customChips);
      if (reset) this.simulator.reset();
      this._evaluateLive();
    } catch (err) {
      this.showToast(`コンパイルエラー: ${err.message}`);
    }
  }

  _evaluateLive() {
    if (!this.simulator) return;
    this.simulator.evaluate(this.inputBits);
    this.workbench.setContext({
      simulator: this.simulator,
      inputBits: this.inputBits,
    });
    this._syncSceneCanvas();
  }

  _syncSceneCanvas() {
    if (this._isAsmStage(this.stage)) {
      this._getActiveIde(this.stage)?._notifyLiveState?.();
      return;
    }
    this.sceneCanvas.setState({
      stage: this.stage,
      inputs: this.inputBits,
      outputs: this.simulator ? this.simulator.getOutputs() : [],
      cleared: this.save.clearedStages.includes(this.stage.id),
      testing: this.isRunningTest,
      unstable: Boolean(this.simulator?.unstable),
    });
  }

  // ===========================================================================
  // ANIMATED TEST SUITE & CHIP FORGING
  // ===========================================================================
  async runAnimatedTestSuite() {
    if (this.stage.mode === 'physics') {
      await this._runPhysicsTestSuite();
      return;
    }

    const evalResult = evaluateStage(this.stage, this.circuit, this.save.customChips);
    this.lastEvalResult = evalResult;

    if (evalResult.results.length === 0) {
      this.modals.openTestDiagnostics(this.stage, evalResult, () => {});
      return;
    }

    const token = ++this._testRunToken;
    this.isRunningTest = true;
    this.dom.btnRunTest.disabled = true;
    this.dom.testProgressBar.classList.remove('hidden');

    // Replay each test step visually on the live workbench!
    this.simulator = compileCircuit(this.circuit, this.save.customChips);
    this.simulator.reset();
    if (this.stage.mode === 'sequential' && Array.isArray(this.stage.initSteps)) {
      for (const initInput of this.stage.initSteps) {
        this.simulator.evaluate(initInput);
      }
    }

    const stepDelay = evalResult.results.length > 7 ? 260 : 360;

    for (let i = 0; i < evalResult.results.length; i++) {
      if (token !== this._testRunToken) return;
      const step = evalResult.results[i];
      this.dom.testProgressLabel.textContent = `検証中 ${i + 1}/${evalResult.results.length}: ${step.label}`;

      if (this.stage.mode === 'combinational') {
        this.simulator.reset();
      }
      if (Array.isArray(step.phases)) {
        for (const phaseInput of step.phases) {
          this.inputBits = [...phaseInput];
          this.simulator.evaluate(this.inputBits);
        }
      } else {
        this.inputBits = [...step.input];
        this.simulator.evaluate(this.inputBits);
      }

      this.workbench.setContext({
        simulator: this.simulator,
        inputBits: this.inputBits,
      });
      this.workbench.triggerTestFlash();
      this._syncSceneCanvas();
      sound.playTestStep(i, step.passed);

      await new Promise((r) => setTimeout(r, stepDelay));
    }

    if (token !== this._testRunToken) return;
    this.isRunningTest = false;
    this.dom.btnRunTest.disabled = false;
    this.dom.testProgressBar.classList.add('hidden');

    if (evalResult.passed) {
      this._handleStageClear(evalResult.metrics);
    } else {
      evalResult.faultySubChips = diagnoseFaultySubChips(this.circuit, this.save.customChips, [...STAGES, ...SUB_STAGES]);
      this.modals.openTestDiagnostics(
        this.stage,
        evalResult,
        (caseIdx) => {
          this._loadDiagnosticCase(caseIdx);
        },
        {
          onJumpStage: (stageId) => {
            this.loadStage(stageId, { autoIntro: false });
          },
        }
      );
    }
  }

  async _runPhysicsTestSuite({ skipFinalClockPause = false } = {}) {
    const isAsm = this._isAsmStage(this.stage);
    const activeIde = isAsm ? this._getActiveIde(this.stage) : null;
    const evalResult = isAsm
      ? activeIde.evaluateAssembly()
      : this.physicsLab.evaluatePhysics();
    this.lastEvalResult = evalResult;
    if (!evalResult.results || evalResult.results.length === 0) {
      sound.playTestStep(0, false);
      this.modals.openTestDiagnostics(this.stage, evalResult, () => {});
      return;
    }

    const token = ++this._testRunToken;
    this.isRunningTest = true;
    this.dom.btnRunTest.disabled = true;
    this.dom.testProgressBar.classList.remove('hidden');

    const prefix =
      this.stage.kind === 'ark8_os_program'
        ? this.stage.chapter === 6
          ? 'ARK-OS UNIX実機実行'
          : this.stage.chapter === 5
            ? 'ARK-OS カーネル実機実行'
            : 'ARK-8 OS実機実行'
        : this.stage.kind === 'ark8_program'
          ? 'ARK-8実機実行'
          : isAsm
            ? '実機CPU実行'
            : '物理検証';
    const stepDelay =
      evalResult.results.length > 180
        ? 12
        : evalResult.results.length > 80
          ? 24
          : evalResult.results.length > 16
            ? 55
            : evalResult.results.length > 5
              ? 260
              : 500;
    const soundStride = evalResult.results.length > 180 ? 14 : evalResult.results.length > 80 ? 7 : 3;

    // On Stage 24 (Grand Finale II), pause right before the final hatch-opening command (3番地: LDI 15)
    // on a first-time clear so the player personally delivers the final clock pulse!
    const shouldPauseBeforeFinalOpen =
      this.stage.isChapter2Finale &&
      evalResult.passed &&
      evalResult.results.length >= 2 &&
      !skipFinalClockPause &&
      !this.save.clearedStages.includes(this.stage.id);

    const preLoopEnd = shouldPauseBeforeFinalOpen
      ? evalResult.results.length - 1
      : evalResult.results.length;

    const showStep = (idxVal) => {
      if (isAsm) activeIde.setTraceStep(idxVal);
      else this.physicsLab.setControlBit(idxVal);
    };

    for (let i = 0; i < preLoopEnd; i++) {
      if (token !== this._testRunToken) return;
      const step = evalResult.results[i];
      this.dom.testProgressLabel.textContent = `${prefix} ${i + 1}/${evalResult.results.length}: ${step.label}`;
      showStep(step.input[0]);
      if (evalResult.results.length <= 16 || i % soundStride === 0 || i === preLoopEnd - 1) {
        sound.playTestStep(i % 8, step.passed);
      }
      await new Promise((r) => setTimeout(r, stepDelay));
    }

    if (token !== this._testRunToken) return;

    if (shouldPauseBeforeFinalOpen) {
      const finalIdx = evalResult.results.length - 1;
      const finalStep = evalResult.results[finalIdx];
      const asmRows = this.stage?.asmProgramSpec?.rows || [];
      const finalAddr = asmRows.length > 0 ? asmRows[asmRows.length - 1].addr : 3;
      if (isAsm) activeIde.setAwaitingFinalClock(true);
      else this.physicsLab.setAwaitingFinalClock(true);
      this.dom.testProgressLabel.textContent =
        `カウント0達成・${finalAddr}番地到達！ 最終開門クロックを入力せよ！`;
      this.dom.btnRunTest.disabled = false;
      this.dom.btnRunTest.classList.add('final-clock-ready');
      this._setRunBtnContent('最終開門CLK送出 (1111)！', 'zap');

      await new Promise((resolve) => {
        this._pendingFinalClockResolve = resolve;
      });
      if (token !== this._testRunToken) return;

      if (isAsm) activeIde.setAwaitingFinalClock(false);
      else this.physicsLab.setAwaitingFinalClock(false);
      this.dom.btnRunTest.disabled = true;
      this.dom.btnRunTest.classList.remove('final-clock-ready');
      this.dom.testProgressLabel.textContent = `最終開門クロック実行: ${finalStep.label}`;
      showStep(finalStep.input[0]);
      sound.playClockPulse();
      sound.playTestStep(finalIdx, true);
      await new Promise((r) => setTimeout(r, 420));
    }

    if (token !== this._testRunToken) return;
    this.isRunningTest = false;
    this.dom.btnRunTest.disabled = false;
    this._setRunBtnContent();
    this.dom.testProgressBar.classList.add('hidden');

    if (evalResult.passed) {
      this._handleStageClear(evalResult.metrics);
    } else {
      this.modals.openTestDiagnostics(this.stage, evalResult, (caseIdx) => {
        const step = evalResult.results[caseIdx];
        if (step) showStep(step.input[0]);
      });
    }
  }

  _loadDiagnosticCase(caseIdx) {
    const diag = reproduceDiagnosticState(
      this.stage,
      this.circuit,
      this.save.customChips,
      this.lastEvalResult,
      caseIdx
    );
    this.simulator = diag.simulator;
    this.inputBits = diag.inputBits;

    this.workbench.setContext({
      simulator: this.simulator,
      inputBits: this.inputBits,
    });
    this._syncSceneCanvas();
    this.showToast(`ケース #${caseIdx + 1} の入力と記憶状態を盤面に再現しました`);
  }

  _handleStageClear(metrics) {
    this.pinGuideActive = false;
    this._lastGuidePulseChip = null;
    this._refreshPinGuide();
    sound.playVictory();
    if (this.stage.mode !== 'physics') {
      this.workbench.spawnBurst(330, 180, '#52e3b6', 24);
      this.workbench.spawnBurst(330, 180, '#ffd166', 16);
    }

    // 1. Forge & permanently save custom chip with player's actual circuit (provisioned: false = 自作済み!)
    const reward = this.stage.rewardChip;
    const chipDef = {
      ...reward,
      inputs: reward.inputs ? [...reward.inputs] : [...this.stage.inputs],
      outputs: reward.outputs ? [...reward.outputs] : [...this.stage.outputs],
      circuit: this.stage.mode === 'physics' ? null : cloneCircuit(this.circuit),
      nandCount: metrics.nandCount,
      swCount: metrics.swCount ?? (this.stage.id === 'stage_00' ? 2 : metrics.nandCount * 2),
      pullCount: metrics.pullCount ?? (this.stage.id === 'stage_00' ? 1 : metrics.nandCount),
      depth: metrics.depth,
      stageId: this.stage.id,
      provisioned: false,
      createdAt: Date.now(),
    };
    if (!reward.isLabReward) {
      this.save.customChips[reward.id] = chipDef;
    }

    // 2. Mark stage cleared & record best NAND count
    if (!this.save.clearedStages.includes(this.stage.id)) {
      this.save.clearedStages.push(this.stage.id);
    }
    const prevBest = this.save.bestNandCounts[this.stage.id];
    if (prevBest === undefined || metrics.nandCount < prevBest) {
      this.save.bestNandCounts[this.stage.id] = metrics.nandCount;
    }

    // 3. Unlock CS Codex entries
    for (const cid of this.stage.codexUnlock || []) {
      if (!this.save.unlockedCodex.includes(cid)) {
        this.save.unlockedCodex.push(cid);
      }
    }

    persistSaveData(this.save);
    this.dom.stageTitleText.textContent = this.stage.revealedTitle;
    this._syncNextStageQuickBtn();
    this._syncSceneCanvas();

    // 4. Play post-clear revelation dialogue (or full-screen Chapter Ending!), then open Chip Forging ceremony!
    const isCh1Finale = this.stage.id === 'stage_17';
    const isCh2Finale = this.stage.id === 'stage_24';
    const isCh3Finale = this.stage.id === 'stage_42';
    const isCh4Finale = this.stage.id === 'stage_54';
    const isCh5Finale = this.stage.id === 'stage_62' || Boolean(this.stage.isChapter5Finale);
    const isCh6Finale =
      this.stage.id === 'stage_68' || Boolean(this.stage.isChapter6Finale);
    const isCh7Finale =
      this.stage.id === 'stage_74' || Boolean(this.stage.isChapter7Finale);
    sound.setBgmTrack(
      this.stage.isFinale ||
        this.stage.isChapter2Finale ||
        this.stage.isChapter3Finale ||
        this.stage.isChapter4Finale ||
        isCh5Finale ||
        isCh6Finale ||
        isCh7Finale
        ? 'finale'
        : 'story'
    );
    const nextStage = this._getNextStage();
    const journeyStats = this._collectEndingStats(metrics);

    const canExportOnVictory =
      isCh1Finale ||
      isCh2Finale ||
      isCh3Finale ||
      isCh4Finale ||
      isCh5Finale ||
      isCh6Finale ||
      isCh7Finale ||
      this.stage.id === 'stage_21' ||
      this.stage.id === 'stage_40' ||
      this.stage.id === 'stage_52' ||
      this._isAsmStage(this.stage);

    const szSpec = this._getSemanticZoomSpecForStage(this.stage, journeyStats);
    const launchSemanticZoom = szSpec
      ? ({ closeLabel = '閉じる', onClose = null } = {}) =>
          this.modals.semanticZoom.open(szSpec.rootChipId, this.save.customChips, {
            contextTitle: szSpec.contextTitle,
            crtText: szSpec.crtText,
            boardSwCount: szSpec.boardSwCount,
            startMode: szSpec.startMode || 'dive',
            closeLabel,
            onClose,
          })
      : null;

    const openCeremony = () => {
      this.modals.openVictory(this.stage, chipDef, metrics, Boolean(nextStage), {
        journeyStats,
        onSemanticZoom: launchSemanticZoom ? () => launchSemanticZoom({ closeLabel: '認定証へ戻る' }) : null,
        onExportSilicon: canExportOnVictory
          ? () =>
              this._openSiliconExportModal({
                romArch:
                  this.stage.id === 'stage_52' || this.stage.kind === 'ark8_os_program'
                    ? 'ark8_os'
                    : 'auto',
                onBack: () => openCeremony(),
                backLabel: '◂ クリア画面へ戻る',
              })
          : null,
        onReplayEnding:
          isCh1Finale || isCh2Finale || isCh3Finale || isCh4Finale || isCh5Finale || isCh6Finale || isCh7Finale
            ? () =>
                this._playChapterEnding(
                  isCh7Finale
                    ? 7
                    : isCh6Finale
                      ? 6
                      : isCh5Finale
                        ? 5
                        : isCh4Finale
                          ? 4
                          : isCh3Finale
                            ? 3
                            : isCh2Finale
                              ? 2
                              : 1,
                  {
                    endBtnLabel: '達成レコードへ戻る ▸',
                    onComplete: () => openCeremony(),
                  }
                )
            : null,
        onNext: (overrideId) => {
          this.loadStage(overrideId || nextStage?.id || 'sandbox', { autoIntro: true });
        },
        onOpenCodex: () => {
          this._openCodexModal({
            highlightIds: this.stage.codexUnlock || [],
            nextStageLabel: nextStage ? `次のミッションへ進む (${nextStage.code}) ▸` : '自由実験室（FREE LAB）へ ▸',
            onNextStage: () => {
              this.loadStage(nextStage?.id || 'sandbox', { autoIntro: true });
            },
            onBackToVictory: () => openCeremony(),
          });
        },
        onStay: () => {
          sound.setBgmTrack(this._getStageWorkBgm(this.stage));
        },
      });
    };

    const openCeremonyWithZoom = () => {
      if (szSpec?.autoPlay && launchSemanticZoom) {
        launchSemanticZoom({
          closeLabel: '認定証へ ▸',
          onClose: openCeremony,
        });
      } else {
        openCeremony();
      }
    };

    if (isCh1Finale) {
      this.dialogue.showGoal(`✓ 第一章完結：${this.stage.revealedTitle}`, 'hako');
      this._playChapterEnding(1, {
        endBtnLabel: '実回路ズームへ ▸',
        metrics,
        onComplete: openCeremonyWithZoom,
      });
    } else if (isCh2Finale) {
      this.dialogue.showGoal(`第二章完結：${this.stage.revealedTitle}`, 'hako');
      this._playChapterEnding(2, {
        endBtnLabel: '第二章・達成認定証へ ▸',
        metrics,
        onComplete: openCeremony,
      });
    } else if (isCh3Finale) {
      this.dialogue.showGoal(`第三章完結：${this.stage.revealedTitle}`, 'hako');
      this._playChapterEnding(3, {
        endBtnLabel: '第三章・達成認定証へ ▸',
        metrics,
        onComplete: openCeremony,
      });
    } else if (isCh4Finale) {
      this.dialogue.showGoal(`第四章完結：${this.stage.revealedTitle}`, 'hako');
      this._playChapterEnding(4, {
        endBtnLabel: '第四章・達成認定証へ ▸',
        metrics,
        onComplete: openCeremony,
      });
    } else if (isCh5Finale) {
      this.dialogue.showGoal(`第五章完結：${this.stage.revealedTitle}`, 'hako');
      this._playChapterEnding(5, {
        endBtnLabel: '第五章・達成認定証へ ▸',
        metrics,
        onComplete: openCeremony,
      });
    } else if (isCh6Finale) {
      this.dialogue.showGoal(`第六章完結：${this.stage.revealedTitle}`, 'hako');
      this._playChapterEnding(6, {
        endBtnLabel: '実回路ズームへ ▸',
        metrics,
        onComplete: openCeremonyWithZoom,
      });
    } else if (isCh7Finale) {
      this.dialogue.showGoal(`全7章・真の完結：${this.stage.revealedTitle}`, 'hako');
      this._playChapterEnding(7, {
        endBtnLabel: '実回路ズームへ ▸',
        metrics,
        onComplete: openCeremonyWithZoom,
      });
    } else if (this.stage.outroDialogue && this.stage.outroDialogue.length > 0) {
      const act = ACTS.find((a) => a.id === this.stage.act) || ACTS[0];
      this.dialogue.playLines(this.stage.outroDialogue, {
        fallbackGoal: `✓ クリア済：${this.stage.revealedTitle}`,
        sceneKey: this.stage.scene,
        stageBadge: `✓ CLEAR · ${act.roman} ${this.stage.code}`,
        endLabel: szSpec?.autoPlay ? '実回路ズームへ ▸' : this._isAsmStage(this.stage) ? '実行結果へ ▸' : 'チップ登録へ ▸',
        onComplete: openCeremonyWithZoom,
      });
    } else {
      openCeremonyWithZoom();
    }
  }

  _getSemanticZoomSpecForStage(stage, journeyStats = null) {
    if (!stage) return null;
    const chips = this.save?.customChips || {};
    const sw = journeyStats?.bankedBoardSwCount || 19446;
    const map = {
      stage_07: { rootChipId: 'ADD_4BIT', contextTitle: '4ビット加算器（ADD_4BIT）' },
      stage_15: { rootChipId: 'ALU_4BIT', contextTitle: '4ビット算術論理装置（ALU_4BIT）' },
      stage_17: { rootChipId: 'ARK4_CORE', contextTitle: '自作4ビットCPU『ARK-4』', autoPlay: true },
      stage_21: { rootChipId: 'ARK4_SYS', contextTitle: 'ノイマン型統合CPU『ARK4_SYS』' },
      stage_24: { rootChipId: 'ARK4_SYS', contextTitle: '地上大ハッチ開門 · ARK4_SYS', crtText: 'HATCH: OPEN!\nSKY REACHED' },
      stage_36: { rootChipId: 'SRAM_16B', contextTitle: '16バイト主記憶SRAM（SRAM_16B）' },
      stage_40: { rootChipId: 'ARK8_SYS', contextTitle: '8ビット汎用計算機『ARK-8』', autoPlay: true },
      stage_42: { rootChipId: 'ARK8_SYS', contextTitle: '第三章完結 · ARK-8 汎用乗算' },
      stage_52: { rootChipId: 'ARK8_OS_HW', contextTitle: 'OS対応完全体CPU『ARK8_OS_HW』', autoPlay: true },
      stage_54: { rootChipId: 'ARK8_OS_HW', contextTitle: 'OS保護トラップ防衛 · ARK8_OS_HW', crtText: 'A5!\nTRAP GUARD OK', boardSwCount: sw },
      stage_62: { rootChipId: 'ARK8_OS_HW', contextTitle: 'OSカーネル中核 · ARK-OS', crtText: 'ARK-OS KERNEL\nMULTITASK OK', boardSwCount: sw },
      stage_68: { rootChipId: 'ARK8_OS_HW', contextTitle: '対話シェル arksh · ARK-OS', crtText: '$ cat log\nARK7\n$ ', boardSwCount: sw, autoPlay: true },
      stage_70: { rootChipId: 'ARK8_OS_HW', contextTitle: 'セルフホスト・アセンブラ · ASM_SELF', crtText: 'L 65;P;H;\n-> RAM[0x80]: A', boardSwCount: sw },
      stage_74: { rootChipId: 'ARK8_OS_HW', contextTitle: 'オンボードCコンパイラ cc → ls', crtText: '$ ls\nlog sos\n$ ', boardSwCount: sw, autoPlay: true },
      sub_crt_core: { rootChipId: 'CRT_CORE', contextTitle: '自作CRT表示コア（CRT_CORE）', crtText: 'ARK\n4x4 FONT_ROM' },
    };
    const spec = map[stage.id];
    if (!spec || !chips[spec.rootChipId]?.circuit) return null;
    return spec;
  }

  _openCodexModal(opts = {}) {
    this.modals.openCodex(this.save, {
      ...opts,
      onToast: (msg) => this.showToast(msg),
      onExportSilicon: () => {
        this._openSiliconExportModal({
          onBack: () => this._openCodexModal(opts),
          backLabel: '◂ 図鑑へ戻る',
        });
      },
    });
  }

  _openSiliconExportModal({
    customChips = null,
    romCircuit = null,
    romRows = null,
    romArch = 'auto',
    bankedRam = null,
    stageTitle = '',
    customCircuit = null,
    customCircuitName = 'FREE_LAB_CIRCUIT',
    customInputs = null,
    customOutputs = null,
    onBack = null,
    backLabel = '◂ 戻る',
  } = {}) {
    let exportChips = customChips ? { ...customChips } : { ...(this.save?.customChips || {}) };
    let finalRomCircuit = romCircuit;
    let finalRomRows = romRows;
    let finalRomArch = romArch;
    let finalBankedRam =
      bankedRam !== null && bankedRam !== undefined
        ? Boolean(bankedRam)
        : Boolean(this.stage?.asmProgramSpec?.bankedRam);
    let finalStageTitle = stageTitle;

    if (this._isAsmStage(this.stage) && !finalRomRows && !customCircuit) {
      const asmPayload = this._getActiveIde(this.stage)?.getExportPayload?.();
      if (asmPayload) {
        exportChips = asmPayload.customChips || exportChips;
        finalRomCircuit = asmPayload.romCircuit ?? finalRomCircuit;
        finalRomRows = asmPayload.romRows ?? finalRomRows;
        finalRomArch = asmPayload.romArch || finalRomArch;
        if (asmPayload.bankedRam !== undefined) finalBankedRam = Boolean(asmPayload.bankedRam);
        finalStageTitle = finalStageTitle || asmPayload.stageTitle || '';
      }
    }

    this.modals.openSiliconExport(exportChips, {
      romCircuit: finalRomCircuit,
      romRows: finalRomRows,
      romArch: finalRomArch,
      bankedRam: finalBankedRam,
      customCircuit,
      customCircuitName,
      customInputs,
      customOutputs,
      stageTitle:
        finalStageTitle ||
        (this.stage ? `STAGE ${this.stage.code} ${this.stage.revealedTitle || this.stage.title}` : ''),
      onToast: (msg) => this.showToast(msg),
      onBack,
      backLabel,
    });
  }

  _collectEndingStats(latestMetrics = null) {
    const chips = this.save?.customChips || {};
    const forgedChipCount = Object.values(chips).filter((c) => c && !c.provisioned).length;
    const ark4CoreMetrics = chips.ARK4_CORE?.circuit
      ? computeCircuitMetrics(chips.ARK4_CORE.circuit, chips)
      : null;
    const ark4SysMetrics = chips.ARK4_SYS?.circuit
      ? computeCircuitMetrics(chips.ARK4_SYS.circuit, chips)
      : null;
    const ark8SysMetrics = chips.ARK8_SYS?.circuit
      ? computeCircuitMetrics(chips.ARK8_SYS.circuit, chips)
      : null;
    const ark8OsMetrics = chips.ARK8_OS_HW?.circuit
      ? computeCircuitMetrics(chips.ARK8_OS_HW.circuit, chips)
      : null;
    const ark4NandCount =
      this.save?.bestNandCounts?.stage_17 ??
      ark4CoreMetrics?.nandCount ??
      chips.ARK4_CORE?.nandCount ??
      (this.stage?.id === 'stage_17' ? latestMetrics?.nandCount : null) ??
      240;
    const ark4SwCount =
      ark4CoreMetrics?.swCount ??
      chips.ARK4_CORE?.swCount ??
      ark4NandCount * 2;
    const ark4PullCount =
      ark4CoreMetrics?.pullCount ??
      chips.ARK4_CORE?.pullCount ??
      ark4NandCount;
    const ark4SysNandCount =
      ark4SysMetrics?.nandCount ??
      chips.ARK4_SYS?.nandCount ??
      this.save?.bestNandCounts?.stage_21 ??
      (this.stage?.id === 'stage_24' ? latestMetrics?.nandCount : null) ??
      480;
    const ark4SysSwCount =
      ark4SysMetrics?.swCount ??
      chips.ARK4_SYS?.swCount ??
      (this.stage?.id === 'stage_24' ? latestMetrics?.swCount : null) ??
      ark4SysNandCount * 2;
    const ark4SysPullCount =
      ark4SysMetrics?.pullCount ??
      chips.ARK4_SYS?.pullCount ??
      (this.stage?.id === 'stage_24' ? latestMetrics?.pullCount : null) ??
      ark4SysNandCount;
    const ark8SysNandCount =
      ark8SysMetrics?.nandCount ??
      chips.ARK8_SYS?.nandCount ??
      this.save?.bestNandCounts?.stage_40 ??
      (this.stage?.id === 'stage_42' ? latestMetrics?.nandCount : null) ??
      7403;
    const ark8SysSwCount =
      ark8SysMetrics?.swCount ??
      chips.ARK8_SYS?.swCount ??
      (this.stage?.id === 'stage_42' ? latestMetrics?.swCount : null) ??
      ark8SysNandCount * 2;
    const ark8SysPullCount =
      ark8SysMetrics?.pullCount ??
      chips.ARK8_SYS?.pullCount ??
      (this.stage?.id === 'stage_42' ? latestMetrics?.pullCount : null) ??
      ark8SysNandCount;
    const ark8OsNandCount =
      ark8OsMetrics?.nandCount ??
      chips.ARK8_OS_HW?.nandCount ??
      this.save?.bestNandCounts?.stage_52 ??
      (this.stage?.id === 'stage_54' || this.stage?.id === 'stage_62' || this.stage?.id === 'stage_68'
        ? latestMetrics?.nandCount
        : null) ??
      6294;
    const ark8OsSwCount =
      ark8OsMetrics?.swCount ??
      chips.ARK8_OS_HW?.swCount ??
      (this.stage?.id === 'stage_54' || this.stage?.id === 'stage_62' || this.stage?.id === 'stage_68'
        ? latestMetrics?.swCount
        : null) ??
      ark8OsNandCount * 2;
    const ark8OsPullCount =
      ark8OsMetrics?.pullCount ??
      chips.ARK8_OS_HW?.pullCount ??
      (this.stage?.id === 'stage_54' || this.stage?.id === 'stage_62' || this.stage?.id === 'stage_68'
        ? latestMetrics?.pullCount
        : null) ??
      ark8OsNandCount;
    const bankedBoardSwCount = this.ark8OsIde?._hw?.siliconStats?.bankedBoardSwCount ?? 19446;
    const bankedBoardNandCount = this.ark8OsIde?._hw?.siliconStats?.bankedBoardNandCount ?? 9723;
    return {
      ark4NandCount,
      ark4SwCount,
      ark4PullCount,
      ark4SysNandCount,
      ark4SysSwCount,
      ark4SysPullCount,
      ark8SysNandCount,
      ark8SysSwCount,
      ark8SysPullCount,
      ark8OsNandCount,
      ark8OsSwCount,
      ark8OsPullCount,
      bankedBoardSwCount,
      bankedBoardNandCount,
      forgedChipCount: Math.max(forgedChipCount, 1),
      clearedCount: countClearedMainStages(this.save),
    };
  }

  _playChapterEnding(chapterNum, { endBtnLabel = '次へ ▸', metrics = null, onComplete = null } = {}) {
    const stats = this._collectEndingStats(metrics);
    const steps =
      chapterNum === 7
        ? buildChapter7EndingSteps(stats)
        : chapterNum === 6
          ? buildChapter6EndingSteps(stats)
        : chapterNum === 5
          ? buildChapter5EndingSteps(stats)
          : chapterNum === 4
            ? buildChapter4EndingSteps(stats)
            : chapterNum === 3
              ? buildChapter3EndingSteps(stats)
              : chapterNum === 2
                ? buildChapter2EndingSteps(stats)
                : buildChapter1EndingSteps(stats);
    this.dialogue.close();
    this.prologue.playEnding(steps, {
      endBtnLabel,
      onComplete,
    });
  }

  // Free Lab (`自由実験室`) methods live in ./lab/freeLabMethods.js and are attached below.

  // ===========================================================================
  // CHAPTER 2, 3, 4, 5 & 6 LAUNCHERS
  // ===========================================================================
  // ===========================================================================
  // CHAPTER 2, 3, 4, 5 & 6 LAUNCHERS
  // ===========================================================================
  startChapter2() {
    if (!isChapter2Unlocked(this.save)) {
      sound.playSwitch(false);
      this.showToast('第一章（STAGE 17：自作CPU起動）をクリアすると第二章が解放されます！');
      return;
    }
    this._ensureChapter1ChipsForChapter2();
    const ch2Stages = STAGES.filter((s) => s.chapter === 2);
    const clearedSet = new Set(this.save.clearedStages || []);
    const curIsCh2 = ch2Stages.some((s) => s.id === this.save.currentStageId);
    const firstUnclearedCh2 = ch2Stages.find((s) => !clearedSet.has(s.id));
    const targetId = curIsCh2
      ? this.save.currentStageId
      : firstUnclearedCh2
        ? firstUnclearedCh2.id
        : 'stage_18';

    this.loadStage(targetId, { autoIntro: true });
    requestAnimationFrame(() => this._fitActiveCanvas());
  }

  startChapter7() {
    if (!isChapter7Unlocked(this.save)) {
      sound.playSwitch(false);
      this.showToast('第六章（STAGE 68：対話シェル arksh）をクリアすると第七章『言葉の解放』が解放されます！');
      return;
    }
    this._ensureChipsForChapter6();
    this.save.chapter7Unlocked = true;
    const ch7Stages = STAGES.filter((s) => s.chapter === 7);
    const clearedSet = new Set(this.save.clearedStages || []);
    const curIsCh7 = ch7Stages.some((s) => s.id === this.save.currentStageId);
    const firstUnclearedCh7 = ch7Stages.find((s) => !clearedSet.has(s.id));
    const targetId = curIsCh7
      ? this.save.currentStageId
      : firstUnclearedCh7
        ? firstUnclearedCh7.id
        : 'stage_69';

    this.loadStage(targetId, { autoIntro: true });
    requestAnimationFrame(() => this._fitActiveCanvas());
  }

  startChapter3() {
    if (!isChapter3Unlocked(this.save)) {
      sound.playSwitch(false);
      this.showToast('第二章（STAGE 26：地上大ハッチ開門）をクリアすると第三章が解放されます！');
      return;
    }
    this._ensureChipsForChapter3();
    const ch3Stages = STAGES.filter((s) => s.chapter === 3);
    const clearedSet = new Set(this.save.clearedStages || []);
    const curIsCh3 = ch3Stages.some((s) => s.id === this.save.currentStageId);
    const firstUnclearedCh3 = ch3Stages.find((s) => !clearedSet.has(s.id));
    const targetId = curIsCh3
      ? this.save.currentStageId
      : firstUnclearedCh3
        ? firstUnclearedCh3.id
        : 'stage_27';

    this.loadStage(targetId, { autoIntro: true });
    requestAnimationFrame(() => this._fitActiveCanvas());
  }

  startChapter7() {
    if (!isChapter7Unlocked(this.save)) {
      sound.playSwitch(false);
      this.showToast('第六章（STAGE 68：対話シェル arksh）をクリアすると第七章『言葉の解放』が解放されます！');
      return;
    }
    this._ensureChipsForChapter6();
    this.save.chapter7Unlocked = true;
    const ch7Stages = STAGES.filter((s) => s.chapter === 7);
    const clearedSet = new Set(this.save.clearedStages || []);
    const curIsCh7 = ch7Stages.some((s) => s.id === this.save.currentStageId);
    const firstUnclearedCh7 = ch7Stages.find((s) => !clearedSet.has(s.id));
    const targetId = curIsCh7
      ? this.save.currentStageId
      : firstUnclearedCh7
        ? firstUnclearedCh7.id
        : 'stage_69';

    this.loadStage(targetId, { autoIntro: true });
    requestAnimationFrame(() => this._fitActiveCanvas());
  }

  startChapter4() {
    if (!isChapter4Unlocked(this.save)) {
      sound.playSwitch(false);
      this.showToast('第三章（STAGE 42：ホライズン汎用乗算）をクリアすると第四章が解放されます！');
      return;
    }
    this._ensureChipsForChapter4();
    const ch4Stages = STAGES.filter((s) => s.chapter === 4);
    const clearedSet = new Set(this.save.clearedStages || []);
    const curIsCh4 = ch4Stages.some((s) => s.id === this.save.currentStageId);
    const firstUnclearedCh4 = ch4Stages.find((s) => !clearedSet.has(s.id));
    const targetId = curIsCh4
      ? this.save.currentStageId
      : firstUnclearedCh4
        ? firstUnclearedCh4.id
        : 'stage_43';

    this.loadStage(targetId, { autoIntro: true });
    requestAnimationFrame(() => this._fitActiveCanvas());
  }

  startChapter7() {
    if (!isChapter7Unlocked(this.save)) {
      sound.playSwitch(false);
      this.showToast('第六章（STAGE 68：対話シェル arksh）をクリアすると第七章『言葉の解放』が解放されます！');
      return;
    }
    this._ensureChipsForChapter6();
    this.save.chapter7Unlocked = true;
    const ch7Stages = STAGES.filter((s) => s.chapter === 7);
    const clearedSet = new Set(this.save.clearedStages || []);
    const curIsCh7 = ch7Stages.some((s) => s.id === this.save.currentStageId);
    const firstUnclearedCh7 = ch7Stages.find((s) => !clearedSet.has(s.id));
    const targetId = curIsCh7
      ? this.save.currentStageId
      : firstUnclearedCh7
        ? firstUnclearedCh7.id
        : 'stage_69';

    this.loadStage(targetId, { autoIntro: true });
    requestAnimationFrame(() => this._fitActiveCanvas());
  }

  startChapter5() {
    if (!isChapter5Unlocked(this.save)) {
      sound.playSwitch(false);
      this.showToast('第四章（STAGE 54：OS保護トラップ防衛）をクリアすると第五章が解放されます！');
      return;
    }
    this._ensureChipsForChapter5();
    const ch5Stages = STAGES.filter((s) => s.chapter === 5);
    const clearedSet = new Set(this.save.clearedStages || []);
    const curIsCh5 = ch5Stages.some((s) => s.id === this.save.currentStageId);
    const firstUnclearedCh5 = ch5Stages.find((s) => !clearedSet.has(s.id));
    const targetId = curIsCh5
      ? this.save.currentStageId
      : firstUnclearedCh5
        ? firstUnclearedCh5.id
        : 'stage_55';

    this.loadStage(targetId, { autoIntro: true });
    requestAnimationFrame(() => this._fitActiveCanvas());
  }

  startChapter7() {
    if (!isChapter7Unlocked(this.save)) {
      sound.playSwitch(false);
      this.showToast('第六章（STAGE 68：対話シェル arksh）をクリアすると第七章『言葉の解放』が解放されます！');
      return;
    }
    this._ensureChipsForChapter6();
    this.save.chapter7Unlocked = true;
    const ch7Stages = STAGES.filter((s) => s.chapter === 7);
    const clearedSet = new Set(this.save.clearedStages || []);
    const curIsCh7 = ch7Stages.some((s) => s.id === this.save.currentStageId);
    const firstUnclearedCh7 = ch7Stages.find((s) => !clearedSet.has(s.id));
    const targetId = curIsCh7
      ? this.save.currentStageId
      : firstUnclearedCh7
        ? firstUnclearedCh7.id
        : 'stage_69';

    this.loadStage(targetId, { autoIntro: true });
    requestAnimationFrame(() => this._fitActiveCanvas());
  }

  startChapter6() {
    if (!isChapter6Unlocked(this.save)) {
      sound.playSwitch(false);
      this.showToast('第五章（STAGE 62：ARK-OSカーネル中核統合）をクリアすると最終章・第六章が解放されます！');
      return;
    }
    this._ensureChipsForChapter6();
    const ch6Stages = STAGES.filter((s) => s.chapter === 6);
    const clearedSet = new Set(this.save.clearedStages || []);
    const curIsCh6 = ch6Stages.some((s) => s.id === this.save.currentStageId);
    const firstUnclearedCh6 = ch6Stages.find((s) => !clearedSet.has(s.id));
    const targetId = curIsCh6
      ? this.save.currentStageId
      : firstUnclearedCh6
        ? firstUnclearedCh6.id
        : 'stage_63';

    this.loadStage(targetId, { autoIntro: true });
    requestAnimationFrame(() => this._fitActiveCanvas());
  }

  startChapter7() {
    if (!isChapter7Unlocked(this.save)) {
      sound.playSwitch(false);
      this.showToast('第六章（STAGE 68：対話シェル arksh）をクリアすると第七章『言葉の解放』が解放されます！');
      return;
    }
    this._ensureChipsForChapter6();
    this.save.chapter7Unlocked = true;
    const ch7Stages = STAGES.filter((s) => s.chapter === 7);
    const clearedSet = new Set(this.save.clearedStages || []);
    const curIsCh7 = ch7Stages.some((s) => s.id === this.save.currentStageId);
    const firstUnclearedCh7 = ch7Stages.find((s) => !clearedSet.has(s.id));
    const targetId = curIsCh7
      ? this.save.currentStageId
      : firstUnclearedCh7
        ? firstUnclearedCh7.id
        : 'stage_69';

    this.loadStage(targetId, { autoIntro: true });
    requestAnimationFrame(() => this._fitActiveCanvas());
  }

  _ensureChapter1ChipsForChapter2() {
    this.save.seenPrologue = true;
    this.save.chapter2Unlocked = true;

    provisionStandardChips(this.save.customChips, {
      includeChapter2Hardware: false,
      provisioned: true,
    });

    const ch1Stages = STAGES.filter((s) => (s.chapter || 1) === 1);
    for (const st of ch1Stages) {
      for (const cid of st.codexUnlock || []) {
        if (!this.save.unlockedCodex.includes(cid)) {
          this.save.unlockedCodex.push(cid);
        }
      }
    }

    persistSaveData(this.save);
  }

  _ensureChipsForChapter3() {
    this.save.seenPrologue = true;
    this.save.chapter2Unlocked = true;
    this.save.chapter3Unlocked = true;

    provisionStandardChips(this.save.customChips, {
      includeChapter2Hardware: true,
      provisioned: true,
    });

    const prevStages = STAGES.filter((s) => (s.chapter || 1) <= 2);
    for (const st of prevStages) {
      for (const cid of st.codexUnlock || []) {
        if (!this.save.unlockedCodex.includes(cid)) {
          this.save.unlockedCodex.push(cid);
        }
      }
    }

    persistSaveData(this.save);
  }

  _ensureChipsForChapter4() {
    this.save.seenPrologue = true;
    this.save.chapter2Unlocked = true;
    this.save.chapter3Unlocked = true;
    this.save.chapter4Unlocked = true;

    provisionStandardChips(this.save.customChips, {
      includeChapter3Hardware: true,
      provisioned: true,
    });

    const prevStages = STAGES.filter((s) => (s.chapter || 1) <= 3);
    for (const st of prevStages) {
      for (const cid of st.codexUnlock || []) {
        if (!this.save.unlockedCodex.includes(cid)) {
          this.save.unlockedCodex.push(cid);
        }
      }
    }

    persistSaveData(this.save);
  }

  _ensureChipsForChapter5() {
    this.save.seenPrologue = true;
    this.save.chapter2Unlocked = true;
    this.save.chapter3Unlocked = true;
    this.save.chapter4Unlocked = true;
    this.save.chapter5Unlocked = true;

    provisionStandardChips(this.save.customChips, {
      includeChapter4Hardware: true,
      provisioned: true,
    });

    const prevStages = STAGES.filter((s) => (s.chapter || 1) <= 4);
    for (const st of prevStages) {
      for (const cid of st.codexUnlock || []) {
        if (!this.save.unlockedCodex.includes(cid)) {
          this.save.unlockedCodex.push(cid);
        }
      }
    }

    persistSaveData(this.save);
  }

  _ensureChipsForChapter6() {
    this.save.seenPrologue = true;
    this.save.chapter2Unlocked = true;
    this.save.chapter3Unlocked = true;
    this.save.chapter4Unlocked = true;
    this.save.chapter5Unlocked = true;
    this.save.chapter6Unlocked = true;

    provisionStandardChips(this.save.customChips, {
      includeChapter4Hardware: true,
      provisioned: true,
    });

    const prevStages = STAGES.filter((s) => (s.chapter || 1) <= 5);
    for (const st of prevStages) {
      for (const cid of st.codexUnlock || []) {
        if (!this.save.unlockedCodex.includes(cid)) {
          this.save.unlockedCodex.push(cid);
        }
      }
    }

    persistSaveData(this.save);
  }

  showToast(message) {
    this.dom.toast.textContent = message;
    this.dom.toast.classList.add('show');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => {
      this.dom.toast.classList.remove('show');
    }, 2400);
  }

  _registerServiceWorker() {
    if ('serviceWorker' in navigator) {
      const hadController = Boolean(navigator.serviceWorker.controller);
      let refreshing = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (hadController && !refreshing) {
          refreshing = true;
          window.location.reload();
        }
      });
      navigator.serviceWorker
        .register('./sw.js?v=72', { updateViaCache: 'none' })
        .then((reg) => reg.update().catch(() => {}))
        .catch(() => {});
    }
  }
}

Object.assign(SiliconGenesisApp.prototype, freeLabMethods);

window.addEventListener('DOMContentLoaded', () => {
  window.__SG_APP__ = new SiliconGenesisApp();
});
