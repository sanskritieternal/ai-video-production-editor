// The Film Look Bible (APP-150, part 7): one reference document for every film look, written FROM the library so it cannot drift from
// what the app really sends. docs/FILM_LOOK_BIBLE.md is this text; a test fails when the file and the library disagree, and
// `node scripts/write-film-look-bible.mjs` writes it again. The style test set (the fixed scenes) is here too.
import { FILM_LOOK_TYPES, FILM_LOOKS } from '../data/filmLookData.ts';
import { FILM_LOOK_BANDS, MAX_LAYERS_PER_TYPE, MAX_FILM_LOOK_LAYERS, MAX_SECONDARY_SHARE, MIN_SECONDARY_SHARE } from './filmLook.ts';

/** The fixed scenes every look is rendered on, so looks can be compared. Each is a single sentence, no film look words in it. */
export const FILM_LOOK_TEST_SCENES: ReadonlyArray<{ id: string; label: string; prompt: string; why: string }> = [
  { id: 'night-street', label: 'Night street', prompt: 'A man in a grey coat walks across a wet night street under neon signs and street lamps, medium wide shot, photorealistic', why: 'Bright lights in the dark: shows bloom, halation, flares, vignette and colour cast.' },
  { id: 'day-interior', label: 'Bright interior', prompt: 'A woman in a green sweater reads at a wooden table by a large sunny window in a plain white room, medium shot, photorealistic', why: 'Daylight and skin tones: shows tone, contrast, softness and grain without lamps to carry them.' },
  { id: 'outdoor-wide', label: 'Daytime outdoor wide', prompt: 'A small boat on a calm lake with hills and a pale sky behind it, wide shot, photorealistic', why: 'Large smooth areas: shows haze, mist, palette and banding.' },
];

const cell = (text: string) => text.replace(/\|/g, '/').replace(/\s+/g, ' ').trim();

/** The Film Look Bible as markdown. */
export const renderFilmLookBible = (): string => {
  const lines: string[] = [];
  lines.push('# Film Look Bible');
  lines.push('');
  lines.push('Every film look of the editor, what it must show and what it must not turn into. **This file is written from the look library by `node scripts/write-film-look-bible.mjs`; do not edit it by hand.** A test fails when it differs from the library.');
  lines.push('');
  lines.push('## How the film look works');
  lines.push('');
  lines.push('- The film look says **how** a picture is rendered (colour, tone, texture, air, lens). The scene says **what** is shown. It sits between the art style and the world look in the style text of every picture and video prompt.');
  lines.push('- A **complete look** is the primary; at most one other complete look can be the secondary, as a lighter touch or with a stated share of the blend (' + `${MIN_SECONDARY_SHARE} to ${MAX_SECONDARY_SHARE}` + ' percent). The other types layer on top, one per type, except optical effects: up to three.');
  lines.push(`- At most ${MAX_FILM_LOOK_LAYERS} layers in all.`);
  lines.push('- **Strength** (0 to 100, default 50): ' + FILM_LOOK_BANDS.filter((band) => band.max > 0).map((band, index, all) => `${band.label} up to ${band.max}`).join(', ') + '. The strength words reach the primary look; layers are added as they are.');
  lines.push('- **Lock:** a locked look keeps the exact text it had when it was locked, even if a later version changes the wording. Locking does not freeze the scene switch.');
  lines.push('- **Per shot:** a shot can have no film look, or the project look at another strength, with a reason.');
  lines.push('- **Scene adaptation (off until switched on):** one extra sentence for the shot\'s kind of scene (night, dusk, day, inside, outside), read from its scene heading, lighting preset or prompt words.');
  lines.push('- **Names:** trademark-style names (Portra, Ektar, CineStill) are labels with "-inspired" in them and a generic description; a prompt never names a brand.');
  lines.push('');
  lines.push('## What real pictures taught us');
  lines.push('');
  lines.push('- Looks must say what has to be **visible**. "Gentle" and "controlled" wording drew nothing in real pictures of Bloom and Halation, which now ask for the effect plainly; the gentle Light Leak wording already shows, and a firmer one drew heavier leaks than wanted.');
  lines.push('- **Test one look per picture, with one shot in the project.** A shot is anchored on the picture of the shot before it, so a look (or its absence) can carry from one shot to the next and hide or fake the effect of the look being tested.');
  lines.push('- On real video clips (VEO Studio, one scene, eight seconds) Noir, Amber and Light Leak held from the first frame to the last; the clip keeps the grade of the picture it starts from.');
  lines.push('');
  lines.push('## The style test set');
  lines.push('');
  lines.push('Render every look on the same fixed scenes to compare them. Use `node scripts/look-tools/film-look-test-set.mjs --looks amber,noir --scenes night-street` (it needs the editor open and spends credits; `--dry-run` lists what it would make). Each picture is made as the only shot of a scratch project.');
  lines.push('');
  lines.push('| Scene | Prompt | Why this scene |');
  lines.push('|---|---|---|');
  for (const scene of FILM_LOOK_TEST_SCENES) lines.push(`| \`${scene.id}\` | ${cell(scene.prompt)} | ${cell(scene.why)} |`);
  for (const type of FILM_LOOK_TYPES) {
    const looks = FILM_LOOKS.filter((look) => look.type === type.id);
    lines.push('');
    lines.push(`## ${type.label} (${looks.length})`);
    lines.push('');
    const cap = MAX_LAYERS_PER_TYPE[type.id];
    lines.push(`${type.note}${cap ? ` Up to ${cap} at once.` : ''}`);
    lines.push('');
    lines.push('| Look | Id | What it must show | What it must not turn into |');
    lines.push('|---|---|---|---|');
    for (const look of looks) lines.push(`| ${cell(look.label)} | \`${look.id}\` | ${cell(look.prompt)} | ${cell(look.avoid)} |`);
  }
  lines.push('');
  return lines.join('\n');
};
