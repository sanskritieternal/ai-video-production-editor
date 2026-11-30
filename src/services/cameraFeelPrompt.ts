// The camera-feel lines of a shot's motion prompt (APP-187, APP-190): "Focus: ...", "Camera stability: ...", "Camera pace: ...".
// Same design as the movement line (cameraMovementPrompt.ts): a line is replaced or removed only when it is exactly one the app wrote,
// so words the user typed themselves are never removed. Pure text, testable in plain Node.
import { CAMERA_FEEL_LABELS, CAMERA_FEEL_OPTIONS, getCameraFeelOption, type CameraFeelKind } from '../data/cameraFeel.ts';

const KINDS: CameraFeelKind[] = ['focus', 'stability', 'pace'];

const normalize = (text: string) => text.trim().replace(/\s+/g, ' ').replace(/\.$/, '').toLowerCase();

/** The line an option adds to a motion prompt, for example "Camera pace: the camera moves slowly.". */
export const cameraFeelLine = (kind: CameraFeelKind, phrase: string): string => `${CAMERA_FEEL_LABELS[kind]}: ${phrase.trim()}.`;

/** Removes the lines an earlier choice of this control added. Everything else, including the user's own wording, stays. */
export const stripCameraFeelLines = (prompt: string, kind: CameraFeelKind): string => {
  const known = new Set(CAMERA_FEEL_OPTIONS[kind].filter((option) => option.prompt).map((option) => normalize(cameraFeelLine(kind, option.prompt))));
  return prompt
    .split(/\r?\n/)
    .filter((line) => !known.has(normalize(line)))
    .join('\n')
    .trim();
};

/** The motion prompt with this control's choice: the earlier line is replaced, Auto only removes it, a phrase the text already says is not added twice. */
export const applyCameraFeelLine = (prompt: string, kind: CameraFeelKind, optionId: string | undefined): string => {
  const base = stripCameraFeelLines(prompt, kind);
  const phrase = getCameraFeelOption(kind, optionId)?.prompt.trim();
  if (!phrase) return base;
  if (base.toLowerCase().includes(phrase.toLowerCase())) return base;
  return base ? `${base}\n${cameraFeelLine(kind, phrase)}` : cameraFeelLine(kind, phrase);
};

export type CameraFeelFields = { focusStyle?: string; cameraStability?: string; cameraPace?: string };

const FIELD_OF: Record<CameraFeelKind, keyof CameraFeelFields> = { focus: 'focusStyle', stability: 'cameraStability', pace: 'cameraPace' };

export const cameraFeelField = (kind: CameraFeelKind): keyof CameraFeelFields => FIELD_OF[kind];

/** Applies all three lines for a shot, after the movement line: used when the clip is made, so older projects and typed text agree with the chosen fields. */
export const applyCameraFeelToPrompt = (prompt: string, fields: CameraFeelFields): string =>
  KINDS.reduce((text, kind) => applyCameraFeelLine(text, kind, fields[FIELD_OF[kind]]), prompt);

/** Lines to add at clip-generation time (empty for Auto). */
export const cameraFeelLinesForShot = (fields: CameraFeelFields): string[] =>
  KINDS.flatMap((kind) => {
    const phrase = getCameraFeelOption(kind, fields[FIELD_OF[kind]])?.prompt.trim();
    return phrase ? [cameraFeelLine(kind, phrase)] : [];
  });
