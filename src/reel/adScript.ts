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

const LOADED = ['best', 'fastest', 'cheapest', 'number one', '#1', 'guarantee', 'guaranteed', 'free', 'risk-free', 'proven', 'award-winning', 'instantly', 'never', 'always', 'only'];

const digitsIn = (text: string): string[] => (text.match(/\d[\d.,]*%?/g) ?? []).map((token) => token.replace(/[.,]+$/, ''));
const wordsOf = (text: string): Set<string> => new Set((text.toLowerCase().match(/[\p{L}\p{N}#'-]+/gu) ?? []));

/**
 * Numbers and loaded words in the script that the allowed text (the facts, the offer, the product name, the audience) does not contain.
 * Number words are not checked (the script is spoken; digits are what a viewer reads as a claim). Returns [] when everything is covered.
 */
export const unsupportedClaims = (lines: ReelScriptLine[], allowed: string[]): UnsupportedClaim[] => {
  const haystack = allowed.join(' \n ').toLowerCase();
  const allowedDigits = new Set(digitsIn(haystack));
  const allowedWords = wordsOf(haystack);
  const found: UnsupportedClaim[] = [];
  lines.forEach((line, index) => {
    for (const token of digitsIn(line.text)) if (!allowedDigits.has(token)) found.push({ line: index, token, reason: 'number' });
    const spoken = line.text.toLowerCase();
    const spokenWords = wordsOf(spoken);
    for (const word of LOADED) {
      const present = word.includes(' ') || word.startsWith('#') ? spoken.includes(word) : spokenWords.has(word);
      const allowedHere = word.includes(' ') || word.startsWith('#') ? haystack.includes(word) : allowedWords.has(word);
      if (present && !allowedHere) found.push({ line: index, token: word, reason: 'loaded-word' });
    }
  });
  return found;
};
