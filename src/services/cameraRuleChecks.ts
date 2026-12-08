/**
 * The camera rules (data/cameraRules.ts) as checks on shot data (audit B-009, B-028).
 *
 * Notes, never errors and never blocking. Each rule with `check: 'deterministic'` has one validator here, keyed by its rule id;
 * a note names the rule it is about. The same ids are used at review time (autoCutService, visualContinuity) for the same
 * rules, so a note before filming and a finding after it can be matched. Pure functions with no UI or network imports.
 *
 * Run it on the Director's shots before they are applied (project_director_write_scene, the in-app Apply), on a script
 * generator import (scriptgen/shots.ts), and in the Coverage review.
 */
import { CAMERA_RULE_DEFS, type CameraRuleId, type ContinuityRuleId } from '../data/cameraRules.ts';
import { CAMERA_MOVEMENT_PRESETS, LENS_PRESET_OPTIONS } from '../data/shotPresetIds.ts';
import type { ShotPrompt } from '../types';
import { cameraDirectionWarnings, labelOf, scenesInOrder, type CameraLintShot } from './cameraLint.ts';

export type CameraRuleShot = CameraLintShot & {
  lensPresetId?: string;
  /** Focal length in mm, as a number (a saved shot) or as text (a script generator draft). */
  focalLength?: number | string;
  cameraMovementPreset2?: string;
  prompt?: string;
  motionPrompt?: string;
};

export type RuleFinding = {
  /** The camera rule or continuity rule the note is about; absent for a note about a preset's limit. */
  ruleId?: CameraRuleId | ContinuityRuleId;
  /** Same as the rule id, or the lint code for a note that has no rule. */
  code: string;
  shot: string;
  text: string;
};

const preset = (id: string | undefined) => CAMERA_MOVEMENT_PRESETS.find((item) => item.id === id);
const isMove = (id: string | undefined): id is string => Boolean(id) && id !== 'none';
const lower = (text: string | undefined) => (text || '').toLowerCase();

const fromLint = (ruleId: 'axis-180' | 'no-opposite-move', shots: CameraRuleShot[]): RuleFinding[] =>
  cameraDirectionWarnings(shots).filter((warning) => warning.ruleId === ruleId).map((warning) => ({ ruleId, code: ruleId, shot: warning.shot, text: warning.text }));

/** Movement presets whose own prompt words occur in a motion text. The writer of the motion text copies those words from a preset. */
const presetsNamedIn = (text: string) => {
  const found = new Set<string>();
  const hay = lower(text);
  for (const item of CAMERA_MOVEMENT_PRESETS) {
    const words = lower(item.prompt).trim();
    if (item.id !== 'none' && words.length >= 8 && hay.includes(words)) found.add(item.id);
  }
  return found;
};

const OPPOSITE_OF: Record<string, string> = {
  'pan-left': 'pan-right', 'pan-right': 'pan-left', 'truck-left': 'truck-right', 'truck-right': 'truck-left', 'arc-left': 'arc-right', 'arc-right': 'arc-left',
  'pan-up': 'pan-down', 'pan-down': 'pan-up', 'tilt-up': 'tilt-down', 'tilt-down': 'tilt-up', 'jib-up': 'jib-down', 'jib-down': 'jib-up',
  'pedestal-up': 'pedestal-down', 'pedestal-down': 'pedestal-up', 'crane-up': 'crane-down', 'crane-down': 'crane-up',
  'orbit-clockwise': 'orbit-counter-clockwise', 'orbit-counter-clockwise': 'orbit-clockwise', 'dolly-in': 'dolly-out', 'dolly-out': 'dolly-in',
  'zoom-in': 'zoom-out', 'zoom-out': 'zoom-in',
};

const REVEALS = new Set(['pan-reveal', 'tilt-reveal', 'orbit-reveal', 'pull-back-reveal']);

/** The focal length a lens preset id names (35mm -> 35, macro-100 -> 100); null for Auto or an id with no number. */
const focalOfLensPreset = (id: string | undefined): number | null => {
  const known = LENS_PRESET_OPTIONS.find((option) => option.id === id);
  if (!known || known.id === 'auto') return null;
  const match = /(\d{1,3})/.exec(known.id);
  return match ? Number(match[1]) : null;
};

const CUT_WORDS = /\b(cut(?:s|ting)? (?:to|back to|away to)|smash cut|match cut|jump cut to|then cut|quick cuts?|rapid cuts?|montage of|split screen)\b/i;

type Validator = (shots: CameraRuleShot[]) => RuleFinding[];

/** One validator per deterministic rule, keyed by the rule id. */
export const CAMERA_RULE_VALIDATORS: Partial<Record<CameraRuleId, Validator>> = {
  'axis-180': (shots) => fromLint('axis-180', shots),
  'no-opposite-move': (shots) => fromLint('no-opposite-move', shots),
  'screen-direction': (shots) => {
    const findings: RuleFinding[] = [];
    for (const scene of scenesInOrder(shots)) {
      scene.forEach(({ shot, index }, position) => {
        const before = scene[position - 1];
        if (!before) return;
        const sameSubject = (shot.characters ?? []).some((name) => (before.shot.characters ?? []).includes(name));
        const looks = [before.shot.eyelinePresetId, shot.eyelinePresetId];
        if (sameSubject && looks.every((look) => look === 'off_left' || look === 'off_right') && looks[0] !== looks[1]) {
          const label = labelOf(shot, index);
          findings.push({ ruleId: 'screen-direction', code: 'screen-direction', shot: label, text: `${label}: the same character looks ${looks[0] === 'off_left' ? 'left' : 'right'} in ${labelOf(before.shot, before.index)} and ${looks[1] === 'off_left' ? 'left' : 'right'} here. Screen direction should continue across a cut; keep the look on one side, or make the turn the point of the shot.` });
        }
      });
    }
    return findings;
  },
  'max-two-movements': (shots) => shots.flatMap((shot, index) => {
    const moves = new Set<string>([shot.cameraMovementPreset, shot.cameraMovementPreset2].filter(isMove));
    for (const id of presetsNamedIn(`${shot.motionPrompt || ''}`)) moves.add(id);
    if (moves.size <= 2) return [];
    const label = labelOf(shot, index);
    const names = [...moves].map((id) => preset(id)?.label || id).join(', ');
    return [{ ruleId: 'max-two-movements', code: 'max-two-movements', shot: label, text: `${label}: ${moves.size} camera movements in one shot (${names}). A short clip holds one, at most two.` } as RuleFinding];
  }),
  'one-lens': (shots) => shots.flatMap((shot, index) => {
    const lengths = new Set<number>();
    const fromPreset = focalOfLensPreset(shot.lensPresetId);
    if (fromPreset) lengths.add(fromPreset);
    const given = Number(shot.focalLength);
    if (Number.isFinite(given) && given > 0) lengths.add(given);
    const text = `${shot.prompt || ''} ${shot.motionPrompt || ''}`;
    for (const match of text.matchAll(/\b(\d{1,3})\s?mm\s+(?:\w+\s+)?(?:lens|prime|anamorphic|telephoto|wide[- ]angle)\b|\blens(?: of)?\s+(\d{1,3})\s?mm\b/gi)) lengths.add(Number(match[1] || match[2]));
    if (lengths.size <= 1) return [];
    const label = labelOf(shot, index);
    return [{ ruleId: 'one-lens', code: 'one-lens', shot: label, text: `${label}: the shot names more than one focal length (${[...lengths].sort((a, b) => a - b).map((mm) => `${mm}mm`).join(', ')}). Name one lens per shot.` } as RuleFinding];
  }),
  'reveal-settles': (shots) => shots.flatMap((shot, index) => {
    if (!REVEALS.has(shot.cameraMovementPreset || '') || !isMove(shot.cameraMovementPreset2)) return [];
    const label = labelOf(shot, index);
    const reveal = preset(shot.cameraMovementPreset)?.label || shot.cameraMovementPreset;
    return [{ ruleId: 'reveal-settles', code: 'reveal-settles', shot: label, text: `${label}: ${reveal} is followed by ${preset(shot.cameraMovementPreset2)?.label || shot.cameraMovementPreset2} in the same shot, so the frame does not settle on the revealed subject. Put the reveal last, or drop the second movement.` } as RuleFinding];
  }),
  'match-preset': (shots) => shots.flatMap((shot, index) => {
    const chosen = shot.cameraMovementPreset;
    if (!chosen) return [];
    const label = labelOf(shot, index);
    const text = `${shot.motionPrompt || ''}`;
    const named = presetsNamedIn(text);
    if (chosen === 'none') {
      if (named.size === 0) return [];
      return [{ ruleId: 'match-preset', code: 'match-preset', shot: label, text: `${label}: the movement is "No Movement" but the motion text asks for ${[...named].map((id) => preset(id)?.label || id).join(', ')}.` } as RuleFinding];
    }
    const allowed = new Set([chosen, shot.cameraMovementPreset2].filter(isMove));
    const opposite = OPPOSITE_OF[chosen];
    if (opposite && !allowed.has(opposite) && named.has(opposite)) {
      return [{ ruleId: 'match-preset', code: 'match-preset', shot: label, text: `${label}: the movement preset is ${preset(chosen)?.label || chosen}, but the motion text asks for ${preset(opposite)?.label || opposite}.` } as RuleFinding];
    }
    return [];
  }),
  'no-cut-inside': (shots) => shots.flatMap((shot, index) => {
    const found = CUT_WORDS.exec(`${shot.prompt || ''}\n${shot.motionPrompt || ''}`);
    if (!found) return [];
    const label = labelOf(shot, index);
    return [{ ruleId: 'no-cut-inside', code: 'no-cut-inside', shot: label, text: `${label}: the text asks for a cut inside one shot ("${found[0]}"). A clip has no cuts; make it a second shot.` } as RuleFinding];
  }),
};

/** All findings of the deterministic rules plus the notes of the lint that share a continuity rule id (jump cut, eyeline) or a preset limit (needs a wide frame). */
export const planFindings = (shots: CameraRuleShot[]): RuleFinding[] => {
  const findings: RuleFinding[] = [];
  for (const rule of CAMERA_RULE_DEFS) {
    if (rule.check !== 'deterministic') continue;
    findings.push(...(CAMERA_RULE_VALIDATORS[rule.id]?.(shots) ?? []));
  }
  for (const warning of cameraDirectionWarnings(shots)) {
    if (warning.ruleId === 'axis-180' || warning.ruleId === 'no-opposite-move') continue;
    findings.push({ ...(warning.ruleId ? { ruleId: warning.ruleId } : {}), code: warning.ruleId ?? warning.code, shot: warning.shot, text: warning.text });
  }
  return findings;
};

/** The fields the checks read, from a shot of a project (a storyboard shot or a Director shot already mapped to the shot fields). */
export const ruleShotOf = (shot: Partial<ShotPrompt>): CameraRuleShot => ({
  id: shot.shot, sceneNumber: shot.sceneNumber, sceneShotNumber: shot.sceneShotNumber, shotNumber: shot.shot,
  cameraMovementPreset: shot.cameraMovementPreset, cameraMovementPreset2: shot.cameraMovementPreset2, shotTypePresetId: shot.shotTypePresetId,
  screenSideId: shot.screenSideId, eyelinePresetId: shot.eyelinePresetId, characters: shot.characters, cameraAngle: shot.cameraAngle,
  lensPresetId: shot.lensPresetId, focalLength: shot.focalLengthMm, prompt: shot.prompt, motionPrompt: shot.motionPrompt,
});

/** A finding as one line for a warnings list: the rule id first, so it can be matched with a review finding of the same id. */
export const findingLine = (finding: RuleFinding): string => `[${finding.code}] ${finding.text}`;

/** The rule ids of the findings, once each; for a one-line summary. */
export const findingRuleIds = (findings: readonly RuleFinding[]): string[] => [...new Set(findings.map((finding) => finding.code))];
