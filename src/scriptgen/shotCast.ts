// Step 4, who is in one shot and whose voice says its line (APP-248). The script gives every scene its characters and props and every line
// its speaker; the shot card can change that for ONE shot (Pip alone in the close-up, the narrator's line spoken by a character). What is
// chosen is kept in the shot's draft as `cast` and `voice` and written into the shot's own `characters`, `products` and `voiceCharacterName`
// lines, so nothing new is needed in the files. Plain functions only; they run under node's test runner.

import type { Bible } from './types.ts';

/** The value of `cast` that means nobody is in frame. */
export const CAST_NOBODY = 'none';
export const NARRATOR_CODE = 'CH-NARRATOR';

/** The codes a shot's `cast` holds: null follows the scene, an empty list means nobody, otherwise the codes in the order written. */
export const readCast = (cast: string | undefined | null): string[] | null => {
  const written = String(cast ?? '').trim();
  if (!written) return null;
  if (written.toLowerCase() === CAST_NOBODY) return [];
  return [...new Set(written.split(/[,;]+/).map((code) => code.trim()).filter(Boolean))];
};

/** Who is in frame: the shot's own choice when it has one, else the scene's characters and props. */
export const castOf = (sceneCodes: string[], cast: string | undefined | null): string[] => readCast(cast) ?? sceneCodes;

/** The text kept in `cast` for a choice of codes: empty when it is the scene's own set (so the shot follows the script again), `none` for nobody. */
export const writeCast = (sceneCodes: string[], codes: string[]): string => {
  const unique = [...new Set(codes)];
  if (unique.length === sceneCodes.length && unique.every((code) => sceneCodes.includes(code))) return '';
  return unique.length ? unique.join(', ') : CAST_NOBODY;
};

/** `cast` after one chip is switched on or off. */
export const toggleCast = (sceneCodes: string[], cast: string | undefined | null, code: string): string => {
  const now = castOf(sceneCodes, cast);
  return writeCast(sceneCodes, now.includes(code) ? now.filter((entry) => entry !== code) : [...now, code]);
};

export type CastChoice = { code: string; name: string; kind: 'character' | 'prop' };

/** Everyone the bible has: the characters (the narrator too) and the props and products, by name. */
export const castChoices = (bible: Pick<Bible, 'characters' | 'props'>): CastChoice[] => [
  ...bible.characters.map((c) => ({ code: c.id, name: c.fields.name || c.id, kind: 'character' as const })),
  ...bible.props.map((p) => ({ code: p.id, name: p.name || p.id, kind: 'prop' as const })),
];

/** The characters whose voice can say a line: every character of the bible, the narrator included. */
export const voiceChoices = (bible: Pick<Bible, 'characters'>): CastChoice[] => bible.characters.map((c) => ({ code: c.id, name: c.fields.name || c.id, kind: 'character' }));

/** The `characters` line of a shot with the narrator added when the narrator speaks its line (GEN-010): the narrator is part of the cast of every shot they voice,
 * heard and never shown (the app keeps a voice-only character out of the picture prompt). Nothing changes for a shot another voice speaks, or one with no line. */
export const withNarratorCast = (characters: string[], voice: { id: string; type: string } | null | undefined, hasLine: boolean, bible: Pick<Bible, 'characters'>): string[] =>
  hasLine && voice?.type === 'narrator' && bible.characters.some((c) => c.id === NARRATOR_CODE) && !characters.includes(NARRATOR_CODE) ? [...characters, NARRATOR_CODE] : characters;

/** The voice written for a shot: the chosen character when the bible has one with that code; null when it follows the script's speaker. */
export const chosenVoice = (bible: Pick<Bible, 'characters'>, voice: string | undefined | null): { id: string; type: 'narrator' | 'character' } | null => {
  const code = String(voice ?? '').trim();
  if (!code || !bible.characters.some((c) => c.id === code)) return null;
  return { id: code, type: code === NARRATOR_CODE ? 'narrator' : 'character' };
};
