import type { ReferenceItem } from '../types.ts';

/** A character reference shows one character. Without this the picture often adds bystanders behind them, who then leak into shots. */
export const ONE_CHARACTER_RULE = 'Only this one character is in the picture: no other people, children, animals or creatures anywhere in the frame';

/** A prop or product reference shows the object. Without this the picture often adds the people who use it (a handbell came with three of them). */
export const OBJECT_ONLY_RULE = 'Only the object itself is in the picture: no people, children, hands, animals or creatures anywhere in the frame';

/** Words that say the prop is meant to be shown with a person (a worn necklace, a held tool), so the rule would fight the brief. */
const WITH_PERSON_WORDS = /\b(person|people|man|woman|boy|girl|child|children|kid|worn|wearing|wears|held|holding|hands?|hold|carried|carrying|model|crowd|family|worker|player)\b/i;

/** The sentence that keeps people out of a reference image, or '' when the reference needs none. */
export const peopleRuleFor = (reference: Pick<ReferenceItem, 'type' | 'prompt' | 'description' | 'name'>): string => {
  if (reference.type === 'character') return ONE_CHARACTER_RULE;
  if (reference.type === 'prop' || reference.type === 'product') {
    const text = [reference.prompt, reference.description].filter(Boolean).join(' ');
    return WITH_PERSON_WORDS.test(text) ? '' : OBJECT_ONLY_RULE;
  }
  return '';
};

/**
 * The picture handed to the model when a reference is made again. "Generate again" hands over the old one (a variation
 * of what is there); "Start over from the text" hands over nothing, so what is wrong in the old picture cannot come back.
 */
export const baseImageForRegeneration = (imageUrl: string | null | undefined, fromText?: boolean): string | undefined =>
  fromText ? undefined : imageUrl || undefined;
