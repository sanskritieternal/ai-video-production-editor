// A niche's rules, checked against the work (audit C-009). The niche files say things like "No `orbit`, `handheld` or `camera-shake` on a deity" and
// "Mandatory on every health topic: \"This is not medical advice...\""; until now they were only sent to the model. This reads those two kinds of rule
// out of the niche's own lines and checks them on the shot list and the script. Notes only (warnings, never errors): the rules are written as prose, so
// a reading of them can miss or over-reach, and the person decides. A niche written by the user is read the same way. Pure functions (node's test runner).

import { CAMERA_MOVEMENT_PRESETS } from '../data/shotPresetIds.ts';
import type { Niche } from './types.ts';

type NicheLike = Pick<Niche, 'name' | 'sections'>;

const MOVES = new Set(CAMERA_MOVEMENT_PRESETS.map((preset) => preset.id).filter((id) => id !== 'none'));
const NEGATION = /\b(?:no|never|not|avoid|without)\b/i;
const DEITY = /\b(?:deity|deities|idol|idols)\b/i;

export type MoveBan = {
  /** Movement preset ids the sentence rules out. */
  moves: string[];
  /** The sentence is about a deity, so it holds only for a shot with a deity (a DV- code) in frame. */
  deityOnly: boolean;
  /** The niche's own sentence, for the note. */
  rule: string;
};

const sentencesOf = (lines: string[]): string[] =>
  lines.flatMap((line) => line.split(/(?<=[.;])\s+(?=[A-Z`"“])/)).map((sentence) => sentence.trim()).filter(Boolean);

/** Camera moves a niche forbids: a sentence of the niche's must, never or script-and-shots lines that has a negation and names movement ids in backticks. */
export const forbiddenMoves = (niche: NicheLike | null | undefined): MoveBan[] => {
  if (!niche) return [];
  const sections = niche.sections;
  const bans: MoveBan[] = [];
  for (const sentence of sentencesOf([...(sections.must ?? []), ...(sections.never ?? []), ...(sections.scriptAndShots ?? [])])) {
    if (!NEGATION.test(sentence)) continue;
    const moves = [...new Set([...sentence.matchAll(/`([a-z0-9-]+)`/g)].map((match) => match[1]).filter((id) => MOVES.has(id)))];
    if (moves.length) bans.push({ moves, deityOnly: DEITY.test(sentence), rule: sentence.replace(/\s*###.*$/, '').replace(/\s+/g, ' ') });
  }
  return bans;
};

export type ShotMoves = {
  /** The shot's own label (S01-02). */
  label: string;
  /** Its movement ids (first and second). */
  moves: string[];
  /** A deity (a DV- code) is in frame. */
  deity: boolean;
};

/** One note per shot and rule: the shot moves the camera the way the niche forbids. */
export const nicheMoveFindings = (niche: NicheLike | null | undefined, shots: ShotMoves[]): string[] => {
  const bans = forbiddenMoves(niche);
  if (!niche || !bans.length) return [];
  const notes: string[] = [];
  for (const shot of shots) {
    const used = shot.moves.filter((id) => id && id !== 'none');
    const seen = new Set<string>();
    for (const ban of bans) {
      if (ban.deityOnly && !shot.deity) continue;
      const hit = used.filter((id) => ban.moves.includes(id) && !seen.has(id));
      if (!hit.length) continue;
      for (const id of hit) seen.add(id);
      notes.push(`${shot.label}: the ${niche.name} niche rules out ${hit.map((id) => `"${id}"`).join(' and ')} here${ban.deityOnly ? ' (a deity is in frame)' : ''}: "${ban.rule}"`);
    }
  }
  return notes;
};

export type Disclaimer = { text: string; rule: string };

const QUOTED = /["“]([^"”]{12,})["”]/g;

/** The disclaimers a niche requires: a disclaimers line that starts with Required or Mandatory and quotes the wording. A line that starts with "Only when" or names a condition of its own is left out. */
export const requiredDisclaimers = (niche: NicheLike | null | undefined): Disclaimer[] => {
  if (!niche) return [];
  const out: Disclaimer[] = [];
  for (const line of niche.sections.disclaimers ?? []) {
    if (!/^\s*(?:required|mandatory)\b/i.test(line)) continue;
    const quotes = [...line.matchAll(QUOTED)].map((match) => match[1].trim());
    if (!quotes.length) continue;
    out.push({ text: quotes.sort((a, b) => b.length - a.length)[0], rule: line.replace(/\s+/g, ' ').trim() });
  }
  return out;
};

const tokensOf = (text: string): string[] => (text.normalize('NFC').toLowerCase().match(/[\p{L}\p{M}]+/gu) ?? []).filter((word) => [...word].length >= 4);

/** Share of the disclaimer's words (four letters or more) that the narration uses. */
export const disclaimerShare = (disclaimer: string, narration: string): number => {
  const wanted = [...new Set(tokensOf(disclaimer))];
  if (!wanted.length) return 1;
  const have = new Set(tokensOf(narration));
  return wanted.filter((word) => have.has(word)).length / wanted.length;
};

/** Notes for each required disclaimer that the narration does not carry (fewer than 70 in 100 of its words are used). Narration that is empty gives none. */
export const missingDisclaimerNotes = (niche: NicheLike | null | undefined, narration: string): string[] => {
  if (!narration.trim()) return [];
  return requiredDisclaimers(niche)
    .filter((disclaimer) => disclaimerShare(disclaimer.text, narration) < 0.7)
    .map((disclaimer) => `The ${niche!.name} niche asks for a disclaimer and no line of the script carries it: "${disclaimer.text}" (the niche says: ${disclaimer.rule.length > 160 ? `${disclaimer.rule.slice(0, 157)}...` : disclaimer.rule}). Add it to a closing line, or ignore this if the film does not touch that topic.`);
};
