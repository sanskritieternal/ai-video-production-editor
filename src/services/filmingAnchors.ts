// The "continuity anchors" sentence of a clip's motion prompt. It used to name the matched references and
// prior shots in plain words ("preserve Shot 29, Manuscript Study - Day, Five Elements Studio - Day ...").
// A video model draws words it is given: on a chapter card the clip showed "Shot 29 / Manuscipp Studiio - Day"
// as captions (Agni live test, 2026-11-27). The references travel as pictures, so the sentence now names
// nothing, and a card shot gets no sentence at all.
import { cardFromDescription, detectTextCard, type TextCardShot } from './textCard.ts';

const ANCHOR_SENTENCE = /\s*Continuity anchors: preserve [^]*? across the shot\.?/gi;

/** Take an earlier anchors sentence out of a stored motion prompt (the finished prompt is saved on the shot and was reused). */
export const stripContinuityAnchors = (prompt: string | null | undefined): string => {
  const value = String(prompt || '');
  if (!/Continuity anchors:/i.test(value)) return value;
  return value.replace(ANCHOR_SENTENCE, '').replace(/\s{2,}/g, ' ').trim();
};

/** A title, chapter or end card: its words must be the only words on screen. */
export const isCardShot = (shot: TextCardShot): boolean => cardFromDescription(shot.description) !== null || detectTextCard(shot.prompt) !== null;

/** The text to add to the motion prompt: nothing for a card shot or without matches, otherwise a sentence with no names in it. */
export const continuityAnchorSentence = (matchedReferenceCount: number, shot: TextCardShot): string => {
  if (matchedReferenceCount <= 0 || isCardShot(shot)) return '';
  return 'Keep the same people, place and objects as in the reference images.';
};
