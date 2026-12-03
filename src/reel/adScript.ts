import { getReelLanguage, type ReelScriptLine } from './reelTypes.ts';
import { targetWordCount } from './linePlanner.ts';
import { TRUTHFULNESS_RULE } from './scriptPrompt.ts';

/**
 * The product-ad script (plan 33, phase 2): problem, solution, how it works, call to action, written only from the facts the user kept
 * and the offer text the user typed. The prompt says so, and a second, plain check (unsupportedClaims) looks for numbers and loaded words
 * in the result that none of the allowed text contains, so an invented claim is shown to the user instead of voiced.
 */

export type AdScriptInput = {
  productName: string;
  audience?: string;
  /** The user's own offer text, the only place a price, discount or deadline may come from. */
  offer?: string;
  /** The facts the user kept (one plain line each). */
  facts: string[];
  language: string;
  lengthSec: number;
  cta?: string;
};

export const AD_TRUTHFULNESS_RULE =
  `${TRUTHFULNESS_RULE} For an ad this is strict: say only what the FACTS and the OFFER below say. A price, discount, deadline, number, comparison ("best", "fastest", "#1") or promise ("guaranteed", "free") may appear only if the facts or the offer contain it, in the same words.`;

export const buildAdScriptPrompt = (input: AdScriptInput): string => {
  const lang = getReelLanguage(input.language);
  const words = targetWordCount(input.lengthSec, input.language);
  const facts = input.facts.map((fact) => fact.trim()).filter(Boolean);
  return [
    `Write the spoken script of a ${input.lengthSec}-second vertical video ad in ${lang.name} for "${input.productName.trim()}".`,
    input.audience?.trim() ? `Who it is for: ${input.audience.trim()}` : 'Who it is for: not stated; do not guess.',
    `Length: about ${words} spoken words in total. Do not go over ${Math.round(words * 1.1)}.`,
    'Shape, in this order: the problem the viewer has (hook, one short line), the solution, how it works, then one call to action.',
    input.cta?.trim() ? `Call to action, use this meaning: ${input.cta.trim()}` : 'Call to action: one short, honest line (visit, try, learn more). Do not promise anything.',
    'Every line is at most 9 words and reads aloud easily. No emoji, no hashtags, no stage directions, no line numbers.',
    `Truthfulness: ${AD_TRUTHFULNESS_RULE}`,
    'FACTS (the only product information you may use):',
    ...(facts.length ? facts.map((fact) => `- ${fact}`) : ['- (none given: write only in general terms and ask the viewer to visit the website)']),
    `OFFER: ${input.offer?.trim() || '(none: do not mention any price, discount or deadline)'}`,
    'For each line also give up to 2 "keyWords": words copied exactly from that line that carry the meaning (they get highlighted).',
    'Reply with JSON only, no text around it: {"lines":[{"role":"hook"|"body"|"cta","text":"...","keyWords":["..."]}]}',
  ].join('\n');
};

export type UnsupportedClaim = { line: number; token: string; reason: 'number' | 'loaded-word' };

/** English words that make a claim. Checked in every language: a model writing Hindi still drops English words in ("best", "free"). */
const LOADED = ['best', 'fastest', 'cheapest', 'number one', '#1', 'guarantee', 'guaranteed', 'free', 'risk-free', 'proven', 'award-winning', 'instantly', 'never', 'always', 'only',
  // Added 2026-12-03 (APP-167): hype a model adds to fill a long ad. None appeared in 23 real replies; each is flagged only when the facts and offer do not contain it.
  'amazing', 'incredible', 'powerful', 'ultimate', 'revolutionary', 'unmatched', 'unbeatable', 'trusted', 'world-class', 'leading', 'perfect', 'effortless', 'seamless', 'blazing', 'stunning', 'greatest'];

/** Words that state an amount or a share without a digit ("ten thousand developers", "ninety percent"). Small numbers written as words ("one note") are not claims. */
const SCALE_WORDS = ['hundred', 'hundreds', 'thousand', 'thousands', 'million', 'millions', 'billion', 'billions', 'dozens', 'percent', 'per cent'];

/**
 * The same kind of words in the other reel languages: best, fastest, cheapest, free, guaranteed, millions. Matched as text inside the line (these scripts
 * and their word shapes do not split cleanly into words), after lower-casing. Only words that are plainly a claim: "always", "never" and "only" are
 * left out here, because in these languages they are very common in ordinary sentences.
 */
const LOADED_BY_LANGUAGE: Record<string, string[]> = {
  hi: ['सबसे अच्छा', 'सबसे अच्छी', 'सबसे तेज', 'सबसे सस्ता', 'सबसे बेहतर', 'सबसे बड़ा', 'सबसे लोकप्रिय', 'नंबर 1', 'नंबर एक', 'मुफ़्त', 'मुफ्त', 'गारंटी', 'बेहतरीन', 'लाखों', 'करोड़ों', 'हज़ारों', 'हजारों'],
  bn: ['সবচেয়ে ভালো', 'সবচেয়ে সেরা', 'সবচেয়ে দ্রুত', 'সবচেয়ে সস্তা', 'বিনামূল্যে', 'ফ্রি', 'গ্যারান্টি', 'লক্ষ লক্ষ', 'কোটি কোটি', 'হাজার হাজার'],
  ur: ['سب سے بہترین', 'سب سے اچھا', 'سب سے تیز', 'سب سے سستا', 'نمبر ون', 'مفت', 'گارنٹی', 'لاکھوں', 'کروڑوں', 'ہزاروں'],
  ar: ['الأفضل', 'الأسرع', 'الأرخص', 'مجاني', 'مجانًا', 'مجانا', 'ضمان', 'مضمون', 'ملايين', 'آلاف'],
  es: ['el mejor', 'la mejor', 'el más rápido', 'gratis', 'gratuito', 'garantizado', 'garantía', 'millones'],
  fr: ['le meilleur', 'la meilleure', 'le plus rapide', 'gratuit', 'garanti', 'millions'],
  de: ['der beste', 'die beste', 'das beste', 'am schnellsten', 'kostenlos', 'garantiert', 'millionen'],
  pt: ['o melhor', 'a melhor', 'o mais rápido', 'grátis', 'gratuito', 'garantido', 'milhões'],
  id: ['terbaik', 'tercepat', 'termurah', 'gratis', 'garansi', 'jutaan'],
  tr: ['en iyi', 'en hızlı', 'en ucuz', 'ücretsiz', 'garantili', 'milyonlarca'],
  ru: ['лучший', 'лучшая', 'лучшее', 'самый быстрый', 'бесплатно', 'бесплатный', 'гарантия', 'гарантируем', 'миллионы', 'миллионов'],
  it: ['il migliore', 'la migliore', 'il più veloce', 'gratis', 'gratuito', 'garantito', 'milioni'],
};

/** Digits of the scripts the reel languages use (Devanagari, Bengali, Arabic-Indic, Persian, full-width) written as 0 to 9, so "२०" and "20" are the same number. */
const DIGIT_BLOCKS = [0x0660, 0x06f0, 0x0966, 0x09e6, 0xff10];
export const asciiDigits = (text: string): string => [...text].map((ch) => {
  const cp = ch.codePointAt(0)!;
  const start = DIGIT_BLOCKS.find((base) => cp >= base && cp < base + 10);
  return start === undefined ? ch : String(cp - start);
}).join('');

const digitsIn = (text: string): string[] => (asciiDigits(text).match(/\d[\d.,]*%?/g) ?? []).map((token) => token.replace(/[.,]+$/, ''));
const wordsOf = (text: string): Set<string> => new Set((text.toLowerCase().match(/[\p{L}\p{N}#'-]+/gu) ?? []));

/**
 * Numbers and loaded words in the script that the allowed text (the facts, the offer, the product name, the audience) does not contain.
 * Digits are compared whatever script they are written in; numbers written as words are checked only when they state a scale (million, thousand, percent).
 * `language` (a reel language id) adds that language's own claim words to the English ones. Returns [] when everything is covered.
 */
export const unsupportedClaims = (lines: ReelScriptLine[], allowed: string[], language?: string): UnsupportedClaim[] => {
  const haystack = allowed.join(' \n ').toLowerCase();
  const allowedDigits = new Set(digitsIn(haystack));
  const allowedWords = wordsOf(haystack);
  const own = (language && LOADED_BY_LANGUAGE[language]) || [];
  const found: UnsupportedClaim[] = [];
  lines.forEach((line, index) => {
    for (const token of digitsIn(line.text)) if (!allowedDigits.has(token)) found.push({ line: index, token, reason: 'number' });
    const spoken = line.text.toLowerCase();
    const spokenWords = wordsOf(spoken);
    const check = (word: string, reason: UnsupportedClaim['reason']) => {
      const phrase = word.includes(' ') || word.startsWith('#');
      const present = phrase ? spoken.includes(word) : spokenWords.has(word);
      const allowedHere = phrase ? haystack.includes(word) : allowedWords.has(word);
      if (present && !allowedHere) found.push({ line: index, token: word, reason });
    };
    for (const word of SCALE_WORDS) check(word, 'number');
    for (const word of LOADED) check(word, 'loaded-word');
    // Other languages: the words are matched as text inside the line, and are covered when the allowed text contains the same text.
    for (const word of own) if (spoken.includes(word) && !haystack.includes(word)) found.push({ line: index, token: word, reason: 'loaded-word' });
  });
  return found;
};

/**
 * A short note when the ticked facts are too little for the length asked: a thin list makes the writer pad the script with general advice, which is not
 * in your facts (seen in real runs on 2026-12-03: one fact for a 60 second ad gave a how-to lesson, not an ad). null when there is enough.
 */
export const thinFactsNote = (facts: string[], offer: string | undefined, lengthSec: number, language: string): string | null => {
  const count = (text: string) => text.split(/\s+/).filter(Boolean).length;
  const have = facts.reduce((sum, fact) => sum + count(fact), 0) + count(offer ?? '');
  const need = targetWordCount(lengthSec, language);
  if (have >= need * 0.6) return null;
  return `Your ticked facts are short for a ${lengthSec} second ad (about ${have} words of facts for a script of about ${need} words). The writer may fill the rest with general advice that is not about your product. Tick more facts, add your own, or choose a shorter length.`;
};
