// Camera advice for one shot on the Filming page (APP-194): the emotion hint and the direction warnings.
// Pure text and ids, so it can be tested in plain Node. Never writes anything into the shot; the page only shows it.
import { emotionCameraFor } from '../data/emotionCamera.ts';
import { CAMERA_MOVEMENT_PRESETS, LENS_PRESET_OPTIONS, SHOT_TYPE_PRESET_OPTIONS } from '../data/shotPresetIds.ts';
import { cameraDirectionWarnings, type CameraLintShot } from './cameraLint.ts';

export type AdviceShot = {
  shot: number;
  sceneNumber?: number;
  sceneShotNumber?: number;
  description?: string;
  cameraMovementPreset?: string;
  shotTypePresetId?: string;
};

export type EmotionAdvice = {
  emotion: string;
  hint: string;
  movementId: string;
  movementLabel: string;
  shotTypeLabel: string;
  lensLabel?: string;
  /** False when the shot already has this movement, so the page does not offer to set it again. */
  movementIsNew: boolean;
};

export type CameraAdvice = { emotion?: EmotionAdvice; warnings: string[] };

const lintShot = (s: AdviceShot): CameraLintShot => ({ id: s.shot, sceneNumber: s.sceneNumber, sceneShotNumber: s.sceneShotNumber, cameraMovementPreset: s.cameraMovementPreset, shotTypePresetId: s.shotTypePresetId });

/** The label the lint uses for a shot, so a warning can be matched back to its shot card. */
const labelFor = (s: AdviceShot): string => (s.sceneNumber != null && s.sceneShotNumber != null ? `Shot ${s.sceneNumber}.${s.sceneShotNumber}` : `Shot ${s.shot}`);

/**
 * What to show under the camera controls of `shot`: the camera recipe for the feeling its description names (when it names one the table knows),
 * and the direction warnings the lint finds for it among the shots of its scene (the later shot of an opposite pair, or a close frame for a movement that needs a wide one).
 */
export const cameraAdviceForShot = (shot: AdviceShot, allShots: AdviceShot[]): CameraAdvice => {
  const result: CameraAdvice = { warnings: [] };
  const found = emotionCameraFor(shot.description);
  if (found) {
    const movement = CAMERA_MOVEMENT_PRESETS.find((preset) => preset.id === found.recipe.movement);
    const shotType = SHOT_TYPE_PRESET_OPTIONS.find((option) => option.id === found.recipe.shotType);
    if (movement && shotType) {
      result.emotion = {
        emotion: found.label,
        hint: found.hint,
        movementId: movement.id,
        movementLabel: movement.label,
        shotTypeLabel: shotType.label,
        lensLabel: found.recipe.lens ? LENS_PRESET_OPTIONS.find((option) => option.id === found.recipe.lens)?.label : undefined,
        movementIsNew: (shot.cameraMovementPreset || 'none') !== movement.id,
      };
    }
  }
  const mine = labelFor(shot);
  result.warnings = cameraDirectionWarnings(allShots.map(lintShot)).filter((warning) => warning.shot === mine).map((warning) => warning.text);
  return result;
};
