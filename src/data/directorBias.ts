// Director style as structured biases (audit B-016). A director persona or a Creative DNA director mode used to change
// only the words of the image style; the shot plan was the same. Here each one is a shot-size mix, the camera moves it
// prefers and avoids, a lens habit and a pace, and `directorBiasRule` turns that into one rule for the Director prompt.
// The numbers are a lean, not a quota. Pure data and functions: nothing is sent anywhere, nothing is saved on a project.

import { coverageSizeOfId } from './shotTypeAxes.ts';

export type DirectorSizeMix = { wide: number; medium: number; close: number; insert: number };

export type DirectorBias = {
  /** A persona id or a Creative DNA director mode. */
  key: string;
  label: string;
  /** Percent of the shots at each size; adds up to 100. */
  sizeMix: DirectorSizeMix;
  /** Camera moves the style leans on (words of the Director's move list). */
  moves: string[];
  /** Camera moves it keeps away from. */
  avoid: string[];
  lens: string;
  pace: string;
};

const bias = (key: string, label: string, sizeMix: DirectorSizeMix, moves: string[], avoid: string[], lens: string, pace: string): DirectorBias =>
  ({ key, label, sizeMix, moves, avoid, lens, pace });

/** The built-in personas of the Director step (ids as in directorPersonaIds.ts). */
export const PERSONA_BIASES: Record<string, DirectorBias> = {
  'large-format-realist': bias('large-format-realist', 'Large-Format Realist', { wide: 35, medium: 40, close: 20, insert: 5 }, ['static', 'dolly in', 'tracking'], ['drone'], 'normal to wide lenses, deep focus, grounded scale', 'tense and unhurried, precise blocking'),
  'kinetic-dialogue': bias('kinetic-dialogue', 'Kinetic Dialogue', { wide: 10, medium: 30, close: 55, insert: 5 }, ['handheld', 'tracking', 'dolly in'], ['crane', 'drone'], 'low-angle wides and tight close-ups', 'punchy, long takes that end on a close-up'),
  'symmetric-pastel': bias('symmetric-pastel', 'Symmetric Pastel', { wide: 40, medium: 45, close: 10, insert: 5 }, ['static', 'pan', 'tilt'], ['handheld', 'drone'], 'wide, flat, centred lenses', 'deadpan and square, few moves'),
  'classic-suspense': bias('classic-suspense', 'Classic Suspense', { wide: 20, medium: 30, close: 35, insert: 15 }, ['dolly in', 'static'], ['handheld', 'drone'], 'long lenses for watching from a distance, wide lenses for dread', 'restrained, slow push-ins'),
  'warm-adventure': bias('warm-adventure', 'Warm Adventure', { wide: 30, medium: 35, close: 30, insert: 5 }, ['tracking', 'dolly in', 'crane'], [], 'natural lenses with warm backlight', 'flowing, gentle moves, reaction shots'),
  lucas: bias('lucas', 'George Lucas', { wide: 45, medium: 35, close: 15, insert: 5 }, ['tracking', 'crane', 'pan'], ['handheld'], 'wide lenses, heroic low angles', 'epic and steady, wide establishing shots'),
};

/** The Creative DNA director modes (src/types.ts CreativeDNADirectorMode). */
export const MODE_BIASES: Record<string, DirectorBias> = {
  intimate: bias('intimate', 'Intimate', { wide: 10, medium: 35, close: 50, insert: 5 }, ['dolly in', 'static'], ['crane', 'drone'], 'long lenses, shallow focus', 'slow, few cuts'),
  prestige: bias('prestige', 'Prestige', { wide: 25, medium: 40, close: 25, insert: 10 }, ['dolly in', 'tracking', 'static'], ['drone'], 'normal lenses, controlled depth', 'measured, polished coverage'),
  kinetic: bias('kinetic', 'Kinetic', { wide: 15, medium: 30, close: 45, insert: 10 }, ['handheld', 'tracking'], ['static'], 'wide lenses close to the action', 'fast, propulsive cuts'),
  dreamlike: bias('dreamlike', 'Dreamlike', { wide: 35, medium: 30, close: 25, insert: 10 }, ['crane', 'dolly out', 'tilt'], ['handheld'], 'soft, wide, floating lenses', 'slow and drifting'),
  documentary: bias('documentary', 'Documentary', { wide: 25, medium: 45, close: 20, insert: 10 }, ['handheld', 'pan', 'static'], ['crane'], 'natural lenses, available light', 'observational, long takes'),
  comic: bias('comic', 'Comic', { wide: 35, medium: 45, close: 15, insert: 5 }, ['static', 'pan'], ['drone'], 'wide, flat lenses so the whole gag reads', 'clean frames, quick timing'),
  product_hero: bias('product_hero', 'Product Hero', { wide: 10, medium: 25, close: 35, insert: 30 }, ['dolly in', 'tracking', 'static'], ['handheld'], 'macro and normal lenses, controlled light', 'polished, rhythmic, many inserts'),
};

/**
 * The bias for a project: its own persona first, otherwise its Creative DNA director mode. `null` when the project set
 * neither (persona "none", custom or unknown, and no Creative DNA saved), so a project that never chose a style plans as before.
 */
export const directorBiasFor = (input: { personaId?: string | null; dnaMode?: string | null }): DirectorBias | null => {
  const persona = String(input.personaId || '').trim();
  if (persona && PERSONA_BIASES[persona]) return PERSONA_BIASES[persona];
  const mode = String(input.dnaMode || '').trim();
  return (mode && MODE_BIASES[mode]) || null;
};

const SIZE_WORDS: Array<[keyof DirectorSizeMix, string]> = [['wide', 'wide'], ['medium', 'medium'], ['close', 'close-up'], ['insert', 'insert']];

/** One rule for the Director prompt that states the bias in plain words. */
export const directorBiasRule = (b: DirectorBias): string => {
  const mix = SIZE_WORDS.map(([size, word]) => `about ${b.sizeMix[size]}% ${word}`).join(', ');
  const avoid = b.avoid.length ? ` Keep away from: ${b.avoid.join(', ')}.` : '';
  return `Director style "${b.label}": across the shots, lean to ${mix} (a lean, not a quota; coverage and story come first). Prefer these camera moves: ${b.moves.join(', ')}.${avoid} Lens habit: ${b.lens}. Pace: ${b.pace}.`;
};

/** The share of each size among shots, in percent. Over-the-shoulder shots count as medium; a shot type that fixes no size is left out. */
export const sizeMixOfShots = (shots: ReadonlyArray<{ shotTypePresetId?: string | null }>): DirectorSizeMix => {
  const count: DirectorSizeMix = { wide: 0, medium: 0, close: 0, insert: 0 };
  let total = 0;
  for (const shot of shots) {
    const size = coverageSizeOfId(shot.shotTypePresetId);
    const key = size === 'ots' ? 'medium' : size === 'other' ? null : size;
    if (!key) continue;
    count[key] += 1;
    total += 1;
  }
  if (!total) return count;
  return { wide: Math.round((count.wide / total) * 100), medium: Math.round((count.medium / total) * 100), close: Math.round((count.close / total) * 100), insert: Math.round((count.insert / total) * 100) };
};
