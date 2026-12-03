/**
 * What the Bible step shows beside its Check card (APP-249): which sections of the bible are filled ("Completeness 7 of 8 done", each section
 * with an ok mark and what it still lacks), and the colour drift check (a colour the character locks fix that the description, the prompt or
 * the outfits then change). Pure functions of the bible; nothing here asks a model.
 */
import { BASICS_FIELDS, DNA_FIELDS, FILM_LOOK_FIELDS, LOOK_FIELDS } from './bibleFields.ts';
import type { Bible, BibleCharacter } from './types.ts';

export type BibleSectionKey = 'basics' | 'moodboard' | 'world' | 'look' | 'direction' | 'places' | 'characters' | 'props';
export type CompletenessSection = { key: BibleSectionKey; label: string; ok: boolean; missing: string[] };
export type Completeness = { sections: CompletenessSection[]; done: number; total: number };

const filled = (value: unknown): boolean => typeof value === 'string' && value.trim().length > 0;

const names = (items: string[], limit = 3): string => (items.length > limit ? `${items.slice(0, limit).join(', ')} and ${items.length - limit} more` : items.join(', '));

export const bibleCompleteness = (bible: Bible): Completeness => {
  const sections: CompletenessSection[] = [];
  const add = (key: BibleSectionKey, label: string, missing: string[]) => sections.push({ key, label, ok: missing.length === 0, missing });

  add('basics', 'Basics', BASICS_FIELDS.filter((def) => def.required && !filled(bible.basics?.[def.key])).map((def) => def.label));

  add('moodboard', 'Moodboard', Object.values(bible.moodboard ?? {}).some(filled) ? [] : ['at least one moodboard line']);

  const universe = ['universeName', 'genre', 'tone', 'era'].filter((key) => !filled(bible.universe?.[key]));
  add('world', 'World', universe.map((key) => ({ universeName: 'universe name', genre: 'genre', tone: 'tone', era: 'era' } as Record<string, string>)[key]));

  const filmLookKeys = FILM_LOOK_FIELDS.map((def) => def.key);
  const hasLook = [...LOOK_FIELDS.map((def) => def.key), ...filmLookKeys].some((key) => filled(bible.look?.[key])) || filled(bible.universe?.lookNotes) || filled(bible.basics?.selectedStyle);
  add('look', 'Look', hasLook ? [] : ['a style, a film look or look notes']);

  add('direction', 'Direction', DNA_FIELDS.filter((def) => def.required && !filled(bible.dna?.[def.key])).map((def) => def.label.toLowerCase()));

  const places = bible.places ?? [];
  const placeMissing: string[] = places.length ? [] : ['at least one place'];
  for (const place of places) {
    const lacking = (['name', 'description', 'prompt'] as const).filter((key) => !filled(place[key]));
    if (lacking.length) placeMissing.push(`${place.name || place.id}: ${lacking.join(', ')}`);
  }
  add('places', 'Places', placeMissing.length > 4 ? [...placeMissing.slice(0, 4), `${placeMissing.length - 4} more`] : placeMissing);

  const characters = bible.characters ?? [];
  const charMissing: string[] = [];
  if (!characters.length) charMissing.push('at least one character');
  for (const character of characters) {
    const lacking = ['name', 'description', 'prompt'].filter((key) => !filled(character.fields?.[key]));
    if (lacking.length) charMissing.push(`${character.fields?.name || character.id}: ${lacking.join(', ')}`);
  }
  add('characters', 'Characters', charMissing.length > 4 ? [...charMissing.slice(0, 4), `${charMissing.length - 4} more`] : charMissing);

  // A film without props is fine; the ones that exist must be complete.
  const propMissing: string[] = [];
  for (const prop of bible.props ?? []) {
    const lacking = (['name', 'description', 'prompt'] as const).filter((key) => !filled(prop[key]));
    if (lacking.length) propMissing.push(`${prop.name || prop.id}: ${lacking.join(', ')}`);
  }
  add('props', 'Props', propMissing.length > 4 ? [...propMissing.slice(0, 4), `${propMissing.length - 4} more`] : propMissing);

  return { sections, done: sections.filter((section) => section.ok).length, total: sections.length };
};

/** One line for a section that is not done, for a tooltip or a list. */
export const describeMissing = (section: CompletenessSection): string => (section.ok ? 'ok' : `lacks ${names(section.missing, 4)}`);

// ---- colour drift ---------------------------------------------------------------------------------------------------------------

const COLOURS = [
  'red', 'crimson', 'scarlet', 'maroon', 'orange', 'saffron', 'yellow', 'gold', 'golden', 'green', 'olive', 'teal', 'turquoise', 'blue', 'navy', 'indigo',
  'purple', 'violet', 'pink', 'magenta', 'brown', 'tan', 'beige', 'cream', 'white', 'ivory', 'grey', 'gray', 'silver', 'black',
];
const COLOUR_SET = new Set(COLOURS);
// Colour words that mean the same colour: "golden" and "gold", "gray" and "grey" are not a drift.
const CANON: Record<string, string> = { golden: 'gold', gray: 'grey', crimson: 'red', scarlet: 'red' };
const canon = (colour: string): string => CANON[colour] ?? colour;

const SKIP_NOUNS = new Set(['and', 'with', 'the', 'a', 'an', 'of', 'in', 'on', 'to', 'for', 'at', 'by', 'from', 'or', 'but', 'is', 'are', 'was']);

/** "red scarf", "a dark blue coat" → [{ colour: 'red', noun: 'scarf' }, { colour: 'blue', noun: 'coat' }]. The noun is the word after the colour (after one more colour or adjective-free). */
export const colourPairs = (text: string): Array<{ colour: string; noun: string }> => {
  const out: Array<{ colour: string; noun: string }> = [];
  const words = (text || '').toLowerCase().replace(/[^a-z\s-]/g, ' ').split(/[\s-]+/).filter(Boolean);
  for (let i = 0; i < words.length - 1; i += 1) {
    if (!COLOUR_SET.has(words[i])) continue;
    let j = i + 1;
    // "red and gold scarf": the next colour word is a second colour of the same noun; skip to the noun.
    while (j < words.length && (COLOUR_SET.has(words[j]) || words[j] === 'and') && j < i + 4) j += 1;
    const noun = words[j];
    if (!noun || SKIP_NOUNS.has(noun) || noun.length < 3) continue;
    out.push({ colour: canon(words[i]), noun: noun.replace(/s$/, '') });
  }
  return out;
};

const textOf = (character: BibleCharacter, keys: string[]): string => keys.map((key) => character.fields?.[key] ?? '').join('; ');

/**
 * A colour the locks fix ("red scarf") that another part of the same character changes ("blue scarf" in the description, the prompt, the design
 * notes or an outfit). Outfits may legitimately change a costume, so an outfit is only compared when it does not name itself as another outfit.
 */
export const colourDrift = (bible: Bible): string[] => {
  const issues: string[] = [];
  for (const character of bible.characters ?? []) {
    const locks = colourPairs(textOf(character, ['consistencyLocks', 'recognitionSignature']));
    if (!locks.length) continue;
    const places: Array<{ label: string; text: string }> = [
      { label: 'description', text: textOf(character, ['description']) },
      { label: 'reference prompt', text: textOf(character, ['prompt']) },
      { label: 'design notes', text: textOf(character, ['designNotes']) },
    ];
    const label = character.fields?.name || character.id;
    for (const lock of locks) {
      for (const place of places) {
        const others = colourPairs(place.text).filter((pair) => pair.noun === lock.noun);
        if (others.length && !others.some((pair) => pair.colour === lock.colour)) {
          issues.push(`${label}: the locks fix a ${lock.colour} ${lock.noun}, but the ${place.label} says ${others[0].colour} ${lock.noun}. Make them agree.`);
        }
      }
    }
  }
  return [...new Set(issues)];
};
