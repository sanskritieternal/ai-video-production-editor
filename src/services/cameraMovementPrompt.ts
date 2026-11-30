// The camera-movement line of a shot's motion prompt (APP-183, APP-184).
// The Filming page writes the chosen movement preset into the motion prompt as one line, "Camera movement: <prompt>.".
// Choosing another preset must replace that line, not add a second one, and the writer of the motion text must know the preset.
// Pure text, so it can be tested in plain Node. The line is only recognised when it is exactly one a preset would have written,
// so words the user typed themselves are never removed.
import { CAMERA_MOVEMENT_PRESETS } from '../data/shotPresetIds.ts';
import { loadCustomMovements, mergedMovementPresets } from './customMovements.ts';

type MovementPresetLike = { id: string; label: string; prompt?: string };

const normalize = (text: string) => text.trim().replace(/\s+/g, ' ').replace(/\.$/, '').toLowerCase();

/** The line a preset adds to a motion prompt. With a second movement (APP-190) it reads "Camera movement: A, then B.". */
export const cameraMovementLine = (movementPrompt: string, secondPrompt?: string): string => {
  const second = (secondPrompt || '').trim();
  return second ? `Camera movement: ${movementPrompt.trim()}, then ${second}.` : `Camera movement: ${movementPrompt.trim()}.`;
};

const LINE_START = /^\s*camera movement:\s*/i;
const THEN = ', then ';

/** True when the line is "Camera movement: A, then B." with A and B both known movement prompts. Parsed at every ", then " so prompts that contain commas still work. */
const isKnownPairLine = (line: string, knownPrompts: Set<string>): boolean => {
  if (!LINE_START.test(line)) return false;
  const body = normalize(line.replace(LINE_START, ''));
  let at = body.indexOf(THEN);
  while (at >= 0) {
    if (knownPrompts.has(body.slice(0, at)) && knownPrompts.has(body.slice(at + THEN.length))) return true;
    at = body.indexOf(THEN, at + 1);
  }
  return false;
};

/** Removes the lines an earlier preset choice added. Everything else, including the user's own wording, stays. */
// Without a list, the built-in presets and the movements the user saved under "My movements" are both recognised (no saved movements, for example in tests, gives the built-in list only).
export const stripPresetMovementLines = (prompt: string, presets: ReadonlyArray<MovementPresetLike> = mergedMovementPresets(CAMERA_MOVEMENT_PRESETS, loadCustomMovements())): string => {
  const prompts = presets.map((preset) => (preset.prompt || '').trim()).filter(Boolean);
  const known = new Set(prompts.map((text) => normalize(`Camera movement: ${text}`)));
  const knownPrompts = new Set(prompts.map((text) => normalize(text)));
  if (known.size === 0) return prompt.trim();
  return prompt
    .split(/\r?\n/)
    .filter((line) => !known.has(normalize(line)) && !isKnownPairLine(line, knownPrompts))
    .join('\n')
    .trim();
};

/**
 * The motion prompt with the chosen movement and, optionally, the one that follows it (APP-190): earlier preset lines (single or "A, then B.") are replaced,
 * an empty first movement (No Movement) only removes them (a second movement without a first is ignored), and a movement line the text already says is not added twice.
 */
export const applyCameraMovementsToPrompt = (prompt: string, firstPrompt: string, secondPrompt = '', presets?: ReadonlyArray<MovementPresetLike>): string => {
  const base = stripPresetMovementLines(prompt, presets);
  const first = firstPrompt.trim();
  if (!first) return base;
  const second = secondPrompt.trim();
  const line = cameraMovementLine(first, second);
  if (base.toLowerCase().includes((second ? line.replace(/^Camera movement: /, '').replace(/\.$/, '') : first).toLowerCase())) return base;
  if (!base) return line;
  return `${base}
${line}`;
};

/** One movement (the older signature); the optional fourth parameter is the movement that follows. */
export const applyCameraMovementToPrompt = (prompt: string, movementPrompt: string, presets?: ReadonlyArray<MovementPresetLike>, secondMovementPrompt = ''): string =>
  applyCameraMovementsToPrompt(prompt, movementPrompt, secondMovementPrompt, presets);

/** One sentence for the writer of the motion text, so what it writes agrees with the chosen preset. Empty when the shot has no movement preset. */
export const movementHintForWriter = (preset: MovementPresetLike | undefined, second?: MovementPresetLike): string => {
  const movement = preset?.prompt?.trim();
  if (!movement) return '';
  const next = second?.prompt?.trim();
  if (next) return `Camera movement already chosen for this shot: "${movement}", then "${next}". Write the motion so that it agrees with it, and do not add a different camera move.`;
  return `Camera movement already chosen for this shot: "${movement}". Write the motion so that it agrees with it, and do not add a different camera move.`;
};
