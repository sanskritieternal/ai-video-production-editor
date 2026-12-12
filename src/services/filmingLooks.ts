/**
 * The looks of the characters and the place in a shot, as one line for a video prompt (plan 52, P0-2).
 * A start frame shows the first moment only; when the clip moves on, a video model redraws the characters from the words it
 * has. In a cartoon project those words named nobody's look, so the clip drifted to real people. The line is taken from the
 * Concept references: the recognition signature when there is one, else the first sentence of the description.
 */
import { VIDEO_LOOKS_LEAD } from './promptStyle.ts';

type LookReference = {
  type: string;
  name: string;
  description?: string;
  recognitionSignature?: string;
  voiceOnly?: boolean;
};

type LookShot = { characters?: string[]; environment?: string };

const LOOK_MAX_WORDS = 24;
const MAX_CHARACTERS = 5;

const matches = (refName: string, name: string) => {
  const a = refName.trim().toLowerCase();
  const b = name.trim().toLowerCase();
  return Boolean(a && b) && (a === b || a.includes(b) || b.includes(a));
};

/** One short look: no quotes, no full stops (the line must stay one sentence), at most a couple of dozen words. */
const shortLook = (reference: LookReference): string => {
  const source = reference.recognitionSignature?.trim() || String(reference.description || '').trim().split(/(?<=[.!?])\s+/)[0] || '';
  const words = source.replace(/["“”]/g, '').replace(/[.!?;]+/g, ',').replace(/\s+/g, ' ').replace(/[,\s]+$/, '').trim().split(' ').filter(Boolean);
  return words.slice(0, LOOK_MAX_WORDS).join(' ').replace(/[,\s]+$/, '');
};

/** "Looks to keep: Mira: a small girl in a yellow raincoat; Pip: a green frog. Place: Jar shop: ...". Empty when nothing is known. */
export const filmingLooksLine = (shot: LookShot, references: ReadonlyArray<LookReference>): string => {
  const parts: string[] = [];
  const seen = new Set<string>();
  for (const name of (shot.characters || []).slice(0, MAX_CHARACTERS * 2)) {
    const reference = references.find((ref) => ref.type === 'character' && !ref.voiceOnly && matches(ref.name, name));
    if (!reference || seen.has(reference.name)) continue;
    const look = shortLook(reference);
    if (!look) continue;
    seen.add(reference.name);
    parts.push(`${reference.name.trim()}: ${look}`);
    if (parts.length >= MAX_CHARACTERS) break;
  }
  const place = shot.environment?.trim()
    ? references.find((ref) => ref.type === 'environment' && matches(ref.name, shot.environment!))
    : undefined;
  const placeLook = place ? shortLook(place) : '';
  if (place && placeLook) parts.push(`${place.name.trim()} (the place): ${placeLook}`);
  return parts.length ? `${VIDEO_LOOKS_LEAD}${parts.join('; ')}.` : '';
};
