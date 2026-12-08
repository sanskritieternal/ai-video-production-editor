// One compiler for the camera words of a prompt (audit B-036).
// The Filming page of Project Hub writes the chosen movement into the motion text with applyCameraMovementsToPrompt (services/cameraMovementPrompt.ts).
// The standalone Video page and the Camera node of Node Space use this function, which calls the same movement writer and adds the shot type and the lens
// from the same phrase tables the libraries use (data/promptPhrases.ts), so a movement, lens or shot type means the same words wherever it is chosen.
// Pure functions; the storage is passed in, so tests need no browser, and every read and write is guarded.
import { LENS_PROMPTS, SHOT_TYPE_PROMPTS } from '../data/promptPhrases.ts';
import { CAMERA_MOVEMENT_PRESETS } from '../data/shotPresetIds.ts';
import { applyCameraMovementsToPrompt } from './cameraMovementPrompt.ts';
import { movementPairWarnings } from './cameraLint.ts';
import { loadCustomMovements, mergedMovementPresets, type StorageLike } from './customMovements.ts';

export type CameraChoice = {
  /** A movement preset id (data/shotPresetIds.ts CAMERA_MOVEMENT_PRESETS, or a "My movements" id); empty or 'none' = no movement. */
  movementId?: string;
  /** A second movement that follows the first; ignored without a first one. */
  movement2Id?: string;
  /** A lens preset id (data/shotPresetIds.ts LENS_PRESET_OPTIONS); empty or 'auto' = no lens words. */
  lensId?: string;
  /** A shot-type preset id (SHOT_TYPE_PRESET_OPTIONS); empty = no shot-type words. */
  shotTypeId?: string;
};

const present = (id: string | undefined): string => {
  const value = (id || '').trim();
  return value === 'none' || value === 'auto' ? '' : value;
};

export const isCameraChoiceEmpty = (choice: CameraChoice | null | undefined): boolean =>
  !choice || (!present(choice.movementId) && !present(choice.lensId) && !present(choice.shotTypeId));

/** The words of the shot type and the lens, as one sentence; empty when neither is chosen or the id is not known. */
export const cameraFramingWords = (choice: CameraChoice): string => {
  const parts = [SHOT_TYPE_PROMPTS[present(choice.shotTypeId)], LENS_PROMPTS[present(choice.lensId)]].map((text) => (text || '').trim()).filter(Boolean);
  return parts.length ? `${parts.join(', ')}.` : '';
};

export type CompileOptions = {
  /** The camera words alone are a result too (the Camera node with nothing upstream). Default: no base text, no result. */
  allowEmptyBase?: boolean;
};

/** The prompt with the camera words added: shot type and lens as one sentence, then the movement line the Filming page writes. */
export const compileCameraPrompt = (base: string, choice: CameraChoice | null | undefined, options: CompileOptions = {}): string => {
  const text = (base || '').trim();
  if (isCameraChoiceEmpty(choice) || (!text && !options.allowEmptyBase)) return text;
  const presets = mergedMovementPresets(CAMERA_MOVEMENT_PRESETS, loadCustomMovements());
  const promptOf = (id: string | undefined) => presets.find((preset) => preset.id === present(id))?.prompt || '';
  const framing = cameraFramingWords(choice!);
  const withFraming = [text, framing].filter(Boolean).join(' ');
  const first = promptOf(choice!.movementId);
  return applyCameraMovementsToPrompt(withFraming, first, first ? promptOf(choice!.movement2Id) : '', presets);
};

/** Plain-text notes on the choice: a second movement that does not fit the first, and presets a video model followed badly in tests. Never blocking. */
export const cameraChoiceNotes = (choice: CameraChoice | null | undefined): string[] => {
  if (!choice) return [];
  const first = present(choice.movementId);
  return first ? movementPairWarnings(first, present(choice.movement2Id) || undefined) : [];
};

// ---- remembered choice on the standalone Video page ----

export const STANDALONE_CAMERA_KEY = 'standalone_video_camera_choice';

const defaultStorage = (): StorageLike | null => {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
};

const FIELDS: Array<keyof CameraChoice> = ['movementId', 'movement2Id', 'lensId', 'shotTypeId'];

/** The remembered choice; empty when nothing was saved or the storage cannot be read. */
export const loadStandaloneCameraChoice = (storage: StorageLike | null = defaultStorage()): CameraChoice => {
  if (!storage) return {};
  try {
    const parsed = JSON.parse(storage.getItem(STANDALONE_CAMERA_KEY) || '{}');
    const out: CameraChoice = {};
    for (const field of FIELDS) if (typeof parsed?.[field] === 'string' && parsed[field]) out[field] = parsed[field];
    return out;
  } catch {
    return {};
  }
};

/** Returns false when the choice could not be saved (it still works for this session). */
export const saveStandaloneCameraChoice = (choice: CameraChoice, storage: StorageLike | null = defaultStorage()): boolean => {
  if (!storage) return false;
  try {
    storage.setItem(STANDALONE_CAMERA_KEY, JSON.stringify(choice));
    return true;
  } catch {
    return false;
  }
};
