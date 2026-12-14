/**
 * Camera direction warnings: plain-text notes for a shot list, never errors and never blocking.
 * Pure functions with no UI imports. The storyboard's Coverage review panel shows them (Release 3). Call `cameraDirectionWarnings(shots)` with the shots of a project or of a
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
import { coverageSizeOfId, isCloseSize } from '../data/shotTypeAxes.ts';

export type CameraLintShot = {
  id?: string | number;
  sceneNumber?: number;
  sceneShotNumber?: number;
  shotNumber?: number;
  cameraMovementPreset?: string;
  shotTypePresetId?: string;
  /** Which side of the frame the subject is on ('left', 'center', 'right') and where it looks (data/eyelineData). */
  screenSideId?: string;
  eyelinePresetId?: string;
  characters?: string[];
  /** The words about the angle ("wide, eye level"). */
  cameraAngle?: string;
  /** The picture prompt; read only to see whether it names a different size than the shot type (audit B-027). */
  prompt?: string;
};

export type CameraWarning = {
  code: 'opposite-direction' | 'needs-wide-frame' | 'screen-side-flip' | 'same-eyeline-direction' | 'jump-cut' | 'size-mismatch';
  /** The shot the note belongs to (the later one of a pair). */
  shot: string;
  text: string;
  /** The camera rule or continuity rule this note belongs to (data/cameraRules.ts); the needs-wide-frame note is about a preset's limit, not a rule. */
  ruleId?: 'axis-180' | 'screen-direction' | 'no-opposite-move' | 'jump-cut' | 'eyeline';
};

export const RULE_OF_WARNING_CODE: Partial<Record<CameraWarning['code'], NonNullable<CameraWarning['ruleId']>>> = {
  'opposite-direction': 'no-opposite-move', 'screen-side-flip': 'axis-180', 'same-eyeline-direction': 'eyeline', 'jump-cut': 'jump-cut',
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
  ['orbit-clockwise', 'orbit-counter-clockwise'],
];

const isOpposite = (a: string, b: string): boolean => OPPOSITES.some(([x, y]) => (a === x && b === y) || (a === y && b === x));

const CLOSE_SIZE_WORDS = /\b(?:extreme close[- ]?up|big close[- ]?up|close[- ]?up|macro shot|tight shot)\b/i;
const WIDE_SIZE_WORDS = /\b(?:extreme wide shot|extreme long shot|wide shot|wide[- ]angle shot|long shot|establishing shot|full[- ]body shot|full shot)\b/i;

/**
 * A plain-text note when the shot type and the prompt name opposite sizes: a wide shot type with a prompt that asks for a
 * close-up, or a close shot type with a prompt that asks for a wide shot (audit B-027, the part that needs no picture).
 * Only when the prompt names one side and not the other, so "a close-up of the key on a wide table" is left alone.
 * Nothing is said for a shot type that fixes no size (low angle, tracking) or a prompt that names no size.
 */
export const sizeVsPromptNote = (shot: Pick<CameraLintShot, 'shotTypePresetId' | 'prompt'>, label: string): string | null => {
  const size = coverageSizeOfId(shot.shotTypePresetId);
  const prompt = shot.prompt || '';
  if (!prompt) return null;
  const asksClose = CLOSE_SIZE_WORDS.test(prompt);
  const asksWide = WIDE_SIZE_WORDS.test(prompt);
  if (asksClose === asksWide) return null;
  const type = (shot.shotTypePresetId || '').replace(/_/g, ' ');
  if (size === 'wide' && asksClose) return `${label}: the shot type is ${type} (a wide frame) but the prompt asks for a close shot. The picture will follow the prompt; change one of the two.`;
  if ((size === 'close' || size === 'insert') && asksWide) return `${label}: the shot type is ${type} (a close frame) but the prompt asks for a wide shot. The picture will follow the prompt; change one of the two.`;
  return null;
};

const presetOf = (id: string | undefined) => CAMERA_MOVEMENT_PRESETS.find((preset) => preset.id === id);

export const labelOf = (shot: CameraLintShot, index: number): string => {
  if (shot.sceneNumber != null && shot.sceneShotNumber != null) return `Shot ${shot.sceneNumber}.${shot.sceneShotNumber}`;
  if (shot.shotNumber != null) return `Shot ${shot.shotNumber}`;
  return shot.id != null ? `Shot ${shot.id}` : `Shot at position ${index + 1}`;
};

/** The shots grouped by scene, each scene in screen order. Shots without a scene number share one group. */
export const scenesInOrder = <T extends CameraLintShot>(shots: T[]): Array<Array<{ shot: T; index: number }>> => {
  const scenes = new Map<string, Array<{ shot: T; index: number }>>();
  shots.forEach((shot, index) => {
    const key = String(shot.sceneNumber ?? '');
    const list = scenes.get(key) ?? [];
    list.push({ shot, index });
    scenes.set(key, list);
  });
  return [...scenes.values()].map((list) => [...list].sort((a, b) =>
    (a.shot.sceneShotNumber ?? a.shot.shotNumber ?? a.index) - (b.shot.sceneShotNumber ?? b.shot.shotNumber ?? b.index) || a.index - b.index));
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
      // Screen direction and eyelines between neighbouring shots of one scene (the base of the 180-degree rule).
      const previous = ordered[position - 1];
      if (previous) {
        const sharedSubject = (shot.characters ?? []).some((name) => (previous.shot.characters ?? []).includes(name));
        // The same subject in the same size and angle twice in a row: a jump cut (data/productionLibraries.ts, cut 'jump_cut').
        if (sharedSubject && shot.shotTypePresetId && shot.shotTypePresetId === previous.shot.shotTypePresetId
          && (shot.cameraAngle ?? '') === (previous.shot.cameraAngle ?? '') && (shot.screenSideId ?? '') === (previous.shot.screenSideId ?? '')
          && shot.cameraMovementPreset === previous.shot.cameraMovementPreset) {
          warnings.push({ code: 'jump-cut', shot: labelOf(shot, index), text: `${labelOf(shot, index)}: the same character in the same size, angle and position as ${labelOf(previous.shot, previous.index)}. Cut together it reads as a jump cut; change the size or the angle, or keep it only if the jump is the point.` });
        }
        const sides = [previous.shot.screenSideId, shot.screenSideId];
        if (sharedSubject && sides.every((side) => side === 'left' || side === 'right') && sides[0] !== sides[1]) {
          warnings.push({ code: 'screen-side-flip', shot: labelOf(shot, index), text: `${labelOf(shot, index)}: the same character is on the ${sides[0]} of the frame in ${labelOf(previous.shot, previous.index)} and on the ${sides[1]} here. Without a reason (the camera crossed the line, the character moved) this reads as a jump across the 180-degree line.` });
        }
        const looks = [previous.shot.eyelinePresetId, shot.eyelinePresetId];
        const differentPeople = (previous.shot.characters ?? []).length > 0 && (shot.characters ?? []).length > 0 && !(shot.characters ?? []).some((name) => (previous.shot.characters ?? []).includes(name));
        if (differentPeople && looks.every((look) => look === 'off_left' || look === 'off_right') && looks[0] === looks[1]) {
          warnings.push({ code: 'same-eyeline-direction', shot: labelOf(shot, index), text: `${labelOf(shot, index)}: two different people in a row both look ${looks[0] === 'off_left' ? 'to the left' : 'to the right'}. In a conversation they look toward each other, so one eyeline should face the other way.` });
        }
      }
      const sizeNote = sizeVsPromptNote(shot, labelOf(shot, index));
      if (sizeNote) warnings.push({ code: 'size-mismatch', shot: labelOf(shot, index), text: sizeNote });
      const movement = presetOf(shot.cameraMovementPreset);
      if (!movement || movement.id === 'none') return;
      const label = labelOf(shot, index);
      if (movement.caveat && /wide|high/i.test(movement.caveat) && isCloseSize(shot.shotTypePresetId)) {
        warnings.push({ code: 'needs-wide-frame', shot: label, text: `${label}: ${movement.label} ${movement.caveat}, but this is a close shot (${(shot.shotTypePresetId || '').replace(/_/g, ' ')}); in tests the camera barely moved from a close frame.` });
      }
      const before = ordered[position - 1];
      const beforeMovement = before ? presetOf(before.shot.cameraMovementPreset) : undefined;
      if (before && beforeMovement && isOpposite(beforeMovement.id, movement.id)) {
        warnings.push({ code: 'opposite-direction', shot: label, text: `${label}: ${movement.label} follows ${beforeMovement.label} in ${labelOf(before.shot, before.index)}; the opposite direction on the next shot can look like the camera switched sides. Keep one direction, or make the change deliberate.` });
      }
    });
  }
  return warnings.map((warning) => (RULE_OF_WARNING_CODE[warning.code] ? { ...warning, ruleId: RULE_OF_WARNING_CODE[warning.code] } : warning));
};

// ---- Two movements in one shot (APP-190) ----
// A small table of plain-text notes for "first movement, then second movement". Never an error and never blocking; there are no scores.
// Ids that are not built-in presets (My movements) only get the "same movement twice" note, since nothing is known about them.

const FAST_MOVES = new Set(['whip-pan', 'crash-zoom', 'snap-zoom', 'whip-zoom']);
const SLOW_REVEALS = new Set(['pan-reveal', 'tilt-reveal', 'orbit-reveal', 'pull-back-reveal']);
const ZOOMS = new Set(['zoom-in', 'zoom-out', 'crash-zoom', 'snap-zoom', 'whip-zoom']);
const DOLLIES = new Set(['dolly-in', 'dolly-out']);
const SPEED_EFFECTS = new Set(['slow-motion', 'speed-ramp', 'time-lapse', 'hyperlapse', 'bullet-time']);
/** Reversals inside one shot: the table above plus dolly and zoom, which are normal editing between two shots but a back-and-forth inside one. */
const SAME_SHOT_REVERSALS: Array<[string, string]> = [...OPPOSITES, ['dolly-in', 'dolly-out'], ['zoom-in', 'zoom-out']];

/** Notes for a shot that moves `firstId`, then `secondId`. Empty when the pair looks sensible or the second one is not set. */
export const movementPairWarnings = (firstId: string | undefined, secondId: string | undefined): string[] => {
  const a = (firstId || '').trim();
  const b = (secondId || '').trim();
  if (!a || !b) return [];
  const first = presetOf(a);
  const second = presetOf(b);
  const nameA = first?.label || a;
  const nameB = second?.label || b;
  const notes: string[] = [];
  if (a === b) notes.push(`${nameA} twice in a row asks for the same move again; choose a different second movement or remove it.`);
  if (a === 'none' || b === 'none') {
    notes.push('"No Movement" with another movement contradicts itself; pick one of the two.');
    return notes;
  }
  if (!first || !second) return notes;
  if (SAME_SHOT_REVERSALS.some(([x, y]) => (a === x && b === y) || (a === y && b === x))) notes.push(`${nameA} then ${nameB} is a back-and-forth: the camera returns to where it started. Keep it only if that is the intent.`);
  if (FAST_MOVES.has(a) && SLOW_REVEALS.has(b)) notes.push(`${nameA} is a fast move and ${nameB} is a slow reveal; the pace changes sharply inside one short clip, and the slow part may not register.`);
  if (a !== b && ZOOMS.has(a) && ZOOMS.has(b) && !SAME_SHOT_REVERSALS.some(([x, y]) => (a === x && b === y) || (a === y && b === x))) notes.push(`Two zooms (${nameA}, ${nameB}) in one shot usually blend into a single zoom.`);
  if ((ZOOMS.has(a) && DOLLIES.has(b)) || (DOLLIES.has(a) && ZOOMS.has(b))) notes.push(`A zoom together with a dolly (${nameA}, ${nameB}) can read as the dolly-zoom effect, a special effect where the background seems to stretch. Fine if you want it.`);
  if (a !== b && SPEED_EFFECTS.has(a) && SPEED_EFFECTS.has(b)) notes.push(`${nameA} and ${nameB} both change the speed of time; models rarely show two of them in one clip.`);
  for (const preset of [first, second]) {
    if (preset.note && preset.id !== 'none') notes.push(`${preset.label} may not work: ${preset.note}`);
  }
  return notes;
};
