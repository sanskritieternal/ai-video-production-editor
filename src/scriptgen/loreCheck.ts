// Lore in a script (C-036, APP-537): which terms the narration uses that the story bible's glossary does not define, and which glossary entry has an
// on-screen look (visualCue) that a shot mentioning the term can be offered. The warning and the hint only inform; nothing here writes a lore entry
// into a picture prompt, because the lore is not forwarded to frame prompts unless the person adds it. Plain functions (node's test runner runs them).

import { bibleOf } from './bible.ts';
import { researchOf } from './research.ts';
import type { Run } from './types.ts';

const DEVANAGARI = /[ऀ-ॿ]+(?:\s+[ऀ-ॿ]+)*/g;
/** A run of capitalised Latin words ("Salt Stair", "Agni"); the words may carry a diacritic (Śiva, Dharmaśāstra). */
const CAPITALISED = /(?<![\p{L}\p{M}'’-])\p{Lu}[\p{L}\p{M}'’-]{2,}(?:\s+\p{Lu}[\p{L}\p{M}'’-]{2,})*/gu;

/** Capitalised words that start no term: days, months, languages the narration may name, and a few words a sentence can start a clause with. */
const NOT_TERMS = new Set([
  'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday',
  'january', 'february', 'march', 'april', 'june', 'july', 'august', 'september', 'october', 'november', 'december',
  'english', 'hindi', 'sanskrit', 'tamil', 'urdu', 'bengali', 'the', 'this', 'that', 'these', 'those', 'and', 'but', 'when', 'then', 'there', 'here', 'what', 'why', 'how', 'who',
  'yes', 'let', 'our', 'his', 'her', 'its', 'one', 'now', 'today', 'tonight', 'every', 'each', 'some', 'many', 'most', 'for', 'with', 'from', 'into', 'not', 'you', 'your', 'they', 'their', 'she', 'he',
]);

const norm = (value: string): string => value.normalize('NFC').toLowerCase().replace(/\s+/g, ' ').trim();

const hasWord = (haystack: string, needle: string): boolean => {
  if (!needle) return false;
  if (/[ऀ-ॿ]/.test(needle)) return haystack.includes(needle);
  const escaped = needle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
  return new RegExp(`(?<![\\p{L}\\p{M}])${escaped}(?![\\p{L}\\p{M}])`, 'iu').test(haystack);
};

/** Terms the narration uses, in the order they first appear: Devanagari words and capitalised words that do not start a sentence. */
export const candidateTerms = (narration: string): string[] => {
  const out: string[] = [];
  const add = (term: string) => { const key = norm(term); if (key && !out.some((have) => norm(have) === key)) out.push(term.trim()); };
  for (const sentence of narration.normalize('NFC').split(/(?<=[.!?…।])\s+|\n+/)) {
    const text = sentence.trim();
    if (!text) continue;
    for (const match of text.matchAll(DEVANAGARI)) if (match[0].replace(/[^ऀ-ॿ]/g, '').length >= 2) add(match[0]);
    for (const match of text.matchAll(CAPITALISED)) {
      if (match.index === 0) {
        // The first word of a sentence is capitalised for the sentence, not for a name: keep only a phrase of two or more capitalised words.
        const words = match[0].split(/\s+/);
        if (words.length < 2) continue;
        add(words.slice(1).join(' '));
        continue;
      }
      const words = match[0].split(/\s+/).filter((word) => !NOT_TERMS.has(norm(word)));
      if (words.length) add(words.join(' '));
    }
  }
  return out;
};

/** The names the glossary does not need to repeat: people, places and props of the bible, the research's own names and terms, and the speakers. */
const knownNames = (run: Run): string[] => {
  const bible = bibleOf(run);
  const research = researchOf(run);
  const names = [
    ...bible.characters.map((character) => character.fields.name || ''),
    ...bible.places.map((place) => place.name || ''),
    ...bible.props.map((prop) => prop.name || ''),
    ...research.terms.map((term) => term.term),
    run.name,
  ];
  return names.map(norm).filter(Boolean);
};

export type LoreGap = { term: string; scenes: number[] };

/**
 * The terms of the narration that the bible's glossary does not define (Devanagari words and capitalised words or phrases), with the scenes that use
 * them. A name of a character, place or prop of the bible, a term of the research, and a word that only starts a sentence do not count.
 */
export const termsMissingFromGlossary = (run: Run): LoreGap[] => {
  const scenes = run.script?.scenes ?? [];
  const glossary = bibleOf(run).glossary.map((entry) => norm(entry.term)).filter(Boolean);
  const known = knownNames(run);
  const found = new Map<string, LoreGap>();
  scenes.forEach((scene, index) => {
    const narration = scene.lines.filter((line) => line.text.trim()).map((line) => line.text).join('\n');
    for (const term of candidateTerms(narration)) {
      const key = norm(term);
      const defined = glossary.some((entry) => entry === key || entry.includes(key) || key.includes(entry));
      const named = known.some((name) => name === key || name.split(' ').includes(key) || key.split(' ').every((part) => name.split(' ').includes(part)));
      if (defined || named) continue;
      const gap = found.get(key) ?? { term, scenes: [] };
      if (!gap.scenes.includes(index + 1)) gap.scenes.push(index + 1);
      found.set(key, gap);
    }
  });
  return [...found.values()];
};

/** How many terms the warning names before it says how many more. */
export const LORE_WARNING_LISTED = 12;

/** The one warning for the script step: the terms missing from the glossary, or null when there are none. */
export const loreGlossaryWarning = (run: Run): string | null => {
  const gaps = termsMissingFromGlossary(run);
  if (!gaps.length) return null;
  const listed = gaps.slice(0, LORE_WARNING_LISTED).map((gap) => `${gap.term} (scene ${gap.scenes.slice(0, 3).join(', ')}${gap.scenes.length > 3 ? '...' : ''})`).join('; ');
  const more = gaps.length > LORE_WARNING_LISTED ? `; and ${gaps.length - LORE_WARNING_LISTED} more` : '';
  return `The narration uses ${gaps.length} capitalised or Devanagari term${gaps.length === 1 ? '' : 's'} that the bible's glossary does not define: ${listed}${more}. Add the ones that matter to the glossary (step 3) so the lore stays the same, or ignore proper names that need no entry.`;
};

export type LoreHint = { term: string; visualCue: string };

/** The glossary entries with an on-screen look whose term the text mentions (the spoken words, the action or the prompt of one shot). */
export const loreHintsFor = (run: Run, ...texts: string[]): LoreHint[] => {
  const haystack = texts.filter(Boolean).join('\n').normalize('NFC');
  if (!haystack.trim()) return [];
  return bibleOf(run).glossary
    .filter((entry) => entry.term.trim() && entry.visualCue?.trim() && hasWord(haystack, entry.term.trim().normalize('NFC')))
    .map((entry) => ({ term: entry.term.trim(), visualCue: (entry.visualCue ?? '').trim() }));
};

/** The hint as one line to add to a shot's action when the person chooses to. */
export const loreHintLine = (hint: LoreHint): string => `${hint.term}: ${hint.visualCue.replace(/[.\s]+$/, '')}.`;
