// Gujarati written in Devanagari letters, put into Gujarati ones (APP-139). Whisper small and turbo write Gujarati speech with the Hindi
// alphabet. Unicode lays the two scripts out alike (the same letter sits 0x180 higher in the Gujarati block), so the letters can be exchanged
// one for one. This changes only the script: a word that was heard wrong stays wrong.

const DEVANAGARI_START = 0x0900;
const DEVANAGARI_END = 0x097f;
const TO_GUJARATI = 0x0a80 - DEVANAGARI_START;

/** Letters Gujarati has no place of its own for, and what Gujarati writes instead. */
const STAND_INS: Record<string, string> = {
  'ऄ': 'अ', 'ऎ': 'ए', 'ऒ': 'ओ', 'ॆ': 'े', 'ॊ': 'ो', 'ऩ': 'न', 'ऱ': 'र', 'ऴ': 'ळ',
  'ॲ': 'ऍ',
};
/** The dandas are punctuation that Gujarati shares with Devanagari. */
const SHARED = new Set(['।', '॥']);

/** The Gujarati letter at the matching place, or null where Unicode has none. */
const gujaratiAt = (code: number): string | null => {
  const letter = String.fromCodePoint(code + TO_GUJARATI);
  return /\p{Script=Gujarati}/u.test(letter) ? letter : null;
};

/** The text with its Devanagari letters, signs and digits written in Gujarati script; everything else, and a sign with no Gujarati form, is kept. */
export const devanagariToGujarati = (text: string): string => {
  // The Devanagari letters with a dot below that are one character (U+0958 to U+095F) are taken apart into a letter and the dot, which Gujarati has.
  const apart = Array.from(String(text || ''), (letter) => { const code = letter.codePointAt(0)!; return code >= 0x0958 && code <= 0x095f ? letter.normalize('NFD') : letter; }).join('');
  return Array.from(apart, (character) => {
    const code = character.codePointAt(0)!;
    if (code < DEVANAGARI_START || code > DEVANAGARI_END || SHARED.has(character)) return character;
    const used = STAND_INS[character] ?? character;
    return gujaratiAt(used.codePointAt(0)!) ?? character;
  }).join('');
};
