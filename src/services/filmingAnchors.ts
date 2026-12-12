// The "continuity anchors" sentence of a clip's motion prompt. It used to name the matched references and
// prior shots in plain words ("preserve Shot 29, Manuscript Study - Day, Five Elements Studio - Day ...").
// A video model draws words it is given: on a chapter card the clip showed "Shot 29 / Manuscipp Studiio - Day"
// as captions (Agni live test, 2026-11-27). The references travel as pictures, so the sentence now names
// nothing, and a card shot gets no sentence at all.
import { cardFromDescription, detectTextCard, type TextCardShot } from './textCard.ts';

const ANCHOR_SENTENCE = /\s*Continuity anchors: preserve [^]*? across the shot\.?/gi;
/** The sentence below, in its old wording ("people") and its new one: a saved prompt has it from an earlier filming. */
const KEEP_SAME_SENTENCE = /\s*Keep the same (?:people|characters), place and objects as in the reference images\.?/gi;
const ANCHOR_SENTENCE_TEXT = 'Keep the same characters, place and objects as in the reference images.';

/** Take an earlier anchors sentence out of a stored motion prompt (the finished prompt is saved on the shot and was reused). */
export const stripContinuityAnchors = (prompt: string | null | undefined): string => {
  const value = String(prompt || '');
  if (!/Continuity anchors:|Keep the same (?:people|characters), place/i.test(value)) return value;
  return value.replace(ANCHOR_SENTENCE, '').replace(KEEP_SAME_SENTENCE, '').replace(/\s{2,}/g, ' ').trim();
};

/** A title, chapter or end card: its words must be the only words on screen. */
export const isCardShot = (shot: TextCardShot): boolean => cardFromDescription(shot.description) !== null || detectTextCard(shot.prompt) !== null;

/**
 * The text to add to the motion prompt: nothing for a card shot, without matches, or when no picture goes to the model
 * with the request (the sentence would point at images the model never gets); otherwise a sentence with no names in it.
 * It never says "people": in a cartoon project the word pulled the clip toward real people (plan 52, P0-3).
 */
export const continuityAnchorSentence = (matchedReferenceCount: number, shot: TextCardShot, opts?: { picturesSent?: boolean }): string => {
  if (matchedReferenceCount <= 0 || isCardShot(shot) || opts?.picturesSent === false) return '';
  return ANCHOR_SENTENCE_TEXT;
};
