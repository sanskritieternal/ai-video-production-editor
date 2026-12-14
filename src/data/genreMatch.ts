// One keyword matcher for genre text (audit B-031). The genre starters and the camera-feel suggestions each had their own
// substring test, so "Surrealism" counted as "realism" (drama) and "interaction" as "action". A keyword now has to start a
// word of the text; it may run on ("futur" still finds "futuristic", "horror" finds "horrors"). Pure functions.

const patterns = new Map<string, RegExp>();

const patternFor = (word: string): RegExp => {
  let pattern = patterns.get(word);
  if (!pattern) {
    const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    pattern = new RegExp(`(^|[^\\p{L}\\p{N}])${escaped}`, 'u');
    patterns.set(word, pattern);
  }
  return pattern;
};

/** True when the keyword starts a word of the text (case ignored). */
export const genreHasWord = (text: string | null | undefined, word: string): boolean => {
  const needle = word.toLowerCase().trim();
  return Boolean(needle) && patternFor(needle).test((text || '').toLowerCase());
};

/** The pieces of a genre text, split at commas, semicolons and slashes, trimmed, lower case, empty ones dropped. */
export const genrePieces = (text: string | null | undefined): string[] =>
  (text || '').toLowerCase().split(/[,;/]+/).map((piece) => piece.trim()).filter(Boolean);

/** Every family, in the given order, that has a keyword in the text. */
export const matchGenre = <T extends { keywords: readonly string[] }>(text: string | null | undefined, families: readonly T[]): T[] =>
  families.filter((family) => family.keywords.some((word) => genreHasWord(text, word)));
