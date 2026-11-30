// The camera-movement line of a shot's motion prompt (APP-183, APP-184).
// The Filming page writes the chosen movement preset into the motion prompt as one line, "Camera movement: <prompt>.".
// Choosing another preset must replace that line, not add a second one, and the writer of the motion text must know the preset.
// Pure text, so it can be tested in plain Node. The line is only recognised when it is exactly one a preset would have written,
// so words the user typed themselves are never removed.
import { CAMERA_MOVEMENT_PRESETS } from '../data/shotPresetIds.ts';
import { loadCustomMovements, mergedMovementPresets } from './customMovements.ts';

type MovementPresetLike = { id: string; label: string; prompt?: string };

const normalize = (text: string) => text.trim().replace(/\s+/g, ' ').replace(/\.$/, '').toLowerCase();

/** The line a preset adds to a motion prompt. */
export const cameraMovementLine = (movementPrompt: string): string => `Camera movement: ${movementPrompt.trim()}.`;

/** Removes the lines an earlier preset choice added. Everything else, including the user's own wording, stays. */
// Without a list, the built-in presets and the movements the user saved under "My movements" are both recognised (no saved movements, for example in tests, gives the built-in list only).
export const stripPresetMovementLines = (prompt: string, presets: ReadonlyArray<MovementPresetLike> = mergedMovementPresets(CAMERA_MOVEMENT_PRESETS, loadCustomMovements())): string => {
  const known = new Set(presets.map((preset) => (preset.prompt || '').trim()).filter(Boolean).map((text) => normalize(`Camera movement: ${text}`)));
  if (known.size === 0) return prompt.trim();
  return prompt
    .split(/\r?\n/)
    .filter((line) => !known.has(normalize(line)))
    .join('\n')
    .trim();
};

/**
 * The motion prompt with the chosen movement: earlier preset lines are replaced, an empty movement (No Movement) only removes them,
 * and a movement the text already says is not added twice.
 */
export const applyCameraMovementToPrompt = (prompt: string, movementPrompt: string, presets?: ReadonlyArray<MovementPresetLike>): string => {
  const base = stripPresetMovementLines(prompt, presets);
  const movement = movementPrompt.trim();
  if (!movement) return base;
  if (base.toLowerCase().includes(movement.toLowerCase())) return base;
  if (!base) return cameraMovementLine(movement);
  return `${base}\n${cameraMovementLine(movement)}`;
};

/** One sentence for the writer of the motion text, so what it writes agrees with the chosen preset. Empty when the shot has no movement preset. */
export const movementHintForWriter = (preset: MovementPresetLike | undefined): string => {
  const movement = preset?.prompt?.trim();
  if (!movement) return '';
  return `Camera movement already chosen for this shot: "${movement}". Write the motion so that it agrees with it, and do not add a different camera move.`;
};
