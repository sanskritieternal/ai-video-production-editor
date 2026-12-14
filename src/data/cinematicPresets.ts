/**
 * Cinematic presets (APP-188): a shot type, a camera movement and, where it matters, a lens set in one choice.
 * Every id comes from shotPresetIds.ts. Movements the app's own live tests found weak (the ones that carry a
 * note or caveat there) are not used. Labels and notes are our own wording.
 * Starters are suggestions for a genre: three per genre, shown first when the project genre matches.
 */
import { WORLD_GENRE_GROUPS } from './worldChipLists.ts';
import { genrePieces, matchGenre } from './genreMatch.ts';

export type CinematicPreset = {
  id: string;
  label: string;
  group: string;
  /** One line shown as the option tooltip. */
  note: string;
  shotTypePresetId: string;
  cameraMovementPreset: string;
  lensPresetId?: string;
};

export type GenreStarter = CinematicPreset & { genreId: string };

const p = (group: string, id: string, label: string, shotTypePresetId: string, cameraMovementPreset: string, lensPresetId: string | undefined, note: string): CinematicPreset => ({
  id, label, group, note, shotTypePresetId, cameraMovementPreset, ...(lensPresetId ? { lensPresetId } : {}),
});

export const CINEMATIC_PRESETS: CinematicPreset[] = [
  p('Portrait and emotion', 'emotional-push-in', 'Emotional push-in', 'medium', 'dolly-in', '85mm', 'A slow push toward a face as the feeling builds.'),
  p('Portrait and emotion', 'micro-push-in', 'Quiet push-in', 'medium_closeup', 'dolly-in', '85mm', 'A small, gentle push for a private moment.'),
  p('Portrait and emotion', 'emotional-pullback', 'Emotional pull-back', 'closeup', 'dolly-out', '85mm', 'Starts on a face and slowly backs away, leaving the person alone in the space.'),
  p('Portrait and emotion', 'romantic-orbit', 'Romantic orbit', 'closeup', 'orbit', '85mm', 'A slow circle around a face in a close frame.'),
  p('Portrait and emotion', 'intimate-handheld', 'Intimate handheld', 'medium_closeup', 'handheld', '50mm', 'Close and slightly alive, like someone standing next to the character.'),

  p('Power and hero', 'power-reveal', 'Power reveal', 'low_angle', 'dolly-in', '24mm', 'Low camera pushing in on a figure who takes up the frame.'),
  p('Power and hero', 'low-angle-orbit', 'Low-angle orbit', 'low_angle', 'orbit', '35mm', 'Circles a figure from below to make them look monumental.'),
  p('Power and hero', 'hero-360', 'Hero 360', 'medium', 'tracking-360', '35mm', 'The camera circles a moving subject and keeps them framed.'),
  p('Power and hero', 'warrior-arc', 'Warrior arc', 'low_angle', 'arc-right', '28mm', 'A curved move in toward a ready, confident figure.'),

  p('Reveal and scale', 'epic-landscape-reveal', 'Epic landscape reveal', 'extreme_wide', 'crane-up', '24mm', 'Rises over the horizon to show how large the place is.'),
  p('Reveal and scale', 'pull-back-reveal', 'Pull-back reveal', 'wide', 'pull-back-reveal', '28mm', 'Backs away to show what surrounds the first frame.'),
  p('Reveal and scale', 'ground-to-sky', 'Ground to sky', 'low_angle', 'tilt-up', '20mm', 'Starts low and tilts up to a tall building, tree or sky.'),
  p('Reveal and scale', 'ground-to-rise', 'Ground to rise', 'wide', 'pedestal-up', '28mm', 'The camera lifts straight up from the ground to see over what blocked the view.'),
  p('Reveal and scale', 'symmetrical-push', 'Symmetrical push', 'wide', 'dolly-in', '24mm', 'A centred push through a hall, gate or corridor. Say "centred, symmetrical" in the motion text.'),
  p('Reveal and scale', 'corridor-retreat', 'Corridor retreat', 'wide', 'dolly-out', '24mm', 'Backs away down a corridor or street, centred.'),

  p('Follow and chase', 'suspense-follow', 'Suspense follow', 'medium', 'follow-shot', '35mm', 'Close behind a walking character, who stays slightly ahead of the camera.'),
  p('Follow and chase', 'action-chase', 'Action chase', 'full_body', 'follow-shot', '28mm', 'Follows a running figure from behind. Add "handheld" in the motion text for more roughness.'),
  p('Follow and chase', 'side-tracking-walk', 'Side-tracking walk', 'full_body', 'side-tracking', '40mm', 'Travels beside a walking character, keeping a side view.'),
  p('Follow and chase', 'lead-shot-approach', 'Lead shot', 'medium', 'lead-shot', '35mm', 'Moves in front of a walking character and faces back at them.'),

  p('Nature and aerial', 'aerial-rise-reveal', 'Aerial rise reveal', 'extreme_wide', 'aerial-rise', '24mm', 'A drone-style climb that opens up the whole location.'),
  p('Nature and aerial', 'aerial-orbit', 'Aerial orbit', 'extreme_wide', 'orbit', '24mm', 'Circles a landmark or landscape feature from above.'),
  p('Nature and aerial', 'drone-flythrough', 'Drone fly-through', 'extreme_wide', 'fpv-drone', '20mm', 'A fast swooping flight through a location. Not yet tested here, so it may need a retry.'),
  p('Nature and aerial', 'river-journey', 'River journey', 'wide', 'side-tracking', '28mm', 'A low sideways travel along water or a path.'),

  p('Macro and detail', 'botanical-slide', 'Botanical slide', 'extreme_closeup', 'truck-right', 'macro-100', 'A slow sideways slide past a flower, leaf or small object.'),
  p('Macro and detail', 'macro-slow-push', 'Macro slow push', 'extreme_closeup', 'dolly-in', 'macro-100', 'A tiny forward move into a detail.'),
  p('Macro and detail', 'detail-parallax', 'Detail parallax', 'b_roll', 'parallax', '50mm', 'Foreground and background shift at different speeds, giving a small object depth.'),

  p('Dialogue and calm', 'interview-hold', 'Interview hold', 'medium', 'none', '85mm', 'A steady frame for someone speaking to the camera.'),
  p('Dialogue and calm', 'dialogue-over-shoulder', 'Dialogue over the shoulder', 'ots', 'none', '50mm', 'A steady over-the-shoulder frame for a conversation.'),
  p('Dialogue and calm', 'locked-atmosphere', 'Locked atmosphere', 'wide', 'none', '35mm', 'A still wide frame that lets the place breathe.'),
];

export type GenreStarterGroup = {
  genreId: string;
  /** Shown in the picker as "Starters for <label>". */
  label: string;
  /** Names of the project genre chip groups this genre covers. */
  chipGroups: string[];
  /** Words that also count as a match in a genre written by hand. */
  keywords: string[];
};

export const GENRE_STARTER_GROUPS: GenreStarterGroup[] = [
  { genreId: 'horror', label: 'horror and thriller', chipGroups: ['Horror and thriller'], keywords: ['horror', 'thriller', 'slasher', 'suspense'] },
  { genreId: 'action', label: 'action and adventure', chipGroups: ['Action and adventure'], keywords: ['action', 'adventure', 'martial', 'chase'] },
  { genreId: 'historical', label: 'historical and period', chipGroups: ['Historical and period'], keywords: ['historical', 'period', 'epic', 'western', 'medieval', 'ancient'] },
  { genreId: 'scifi', label: 'sci-fi', chipGroups: ['Sci-fi'], keywords: ['sci-fi', 'science fiction', 'space', 'cyberpunk', 'futur'] },
  { genreId: 'fantasy', label: 'fantasy', chipGroups: ['Fantasy'], keywords: ['fantasy', 'fairy', 'magic'] },
  { genreId: 'animation', label: 'animation and family', chipGroups: ['Animation and family'], keywords: ['animation', 'animated', 'cartoon', 'anime', 'kids', 'bedtime'] },
  { genreId: 'nature', label: 'nature and wildlife', chipGroups: ['Nature and scenic'], keywords: ['nature', 'wildlife', 'landscape', 'underwater', 'botanical', 'scenic'] },
  { genreId: 'noir', label: 'crime and noir', chipGroups: ['Crime and noir'], keywords: ['noir', 'crime', 'detective', 'heist', 'gangster', 'spy'] },
  { genreId: 'drama', label: 'drama and romance', chipGroups: ['Drama and romance'], keywords: ['drama', 'romance', 'romantic', 'coming-of-age', 'slice of life'] },
];

const s = (genreId: string, id: string, label: string, shotTypePresetId: string, cameraMovementPreset: string, lensPresetId: string | undefined, note: string): GenreStarter => ({
  ...p(`Starters for ${genreId}`, `${genreId}-${id}`, label, shotTypePresetId, cameraMovementPreset, lensPresetId, note), genreId,
});

export const GENRE_STARTERS: GenreStarter[] = [
  s('horror', 'corridor', 'Unseen corridor', 'wide', 'dolly-in', '35mm', 'A slow push down an empty corridor, holding on what is not yet visible.'),
  s('horror', 'behind-foreground', 'Threat behind the foreground', 'medium', 'arc-left', '50mm', 'A small arc that peeks around something in front of the lens.'),
  s('horror', 'realization', 'Sudden realization', 'closeup', 'dolly-in', '70mm', 'A tight push on a face at the moment it understands.'),

  s('action', 'geography', 'Battlefield geography', 'extreme_wide', 'pull-back-reveal', '24mm', 'A high pull-back that shows where everyone stands.'),
  s('action', 'hero-advance', 'Hero advances', 'medium', 'backward-tracking', '28mm', 'The camera backs away as the hero walks toward it.'),
  s('action', 'alley-chase', 'Chase through an alley', 'medium_long', 'follow-shot', '28mm', 'Close behind a runner, with the route clear ahead.'),

  s('historical', 'city-dawn', 'City at dawn', 'extreme_wide', 'pull-back-reveal', '24mm', 'A wide pull-back over a settlement as the day starts.'),
  s('historical', 'royal-entrance', 'Royal entrance', 'wide', 'dolly-in', '28mm', 'A centred, steady push toward a doorway or throne.'),
  s('historical', 'artifact', 'Relic or object', 'insert', 'dolly-in', 'macro-100', 'A slow push in onto an old object, held on its shape and surface. The object lies completely still and nobody touches it: no hand, no fingers, no person enters the frame. Only the camera moves.'),

  s('scifi', 'station-reveal', 'Station reveal', 'extreme_wide', 'orbit-reveal', '24mm', 'Circles a ship or station and shows more of it as it goes.'),
  s('scifi', 'cockpit', 'Cockpit tension', 'closeup', 'dolly-in', '35mm', 'A slow push on a pilot or console under strain.'),
  s('scifi', 'cosmic-pullback', 'Cosmic pull-back', 'extreme_wide', 'dolly-out', '35mm', 'Backs away until the object is small against the stars.'),

  s('fantasy', 'grove-reveal', 'Hidden grove reveal', 'wide', 'arc-right', '28mm', 'A curved move past foreground leaves that opens onto an enchanted place.'),
  s('fantasy', 'citadel', 'Floating citadel', 'extreme_wide', 'crane-up', '24mm', 'Rises to show a vast place hanging in the sky.'),
  s('fantasy', 'portal-approach', 'Portal approach', 'wide', 'dolly-in', '24mm', 'A slow push toward a gate or doorway to another place.'),

  s('animation', 'hero-silhouette', 'Hero silhouette', 'low_angle', 'dolly-in', '35mm', 'A low push onto a clear, iconic pose.'),
  s('animation', 'storybook-landscape', 'Storybook landscape', 'extreme_wide', 'parallax', '28mm', 'Layers of scenery slide past each other like a pop-up book.'),
  s('animation', 'quiet-ending', 'Quiet ending', 'medium', 'dolly-out', '50mm', 'A soft pull-back to close a scene.'),

  s('nature', 'distance-follow', 'Follow from a distance', 'wide', 'side-tracking', '200mm', 'A long lens travelling beside an animal without disturbing it.'),
  s('nature', 'habitat-reveal', 'Habitat reveal', 'extreme_wide', 'crane-up', '35mm', 'Rises above the animal to show where it lives.'),
  s('nature', 'patient-detail', 'Patient detail', 'closeup', 'none', '200mm', 'A still long-lens frame on a face or a feather.'),

  s('noir', 'alley', 'Alley approach', 'wide', 'dolly-in', '35mm', 'A slow push into a wet, narrow street.'),
  s('noir', 'interrogation', 'Interrogation', 'medium_closeup', 'none', '50mm', 'A steady frame that lets the silence do the work.'),
  s('noir', 'surveillance', 'Surveillance', 'high_angle', 'pan-right', '85mm', 'A long lens looking down and sliding across a street.'),

  s('drama', 'quiet-closeup', 'Quiet close-up', 'closeup', 'dolly-in', '85mm', 'A slow push on someone deciding what to say.'),
  s('drama', 'walk-and-talk', 'Walk and talk', 'two_shot', 'backward-tracking', '35mm', 'The camera backs away in front of two people walking and talking.'),
  s('drama', 'reaction', 'Reaction hold', 'reaction', 'none', '85mm', 'A steady frame on the listener.'),
];

const chipsOf = (group: GenreStarterGroup): Set<string> => {
  const names = new Set<string>();
  for (const chipGroup of WORLD_GENRE_GROUPS) {
    if (group.chipGroups.includes(chipGroup.label)) chipGroup.items.forEach((item) => names.add(item.toLowerCase()));
  }
  return names;
};

/** The genre ids a project genre text matches: by chip name (the text is split at commas, semicolons and slashes) or by keyword. */
export const matchGenreIds = (genreText: string | undefined): string[] => {
  const text = (genreText || '').toLowerCase().trim();
  if (!text) return [];
  const pieces = genrePieces(text);
  const byKeyword = new Set(matchGenre(text, GENRE_STARTER_GROUPS).map((group) => group.genreId));
  return GENRE_STARTER_GROUPS.filter((group) => {
    const chips = chipsOf(group);
    return pieces.some((piece) => chips.has(piece)) || byKeyword.has(group.genreId);
  }).map((group) => group.genreId);
};

export const findCinematicPreset = (id: string | undefined): CinematicPreset | undefined =>
  CINEMATIC_PRESETS.find((preset) => preset.id === id) || GENRE_STARTERS.find((preset) => preset.id === id);
