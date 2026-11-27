import type { ReferenceItem } from '../types.ts';

/** Lower-case words and numbers only, single spaces. */
export const normalizeSearchText = (value?: string): string =>
  value?.toLowerCase().replace(/[^a-z0-9]+/g, ' ').replace(/\s+/g, ' ').trim() || '';

const STOP_TOKENS = new Set([
  'the', 'and', 'with', 'from', 'shot', 'scene', 'camera', 'light', 'lighting', 'wide',
  'close', 'medium', 'angle', 'back', 'front', 'side', 'left', 'right', 'day', 'night',
  'sun', 'sunset', 'sunrise', 'interior', 'exterior', 'room', 'street', 'city', 'man',
  'woman', 'person', 'people', 'crowd', 'style', 'mood', 'tone', 'color', 'palette',
  'background', 'foreground', 'wide', 'closeup', 'close-up', 'over', 'under', 'low', 'high',
]);

/** Words of four letters or more that are not on the stop list. */
export const tokenize = (value?: string): string[] =>
  normalizeSearchText(value)
    .split(' ')
    .filter((token) => token.length >= 4 && !STOP_TOKENS.has(token));

/**
 * Words that describe the look or the mood of a picture, not what is in it. They sit in the style line of almost
 * every prompt and description ("polished 3D family animation look, soft light"), so sharing them says nothing.
 */
const LOOK_WORDS = new Set([
  'polished', 'family', 'animation', 'animated', 'look', 'cinematic', 'photoreal', 'realistic', 'style', 'styled',
  'render', 'rendered', 'warm', 'soft', 'cold', 'dark', 'bright', 'light', 'shallow', 'depth', 'field', 'detailed',
  'quality', 'resolution', 'texture', 'film', 'grain', 'color', 'colour', 'palette', 'golden', 'natural', 'tiny',
  'small', 'large', 'huge', 'round', 'still', 'quiet', 'calm', 'empty', 'wide', 'close', 'shot', 'very', 'with',
  // Tags written by the app's prompt helper repeat the style line and the time of day.
  'prop', 'design', 'morning', 'evening', 'dawn', 'sunrise', 'sunset', 'moody', 'lighting',
]);

/**
 * Does a shot's free text mention this reference? Used only as a fallback when a shot lists nothing for a slot.
 * A character, prop or product is matched by its name or tags, never by the words of its description: "soft",
 * "round" and "family" describe half the pictures in a film, and a sparrow reference was attached to a shot of a
 * clock (and a handbell to the same shot) because of them. A place may still match by its description, without
 * the words that only describe the look. A voice-only character never matches: they are not on screen.
 */
export const matchesReferenceInText = (
  text: string,
  ref: Pick<ReferenceItem, 'type' | 'name' | 'tags' | 'description' | 'voiceOnly'>,
): boolean => {
  // A voice-only character (a narrator) is heard, never shown. A line such as "AUDIO: Narrator speaks the line" names
  // them, and matching that put the narrator "in frame" for the continuity review, which then marked the shot down.
  if (ref.type === 'character' && ref.voiceOnly) return false;
  const textTokens = new Set(tokenize(text));
  if (textTokens.size === 0) return false;
  const nameTokens = tokenize(ref.name);
  const tagTokens = (ref.tags || []).flatMap((tag) => tokenize(tag)).filter((token) => !LOOK_WORDS.has(token));
  const descTokens = tokenize(ref.description || '').filter((token) => !LOOK_WORDS.has(token));
  const countMatches = (tokens: string[]) => tokens.filter((token) => textTokens.has(token)).length;
  const nameMatches = countMatches(nameTokens);
  // Stricter matching: require 80% of name tokens to match (was 60%)
  if (nameTokens.length >= 2 && nameMatches >= Math.max(2, Math.ceil(nameTokens.length * 0.8))) {
    return true;
  }
  // Stricter: single-token names must be at least 6 chars (was 5)
  if (nameTokens.length === 1 && nameTokens[0].length >= 6 && nameMatches >= 1) {
    return true;
  }
  const tagMatches = countMatches(tagTokens);
  // Stricter: require 3 tag matches (was 2)
  if (tagTokens.length >= 3 && tagMatches >= 3) {
    return true;
  }
  if (ref.type !== 'environment') return false;
  const descMatches = countMatches(descTokens);
  // Stricter: require 3 description matches (was 2)
  if (descTokens.length >= 4 && descMatches >= 3) {
    return true;
  }
  return false;
};

/**
 * Context saved on a shot is either added by hand (no `matchedBy`) or worked out by the app (`matchedBy`).
 * The app's own entries are worked out again each time, so a wrong match saved before a fix does not stay for ever.
 */
export const handAddedContext = <T extends { matchedBy?: string }>(list: readonly T[] | undefined): T[] =>
  (list || []).filter((entry) => !entry.matchedBy);

/**
 * The context a shot is made with: what was added by hand, then what the app works out now. Entries the app saved
 * earlier (a wrong match from before a fix) are not carried over.
 */
export const mergeShotContext = <T extends { id?: string; matchedBy?: string }>(stored: readonly T[] | undefined, fresh: readonly T[]): T[] => {
  const merged = handAddedContext(stored);
  const seen = new Set(merged.map((entry) => entry.id));
  for (const entry of fresh) {
    if (entry.id !== undefined && seen.has(entry.id)) continue;
    merged.push(entry);
    seen.add(entry.id);
  }
  return merged;
};
