/**
 * SILICON GENESIS — Persistent Save Data (localStorage, v2 Physical Silicon)
 * Saves cleared stages, player-forged custom chips (with actual circuits!),
 * per-stage workbench drafts, unlocked CS codex entries, and preferences.
 */

import { STAGES, SUB_STAGES } from '../data/stages.js';

export const STORAGE_KEY = 'silicon_genesis_save_v2';

export function createDefaultSave() {
  return {
    version: 2,
    currentStageId: 'stage_00a',
    clearedStages: [],        // array of stage IDs
    customChips: {},          // chipId -> { id, name, shortName, titleJa, descJa, color, accent, inputs, outputs, circuit, nandCount, swCount, pullCount, depth, stageId, createdAt }
    drafts: {},               // stageId -> circuit
    physicsDrafts: {},        // stageId -> { slotId: partId }
    bestNandCounts: {},       // stageId -> number
    unlockedCodex: [],
    discoveredTerms: [],      // glossary term IDs actually encountered in dialogue so far
    seenPrologue: false,
    chapter2Unlocked: false,
    chapter3Unlocked: false,
    chapter4Unlocked: false,
    chapter5Unlocked: false,
    chapter6Unlocked: false,
    chapter7Unlocked: false,
    chapter8Unlocked: false,
    seenIntroStages: [],
    seenTheaterStages: [],    // stage IDs whose full-screen Story Theater has been shown at least once
    soundEnabled: true,
    soundVolume: 0.8,
    bgmEnabled: true,
    bgmVolume: 0.55,
    droneEnabled: false,
    sceneCollapsed: false,
    labSlots: [],             // array of { id, name, mode, meta, data, updatedAt }
    labState: {
      activeMode: 'circuit',
      pinProfileId: 'basic',
      customInputs: ['IN0', 'IN1', 'IN2', 'IN3', 'A', 'B', 'CLK'],
      customOutputs: ['OUT0', 'OUT1', 'OUT2', 'OUT3', 'Q'],
      arkshFs: null,
    },
  };
}

export function loadSaveData() {
  try {
    const raw = globalThis.localStorage?.getItem(STORAGE_KEY);
    if (!raw) return createDefaultSave();
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return createDefaultSave();
    if (parsed.version !== undefined && parsed.version < 2) {
      return createDefaultSave();
    }
    const defaults = createDefaultSave();
    const rawLabState = parsed.labState && typeof parsed.labState === 'object' && !Array.isArray(parsed.labState)
      ? parsed.labState
      : {};
    const mergedLabState = {
      ...defaults.labState,
      ...rawLabState,
      activeMode: typeof rawLabState.activeMode === 'string' ? rawLabState.activeMode : defaults.labState.activeMode,
      pinProfileId: typeof rawLabState.pinProfileId === 'string' ? rawLabState.pinProfileId : defaults.labState.pinProfileId,
      customInputs: Array.isArray(rawLabState.customInputs) && rawLabState.customInputs.length > 0
        ? rawLabState.customInputs.map((p) => String(p))
        : defaults.labState.customInputs,
      customOutputs: Array.isArray(rawLabState.customOutputs) && rawLabState.customOutputs.length > 0
        ? rawLabState.customOutputs.map((p) => String(p))
        : defaults.labState.customOutputs,
      arkshFs: rawLabState.arkshFs && typeof rawLabState.arkshFs === 'object' && !Array.isArray(rawLabState.arkshFs)
        ? rawLabState.arkshFs
        : null,
    };
    const merged = {
      ...defaults,
      ...parsed,
      version: 2,
      customChips: parsed.customChips && typeof parsed.customChips === 'object' ? parsed.customChips : {},
      drafts: parsed.drafts && typeof parsed.drafts === 'object' ? parsed.drafts : {},
      physicsDrafts: parsed.physicsDrafts && typeof parsed.physicsDrafts === 'object' ? parsed.physicsDrafts : {},
      bestNandCounts: parsed.bestNandCounts && typeof parsed.bestNandCounts === 'object' ? parsed.bestNandCounts : {},
      clearedStages: Array.isArray(parsed.clearedStages) ? parsed.clearedStages : [],
      unlockedCodex: Array.isArray(parsed.unlockedCodex) ? parsed.unlockedCodex : [],
      discoveredTerms: Array.isArray(parsed.discoveredTerms) ? parsed.discoveredTerms : [],
      seenIntroStages: Array.isArray(parsed.seenIntroStages) ? parsed.seenIntroStages : [],
      seenTheaterStages: Array.isArray(parsed.seenTheaterStages) ? parsed.seenTheaterStages : [],
      labSlots: Array.isArray(parsed.labSlots) ? parsed.labSlots : [],
      labState: mergedLabState,
    };
    // Ensure currentStageId always points to an unlocked stage
    if (!isStageUnlocked(merged, merged.currentStageId)) {
      const nextPlayable =
        STAGES.find((s) => isStageUnlocked(merged, s.id) && !merged.clearedStages.includes(s.id)) ||
        STAGES[0];
      merged.currentStageId = nextPlayable.id;
    }
    return merged;
  } catch {
    return createDefaultSave();
  }
}

export function persistSaveData(save) {
  try {
    globalThis.localStorage?.setItem(STORAGE_KEY, JSON.stringify({ ...save, version: 2 }));
    return true;
  } catch {
    return false;
  }
}

export function resetSaveData() {
  try {
    globalThis.localStorage?.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
  return createDefaultSave();
}

/**
 * Returns true once the player has cleared Chapter 1 (STAGE 17: ARK-4 CPU).
 */
export function isChapter1Cleared(save) {
  const cleared = Array.isArray(save?.clearedStages) ? save.clearedStages : [];
  return cleared.includes('stage_17');
}

/**
 * Chapter 2 unlocks upon clearing Chapter 1 (STAGE 17).
 * Also stays unlocked if the save already contains any cleared Chapter 2/3 stage.
 */
export function isChapter2Unlocked(save) {
  if (isChapter1Cleared(save)) return true;
  const cleared = Array.isArray(save?.clearedStages) ? save.clearedStages : [];
  return cleared.some((id) => (STAGES.find((s) => s.id === id)?.chapter || 1) >= 2);
}

/**
 * Returns true once the player has cleared Chapter 2 (STAGE 26 / id: stage_24).
 */
export function isChapter2Cleared(save) {
  const cleared = Array.isArray(save?.clearedStages) ? save.clearedStages : [];
  return cleared.includes('stage_24');
}

/**
 * Chapter 3 unlocks upon clearing Chapter 2 (STAGE 26) or if any Chapter 3 stage is cleared.
 */
export function isChapter3Unlocked(save) {
  if (isChapter2Cleared(save)) return true;
  const cleared = Array.isArray(save?.clearedStages) ? save.clearedStages : [];
  return cleared.some((id) => (STAGES.find((s) => s.id === id)?.chapter || 1) >= 3);
}

/**
 * Returns true once the player has cleared Chapter 3 (STAGE 42 / id: stage_42).
 */
export function isChapter3Cleared(save) {
  const cleared = Array.isArray(save?.clearedStages) ? save.clearedStages : [];
  return cleared.includes('stage_42');
}

/**
 * Chapter 4 unlocks upon clearing Chapter 3 (STAGE 42) or if any Chapter 4 stage is cleared.
 */
export function isChapter4Unlocked(save) {
  if (isChapter3Cleared(save)) return true;
  const cleared = Array.isArray(save?.clearedStages) ? save.clearedStages : [];
  return cleared.some((id) => (STAGES.find((s) => s.id === id)?.chapter || 1) >= 4);
}

/**
 * Returns true once the player has cleared Chapter 4 (STAGE 54 / id: stage_54).
 */
export function isChapter4Cleared(save) {
  const cleared = Array.isArray(save?.clearedStages) ? save.clearedStages : [];
  return cleared.includes('stage_54');
}

/**
 * Chapter 5 unlocks upon clearing Chapter 4 (STAGE 54) or if any Chapter 5 stage is cleared.
 */
export function isChapter5Unlocked(save) {
  if (isChapter4Cleared(save)) return true;
  const cleared = Array.isArray(save?.clearedStages) ? save.clearedStages : [];
  return cleared.some((id) => (STAGES.find((s) => s.id === id)?.chapter || 1) >= 5);
}

/**
 * Returns true once the player has cleared Chapter 5 (STAGE 62 / id: stage_62).
 */
export function isChapter5Cleared(save) {
  const cleared = Array.isArray(save?.clearedStages) ? save.clearedStages : [];
  return cleared.includes('stage_62');
}

/**
 * Chapter 6 (Final Chapter: UNIX Environment ARK-OS) unlocks strictly upon
 * clearing Chapter 5 (STAGE 62) or if any Chapter 6 stage is already cleared.
 * Stale `chapter6Unlocked` flags never bypass progression.
 */
export function isChapter6Unlocked(save) {
  if (isChapter5Cleared(save)) return true;
  const cleared = Array.isArray(save?.clearedStages) ? save.clearedStages : [];
  return cleared.some((id) => (STAGES.find((s) => s.id === id)?.chapter || 1) >= 6);
}

/**
 * Returns true once the player has cleared Chapter 6 Grand Finale (STAGE 68 / id: stage_68).
 */
export function isChapter6Cleared(save) {
  const cleared = Array.isArray(save?.clearedStages) ? save.clearedStages : [];
  return cleared.includes('stage_68');
}

/**
 * Chapter 7 (Language Liberation: Self-Hosting Assembler & Mini-C) unlocks upon
 * clearing Chapter 6 (STAGE 68) or if any Chapter 7 stage is already cleared.
 */
export function isChapter7Unlocked(save) {
  if (isChapter6Cleared(save)) return true;
  const cleared = Array.isArray(save?.clearedStages) ? save.clearedStages : [];
  return cleared.some((id) => (STAGES.find((s) => s.id === id)?.chapter || 1) >= 7);
}

/**
 * Returns true once the player has cleared Chapter 7 True Grand Finale (STAGE 74 / id: stage_74).
 */
export function isChapter7Cleared(save) {
  const cleared = Array.isArray(save?.clearedStages) ? save.clearedStages : [];
  return cleared.includes('stage_74');
}

/**
 * Chapter 8 (Mini-C Completion & UNIX Pipelines) unlocks upon
 * clearing Chapter 7 (STAGE 74) or if any Chapter 8 stage is already cleared.
 */
export function isChapter8Unlocked(save) {
  if (isChapter7Cleared(save)) return true;
  const cleared = Array.isArray(save?.clearedStages) ? save.clearedStages : [];
  return cleared.some((id) => (STAGES.find((s) => s.id === id)?.chapter || 1) >= 8);
}

/**
 * Returns true once the player has cleared Chapter 8 Finale (STAGE 80 / id: stage_80).
 */
export function isChapter8Cleared(save) {
  const cleared = Array.isArray(save?.clearedStages) ? save.clearedStages : [];
  return cleared.includes('stage_80');
}

/**
 * Returns the number of main campaign stages cleared (excluding optional sub-missions).
 */
export function countClearedMainStages(save) {
  const cleared = new Set(Array.isArray(save?.clearedStages) ? save.clearedStages : []);
  return STAGES.filter((s) => cleared.has(s.id)).length;
}

/**
 * Returns the number of optional sub-mission stages cleared.
 */
export function countClearedSubStages(save) {
  const cleared = new Set(Array.isArray(save?.clearedStages) ? save.clearedStages : []);
  return SUB_STAGES.filter((s) => cleared.has(s.id)).length;
}

/**
 * Determines whether a stage (main, optional sub-mission, or sandbox) is unlocked.
 * Stage 00-A is always unlocked; main stage N unlocks once main stage N-1 is cleared.
 * Optional sub-missions unlock once their `unlockAfterStageId` is cleared.
 */
export function isStageUnlocked(save, stageId) {
  const cleared = Array.isArray(save?.clearedStages) ? save.clearedStages : [];
  if (stageId === 'sandbox') return cleared.length > 0;
  const sub = SUB_STAGES.find((s) => s.id === stageId);
  if (sub) {
    if (cleared.includes(sub.id)) return true;
    return !sub.unlockAfterStageId || cleared.includes(sub.unlockAfterStageId);
  }
  const idx = STAGES.findIndex((s) => s.id === stageId);
  if (idx <= 0) return true;
  const prevStage = STAGES[idx - 1];
  return cleared.includes(prevStage.id) || cleared.includes(stageId);
}

function clonePlain(value, fallback) {
  if (value === undefined || value === null) return fallback;
  try {
    return JSON.parse(JSON.stringify(value));
  } catch {
    return fallback;
  }
}

/**
 * Inserts or updates a Free Lab experiment slot in `save.labSlots`.
 * Returns the normalized stored slot entry.
 */
export function upsertLabSlot(save, slot) {
  if (!save || typeof save !== 'object') return null;
  if (!Array.isArray(save.labSlots)) save.labSlots = [];
  if (!slot || typeof slot !== 'object') return null;

  const id = String(slot.id || `lab_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);
  const entry = {
    id,
    name: String(slot.name || '無題の実験').trim() || '無題の実験',
    mode: typeof slot.mode === 'string' ? slot.mode : 'circuit',
    meta: clonePlain(slot.meta, {}),
    data: clonePlain(slot.data, null),
    updatedAt: Number.isFinite(Number(slot.updatedAt)) ? Number(slot.updatedAt) : Date.now(),
  };

  const existingIdx = save.labSlots.findIndex((item) => item && item.id === id);
  if (existingIdx >= 0) {
    save.labSlots[existingIdx] = entry;
  } else {
    save.labSlots.push(entry);
  }
  return entry;
}

/**
 * Removes a Free Lab experiment slot from `save.labSlots` by ID.
 * Returns true if a slot was deleted.
 */
export function deleteLabSlot(save, slotId) {
  if (!save || !Array.isArray(save.labSlots)) return false;
  const before = save.labSlots.length;
  save.labSlots = save.labSlots.filter((item) => item && item.id !== slotId);
  return save.labSlots.length !== before;
}
