/**
 * Ids and display names of the per-shot presets (camera, lens, camera movement, shot type,
 * lighting), without the preview images the editor attaches to them. Kept free of asset imports
 * so the agent tools and the package importer can check what they are given and so tests run
 * in plain Node. `shotPresetIds.test.ts` fails when these lists drift from the editor's own.
 */
import { COMPOSITION_PRESETS } from './compositionData.ts';
import { WEATHER_PRESETS } from './weatherData.ts';
import { EYELINE_PRESETS, SCREEN_SIDE_PRESETS } from './eyelineData.ts';

export type PresetOption = { id: string; label: string };

export const CAMERA_PRESET_OPTIONS: PresetOption[] = [
  { id: 'auto', label: 'Auto (No Camera Hint)' },
  { id: 'arri-alexa35', label: 'ARRI Alexa 35' },
  { id: 'red-vraptor', label: 'RED V-Raptor 8K' },
  { id: 'sony-venice2', label: 'Sony Venice 2' },
  { id: 'blackmagic-6k', label: 'Blackmagic 6K' },
  { id: 'film-35mm', label: '35mm Film' },
  { id: 'film-16mm', label: '16mm Film' },
  { id: 'imax-70mm', label: 'IMAX 70mm' },
  { id: 'iphone-15', label: 'iPhone 15 Pro' },
];

export const LENS_PRESET_OPTIONS: PresetOption[] = [
  { id: 'auto', label: 'Auto (No Lens Hint)' },
  { id: '14mm', label: '14mm Ultra Wide' },
  { id: '20mm', label: '20mm Wide' },
  { id: '24mm', label: '24mm Wide' },
  { id: '28mm', label: '28mm Wide' },
  { id: '35mm', label: '35mm' },
  { id: '40mm', label: '40mm' },
  { id: '50mm', label: '50mm' },
  { id: '65mm', label: '65mm' },
  { id: '70mm', label: '70mm' },
  { id: '85mm', label: '85mm Portrait' },
  { id: 'macro-100', label: '100mm Macro' },
  { id: '135mm', label: '135mm Telephoto' },
  { id: '200mm', label: '200mm Telephoto' },
  { id: 'anamorphic-40', label: '40mm Anamorphic 2x' },
  { id: 'tilt-shift-45', label: '45mm Tilt-Shift' },
  { id: 'probe-24', label: '24mm Probe Macro' },
  { id: 'vintage-58', label: '58mm Vintage' },
  { id: 'fisheye-8', label: '8mm Fisheye' },
];

/** The camera-movement presets, with the prompt text each adds. The editor reads this list. */
export const CAMERA_MOVEMENT_PRESETS: Array<PresetOption & { prompt: string; group?: string; note?: string; caveat?: string }> = [
  { id: 'none', label: 'No Movement', prompt: '', group: 'Still' },
  { id: 'zoom-in', label: 'Zoom In', prompt: 'slow zoom in', group: 'Push and pull' },
  { id: 'zoom-out', label: 'Zoom Out', prompt: 'slow zoom out', group: 'Push and pull' },
  { id: 'dolly-in', label: 'Dolly In', prompt: 'slow dolly in', group: 'Push and pull' },
  { id: 'dolly-out', label: 'Dolly Out', prompt: 'slow dolly out', group: 'Push and pull' },
  { id: 'crash-zoom', label: 'Crash Zoom', prompt: 'crash zoom, very fast abrupt zoom in on the subject', group: 'Push and pull' },
  { id: 'snap-zoom', label: 'Snap Zoom', prompt: 'snap zoom, quick abrupt zoom toward the subject', group: 'Push and pull' },
  { id: 'whip-zoom', label: 'Whip Zoom', prompt: 'whip zoom, rapid energetic zoom change', group: 'Push and pull' },
  { id: 'pull-back-reveal', label: 'Pull Back Reveal', prompt: 'camera pulls back to reveal the surroundings outside the first frame', group: 'Push and pull' },
  { id: 'pan-left', label: 'Pan Left', prompt: 'smooth pan left', group: 'Pan and tilt' },
  { id: 'pan-right', label: 'Pan Right', prompt: 'smooth pan right', group: 'Pan and tilt' },
  { id: 'pan-up', label: 'Pan Up', prompt: 'smooth pan up', group: 'Pan and tilt' },
  { id: 'pan-down', label: 'Pan Down', prompt: 'smooth pan down', group: 'Pan and tilt' },
  { id: 'tilt-up', label: 'Tilt Up', prompt: 'gentle tilt up', group: 'Pan and tilt' },
  { id: 'tilt-down', label: 'Tilt Down', prompt: 'gentle tilt down', group: 'Pan and tilt' },
  { id: 'whip-pan', label: 'Whip Pan', prompt: 'whip pan, extremely fast pan with strong motion blur', group: 'Pan and tilt' },
  { id: 'pan-reveal', label: 'Pan Reveal', prompt: 'horizontal pan that uncovers the subject as the camera turns', group: 'Pan and tilt', note: 'Tested with VEO Studio: the camera turned only slightly, from a close-up and from a high wide frame.' },
  { id: 'tilt-reveal', label: 'Tilt Reveal', prompt: 'camera tilts vertically to reveal what lies above the starting frame', group: 'Pan and tilt' },
  { id: 'truck-left', label: 'Truck Left', prompt: 'camera truck left', group: 'Side, arc and orbit' },
  { id: 'truck-right', label: 'Truck Right', prompt: 'camera truck right', group: 'Side, arc and orbit' },
  { id: 'orbit', label: 'Orbit', prompt: 'slow orbital move around subject', group: 'Side, arc and orbit' },
  { id: 'arc-left', label: 'Arc Left', prompt: 'camera arcs left around the subject on a curved path', group: 'Side, arc and orbit' },
  { id: 'arc-right', label: 'Arc Right', prompt: 'camera arcs right around the subject on a curved path', group: 'Side, arc and orbit' },
  { id: 'orbit-reveal', label: 'Orbit Reveal', prompt: 'camera arcs around the subject, revealing hidden details and the scenery behind', group: 'Side, arc and orbit' },
  { id: 'orbit-clockwise', label: 'Orbit Clockwise', prompt: 'camera orbits clockwise around the subject in a smooth circular path, subject stays centered', group: 'Side, arc and orbit', note: 'Tested with VEO Studio: followed once, the camera circles the subject. Clockwise as seen from above (the direction on screen was not measured). The model does not control how far the camera turns: the extent is only a hint, the direction is what the prompt carries.' },
  { id: 'orbit-counter-clockwise', label: 'Orbit Counter-Clockwise', prompt: 'camera orbits counter-clockwise around the subject in a smooth circular path, subject stays centered', group: 'Side, arc and orbit', note: 'Tested with VEO Studio: followed once, the camera circles the subject the opposite way to Orbit Clockwise. Counter-clockwise as seen from above. The model does not control how far the camera turns: the extent is only a hint, the direction is what the prompt carries.' },
  { id: 'orbit-quarter', label: 'Orbit Quarter Circle', prompt: 'camera orbits around the subject for about a quarter of a circle, ending at the subject\'s side', group: 'Side, arc and orbit', note: 'Not tested with a video model yet. The model does not control how far the camera turns: the extent is only a hint, the direction is what the prompt carries.' },
  { id: 'orbit-half', label: 'Orbit Half Circle', prompt: 'camera orbits around the subject for about half a circle, ending on the opposite side', group: 'Side, arc and orbit', note: 'Not tested with a video model yet. The model does not control how far the camera turns: the extent is only a hint, the direction is what the prompt carries.' },
  { id: 'spiral-up', label: 'Spiral Up', prompt: 'camera circles the subject while rising in a spiral, looking down more as it climbs', group: 'Side, arc and orbit', note: 'Tested with VEO Studio: followed once, the camera rises toward an overhead view, with some roll; it can end steeper than a gentle spiral. The model does not control how far the camera turns: the extent is only a hint, the direction is what the prompt carries.' },
  { id: 'spiral-in', label: 'Spiral In', prompt: 'camera spirals inward, circling the subject and moving steadily closer', group: 'Side, arc and orbit', note: 'Not tested with a video model yet. The model does not control how far the camera turns: the extent is only a hint, the direction is what the prompt carries.' },
  { id: 'parallax', label: 'Parallax', prompt: 'parallax camera move, foreground and background shift at different speeds for depth', group: 'Side, arc and orbit' },
  { id: 'crane-up', label: 'Crane Up', prompt: 'crane up, camera rises smoothly, revealing more of the scene', group: 'Vertical and aerial' },
  { id: 'crane-down', label: 'Crane Down', prompt: 'crane down, camera descends smoothly toward the subject', group: 'Vertical and aerial', note: 'Tested with VEO Studio: from a close-up portrait there was no clear descent, from a high wide frame it came down to street level.', caveat: 'needs a high or wide frame' },
  { id: 'jib-up', label: 'Jib Up', prompt: 'jib up, camera sweeps upward in a gentle arc', group: 'Vertical and aerial' },
  { id: 'jib-down', label: 'Jib Down', prompt: 'jib down, camera sweeps downward in a gentle arc', group: 'Vertical and aerial' },
  { id: 'pedestal-up', label: 'Pedestal Up', prompt: 'pedestal up, camera rises straight up, viewing direction unchanged', group: 'Vertical and aerial' },
  { id: 'pedestal-down', label: 'Pedestal Down', prompt: 'pedestal down, camera lowers straight down, viewing direction unchanged', group: 'Vertical and aerial' },
  { id: 'aerial-rise', label: 'Aerial Rise', prompt: 'aerial rise, drone climbs to reveal a wider view of the location', group: 'Vertical and aerial' },
  { id: 'aerial-descent', label: 'Aerial Descent', prompt: 'aerial descent, drone descends toward the subject', group: 'Vertical and aerial', note: 'Tested with VEO Studio: from a close-up portrait the frame barely changed, from a high wide frame it came down to street level behind the subject.', caveat: 'needs a high or wide frame' },
  { id: 'drone-top-down', label: 'Drone Top-Down Tracking', prompt: 'drone tracks the subject from directly above, camera pointing straight down, top-down view', group: 'Vertical and aerial', note: 'Tested with VEO Studio: followed once from a close eye-level frame, the camera rose and tilted to a straight-down view of the street; the subject ended at the bottom edge of the frame, not centred under the camera.' },
  { id: 'drone-flyover', label: 'Drone Flyover', prompt: 'drone flies forward low over the landscape, ground passing below, camera looking ahead', group: 'Vertical and aerial', note: 'Not tested with a video model yet.' },
  { id: 'low-angle-rise', label: 'Low-Angle Rise', prompt: 'camera starts at a low angle and rises, emphasising the height of the subject', group: 'Vertical and aerial' },
  { id: 'handheld', label: 'Handheld', prompt: 'handheld camera, subtle micro jitters', group: 'Handheld and shake' },
  { id: 'camera-shake', label: 'Camera Shake', prompt: 'noticeable camera shake, impact vibration', group: 'Handheld and shake' },
  { id: 'fpv-drone', label: 'FPV Drone', prompt: 'fast FPV drone flight through the location, agile swooping movement', group: 'Handheld and shake' },
  { id: 'fpv-dive', label: 'FPV Dive', prompt: 'FPV drone dives steeply toward the subject, fast descent, then levels out', group: 'Handheld and shake', note: 'Tested with VEO Studio: only partly followed in two tries; one drew a drone into the frame with blur, the other rose to a top-down view instead of diving.' },
  { id: 'fpv-gap-pass', label: 'FPV Gap Pass', prompt: 'FPV drone flies fast through a narrow gap between two objects, then opens out on the far side', group: 'Handheld and shake', note: 'Not tested with a video model yet. The model may not keep the path clear of the objects.' },
  { id: 'fpv-close-pass', label: 'FPV Close Pass', prompt: 'FPV drone sweeps past the subject at close range, fast, then flies on', group: 'Handheld and shake', note: 'Not tested with a video model yet. The model may not keep the path clear of the subject.' },
  { id: 'shoulder-follow', label: 'Shoulder Follow', prompt: 'shoulder-mounted camera follows the subject, natural slight sway', group: 'Handheld and shake', note: 'Tested with VEO Studio: the frame stayed almost still in two tries (a close-up and a view from behind the subject).' },
  { id: 'snorricam', label: 'Snorricam', prompt: 'snorricam, camera fixed to the actor and facing them, face steady while the background moves', group: 'Handheld and shake' },
  { id: 'side-tracking', label: 'Side Tracking', prompt: 'side tracking shot, camera travels parallel to the subject keeping a side view', group: 'Tracking and follow' },
  { id: 'backward-tracking', label: 'Backward Tracking', prompt: 'camera moves backward facing the subject, keeping pace as they walk toward it', group: 'Tracking and follow' },
  { id: 'forward-tracking', label: 'Forward Tracking', prompt: 'camera moves forward in the direction the subject is travelling', group: 'Tracking and follow', note: 'Tested with VEO Studio: the frame stayed the same from a close-up and drifted forward only slowly from behind the subject.' },
  { id: 'lead-shot', label: 'Lead Shot', prompt: 'camera travels in front of the moving subject, facing back toward them', group: 'Tracking and follow' },
  { id: 'follow-shot', label: 'Follow Shot', prompt: 'camera follows closely behind the moving subject', group: 'Tracking and follow' },
  { id: 'tracking-360', label: '360 Tracking', prompt: '360 tracking, camera circles the moving subject while keeping them framed', group: 'Tracking and follow' },
  { id: 'slow-motion', label: 'Slow Motion', prompt: 'slow motion, the action appears slowed down', group: 'Speed and time', note: 'Tested with VEO Studio: no measurable change of pace in two tries (a close-up and a wide frame).' },
  { id: 'speed-ramp', label: 'Speed Ramp', prompt: 'speed ramp, playback shifts between normal speed and slow motion within the shot', group: 'Speed and time', note: 'Tested with VEO Studio: no measurable change of pace in two tries (a close-up and a wide frame).' },
  { id: 'time-lapse', label: 'Time-lapse', prompt: 'time-lapse, rapid playback of change over a long period', group: 'Speed and time' },
  { id: 'hyperlapse', label: 'Hyperlapse', prompt: 'hyperlapse, camera glides forward through the scene in fast time-lapse', group: 'Speed and time' },
  { id: 'bullet-time', label: 'Bullet Time', prompt: 'bullet time, action nearly frozen while the camera moves around the subject', group: 'Speed and time', note: 'Tested with VEO Studio: the camera orbits, but nothing freezes.' },
  { id: 'pov-hands', label: 'POV Hands in Frame', prompt: 'first-person view, the viewer\'s own hands visible at the bottom of the frame', group: 'POV and subjective', note: 'Tested with VEO Studio: followed once, the viewer hands stay in the bottom of the frame; the camera itself hardly moves.' },
  { id: 'pov-walking', label: 'POV Walking', prompt: 'first-person view walking forward, natural head bob, hands not visible', group: 'POV and subjective', note: 'Tested with VEO Studio: not followed, the shot stayed third-person with a slow creep toward the subject and no steps.' },
  { id: 'pov-driving', label: 'POV Driving', prompt: 'first-person view from the driver seat, hands on the wheel, road ahead through the windshield', group: 'POV and subjective', note: 'Not tested with a video model yet.' },
  { id: 'pov-visor', label: 'POV Through a Visor', prompt: 'first-person view through a helmet visor, curved glass edges and faint reflections at the frame border', group: 'POV and subjective', note: 'Not tested with a video model yet.' },
  { id: 'pov-swimming', label: 'POV Swimming', prompt: 'first-person swimming view, water line rising and falling across the frame, arms entering the water', group: 'POV and subjective', note: 'Not tested with a video model yet.' },
  { id: 'pov-handlebars', label: 'POV Over the Handlebars', prompt: 'first-person view over the handlebars of a bike, hands on the grips, road ahead', group: 'POV and subjective', note: 'Not tested with a video model yet.' },
  { id: 'pov-peephole', label: 'POV Peephole', prompt: 'view through a door peephole, circular fisheye frame with dark edges, distorted wide view', group: 'POV and subjective', note: 'Not tested with a video model yet.' },
  { id: 'pov-binoculars', label: 'POV Binoculars', prompt: 'view through binoculars, two overlapping round frames with dark edges, magnified slightly shaky image', group: 'POV and subjective', note: 'Not tested with a video model yet.' },
  { id: 'pov-night-vision', label: 'Night-Vision Look', prompt: 'night-vision look, green-tinted grainy image, bright light sources bloom, dark shadows', group: 'POV and subjective', note: 'Tested with VEO Studio: followed once, green grainy look with bright blooms.' },
  { id: 'pov-thermal', label: 'Thermal Look', prompt: 'thermal imaging look, false-colour heat image, warm bodies bright against a cool background', group: 'POV and subjective', note: 'Not tested with a video model yet.' },
  { id: 'pov-bodycam', label: 'Bodycam', prompt: 'chest-mounted body camera view, wide lens, rough sway as the wearer moves, low-fidelity video look', group: 'POV and subjective', note: 'Not tested with a video model yet.' },
  { id: 'pov-dashcam', label: 'Dashcam', prompt: 'fixed dashboard camera view through the windshield, road ahead, wide lens, steady and slightly compressed', group: 'POV and subjective', note: 'Not tested with a video model yet.' },
];

export const SHOT_TYPE_PRESET_OPTIONS: PresetOption[] = [
  { id: 'closeup', label: 'Close Up' },
  { id: 'extreme_closeup', label: 'Macro / Extreme Close Up' },
  { id: 'medium', label: 'Medium Shot' },
  { id: 'full_body', label: 'Full Body' },
  { id: 'ots', label: 'Over The Shoulder' },
  { id: 'wide', label: 'Wide Shot' },
  { id: 'extreme_wide', label: 'Extreme Wide' },
  { id: 'low_angle', label: 'Low Angle' },
  { id: 'overhead', label: 'Overhead' },
  { id: 'b_roll', label: 'Detail / B-Roll' },
  { id: 'cowboy', label: 'Cowboy Shot' },
  { id: 'pov', label: 'Point of View' },
  { id: 'dutch', label: 'Dutch Angle' },
  { id: 'high_angle', label: 'High Angle' },
  { id: 'worms_eye', label: "Worm's Eye View" },
  { id: 'rack_focus', label: 'Rack Focus' },
  { id: 'dolly_zoom', label: 'Dolly Zoom' },
  { id: 'tracking', label: 'Tracking Shot' },
  { id: 'panning', label: 'Panning Shot' },
  { id: 'tilt', label: 'Tilt Shot' },
  { id: 'establishing', label: 'Establishing Shot' },
  { id: 'medium_closeup', label: 'Medium Close-Up' },
  { id: 'big_closeup', label: 'Big Close-Up' },
  { id: 'medium_long', label: 'Medium Long Shot' },
  { id: 'two_shot', label: 'Two-Shot' },
  { id: 'group', label: 'Group Shot' },
  { id: 'profile', label: 'Profile Shot' },
  { id: 'insert', label: 'Insert Shot' },
  { id: 'reaction', label: 'Reaction Shot' },
  { id: 'environmental_portrait', label: 'Environmental Portrait' },
  { id: 'frame_within_frame', label: 'Frame Within Frame' },
  { id: 'dirty_single', label: 'Dirty Single' },
  { id: 'knee_level', label: 'Knee-Level Camera' },
  { id: 'waist_level', label: 'Waist-Level Camera' },
];

export const LIGHTING_PRESET_OPTIONS: PresetOption[] = [
  { id: 'golden', label: 'Golden Hour' },
  { id: 'studio', label: 'Studio' },
  { id: 'cinematic', label: 'Cinematic Warm' },
  { id: 'neon', label: 'Neon / Cyberpunk' },
  { id: 'dramatic', label: 'Dramatic / Low Key' },
  { id: 'fantasy', label: 'Fantasy / Ethereal' },
  { id: 'natural', label: 'Natural / Window' },
  { id: 'rembrandt', label: 'Rembrandt' },
  { id: 'split', label: 'Split Lighting' },
  { id: 'butterfly', label: 'Butterfly' },
  { id: 'rim', label: 'Rim Lighting' },
  { id: 'silhouette', label: 'Silhouette' },
  { id: 'practical', label: 'Practical' },
  { id: 'volumetric', label: 'Volumetric' },
  { id: 'biolum', label: 'Bioluminescence' },
  { id: 'candle', label: 'Candlelight' },
  { id: 'hard', label: 'Hard Light' },
  { id: 'blue_hour', label: 'Blue Hour' },
  { id: 'chiaroscuro', label: 'Chiaroscuro' },
  { id: 'soft_mist', label: 'Soft Mist' },
  { id: 'even_daylight', label: 'Even Daylight' },
  { id: 'overcast', label: 'Overcast Light' },
  { id: 'sunrise', label: 'Sunrise / Dawn' },
  { id: 'sunset', label: 'Sunset / Dusk' },
  { id: 'moonlight', label: 'Moonlight' },
  { id: 'tungsten', label: 'Tungsten Light' },
  { id: 'fluorescent', label: 'Fluorescent Light' },
  { id: 'spotlight', label: 'Spotlight' },
  { id: 'high_key', label: 'High-Key Lighting' },
  { id: 'firelight', label: 'Firelight' },
  { id: 'color_gel', label: 'Colored Gel Lighting' },
  { id: 'loop', label: 'Loop Lighting' },
  { id: 'top', label: 'Top Lighting' },
  { id: 'underlight', label: 'Underlighting' },
  { id: 'bounce', label: 'Bounce Lighting' },
  { id: 'diffused', label: 'Diffused Light' },
  { id: 'direct_flash', label: 'Direct Flash' },
  { id: 'strobe', label: 'Strobe Lighting' },
  { id: 'laser', label: 'Laser Lighting' },
];

const fold = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, '');

/**
 * The preset id for what someone wrote: the id itself, the name shown in the editor
 * ("Dolly In", "ARRI Alexa 35", "24mm Wide"), or either with different case, spacing or
 * punctuation. `undefined` when nothing matches.
 */
export const resolvePresetId = (options: PresetOption[], value: string | undefined): string | undefined => {
  const written = (value || '').trim();
  if (!written) return undefined;
  const exact = options.find((option) => option.id === written || option.label === written);
  if (exact) return exact.id;
  const folded = fold(written);
  if (!folded) return undefined;
  return options.find((option) => fold(option.id) === folded || fold(option.label) === folded
    || ((option as PresetOption & { aliases?: string[] }).aliases || []).some((alias) => fold(alias) === folded))?.id;
};

/** Shot fields that hold a preset id the editor looks up exactly. */
export const SHOT_PRESET_FIELDS = {
  cameraPresetId: CAMERA_PRESET_OPTIONS,
  lensPresetId: LENS_PRESET_OPTIONS,
  cameraMovementPreset: CAMERA_MOVEMENT_PRESETS as PresetOption[],
  compositionPresetId: COMPOSITION_PRESETS as PresetOption[],
  weatherPresetId: WEATHER_PRESETS as PresetOption[],
  eyelinePresetId: EYELINE_PRESETS as PresetOption[],
  screenSideId: SCREEN_SIDE_PRESETS as PresetOption[],
} as const;
export type ShotPresetField = keyof typeof SHOT_PRESET_FIELDS;

export type UnknownPreset = { field: ShotPresetField; value: string };

/**
 * Rewrite the preset fields of a shot input to ids. A value that matches no preset is left as
 * written and reported: the editor then shows its default for that field.
 */
export const normalizeShotPresetFields = (input: Record<string, unknown>) => {
  const patch: Partial<Record<ShotPresetField, string>> = {};
  const unknown: UnknownPreset[] = [];
  for (const field of Object.keys(SHOT_PRESET_FIELDS) as ShotPresetField[]) {
    const value = input[field];
    if (typeof value !== 'string' || !value.trim()) continue;
    const id = resolvePresetId(SHOT_PRESET_FIELDS[field], value);
    // "My movements" (APP-189): ids the user's own movements got are valid here, they live in the user's browser storage, not in this list.
    if (!id && field === 'cameraMovementPreset' && /^custom-movement-\S+$/.test(value.trim())) patch[field] = value.trim();
    else if (id) patch[field] = id;
    else unknown.push({ field, value: value.trim() });
  }
  return { patch, unknown };
};

/** One line per unknown value, naming the shots that use it and the ids that would work. */
export const describeUnknownPresets = (entries: Array<UnknownPreset & { shot: number }>): string[] => {
  const groups = new Map<string, { field: ShotPresetField; value: string; shots: number[] }>();
  for (const entry of entries) {
    const key = `${entry.field}\u0000${entry.value}`;
    const group = groups.get(key) || { field: entry.field, value: entry.value, shots: [] };
    group.shots.push(entry.shot);
    groups.set(key, group);
  }
  return [...groups.values()].map((group) => {
    const shots = group.shots.length > 8 ? `${group.shots.slice(0, 8).join(', ')} and ${group.shots.length - 8} more` : group.shots.join(', ');
    const ids = SHOT_PRESET_FIELDS[group.field].map((option) => option.id).join(', ');
    return `${group.field} "${group.value}" matches no preset (shot ${shots}); it was kept as written and the editor will show its default. Use one of: ${ids}.`;
  });
};
