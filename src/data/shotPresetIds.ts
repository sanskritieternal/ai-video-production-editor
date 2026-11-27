/**
 * Ids and display names of the per-shot presets (camera, lens, camera movement, shot type,
 * lighting), without the preview images the editor attaches to them. Kept free of asset imports
 * so the agent tools and the package importer can check what they are given and so tests run
 * in plain Node. `shotPresetIds.test.ts` fails when these lists drift from the editor's own.
 */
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
  { id: '24mm', label: '24mm Wide' },
  { id: '35mm', label: '35mm' },
  { id: '50mm', label: '50mm' },
  { id: '85mm', label: '85mm Portrait' },
  { id: '135mm', label: '135mm Telephoto' },
  { id: 'anamorphic-40', label: '40mm Anamorphic 2x' },
  { id: 'tilt-shift-45', label: '45mm Tilt-Shift' },
  { id: 'probe-24', label: '24mm Probe Macro' },
  { id: 'vintage-58', label: '58mm Vintage' },
];

/** The camera-movement presets, with the prompt text each adds. The editor reads this list. */
export const CAMERA_MOVEMENT_PRESETS: Array<PresetOption & { prompt: string }> = [
  { id: 'none', label: 'No Movement', prompt: '' },
  { id: 'zoom-in', label: 'Zoom In', prompt: 'slow zoom in' },
  { id: 'zoom-out', label: 'Zoom Out', prompt: 'slow zoom out' },
  { id: 'pan-left', label: 'Pan Left', prompt: 'smooth pan left' },
  { id: 'pan-right', label: 'Pan Right', prompt: 'smooth pan right' },
  { id: 'pan-up', label: 'Pan Up', prompt: 'smooth pan up' },
  { id: 'pan-down', label: 'Pan Down', prompt: 'smooth pan down' },
  { id: 'tilt-up', label: 'Tilt Up', prompt: 'gentle tilt up' },
  { id: 'tilt-down', label: 'Tilt Down', prompt: 'gentle tilt down' },
  { id: 'dolly-in', label: 'Dolly In', prompt: 'slow dolly in' },
  { id: 'dolly-out', label: 'Dolly Out', prompt: 'slow dolly out' },
  { id: 'truck-left', label: 'Truck Left', prompt: 'camera truck left' },
  { id: 'truck-right', label: 'Truck Right', prompt: 'camera truck right' },
  { id: 'orbit', label: 'Orbit', prompt: 'slow orbital move around subject' },
  { id: 'handheld', label: 'Handheld', prompt: 'handheld camera, subtle micro jitters' },
  { id: 'camera-shake', label: 'Camera Shake', prompt: 'noticeable camera shake, impact vibration' },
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
  { id: 'rack_focus', label: 'Rack Focus' },
  { id: 'dolly_zoom', label: 'Dolly Zoom' },
  { id: 'tracking', label: 'Tracking Shot' },
  { id: 'panning', label: 'Panning Shot' },
  { id: 'tilt', label: 'Tilt Shot' },
  { id: 'establishing', label: 'Establishing Shot' },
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
  return options.find((option) => fold(option.id) === folded || fold(option.label) === folded)?.id;
};

/** Shot fields that hold a preset id the editor looks up exactly. */
export const SHOT_PRESET_FIELDS = {
  cameraPresetId: CAMERA_PRESET_OPTIONS,
  lensPresetId: LENS_PRESET_OPTIONS,
  cameraMovementPreset: CAMERA_MOVEMENT_PRESETS as PresetOption[],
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
    if (id) patch[field] = id;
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
