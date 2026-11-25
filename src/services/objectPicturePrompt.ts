import type { ReferenceItem } from '../types.ts';
import { forObjectPicture } from './referencePromptRules.ts';

/**
 * The prompt for the picture of one prop or product. It follows the structure of the character picture, which works:
 * the subject first, the look, a plain background, the framing, "only this one ..." and the details that must not change.
 *
 * Why it exists: the first version put a short object description at the end of a long style block ("Art style: ...
 * every figure, face, hand, object and background is ..."), followed by the film's "never show" list, and the model
 * drew families, birds and made-up titles around the object. See the retest in qa-reports/4_GENERATOR_TEST_JUNO.md.
 */
export type ObjectPictureParts = Pick<ReferenceItem, 'name' | 'prompt' | 'description' | 'consistencyLocks' | 'consistencyNotes' | 'leaveOut'>;

export const OBJECT_BACKGROUND = 'plain neutral white or light gray background, nothing else in frame';
export const OBJECT_FRAMING = 'the whole object visible, centred, even lighting';
export const OBJECT_ONLY = 'Only this one object is in the picture';

/** What to show: the card's prompt (else its description, else its name) without style tails, people, text or "no ..." rules. */
export const objectSubject = (ref: Pick<ReferenceItem, 'name' | 'prompt' | 'description'>): string => {
  const written = (ref.prompt || ref.description || ref.name || '').trim();
  return forObjectPicture(written) || written;
};

export const buildObjectPicturePrompt = (
  ref: ObjectPictureParts,
  opts: { look?: string; suffix?: string } = {},
): string => {
  const locks = (ref.consistencyLocks || []).map((lock) => String(lock).trim()).filter(Boolean);
  const notes = String(ref.consistencyNotes || '').trim();
  const leaveOut = String(ref.leaveOut || '').trim();
  return [
    objectSubject(ref),
    String(opts.suffix || '').trim(),
    opts.look ? `Rendered in ${opts.look}` : '',
    OBJECT_BACKGROUND,
    OBJECT_FRAMING,
    OBJECT_ONLY,
    locks.length ? `Must keep consistent: ${locks.join(', ')}` : '',
    notes,
    leaveOut ? `Do not include: ${leaveOut}` : '',
  ].filter(Boolean).join('. ');
};
