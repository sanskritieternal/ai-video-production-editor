import type { ReferenceItem } from '../types.ts';

/** A character reference shows one character. Without this the picture often adds bystanders behind them, who then leak into shots. */
export const ONE_CHARACTER_RULE = 'Only this one character is in the picture: no other people, children, animals or creatures anywhere in the frame';

/** A prop or product reference shows the object. Without this the picture often adds the people who use it (a handbell came with three of them). */
// Written without naming what must be absent: a retest showed that listing "no people, animals, text" made the model draw them.
export const OBJECT_ONLY_RULE = 'Isolated product shot of a single object, alone and centred on a plain neutral studio backdrop, soft even light, nothing else in the picture';

/**
 * An environment reference shows the place. Its look line says "family animation" and "characters with large expressive eyes", and
 * a retest drew a whole family (and pigeons) into the bell room; every bell-room frame then copied them from that reference.
 * Written without naming what must be absent, as the object rule is.
 */
export const EMPTY_PLACE_RULE = 'A wide establishing view of the place itself, nothing but the location in the frame';

const PEOPLE_IN_PLACE_WORDS = /\b(crowd\w*|bustling|busy|people|villagers|townsfolk|pedestrians|shoppers|audience)\b/i;

/** Words that say the prop is meant to be shown with a person (a worn necklace, a held tool), so the rule would fight the brief. */
const WITH_PERSON_WORDS = /\b(person|people|man|woman|boy|girl|child|children|kid|worn|wearing|wears|held|holding|hands?|hold|carried|carrying|model|crowd|family|worker|player)\b/i;

// A moth, a hedgehog or a robot has no age in years. The line "The person looks about 2 years old" went on every character and made the
// model draw a toddler in a moth costume for Wick (APP-941). A character written as an animal or a creature, with no word for a person,
// keeps its age only in its written description. Pip ("hedgehog girl") and Gran ("grandmother hedgehog") name a person word, so they keep the line.
const NON_HUMAN_WORDS = /\b(moth|butterfl(?:y|ies)|insect|bee|beetle|hedgehog|animal|creature|monster|dragon|robot|android|alien|bird|owl|fish|dog|cat|wolf|fox|bear|rabbit|mouse|horse|spirit|ghost|golem|machine|mascot)\b/i;
const PERSON_WORDS = /\b(person|people|human|man|woman|boy|girl|child|kid|lady|gentleman|mother|father|grandmother|grandfather|teen(?:ager)?|adult|baby|toddler)\b/i;

/** True for a character written as an animal, an insect or a creature and not as a person. */
export const isNonHumanCharacter = (reference: Pick<ReferenceItem, 'name' | 'description' | 'prompt' | 'tags'>): boolean => {
  const text = [reference.name, reference.description, reference.prompt, ...(reference.tags || [])].filter(Boolean).join(' ');
  return NON_HUMAN_WORDS.test(text) && !PERSON_WORDS.test(text);
};

/** The sentence that keeps people out of a reference image, or '' when the reference needs none. */
export const peopleRuleFor = (reference: Pick<ReferenceItem, 'type' | 'prompt' | 'description' | 'name'>): string => {
  if (reference.type === 'character') return ONE_CHARACTER_RULE;
  if (reference.type === 'prop' || reference.type === 'product') {
    const text = [reference.prompt, reference.description].filter(Boolean).join(' ');
    return WITH_PERSON_WORDS.test(text) ? '' : OBJECT_ONLY_RULE;
  }
  if (reference.type === 'environment') {
    // A place described as busy ("a crowded market square") is meant to hold people.
    const text = [reference.prompt, reference.description].filter(Boolean).join(' ');
    return PEOPLE_IN_PLACE_WORDS.test(text) ? '' : EMPTY_PLACE_RULE;
  }
  return '';
};

/**
 * The picture handed to the model when a reference is made again. "Generate again" hands over the old one (a variation
 * of what is there); "Start over from the text" hands over nothing, so what is wrong in the old picture cannot come back.
 */
export const baseImageForRegeneration = (imageUrl: string | null | undefined, fromText?: boolean): string | undefined =>
  fromText ? undefined : imageUrl || undefined;

/**
 * Visual style lines are written for whole films ("polished 3D family animation look, rounded appealing characters with
 * large expressive eyes, soft subsurface skin, detailed fabric"). Put on a picture of a bell, the parts about characters
 * make the model add some: a Start over on a prop picture came back with families, birds with big eyes and bears. For a
 * prop or product the clauses that talk about people are left out; the look, light and palette stay.
 */
const PEOPLE_CLAUSE = /\b(characters?|people|persons?|faces?|skin|eyes?|figures?|expressive|fabric|hair|kids?|children|family|families)\b/i;
// "family animation look" is a look, but the model reads "family" as people: a retest drew families around a bell, a nest and a
// handbell until the word was taken out. The look stays ("3D animation look"); the word "family" in front of it goes.
const FAMILY_LOOK = /\bfamily[- ](animation|film|friendly)\b/gi;
// A line such as "no text in the picture except the title card" in the look notes made the model paint a title on a
// picture of a bell ("SUNRISE BELL", "MORNING LIGHTS"): naming text or a title card asks for one.
const TEXT_CLAUSE = /\b(titles?|title cards?|text|lettering|letters|captions?|logos?|words)\b/i;
// Rules written as "no ..." name what to avoid, and naming it makes the model draw it.
const NEGATIVE_CLAUSE = /^(no|nothing|never|avoid|without|not)\b/i;
const clauses = (text: string): string[] => String(text || '').split(/\s*[,;]\s*/).filter(Boolean);

/** A style line for any reference picture: the clauses that name text or a title card are left out. */
export const withoutTextCues = (text: string): string => clauses(text).filter((clause) => !TEXT_CLAUSE.test(clause)).join(', ');

/** A prompt or style line for a picture of an object: no "family" look, no clause about people or text, no "no ..." rules. */
export const forObjectPicture = (text: string): string =>
  clauses(String(text || '').replace(FAMILY_LOOK, '$1'))
    .filter((clause) => !PEOPLE_CLAUSE.test(clause) && !TEXT_CLAUSE.test(clause) && !NEGATIVE_CLAUSE.test(clause))
    .join(', ');
export const withoutPeopleClauses = forObjectPicture;
// The film's look line also names places, light sources and plants ("pre-modern domestic and botanical settings", "steady lamp
// glow", "observational performances"). On a plain backdrop these become objects: the Agni retest drew a room and flowers behind a
// brass lamp, and a lit lamp next to a palm-leaf manuscript. Only the look of the picture is kept for an object: the style name,
// palette and the quality of the picture; the materials it names ("clay, brass, cotton and palm-leaf textures") became a palm-leaf mat under a lamp and a cloth beside a plate.
const OBJECT_SCENE_CLAUSE = /\b(settings?|domestic|interiors?|exteriors?|rooms?|kitchens?|gardens?|streets?|landscapes?|locations?|environments?|hearths?|fireplaces?|lamps?|lanterns?|candles?|plants?|flowers?|performances?|acting|textures?|materials?)\b/i;
const BOTANICAL_WORD = /\bbotanical\s+/gi;

/** The look line for a picture of one prop or product: forObjectPicture, and without the clauses that name a place, a light source or plants. */
export const forObjectLook = (text: string): string =>
  clauses(forObjectPicture(text).replace(BOTANICAL_WORD, ''))
    .filter((clause) => !OBJECT_SCENE_CLAUSE.test(clause))
    .join(', ');

