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
 * Does a shot's free text mention this reference? Used only as a fallback when a shot lists nothing for a slot.
 * A character is matched by its name or tags, never by the words of its description: "soft", "round" and "still"
 * describe half the pictures in a film, and a sparrow reference was attached to a shot of a clock because of them.
 */
export const matchesReferenceInText = (
  text: string,
  ref: Pick<ReferenceItem, 'type' | 'name' | 'tags' | 'description'>,
): boolean => {
  const textTokens = new Set(tokenize(text));
  if (textTokens.size === 0) return false;
  const nameTokens = tokenize(ref.name);
  const tagTokens = (ref.tags || []).flatMap((tag) => tokenize(tag));
  const descTokens = tokenize(ref.description || '');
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
  if (ref.type === 'character') return false;
  const descMatches = countMatches(descTokens);
  // Stricter: require 3 description matches (was 2)
  if (descTokens.length >= 4 && descMatches >= 3) {
    return true;
  }
  return false;
};
