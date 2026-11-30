/**
 * Camera direction warnings: plain-text notes for a shot list, never errors and never blocking.
 * Pure functions with no UI imports. NOT wired into the UI yet; a later step shows the text next
 * to the shot cards. Call `cameraDirectionWarnings(shots)` with the shots of a project or of a
 * scene (it groups them by `sceneNumber` itself, in screen order).
 *
 * What it checks, per scene, on consecutive shots:
 * - opposite-direction movements: pan left then pan right, truck left then right, arc left then
 *   right, and the up/down pairs of pan, tilt, jib, pedestal and crane. Dolly in then dolly out
 *   is normal editing and is not flagged. Orbit has no direction id, so an orbit followed by its
 *   reverse cannot be seen here.
 * - a movement whose preset caveat says it needs a wide or high frame (crane down, aerial
 *   descent) used on a close shot type.
 * Shots with no movement, "none" or an id that is not a preset are skipped without a warning.
 */
import { CAMERA_MOVEMENT_PRESETS } from '../data/shotPresetIds.ts';

export type CameraLintShot = {
  id?: string | number;
  sceneNumber?: number;
  sceneShotNumber?: number;
  shotNumber?: number;
  cameraMovementPreset?: string;
  shotTypePresetId?: string;
};

export type CameraWarning = {
  code: 'opposite-direction' | 'needs-wide-frame';
  /** The shot the note belongs to (the later one of a pair). */
  shot: string;
  text: string;
};

const OPPOSITES: Array<[string, string]> = [
  ['pan-left', 'pan-right'],
  ['truck-left', 'truck-right'],
  ['arc-left', 'arc-right'],
  ['pan-up', 'pan-down'],
  ['tilt-up', 'tilt-down'],
  ['jib-up', 'jib-down'],
  ['pedestal-up', 'pedestal-down'],
  ['crane-up', 'crane-down'],
];

const isOpposite = (a: string, b: string): boolean => OPPOSITES.some(([x, y]) => (a === x && b === y) || (a === y && b === x));

/** Shot types that frame the subject closely. */
const CLOSE_SHOT_TYPES = new Set(['closeup', 'extreme_closeup', 'medium_closeup', 'big_closeup', 'insert', 'reaction', 'dirty_single', 'b_roll']);

const presetOf = (id: string | undefined) => CAMERA_MOVEMENT_PRESETS.find((preset) => preset.id === id);

const labelOf = (shot: CameraLintShot, index: number): string => {
  if (shot.sceneNumber != null && shot.sceneShotNumber != null) return `Shot ${shot.sceneNumber}.${shot.sceneShotNumber}`;
  if (shot.shotNumber != null) return `Shot ${shot.shotNumber}`;
  return shot.id != null ? `Shot ${shot.id}` : `Shot at position ${index + 1}`;
};

export const cameraDirectionWarnings = (shots: CameraLintShot[]): CameraWarning[] => {
  const warnings: CameraWarning[] = [];
  const scenes = new Map<string, Array<{ shot: CameraLintShot; index: number }>>();
  shots.forEach((shot, index) => {
    const key = String(shot.sceneNumber ?? '');
    const list = scenes.get(key) ?? [];
    list.push({ shot, index });
    scenes.set(key, list);
  });
  for (const list of scenes.values()) {
    const ordered = [...list].sort((a, b) =>
      (a.shot.sceneShotNumber ?? a.shot.shotNumber ?? a.index) - (b.shot.sceneShotNumber ?? b.shot.shotNumber ?? b.index) || a.index - b.index);
    ordered.forEach(({ shot, index }, position) => {
      const movement = presetOf(shot.cameraMovementPreset);
      if (!movement || movement.id === 'none') return;
      const label = labelOf(shot, index);
      if (movement.caveat && /wide|high/i.test(movement.caveat) && shot.shotTypePresetId && CLOSE_SHOT_TYPES.has(shot.shotTypePresetId)) {
        warnings.push({ code: 'needs-wide-frame', shot: label, text: `${label}: ${movement.label} ${movement.caveat}, but this is a close shot (${shot.shotTypePresetId.replace(/_/g, ' ')}); in tests the camera barely moved from a close frame.` });
      }
      const before = ordered[position - 1];
      const beforeMovement = before ? presetOf(before.shot.cameraMovementPreset) : undefined;
      if (before && beforeMovement && isOpposite(beforeMovement.id, movement.id)) {
        warnings.push({ code: 'opposite-direction', shot: label, text: `${label}: ${movement.label} follows ${beforeMovement.label} in ${labelOf(before.shot, before.index)}; the opposite direction on the next shot can look like the camera switched sides. Keep one direction, or make the change deliberate.` });
      }
    });
  }
  return warnings;
};
