import { getReelLanguage, type ReelScriptLine } from './reelTypes.ts';
import { pickKeyWords } from './linePlanner.ts';
import { TRUTHFULNESS_RULE } from './scriptPrompt.ts';
import { unsupportedClaims, type UnsupportedClaim } from './adScript.ts';

/**
 * Reel Maker phase 3: versions to test. The user's script is version 1. The others keep the body word for word and change only the
 * first line (the hook) and the last line (the call to action). Nothing here says which version will do better: that is for the
 * user to find out with their own audience.
 */

export const VARIANT_COUNTS = [3, 5, 10] as const;
export type VariantCount = (typeof VARIANT_COUNTS)[number];

/** A line this long or shorter is accepted from the model (the prompt asks for 9). */
const MAX_WORDS = 12;

export type ScriptParts = { hook: ReelScriptLine; body: ReelScriptLine[]; cta: ReelScriptLine | null };

/** The first line is the hook; the last line is the call to action when its role says so. At least two lines are needed for a body to exist. */
export const splitScriptParts = (lines: ReelScriptLine[]): ScriptParts | null => {
  if (lines.length < 2) return null;
  const last = lines[lines.length - 1];
  const hasCta = last.role === 'cta' && lines.length >= 3;
  return { hook: lines[0], body: lines.slice(1, hasCta ? -1 : undefined), cta: hasCta ? last : null };
};

export type VariantPromptInput = {
  lines: ReelScriptLine[];
  count: VariantCount;
  language: string;
  /** What the new lines may rely on besides the script itself: ticked site facts, the offer, a product's own feed text. */
  facts?: string[];
  offer?: string;
};

/** How many new hooks (and call-to-action lines) to ask for: the script itself is version 1. */
export const alternativesNeeded = (count: number): number => Math.max(0, count - 1);

export const buildVariantsPrompt = (input: VariantPromptInput): string => {
  const parts = splitScriptParts(input.lines);
  if (!parts) throw new Error('Write a script with at least two lines first.');
  const lang = getReelLanguage(input.language);
  const n = alternativesNeeded(input.count);
  const facts = (input.facts ?? []).map((fact) => fact.trim()).filter(Boolean);
  return [
    `Here is the spoken script of a short video in ${lang.name}.`,
    `Hook (first line): ${parts.hook.text}`,
    'Body (stays exactly as it is, do not change it):',
    ...parts.body.map((line) => `- ${line.text}`),
    parts.cta ? `Call to action (last line): ${parts.cta.text}` : 'There is no call to action line.',
    `Write ${n} different hooks and ${parts.cta ? `${n} different calls to action` : 'no calls to action'}, in ${lang.name}, to test against this one.`,
    'Each new hook must still lead into the same body. Vary the angle (a question, a surprise, a problem, a direct promise of what the viewer learns), not only the wording.',
    parts.cta ? 'Each new call to action must ask for the same kind of step as the original, in different words.' : '',
    `Every line is at most 9 words and reads aloud easily. No emoji, no hashtags, no numbering.`,
    `Truthfulness: ${TRUTHFULNESS_RULE} Use only what the script above${facts.length ? ', the FACTS' : ''}${input.offer?.trim() ? ' and the OFFER' : ''} say. Add no number, price, discount, deadline, comparison or promise that they do not contain.`,
    ...(facts.length ? ['FACTS:', ...facts.map((fact) => `- ${fact}`)] : []),
    ...(input.offer?.trim() ? [`OFFER: ${input.offer.trim()}`] : []),
    `Reply with JSON only, no text around it: {"hooks":["..."],"ctas":["..."]}`,
  ].filter(Boolean).join('\n');
};

export type VariantAlternatives = { hooks: string[]; ctas: string[] };

const clean = (value: unknown): string => (typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : '');

const readList = (value: unknown, taken: Set<string>): string[] => {
  if (!Array.isArray(value)) return [];
  const out: string[] = [];
  for (const item of value) {
    const text = clean(typeof item === 'object' && item ? (item as { text?: unknown }).text : item);
    const key = text.toLowerCase();
    if (!text || text.split(' ').length > MAX_WORDS || taken.has(key)) continue;
    taken.add(key);
    out.push(text);
  }
  return out;
};

/** Reads the reply. Tolerates code fences and extra text; drops empty, too long and repeated lines (and any that repeat the original). */
export const parseVariantsReply = (reply: string, original: { hook: string; cta?: string }): VariantAlternatives => {
  const text = String(reply ?? '');
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start < 0 || end <= start) return { hooks: [], ctas: [] };
  let data: { hooks?: unknown; ctas?: unknown };
  try { data = JSON.parse(text.slice(start, end + 1)); } catch { return { hooks: [], ctas: [] }; }
  return {
    hooks: readList(data?.hooks, new Set([original.hook.toLowerCase()])),
    ctas: readList(data?.ctas, new Set(original.cta ? [original.cta.toLowerCase()] : [])),
  };
};

export type ScriptVariant = {
  /** 1 is the user's own script. */
  number: number;
  /** "V1", "V2", ... */
  label: string;
  lines: ReelScriptLine[];
  hook: string;
  cta: string;
};

const asLine = (text: string, role: 'hook' | 'cta'): ReelScriptLine => ({ text, role, keyWords: pickKeyWords(text) });

/**
 * Version 1 is the script as it is. Version k uses the (k-1)th new hook and the (k-1)th new call to action, so every version has a
 * hook of its own. If the model gave fewer than asked, there are fewer versions (the caller says so); never a repeat.
 */
export const combineVariants = (lines: ReelScriptLine[], alternatives: VariantAlternatives, count: VariantCount): ScriptVariant[] => {
  const parts = splitScriptParts(lines);
  if (!parts) return [];
  const wanted = alternativesNeeded(count);
  const made = Math.min(wanted, alternatives.hooks.length);
  const variants: ScriptVariant[] = [{ number: 1, label: 'V1', lines, hook: parts.hook.text, cta: parts.cta?.text ?? '' }];
  for (let i = 0; i < made; i += 1) {
    const hook = alternatives.hooks[i];
    // Without enough new call-to-action lines the original one is kept; a version is still different through its hook.
    const cta = parts.cta ? alternatives.ctas[i] ?? parts.cta.text : '';
    variants.push({
      number: i + 2, label: `V${i + 2}`, hook, cta,
      lines: [asLine(hook, 'hook'), ...parts.body, ...(parts.cta ? [{ ...asLine(cta, 'cta') }] : [])],
    });
  }
  return variants;
};

/** What is missing when the model gave fewer versions than asked, in one sentence for the screen; '' when complete. */
export const shortfallNote = (variants: ScriptVariant[], count: VariantCount): string =>
  variants.length >= count ? '' : `Only ${variants.length} of ${count} versions could be made: the model gave too few different hooks. Try again, or use fewer.`;

/**
 * Numbers and loaded words in the NEW lines (hook and call to action) that the allowed text does not contain. The body is the
 * user's own and was checked with the script. `allowed` is the script's text and, for an ad, the facts and offer.
 */
export const variantClaims = (variant: ScriptVariant, allowed: string[], language?: string): UnsupportedClaim[] => {
  if (variant.number === 1) return [];
  const last = variant.lines.length - 1;
  const pickOut = (index: number, role: 'hook' | 'cta') => unsupportedClaims([variant.lines[index]], allowed, language).map((claim) => ({ ...claim, line: index, role }));
  const found = pickOut(0, 'hook');
  if (variant.lines[last]?.role === 'cta') found.push(...pickOut(last, 'cta'));
  return found;
};

export type VariantCost = {
  /** Questions to the writing model for the new lines (always one). */
  modelCalls: number;
  /** Lines that must be spoken: the body once, and each new hook and call to action. */
  spokenLines: number;
  /** Letters spoken: matters for a voice that is paid by the character (ElevenLabs), not for the free one. */
  spokenCharacters: number;
  /** Videos to render, one per version. */
  renders: number;
};

/** Counted before anything starts, so the cost can be shown first. The body is spoken once and its clips are reused by every version. */
export const variantCost = (variants: ScriptVariant[]): VariantCost => {
  const spoken = new Set<string>();
  let characters = 0;
  const add = (text: string) => { if (text && !spoken.has(text)) { spoken.add(text); characters += text.length; } };
  variants.forEach((variant) => variant.lines.forEach((line) => add(line.text)));
  return { modelCalls: 1, spokenLines: spoken.size, spokenCharacters: characters, renders: variants.length };
};

/** The cost before the new lines exist: what choosing this count would take, at most. */
export const plannedCost = (lines: ReelScriptLine[], count: VariantCount): VariantCost => {
  const parts = splitScriptParts(lines);
  if (!parts) return { modelCalls: 1, spokenLines: 0, spokenCharacters: 0, renders: 0 };
  const n = alternativesNeeded(count);
  const average = (texts: string[]) => (texts.length ? texts.reduce((sum, text) => sum + text.length, 0) / texts.length : 0);
  const bodyChars = parts.body.reduce((sum, line) => sum + line.text.length, 0);
  const own = parts.hook.text.length + (parts.cta?.text.length ?? 0);
  const newChars = n * (average([parts.hook.text]) + (parts.cta ? average([parts.cta.text]) : 0));
  return {
    modelCalls: 1,
    spokenLines: parts.body.length + 1 + (parts.cta ? 1 : 0) + n * (parts.cta ? 2 : 1),
    spokenCharacters: Math.round(bodyChars + own + newChars),
    renders: count,
  };
};

/** A file name for one version: "<base> - V2 - first words of the hook". */
export const variantFileName = (base: string, variant: ScriptVariant): string => {
  const words = variant.hook.replace(/[^\p{L}\p{M}\p{N} ]+/gu, '').replace(/\s+/g, ' ').trim().split(' ').slice(0, 4).join(' ');
  return `${base} - ${variant.label}${words ? ` - ${words}` : ''}`.slice(0, 90);
};
