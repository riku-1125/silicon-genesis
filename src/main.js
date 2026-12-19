/**
 * SILICON GENESIS — Main Application Orchestrator
 */

import { STAGES, SUB_STAGES, ACTS, getStageById } from './data/stages.js?v=61';
import {
  buildChapter1EndingSteps,
  buildChapter2EndingSteps,
  buildChapter3EndingSteps,
  buildChapter4EndingSteps,
  buildChapter5EndingSteps,
  buildChapter6EndingSteps,
  buildChapter7EndingSteps,
} from './data/endings.js?v=61';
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
import { evaluateStage, reproduceDiagnosticState } from './engine/evaluator.js';
import {
  provisionStandardChips,
  hasStarterBoard,
  buildStarterCircuit,
} from './engine/blueprints.js?v=61';
import { hasPinGuide, computePinGuideStep } from './engine/pinGuide.js?v=61';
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
} from './state/storage.js?v=61';
import {
  SANDBOX_PIN_PROFILES,
  CIRCUIT_LAB_PRESETS,
  ARK4_LAB_PRESETS,
  ARK8_LAB_PRESETS,
  ARKOS_LAB_PRESETS,
  buildSandboxStageConfig,
} from './data/sandboxPresets.js?v=61';
import { runArk8OsProgram, makeArk8OsInstruction } from './engine/osHwRunner.js?v=61';
import { sound } from './audio/sound.js?v=61';
import { SceneCanvas } from './ui/sceneCanvas.js?v=61';
import { WorkbenchCanvas } from './ui/workbenchCanvas.js?v=61';
import { PhysicsLabCanvas } from './ui/physicsLab.js?v=61';
import { AssemblyIdePanel } from './ui/assemblyIde.js?v=61';
import { Ark8IdePanel } from './ui/ark8Ide.js?v=61';
import { Ark8OsIdePanel } from './ui/ark8OsIde.js?v=61';
import { LabToolbar } from './ui/labBar.js?v=61';
import { ArkshTerminal } from './ui/arkshTerminal.js?v=61';
import { DialogueController } from './ui/dialogue.js?v=61';
import { ModalManager } from './ui/modals.js?v=61';
import { PrologueOverlay } from './ui/prologue.js?v=61';
import { glossaryPopover } from './ui/glossaryPopover.js?v=61';
import { LiquidGlassMenu } from './ui/glassMenu.js?v=61';
import { svgIcon } from './ui/icons.js?v=61';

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
        this.dom.pinGuideText.textContent = step.messageJa || '';
        this.dom.pinGuideText.title = step.detailJa || step.messageJa || '';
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
      this.modals.openTestDiagnostics(this.stage, evalResult, (caseIdx) => {
        this._loadDiagnosticCase(caseIdx);
      });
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

  // ===========================================================================
  // 4-MODE FREE LAB (`自由実験室`)
  // ===========================================================================
  _initLabHosts() {
    const wbSection = this.dom.workbenchSection;
    if (!wbSection) return;
    let barHost = document.getElementById('lab-bar-host');
    if (!barHost) {
      barHost = document.createElement('div');
      barHost.id = 'lab-bar-host';
      barHost.className = 'lab-bar-host hidden';
      wbSection.prepend(barHost);
    }
    let termHost = document.getElementById('arksh-term-host');
    if (!termHost) {
      termHost = document.createElement('div');
      termHost.id = 'arksh-term-host';
      termHost.className = 'arksh-term-host hidden';
      wbSection.appendChild(termHost);
    }
    this.dom.labBarHost = barHost;
    this.dom.arkshTermHost = termHost;
  }

  _ensureLabState() {
    if (!this.save.labState || typeof this.save.labState !== 'object') {
      this.save.labState = {
        activeMode: 'circuit',
        pinProfileId: 'basic',
        customInputs: ['IN0', 'IN1', 'IN2', 'IN3', 'A', 'B', 'CLK'],
        customOutputs: ['OUT0', 'OUT1', 'OUT2', 'OUT3', 'Q'],
        arkshFs: null,
      };
    }
    if (!Array.isArray(this.save.labSlots)) {
      this.save.labSlots = [];
    }
    return this.save.labState;
  }

  _getLabUnlocks() {
    return {
      ark4: isChapter2Unlocked(this.save),
      ark8: isChapter3Unlocked(this.save),
      arkos: isChapter4Unlocked(this.save),
      arksh: isChapter6Unlocked(this.save),
    };
  }

  _getLabMode() {
    const lab = this._ensureLabState();
    const unlocks = this._getLabUnlocks();
    const mode = lab.activeMode || 'circuit';
    if (mode === 'ark4' && !unlocks.ark4) {
      lab.activeMode = 'circuit';
      return 'circuit';
    }
    if (mode === 'ark8' && !unlocks.ark8) {
      lab.activeMode = 'circuit';
      return 'circuit';
    }
    if (mode === 'arkos' && !unlocks.arkos) {
      lab.activeMode = 'circuit';
      return 'circuit';
    }
    return ['circuit', 'ark4', 'ark8', 'arkos'].includes(mode) ? mode : 'circuit';
  }

  _getDraftKey(stage = this.stage) {
    if (stage?.isSandbox) return `sandbox_${this._getLabMode()}`;
    return stage?.id || 'sandbox_circuit';
  }

  _buildCurrentSandboxStage(mode = this._getLabMode()) {
    const lab = this._ensureLabState();
    const unlocks = this._getLabUnlocks();
    if (mode === 'arkos') {
      const candidate = lab.arkosPreset || this._labArkosPresetId || 'hello_crt';
      const meta = ARKOS_LAB_PRESETS.find((p) => p.id === candidate);
      const safePreset =
        meta && (!meta.minChapter || meta.minChapter < 6 || unlocks.arksh) ? meta.id : 'hello_crt';
      this._labArkosPresetId = safePreset;
      return buildSandboxStageConfig('arkos', { arkosPreset: safePreset });
    }
    if (mode === 'circuit') {
      return buildSandboxStageConfig('circuit', {
        pinProfileId: lab.pinProfileId || 'basic',
        customInputs: lab.customInputs,
        customOutputs: lab.customOutputs,
      });
    }
    return buildSandboxStageConfig(mode);
  }

  _syncLabBar() {
    if (!this.labBar || !this.stage?.isSandbox) return;
    const lab = this._ensureLabState();
    const mode = this._getLabMode();
    const prof = SANDBOX_PIN_PROFILES[lab.pinProfileId] || SANDBOX_PIN_PROFILES.basic;
    const pinLabel = prof.id === 'custom'
      ? `カスタム (${(lab.customInputs || []).length}/${(lab.customOutputs || []).length})`
      : prof.id === 'bus4'
        ? '4bit束線'
        : prof.id === 'bus8'
          ? '8bit束線'
          : '基本';
    this.labBar.render({
      mode,
      unlocks: this._getLabUnlocks(),
      autoClkHz: this._labAutoClkHz,
      slotCount: (this.save.labSlots || []).length,
      arkshOpen: Boolean(this.arkshTerminal?.isOpen?.()),
      pinLabel,
    });
  }

  _syncSandboxStagePinsFromCircuit() {
    if (!this.stage?.isSandbox || this._getLabMode() !== 'circuit' || !this.circuit) return;
    const ins = Array.isArray(this.circuit.inputs) ? this.circuit.inputs : this.stage.inputs;
    const outs = Array.isArray(this.circuit.outputs) ? this.circuit.outputs : this.stage.outputs;
    const hasBus =
      Boolean(this.circuit.busMode) ||
      ins.some((p) => /\[\d+:\d+\]$/.test(p)) ||
      outs.some((p) => /\[\d+:\d+\]$/.test(p));
    this.stage = {
      ...this.stage,
      inputs: [...ins],
      outputs: [...outs],
      busMode: hasBus,
    };
    this.circuit.busMode = hasBus;
    this.inputBits = new Array(getTotalPinBits(ins)).fill(0);
    this.dom.btnClockPulse.classList.toggle('hidden', !ins.includes('CLK'));
    this.workbench.setContext({ stage: this.stage, inputBits: this.inputBits });
  }

  _switchLabMode(mode) {
    const unlocks = this._getLabUnlocks();
    if (mode === 'ark4' && !unlocks.ark4) {
      sound.playSwitch(false);
      this.showToast('第2章を解放するとARK-4モードが使えます');
      return;
    }
    if (mode === 'ark8' && !unlocks.ark8) {
      sound.playSwitch(false);
      this.showToast('第3章を解放するとARK-8モードが使えます');
      return;
    }
    if (mode === 'arkos' && !unlocks.arkos) {
      sound.playSwitch(false);
      this.showToast('第4章を解放するとOS・UNIXモードが使えます');
      return;
    }
    this._stopLabAutoClk();
    if (mode !== 'arkos' || !unlocks.arksh) {
      this.arkshTerminal?.close();
    }
    if (this._getLabMode() === 'circuit' && this.circuit) {
      this._saveDraft();
    }
    const lab = this._ensureLabState();
    lab.activeMode = mode;
    persistSaveData(this.save);
    sound.playSwitch(true);
    this.loadStage('sandbox', { autoIntro: false });
    requestAnimationFrame(() => this._fitActiveCanvas());
  }

  _cycleLabAutoClk() {
    if (!this.stage?.isSandbox || this._getLabMode() !== 'circuit') return;
    if (!this.stage.inputs.includes('CLK')) {
      this._stopLabAutoClk();
      sound.playSwitch(false);
      this.showToast('CLK端子がありません（ピン構成から追加できます）');
      return;
    }
    const nextHz = this._labAutoClkHz === 0 ? 1 : this._labAutoClkHz === 1 ? 4 : 0;
    this._stopLabAutoClk();
    this._labAutoClkHz = nextHz;
    if (nextHz > 0) {
      sound.playSwitch(true);
      this.pulseClock();
      this._labAutoClkTimer = setInterval(() => {
        if (!this.stage?.isSandbox || this._getLabMode() !== 'circuit' || document.hidden) {
          this._stopLabAutoClk();
          return;
        }
        if (!this.stage.inputs.includes('CLK')) {
          this._stopLabAutoClk();
          return;
        }
        this.pulseClock();
      }, Math.round(1000 / nextHz));
      this.showToast(`自動CLKを ${nextHz}Hz にしました`);
    } else {
      sound.playSwitch(false);
      this.showToast('自動CLKをOFFにしました');
    }
    this._syncLabBar();
  }

  _stopLabAutoClk() {
    if (this._labAutoClkTimer !== null) {
      clearInterval(this._labAutoClkTimer);
      this._labAutoClkTimer = null;
    }
    if (this._labAutoClkHz !== 0) {
      this._labAutoClkHz = 0;
      if (this.stage?.isSandbox) this._syncLabBar();
    }
  }

  _handleSandboxRunBtn() {
    const mode = this._getLabMode();
    if (mode === 'circuit') {
      if (this.stage.inputs.includes('CLK')) {
        this.pulseClock();
      } else {
        this._evaluateLive();
        this.showToast('CLK端子がありません（ピン構成から追加できます）');
      }
      return;
    }
    const ide = this._getActiveIde(this.stage);
    const res = ide?.runFree?.();
    if (res && !res.ok && res.error) {
      sound.playTestStep(0, false);
      this.showToast(`実行エラー: ${res.error}`);
    } else if (res?.unstable) {
      sound.playAlarm();
      this.showToast('発振を検出しました（配線・ループを確認してください）');
    } else {
      sound.playClockPulse();
      this.showToast(`自由実行完了（${res?.stepCount ?? 0}拍・合否判定なし）`);
    }
  }

  _openLabPinConfig() {
    const lab = this._ensureLabState();
    sound.playSwitch(true);
    this.modals.openLabPinConfigModal({
      profileId: lab.pinProfileId || 'basic',
      customInputs: lab.customInputs,
      customOutputs: lab.customOutputs,
      profiles: SANDBOX_PIN_PROFILES,
      onApply: ({ profileId, customInputs, customOutputs }) => {
        this._applyLabPinConfig({ profileId, customInputs, customOutputs });
      },
    });
  }

  _applyLabPinConfig({ profileId, customInputs, customOutputs }) {
    const lab = this._ensureLabState();
    this._pushUndo();
    lab.pinProfileId = profileId || 'basic';
    if (Array.isArray(customInputs) && customInputs.length > 0) {
      lab.customInputs = [...customInputs];
    }
    if (Array.isArray(customOutputs) && customOutputs.length > 0) {
      lab.customOutputs = [...customOutputs];
    }
    const nextStage = this._buildCurrentSandboxStage('circuit');
    const samePins =
      JSON.stringify(this.circuit?.inputs || []) === JSON.stringify(nextStage.inputs) &&
      JSON.stringify(this.circuit?.outputs || []) === JSON.stringify(nextStage.outputs);
    this.stage = nextStage;
    if (!this.stage.inputs.includes('CLK')) {
      this._stopLabAutoClk();
    }
    if (!samePins) {
      this.circuit = createEmptyCircuit(this.stage.inputs, this.stage.outputs, {
        busMode: Boolean(this.stage.busMode),
      });
    } else {
      this.circuit.busMode = Boolean(this.stage.busMode);
    }
    this.inputBits = new Array(getTotalPinBits(this.stage.inputs)).fill(0);
    this.dom.btnClockPulse.classList.toggle('hidden', !this.stage.inputs.includes('CLK'));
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
    this._syncUndoBtn();
    this._syncLabBar();
    persistSaveData(this.save);
    this.showToast(
      samePins
        ? '端子構成を維持しました'
        : '端子構成を変更しました（↶ 戻すで前の回路へ戻れます）'
    );
  }

  _isCircuitSequential(circuit) {
    if (!circuit) return false;
    if ((circuit.inputs || []).includes('CLK')) return true;
    const seqRe = /(?:DFF|LATCH|REG_|PC_|SRAM|RAM|COUNTER|STACK|TMR_IRQ|IRQ_VEC|ARK4_|ARK8_)/i;
    if ((circuit.nodes || []).some((n) => seqRe.test(String(n.type || '')))) return true;
    // Detect combinational feedback loops via node-to-node DFS
    const adj = new Map();
    for (const w of circuit.wires || []) {
      if (w.from?.kind === 'node' && w.to?.kind === 'node') {
        if (!adj.has(w.from.nodeId)) adj.set(w.from.nodeId, []);
        adj.get(w.from.nodeId).push(w.to.nodeId);
      }
    }
    const state = new Map();
    const hasCycle = (u) => {
      const s = state.get(u) || 0;
      if (s === 1) return true;
      if (s === 2) return false;
      state.set(u, 1);
      for (const v of adj.get(u) || []) {
        if (hasCycle(v)) return true;
      }
      state.set(u, 2);
      return false;
    };
    for (const id of adj.keys()) {
      if (hasCycle(id)) return true;
    }
    return false;
  }

  _formatLabPinCell(width, val) {
    if (width <= 1) return val ? '1' : '0';
    const mask = (1 << width) - 1;
    const v = (Number(val) || 0) & mask;
    return {
      bin: v.toString(2).padStart(width, '0'),
      hex: `0x${v.toString(16).toUpperCase().padStart(Math.ceil(width / 4), '0')}`,
      dec: v,
    };
  }

  _openLabTruthTable() {
    if (!this.circuit) return;
    sound.playSwitch(true);
    const inputs = this.stage?.inputs || this.circuit.inputs || [];
    const outputs = this.stage?.outputs || this.circuit.outputs || [];
    const totalInBits = getTotalPinBits(inputs);
    const isSeq = this._isCircuitSequential(this.circuit);
    const canEnumerate = !isSeq && totalInBits > 0 && totalInBits <= 6;

    if (canEnumerate) {
      let sim = null;
      try {
        sim = compileCircuit(this.circuit, this.save.customChips);
      } catch (err) {
        this.showToast(`真理値表エラー: ${err.message}`);
        return;
      }
      const inWidths = inputs.map((p) => getPinWidth(p));
      const outWidths = outputs.map((p) => getPinWidth(p));
      const totalRows = 1 << totalInBits;
      const rows = [];
      let unstableSeen = false;
      for (let mask = 0; mask < totalRows; mask++) {
        // Count mask left-to-right across pins so row order matches textbook truth tables
        let shift = totalInBits;
        const inVals = inWidths.map((w) => {
          shift -= w;
          return (mask >> shift) & ((1 << w) - 1);
        });
        const flatIn = packBusVector(inputs, inVals);
        sim.reset();
        sim.evaluate(flatIn);
        if (sim.unstable) unstableSeen = true;
        const outVals = unpackBusVector(outputs, sim.getOutputs());
        rows.push({
          inputs: inVals.map((v, i) => this._formatLabPinCell(inWidths[i], v)),
          outputs: outVals.map((v, i) => this._formatLabPinCell(outWidths[i], v)),
        });
      }
      this.modals.openLabTruthTableModal({
        title: '真理値表（全パターン検証）',
        inputs,
        outputs,
        rows,
        isSequential: false,
        summary: unstableSeen
          ? `全${totalRows}パターンを評価しました（一部の行で発振を検出）`
          : `全${totalRows}入力パターンをシミュレーションしました。`,
      });
      return;
    }

    const inWidths = inputs.map((p) => getPinWidth(p));
    const outWidths = outputs.map((p) => getPinWidth(p));
    const curInVals = unpackBusVector(inputs, this.inputBits || []);
    const curOutVals = unpackBusVector(outputs, this.simulator ? this.simulator.getOutputs() : []);
    this.modals.openLabTruthTableModal({
      title: isSeq ? 'ライブ状態スナップショット（順序回路）' : 'ライブ入出力スナップショット',
      inputs,
      outputs,
      rows: [
        {
          label: 'LIVE',
          inputs: curInVals.map((v, i) => this._formatLabPinCell(inWidths[i], v)),
          outputs: curOutVals.map((v, i) => this._formatLabPinCell(outWidths[i], v)),
        },
      ],
      isSequential: true,
      summary: isSeq
        ? '順序回路（CLK/記憶/ループあり）のため、現在の入出力状態（bin / hex / dec）を表示しています。'
        : `入力合計が${totalInBits}ビットのため、現在のバス入出力（bin / hex / dec）を表示しています。`,
    });
  }

  _exportLabVerilog() {
    sound.playSwitch(true);
    const mode = this._getLabMode();
    if (mode !== 'circuit') {
      this._openSiliconExportModal();
      return;
    }
    this._openSiliconExportModal({
      customCircuit: cloneCircuit(this.circuit),
      customCircuitName: 'FREE_LAB_CIRCUIT',
      customInputs: [...(this.circuit?.inputs || [])],
      customOutputs: [...(this.circuit?.outputs || [])],
      romArch: 'custom',
      stageTitle: '自由実験室 (FREE LAB)',
    });
  }

  _openLabPresets() {
    const mode = this._getLabMode();
    const unlocks = this._getLabUnlocks();
    sound.playSwitch(true);
    let presets = [];
    if (mode === 'circuit') {
      presets = CIRCUIT_LAB_PRESETS.map((p) => {
        const missing = (p.requiresChips || []).filter((id) => !this.save.customChips?.[id]);
        return {
          ...p,
          locked: missing.length > 0,
          lockReason: missing.length > 0 ? `未作成: ${missing.join(', ')}` : '',
        };
      });
    } else if (mode === 'ark4') {
      presets = ARK4_LAB_PRESETS.map((p) => ({ ...p }));
    } else if (mode === 'ark8') {
      presets = ARK8_LAB_PRESETS.map((p) => ({ ...p }));
    } else if (mode === 'arkos') {
      presets = ARKOS_LAB_PRESETS.map((p) => {
        const locked = Boolean(p.minChapter >= 6 && !unlocks.arksh);
        return {
          ...p,
          locked,
          lockReason: locked ? '第6章解放で使用可能' : '',
        };
      });
    }
    this.modals.openLabPresetsModal({
      mode,
      presets,
      onSelect: (preset) => this._applyLabPreset(mode, preset),
    });
  }

  _applyLabPreset(mode, preset) {
    if (!preset) return;
    if (mode === 'circuit') {
      const lab = this._ensureLabState();
      this._pushUndo();
      let built = null;
      try {
        built = preset.buildCircuit();
      } catch (err) {
        this.showToast(`プリセット生成エラー: ${err.message}`);
        return;
      }
      lab.pinProfileId = preset.profileId || 'basic';
      this.stage = this._buildCurrentSandboxStage('circuit');
      this.circuit = cloneCircuit(built);
      this.circuit.busMode = Boolean(this.stage.busMode);
      this.inputBits = new Array(getTotalPinBits(this.stage.inputs)).fill(0);
      if (!this.stage.inputs.includes('CLK')) this._stopLabAutoClk();
      this.dom.btnClockPulse.classList.toggle('hidden', !this.stage.inputs.includes('CLK'));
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
      this._syncUndoBtn();
      this._syncLabBar();
      persistSaveData(this.save);
      this.showToast(`プリセット「${preset.name}」を読み込みました`);
      return;
    }
    if (mode === 'ark4') {
      this.assemblyIde.loadPreset({ ...(preset.slots || {}) });
      this.showToast(`プリセット「${preset.name}」を読み込みました`);
      return;
    }
    if (mode === 'ark8') {
      const nextStage = buildSandboxStageConfig('ark8');
      if (preset.initialRam && nextStage.asmProgramSpec) {
        nextStage.asmProgramSpec = {
          ...nextStage.asmProgramSpec,
          initialRam: JSON.parse(JSON.stringify(preset.initialRam)),
        };
      }
      this.stage = nextStage;
      this.ark8Ide.loadPreset({ ...(preset.slots || {}) }, nextStage);
      this.showToast(`プリセット「${preset.name}」を読み込みました`);
      return;
    }
    if (mode === 'arkos') {
      const lab = this._ensureLabState();
      lab.arkosPreset = preset.id;
      this._labArkosPresetId = preset.id;
      this.stage = buildSandboxStageConfig('arkos', { arkosPreset: preset.id });
      this.ark8OsIde.loadPreset({ ...(preset.slots || {}) }, this.stage);
      persistSaveData(this.save);
      this.showToast(`プリセット「${preset.name}」を読み込みました`);
    }
  }

  _openLabSlots() {
    const mode = this._getLabMode();
    sound.playSwitch(true);
    this.modals.openLabSlotsModal({
      mode,
      slots: this.save.labSlots || [],
      currentName: '',
      onSave: (name) => {
        const id = `lab_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        let data = {};
        let meta = '';
        if (mode === 'circuit') {
          const lab = this._ensureLabState();
          data = {
            pinProfileId: lab.pinProfileId || 'basic',
            customInputs: [...(lab.customInputs || [])],
            customOutputs: [...(lab.customOutputs || [])],
            circuit: cloneCircuit(this.circuit),
          };
          meta = `${this.circuit?.nodes?.length || 0}部品 · ${this.circuit?.wires?.length || 0}配線`;
        } else {
          const slots = this._getActiveIde(this.stage)?.getDraftSlots?.() || {};
          const lineCount = Object.values(slots).filter(Boolean).length;
          data = {
            slots,
            arkosPreset: mode === 'arkos' ? this._labArkosPresetId : null,
          };
          meta = `${lineCount}行コード${mode === 'arkos' && this._labArkosPresetId ? ` · ${this._labArkosPresetId}` : ''}`;
        }
        upsertLabSlot(this.save, {
          id,
          name,
          mode,
          meta,
          data,
          updatedAt: Date.now(),
        });
        persistSaveData(this.save);
        this._syncLabBar();
        this.showToast(`実験「${name}」を保存しました`);
        return this.save.labSlots;
      },
      onLoad: (slot) => this._loadLabSlot(slot),
      onDuplicate: (slot) => {
        const dupId = `lab_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        upsertLabSlot(this.save, {
          ...slot,
          id: dupId,
          name: `${slot.name || '実験'} (複製)`,
          updatedAt: Date.now(),
        });
        persistSaveData(this.save);
        this._syncLabBar();
        this.showToast(`「${slot.name}」を複製しました`);
        return this.save.labSlots;
      },
      onDelete: (slotId) => {
        deleteLabSlot(this.save, slotId);
        persistSaveData(this.save);
        this._syncLabBar();
        this.showToast('スロットを削除しました');
        return this.save.labSlots;
      },
    });
  }

  _loadLabSlot(slot) {
    if (!slot || !slot.mode) return;
    const unlocks = this._getLabUnlocks();
    if (slot.mode === 'ark4' && !unlocks.ark4) {
      sound.playSwitch(false);
      this.showToast('第2章解放後に読み込めます');
      return;
    }
    if (slot.mode === 'ark8' && !unlocks.ark8) {
      sound.playSwitch(false);
      this.showToast('第3章解放後に読み込めます');
      return;
    }
    if (slot.mode === 'arkos' && !unlocks.arkos) {
      sound.playSwitch(false);
      this.showToast('第4章解放後に読み込めます');
      return;
    }
    this._stopLabAutoClk();
    const lab = this._ensureLabState();
    lab.activeMode = slot.mode;
    const d = slot.data || {};
    if (slot.mode === 'circuit') {
      lab.pinProfileId = d.pinProfileId || 'basic';
      if (Array.isArray(d.customInputs) && d.customInputs.length > 0) {
        lab.customInputs = [...d.customInputs];
      }
      if (Array.isArray(d.customOutputs) && d.customOutputs.length > 0) {
        lab.customOutputs = [...d.customOutputs];
      }
      if (d.circuit) {
        this.save.drafts.sandbox = cloneCircuit(d.circuit);
      }
      persistSaveData(this.save);
      this.loadStage('sandbox', { autoIntro: false });
    } else {
      if (slot.mode === 'arkos') {
        const presetId = d.arkosPreset || 'hello_crt';
        const presetMeta = ARKOS_LAB_PRESETS.find((p) => p.id === presetId);
        const safePreset =
          presetMeta && (!presetMeta.minChapter || presetMeta.minChapter < 6 || unlocks.arksh)
            ? presetMeta.id
            : 'hello_crt';
        lab.arkosPreset = safePreset;
        this._labArkosPresetId = safePreset;
      }
      this.save.physicsDrafts[`sandbox_${slot.mode}`] = d.slots
        ? JSON.parse(JSON.stringify(d.slots))
        : {};
      persistSaveData(this.save);
      this.loadStage('sandbox', { autoIntro: false });
    }
    this.showToast(`実験「${slot.name}」を読み込みました`);
  }

  _getSavedDiskTag() {
    const raw = this._ensureLabState().arkshFs?.tag;
    if (typeof raw !== 'string' || raw.length !== 2) return null;
    if (!/^[\x20-\x7e]{2}$/.test(raw)) return null;
    return raw;
  }

  _buildIdealOsSlots(stage) {
    const slots = {};
    for (const r of stage?.asmProgramSpec?.rows || []) {
      if (!r.locked && r.ideal) {
        slots[r.slotId] = r.ideal;
      }
    }
    return slots;
  }

  _execLabArkshHw(kind, arg = '') {
    try {
      const chips = this.save.customChips || {};
      const boardFetCount = (run) => run?.hw?.siliconStats?.bankedBoardSwCount ?? 19446;

      if (kind === 'ls') {
        const stage74 = STAGES.find((s) => s.id === 'stage_74');
        if (!stage74) {
          return { ok: false, crt: '', cycles: 0, pc: 0, halted: false, detail: '', error: 'stage_74 missing' };
        }
        const run = runArk8OsProgram(stage74, this._buildIdealOsSlots(stage74), chips, {
          fast: true,
          initialKeys: 'ls\n',
        });
        const ok = !run.unstable && Boolean(run.haltedNormally);
        const cycles = run.stats?.cycles ?? 0;
        return {
          ok,
          crt: run.final?.crtText ?? '',
          cycles,
          pc: run.final?.pc ?? 0,
          halted: Boolean(run.haltedNormally),
          stage: 'Stage 74',
          detail: `Stage 74 cc→ls 実機コンパイル＆実行 · ${cycles} cycles · ${boardFetCount(run)} MOSFET`,
          error: run.unstable ? 'Circuit oscillation detected' : undefined,
        };
      }

      if (kind === 'cat') {
        const target = String(arg || '').trim().toLowerCase();
        if (target === 'tag') {
          const savedTag = this._getSavedDiskTag();
          if (!savedTag) {
            return {
              ok: false,
              crt: '',
              cycles: 0,
              pc: 0,
              halted: false,
              detail: '',
              error: 'DISK[0x50] tag empty (run write OK first)',
            };
          }
          const stage67 = STAGES.find((s) => s.id === 'stage_67');
          const spec67 = stage67?.asmProgramSpec;
          if (!stage67 || !spec67) {
            return { ok: false, crt: '', cycles: 0, pc: 0, halted: false, detail: '', error: 'stage_67 missing' };
          }
          const diskFs = {
            ...spec67.diskFs,
            dataBlocks: [
              { addr: 0x40, text: 'ABXY' },
              { addr: 0x50, text: savedTag },
            ],
          };
          const run = runArk8OsProgram(stage67, this._buildIdealOsSlots(stage67), chips, {
            fast: true,
            diskFs,
            userPrograms: spec67.rebootUserPrograms,
          });
          const ok = !run.unstable && Boolean(run.haltedNormally);
          const cycles = run.stats?.cycles ?? 0;
          return {
            ok,
            crt: run.final?.crtText ?? '',
            cycles,
            pc: run.final?.pc ?? 0,
            halted: Boolean(run.haltedNormally),
            stage: 'Stage 67',
            tag: savedTag,
            detail: `Stage 67 DISK[0x50] · ${cycles} cycles · ${boardFetCount(run)} MOSFET`,
            error: run.unstable ? 'Circuit oscillation detected' : undefined,
          };
        }

        if (target === 'log' || target === 'sos') {
          const stage68 = STAGES.find((s) => s.id === 'stage_68');
          if (!stage68) {
            return { ok: false, crt: '', cycles: 0, pc: 0, halted: false, detail: '', error: 'stage_68 missing' };
          }
          const run = runArk8OsProgram(stage68, this._buildIdealOsSlots(stage68), chips, {
            fast: true,
            initialKeys: `cat ${target}\n`,
          });
          const ok = !run.unstable && Boolean(run.haltedNormally);
          const cycles = run.stats?.cycles ?? 0;
          return {
            ok,
            crt: run.final?.crtText ?? '',
            cycles,
            pc: run.final?.pc ?? 0,
            halted: Boolean(run.haltedNormally),
            stage: 'Stage 68',
            detail: `Stage 68 ARKSH_CAT · ${cycles} cycles · ${boardFetCount(run)} MOSFET`,
            error: run.unstable ? 'Circuit oscillation detected' : undefined,
          };
        }

        return {
          ok: false,
          crt: '',
          cycles: 0,
          pc: 0,
          halted: false,
          detail: '',
          error: `cat: unknown file "${target}" (available: log, sos, tag)`,
        };
      }

      if (kind === 'write') {
        const rawArg = String(arg ?? '').trim();
        const candidate = rawArg || 'OK';
        if (!/^[\x20-\x7e]{1,2}$/.test(candidate)) {
          return {
            ok: false,
            crt: '',
            cycles: 0,
            pc: 0,
            halted: false,
            detail: '',
            error: 'write: pass 1-2 printable ASCII chars (e.g. write HI)',
          };
        }
        const text2 = candidate.padEnd(2, ' ');
        const c0 = text2.charCodeAt(0) & 0xff;
        const c1 = text2.charCodeAt(1) & 0xff;
        const stage67 = STAGES.find((s) => s.id === 'stage_67');
        const spec67 = stage67?.asmProgramSpec;
        if (!stage67 || !spec67) {
          return { ok: false, crt: '', cycles: 0, pc: 0, halted: false, detail: '', error: 'stage_67 missing' };
        }
        const userPrograms = (spec67.userPrograms || []).map((p, idx) => {
          if (idx !== 0 || !Array.isArray(p.instructions)) return p;
          const instructions = p.instructions.map((ins, i) => {
            if (i === 27) return makeArk8OsInstruction('LDI', 1, 0, c0);
            if (i === 30) return makeArk8OsInstruction('LDI', 1, 0, c1);
            return ins;
          });
          return { ...p, instructions };
        });
        const run = runArk8OsProgram(stage67, this._buildIdealOsSlots(stage67), chips, {
          fast: true,
          userPrograms,
        });
        const ok = !run.unstable && Boolean(run.haltedNormally);
        const diskWrites = run.stats?.diskWriteCount ?? 0;
        const b0 = run.board?.disk?.[0x50] ?? 0;
        const b1 = run.board?.disk?.[0x51] ?? 0;
        const writtenTag = String.fromCharCode(b0, b1);
        if (ok && diskWrites >= 2 && /^[\x20-\x7e]{2}$/.test(writtenTag)) {
          this._ensureLabState().arkshFs = { tag: writtenTag };
          persistSaveData(this.save);
        }
        const cycles = run.stats?.cycles ?? 0;
        return {
          ok,
          crt: run.final?.crtText ?? '',
          cycles,
          pc: run.final?.pc ?? 0,
          halted: Boolean(run.haltedNormally),
          stage: 'Stage 67',
          tag: writtenTag,
          detail: `Stage 67 DISK[0x50]="${writtenTag}" (${diskWrites} writes) · ${cycles} cycles · ${boardFetCount(run)} MOSFET`,
          error: run.unstable ? 'Circuit oscillation detected' : undefined,
        };
      }

      if (kind === 'reboot') {
        const savedTag = this._getSavedDiskTag();
        if (savedTag) {
          const stage67 = STAGES.find((s) => s.id === 'stage_67');
          const spec67 = stage67?.asmProgramSpec;
          if (!stage67 || !spec67) {
            return { ok: false, crt: '', cycles: 0, pc: 0, halted: false, detail: '', error: 'stage_67 missing' };
          }
          const diskFs = {
            ...spec67.diskFs,
            dataBlocks: [
              { addr: 0x40, text: 'ABXY' },
              { addr: 0x50, text: savedTag },
            ],
          };
          const run = runArk8OsProgram(stage67, this._buildIdealOsSlots(stage67), chips, {
            fast: true,
            diskFs,
            userPrograms: spec67.rebootUserPrograms,
          });
          const ok = !run.unstable && Boolean(run.haltedNormally);
          const cycles = run.stats?.cycles ?? 0;
          return {
            ok,
            crt: run.final?.crtText ?? '',
            cycles,
            pc: run.final?.pc ?? 0,
            halted: Boolean(run.haltedNormally),
            stage: 'Stage 67',
            tag: savedTag,
            detail: `Stage 67 Cold Reboot (RAM wiped, DISK[0x50] survived) · ${cycles} cycles · ${boardFetCount(run)} MOSFET`,
            error: run.unstable ? 'Circuit oscillation detected' : undefined,
          };
        }

        const stage68 = STAGES.find((s) => s.id === 'stage_68');
        if (!stage68) {
          return { ok: false, crt: '', cycles: 0, pc: 0, halted: false, detail: '', error: 'stage_68 missing' };
        }
        const run = runArk8OsProgram(stage68, this._buildIdealOsSlots(stage68), chips, {
          fast: true,
          initialKeys: '',
        });
        const ok = !run.unstable && Boolean(run.haltedNormally);
        const cycles = run.stats?.cycles ?? 0;
        return {
          ok,
          crt: run.final?.crtText ?? '',
          cycles,
          pc: run.final?.pc ?? 0,
          halted: Boolean(run.haltedNormally),
          stage: 'Stage 68',
          detail: `Stage 68 Cold Boot (RAM wiped, DISK[0x50] empty) · ${cycles} cycles · ${boardFetCount(run)} MOSFET`,
          error: run.unstable ? 'Circuit oscillation detected' : undefined,
        };
      }

      return {
        ok: false,
        crt: '',
        cycles: 0,
        pc: 0,
        halted: false,
        detail: '',
        error: `unknown hw op: ${kind}`,
      };
    } catch (err) {
      return {
        ok: false,
        crt: '',
        cycles: 0,
        pc: 0,
        halted: false,
        detail: '',
        error: err?.message || String(err),
      };
    }
  }

  _toggleArkshTerminal() {
    if (!this.stage?.isSandbox || this._getLabMode() !== 'arkos') return;
    if (!this._getLabUnlocks().arksh) {
      sound.playSwitch(false);
      this.showToast('第6章解放後に arksh 端末が使えます');
      return;
    }
    if (!this.arkshTerminal) return;
    if (this.arkshTerminal.isOpen()) {
      this.arkshTerminal.close();
      sound.playSwitch(false);
    } else {
      const savedTag = this._getSavedDiskTag();
      const hwState = savedTag ? { tag: savedTag } : null;
      if (!this._labArkshMounted) {
        this.arkshTerminal.mount(hwState);
        this._labArkshMounted = true;
      } else {
        this.arkshTerminal.setFiles(hwState);
      }
      this.arkshTerminal.open();
      sound.playSwitch(true);
    }
    this._syncLabBar();
  }

  _runArkshRealBinary() {
    if (!this._getLabUnlocks().arksh) return;
    this.arkshTerminal?.close();
    const preset = ARKOS_LAB_PRESETS.find((p) => p.id === 'arksh_live');
    if (!preset) return;
    const lab = this._ensureLabState();
    lab.activeMode = 'arkos';
    lab.arkosPreset = 'arksh_live';
    this._labArkosPresetId = 'arksh_live';
    this.stage = buildSandboxStageConfig('arkos', { arkosPreset: 'arksh_live' });
    this.ark8OsIde.loadPreset({ ...(preset.slots || {}) }, this.stage);
    persistSaveData(this.save);
    this._syncLabBar();
    const res = this.ark8OsIde.runFree?.();
    if (res && res.ok) {
      sound.playClockPulse();
      this.showToast('arksh_live を ARK8_OS_HW 実機で実行しました');
    } else {
      this.showToast('arksh_live を実機エディタに読み込みました');
    }
  }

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
        .register('./sw.js?v=61', { updateViaCache: 'none' })
        .then((reg) => reg.update().catch(() => {}))
        .catch(() => {});
    }
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.__SG_APP__ = new SiliconGenesisApp();
});
