// Applies a cinematic preset or genre starter to one shot (APP-188). Pure, so it can be tested in plain Node.
import { CAMERA_MOVEMENT_PRESETS } from '../data/shotPresetIds.ts';
import type { CinematicPreset } from '../data/cinematicPresets.ts';
import { applyCameraMovementToPrompt } from './cameraMovementPrompt.ts';

export type CinematicShotFields = {
  shotTypePresetId?: string;
  cameraMovementPreset?: string;
  lensPresetId?: string;
  motionPrompt?: string;
};

/**
 * The fields a preset changes on a shot: shot type, movement, the lens when the preset has one, and the motion prompt,
 * whose earlier preset movement line is replaced (or removed for "none"). Nothing else is returned, so nothing else changes.
 */
export const applyCinematicPreset = (shot: CinematicShotFields, preset: CinematicPreset): Required<Pick<CinematicShotFields, 'shotTypePresetId' | 'cameraMovementPreset' | 'motionPrompt'>> & Pick<CinematicShotFields, 'lensPresetId'> => {
  const movement = CAMERA_MOVEMENT_PRESETS.find((item) => item.id === preset.cameraMovementPreset);
  return {
    shotTypePresetId: preset.shotTypePresetId,
    cameraMovementPreset: preset.cameraMovementPreset,
    ...(preset.lensPresetId ? { lensPresetId: preset.lensPresetId } : {}),
    motionPrompt: applyCameraMovementToPrompt(shot.motionPrompt || '', movement?.prompt || ''),
  };
};
