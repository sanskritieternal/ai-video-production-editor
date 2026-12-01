// Character notes that reach the prompts (APP-205, plan 44).
// A character stores rules ("never smiles"), gestures, a personality and design notes. Until now none of them went into a picture or video
// prompt. Each character has a switch, "Use these notes when drawing and filming", which is off until the user turns it on, so an existing
// project renders the same until then. The full text goes in (only line breaks and runs of spaces are folded into single spaces).
// Pure functions, so they can be tested in plain Node.

type NotesReference = {
  type: string;
  name: string;
  voiceOnly?: boolean;
  useNotesInPrompts?: boolean;
  doDontRules?: string;
  gestureNotes?: string;
  personalityNotes?: string;
  designNotes?: string;
};

const fold = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, '');
const tidy = (text: unknown) => (typeof text === 'string' ? text.replace(/\s+/g, ' ').trim() : '');
const strip = (text: string) => text.replace(/[.\s]+$/, '');

/** True for a character whose switch is on. */
export const notesAreOn = (reference: Pick<NotesReference, 'type' | 'useNotesInPrompts'> | undefined | null): boolean =>
  Boolean(reference && reference.type === 'character' && reference.useNotesInPrompts === true);

/**
 * Lines for the picture of the character itself (the reference image prompt): the design notes (shape language, materials, palette)
 * and the rules. Empty when the switch is off or the fields are empty.
 */
export const characterReferenceNoteLines = (reference: NotesReference): string[] => {
  if (!notesAreOn(reference)) return [];
  const lines: string[] = [];
  const design = tidy(reference.designNotes);
  const rules = tidy(reference.doDontRules);
  if (design) lines.push(`Design notes: ${strip(design)}`);
  if (rules) lines.push(`Rules for ${reference.name.trim()}: ${strip(rules)}`);
  return lines;
};

/** The characters of a shot that are drawn (a voice-only character is heard, never shown), in the shot's order, with the project's own names. */
const shownCharacters = (names: ReadonlyArray<string>, references: ReadonlyArray<NotesReference>): NotesReference[] => {
  const byName = new Map<string, NotesReference>();
  for (const reference of references) {
    if (reference.type === 'character' && !byName.has(fold(reference.name))) byName.set(fold(reference.name), reference);
  }
  const seen = new Set<string>();
  const out: NotesReference[] = [];
  for (const name of names) {
    const key = fold(name);
    const reference = byName.get(key);
    if (!reference || seen.has(key) || reference.voiceOnly) continue;
    seen.add(key);
    out.push(reference);
  }
  return out;
};

/** Lines for the picture of a shot: the rules of each character in frame whose switch is on ("Rules for Mira: never smiles"). */
export const characterRuleLinesForShot = (names: ReadonlyArray<string>, references: ReadonlyArray<NotesReference>): string[] =>
  shownCharacters(names, references)
    .filter(notesAreOn)
    .map((reference) => ({ name: reference.name.trim(), rules: tidy(reference.doDontRules) }))
    .filter((entry) => entry.rules)
    .map((entry) => `Rules for ${entry.name}: ${strip(entry.rules)}`);

/** Lines for the writer of a shot's motion: how each character in frame (switch on) plays it and moves ("Mira plays it: guarded. Mira's gestures: ..."). */
export const characterMotionLinesForShot = (names: ReadonlyArray<string>, references: ReadonlyArray<NotesReference>): string[] => {
  const lines: string[] = [];
  for (const reference of shownCharacters(names, references).filter(notesAreOn)) {
    const name = reference.name.trim();
    const personality = tidy(reference.personalityNotes);
    const gestures = tidy(reference.gestureNotes);
    if (personality) lines.push(`${name} plays it: ${strip(personality)}`);
    if (gestures) lines.push(`${name}'s gestures and posture: ${strip(gestures)}`);
  }
  return lines;
};
