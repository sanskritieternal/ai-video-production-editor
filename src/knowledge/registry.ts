/**
 * The Cinematic Knowledge registry (Release 2): one place that knows every library the shot tools use, by kind and stable id.
 *
 * It does not copy the libraries. It reads them where they live (the shot, lens, camera, movement and lighting id lists in
 * data/shotPresetIds.ts, and the composition and weather lists in data/) and adds what was missing:
 *   - one resolver: any wording a person or an agent uses ("Dolly In", "rule of thirds", "thirds") finds the entry by id, label or alias;
 *   - a conflict table: pairs of choices that work against each other, as data, so the editor, the agent tools and the tests all
 *     say the same thing;
 *   - the vocabulary the Director may use, taken from the libraries instead of a shorter copy;
 *   - the words a shot's composition, weather and focal length add to a picture prompt.
 * Plain TypeScript with no asset imports, so everything here runs in tests and in the agent tools.
 */
import {
  CAMERA_MOVEMENT_PRESETS, CAMERA_PRESET_OPTIONS, LENS_PRESET_OPTIONS, LIGHTING_PRESET_OPTIONS, SHOT_TYPE_PRESET_OPTIONS,
} from '../data/shotPresetIds.ts';
import { COMPOSITION_PRESETS } from '../data/compositionData.ts';
import { WEATHER_PRESETS } from '../data/weatherData.ts';
import { CAMERA_PROMPTS, LENS_PROMPTS, LIGHTING_PROMPTS, SHOT_TYPE_PROMPTS } from '../data/promptPhrases.ts';
import { EYELINE_PRESETS, SCREEN_SIDE_PRESETS } from '../data/eyelineData.ts';
import { COSTUME_PRESETS, CUT_MOVES, PROP_PRESETS, SOUND_PRESETS } from '../data/productionLibraries.ts';

export type KnowledgeKind = 'shotType' | 'lighting' | 'camera' | 'lens' | 'movement' | 'composition' | 'weather' | 'eyeline' | 'screenSide' | 'costume' | 'prop' | 'sound' | 'cut';

export type KnowledgeEntry = {
  kind: KnowledgeKind;
  id: string;
  label: string;
  aliases: string[];
  /** The words added to a prompt for this entry, when the library has them. */
  prompt?: string;
};

const fold = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, '');

const plain = (kind: KnowledgeKind, options: Array<{ id: string; label: string }>, phrases: Record<string, string> = {}): KnowledgeEntry[] =>
  options.map((option) => ({ kind, id: option.id, label: option.label, aliases: [], ...(phrases[option.id] ? { prompt: phrases[option.id] } : {}) }));

/** Every entry of every kind. Built once from the libraries. */
export const KNOWLEDGE: Record<KnowledgeKind, KnowledgeEntry[]> = {
  shotType: plain('shotType', SHOT_TYPE_PRESET_OPTIONS, SHOT_TYPE_PROMPTS),
  lighting: plain('lighting', LIGHTING_PRESET_OPTIONS, LIGHTING_PROMPTS),
  camera: plain('camera', CAMERA_PRESET_OPTIONS, CAMERA_PROMPTS),
  lens: plain('lens', LENS_PRESET_OPTIONS, LENS_PROMPTS),
  movement: CAMERA_MOVEMENT_PRESETS.map((entry) => ({ kind: 'movement' as const, id: entry.id, label: entry.label, aliases: [], prompt: entry.prompt || undefined })),
  composition: COMPOSITION_PRESETS.map((entry) => ({ kind: 'composition' as const, id: entry.id, label: entry.label, aliases: entry.aliases, prompt: entry.prompt })),
  weather: WEATHER_PRESETS.map((entry) => ({ kind: 'weather' as const, id: entry.id, label: entry.label, aliases: entry.aliases, prompt: entry.prompt })),
  eyeline: EYELINE_PRESETS.map((entry) => ({ kind: 'eyeline' as const, id: entry.id, label: entry.label, aliases: entry.aliases, prompt: entry.prompt })),
  screenSide: SCREEN_SIDE_PRESETS.map((entry) => ({ kind: 'screenSide' as const, id: entry.id, label: entry.label, aliases: entry.aliases, prompt: entry.prompt })),
  costume: COSTUME_PRESETS.map((entry) => ({ kind: 'costume' as const, id: entry.id, label: entry.label, aliases: entry.aliases, prompt: entry.prompt })),
  prop: PROP_PRESETS.map((entry) => ({ kind: 'prop' as const, id: entry.id, label: entry.label, aliases: entry.aliases, prompt: entry.prompt })),
  sound: SOUND_PRESETS.map((entry) => ({ kind: 'sound' as const, id: entry.id, label: entry.label, aliases: entry.aliases, prompt: entry.prompt })),
  cut: CUT_MOVES.map((entry) => ({ kind: 'cut' as const, id: entry.id, label: entry.label, aliases: entry.aliases, prompt: entry.prompt })),
};

export const KNOWLEDGE_KINDS = Object.keys(KNOWLEDGE) as KnowledgeKind[];

export const listKnowledge = (kind: KnowledgeKind): KnowledgeEntry[] => KNOWLEDGE[kind];

export const getKnowledge = (kind: KnowledgeKind, id: string | undefined | null): KnowledgeEntry | undefined =>
  id ? KNOWLEDGE[kind].find((entry) => entry.id === id) : undefined;

/** The entry for what someone wrote: the id, the label or an alias, in any case, spacing or punctuation. */
export const resolveKnowledge = (kind: KnowledgeKind, value: string | undefined | null): KnowledgeEntry | undefined => {
  const written = String(value ?? '').trim();
  if (!written) return undefined;
  const entries = KNOWLEDGE[kind];
  const exact = entries.find((entry) => entry.id === written || entry.label === written);
  if (exact) return exact;
  const folded = fold(written);
  if (!folded) return undefined;
  return entries.find((entry) => fold(entry.id) === folded || fold(entry.label) === folded || entry.aliases.some((alias) => fold(alias) === folded));
};

// ---------------------------------------------------------------------------------------------------------------------------
// Conflicts

export type KnowledgeSelection = Partial<Record<KnowledgeKind, string | undefined>>;
export type ConflictSeverity = 'avoid' | 'check';
export type KnowledgeConflict = { id: string; severity: ConflictSeverity; message: string; between: Array<[KnowledgeKind, string]> };

type Rule = { id: string; severity: ConflictSeverity; when: Array<[KnowledgeKind, string[]]>; message: string };

/**
 * Choices that work against each other. `when` lists the ids that must ALL be present (each pair is a kind and the ids that count).
 * "avoid" is something that nearly always goes wrong; "check" is something that can work but is worth a second look.
 */
export const CONFLICT_RULES: Rule[] = [
  { id: 'fisheye-closeup', severity: 'avoid', when: [['lens', ['fisheye-8']], ['shotType', ['closeup', 'extreme_closeup', 'big_closeup', 'medium_closeup', 'profile', 'reaction']]], message: 'A fisheye lens stretches a face in a close-up. Use it for wide, environmental shots, or pick a normal lens for faces.' },
  { id: 'macro-wide', severity: 'avoid', when: [['lens', ['macro-100', 'probe-24']], ['shotType', ['wide', 'extreme_wide', 'establishing']]], message: 'A macro lens cannot make a wide or establishing shot; it frames very small things up close.' },
  { id: 'telephoto-two-shot', severity: 'check', when: [['lens', ['135mm', '200mm']], ['shotType', ['group', 'two_shot', 'establishing']]], message: 'A long lens compresses a group or a place: people look stacked and the space looks shallow. Check that is the look you want.' },
  { id: 'wide-lens-big-closeup', severity: 'check', when: [['lens', ['14mm', '20mm']], ['shotType', ['big_closeup', 'extreme_closeup']]], message: 'A very wide lens very close distorts what it frames. Fine for a deliberate look, unflattering for a face.' },
  { id: 'static-camera-dynamic-move', severity: 'avoid', when: [['shotType', ['tracking', 'panning', 'tilt', 'dolly_zoom']], ['movement', ['none']]], message: 'The shot type needs camera movement but the movement is set to none. Choose a movement or a still shot type.' },
  { id: 'rack-focus-deep-focus', severity: 'avoid', when: [['shotType', ['rack_focus']], ['composition', ['deep_focus']]], message: 'A rack focus needs a shallow field; deep focus keeps everything sharp, so nothing can shift.' },
  { id: 'silhouette-detail', severity: 'check', when: [['lighting', ['silhouette']], ['shotType', ['insert', 'extreme_closeup', 'b_roll']]], message: 'A silhouette hides detail; an insert or detail shot is usually about the detail.' },
  { id: 'night-light-clear-day', severity: 'check', when: [['lighting', ['moonlight', 'candle', 'firelight', 'neon']], ['weather', ['clear']]], message: 'This light implies night, and the weather says clear sky. A clear night works; check it is not meant to be daytime.' },
  { id: 'fog-hard-light', severity: 'check', when: [['weather', ['fog', 'haze', 'smoke']], ['lighting', ['hard', 'direct_flash', 'high_key']]], message: 'Fog and haze soften light; hard or flash light will look flat or glare. Soft or backlight shows fog best.' },
  { id: 'negative-space-tight', severity: 'avoid', when: [['composition', ['negative_space']], ['shotType', ['closeup', 'extreme_closeup', 'big_closeup']]], message: 'Negative space needs room around a small subject; a close-up fills the frame.' },
  { id: 'symmetry-dutch', severity: 'avoid', when: [['composition', ['symmetrical']], ['shotType', ['dutch']]], message: 'A tilted (Dutch) frame breaks symmetry on purpose; pick one of the two.' },
  { id: 'direct-eyeline-pov', severity: 'avoid', when: [['eyeline', ['direct']], ['shotType', ['pov', 'ots']]], message: 'A point-of-view or over-the-shoulder shot sees through someone; a subject looking into the lens breaks that. Pick one.' },
  { id: 'direct-eyeline-reaction', severity: 'check', when: [['eyeline', ['direct']], ['shotType', ['reaction']]], message: 'A reaction shot usually follows what the person looks at; a look straight into the lens reads as addressing the audience.' },
  { id: 'at-subject-wide', severity: 'check', when: [['eyeline', ['at_subject']], ['shotType', ['extreme_wide', 'establishing']]], message: 'In a very wide shot an eyeline to another character cannot be read; check that the other character is in frame or the shot is not meant to show it.' },
  { id: 'center-side-rule-of-thirds', severity: 'check', when: [['screenSide', ['center']], ['composition', ['rule_of_thirds']]], message: 'The subject in the centre of the frame does not follow the rule of thirds; pick a side or another composition.' },
  { id: 'winter-clothes-heat', severity: 'check', when: [['costume', ['winter_layers']], ['weather', ['heat_shimmer', 'clear']]], message: 'Heavy winter clothing in heat or a clear sunny sky looks wrong unless the scene is about it. Check the season.' },
  { id: 'linen-snow', severity: 'avoid', when: [['costume', ['summer_linen']], ['weather', ['snow', 'blizzard']]], message: 'Light summer clothing in snow reads as a mistake. Pick winter clothing or another weather.' },
  { id: 'evening-gown-rain-storm', severity: 'check', when: [['costume', ['evening_gown']], ['weather', ['storm', 'heavy_rain', 'blizzard']]], message: 'A satin evening gown in a storm will be ruined on screen; fine for a dramatic scene, check that it is meant.' },
  { id: 'crash-zoom-calm', severity: 'check', when: [['movement', ['crash-zoom']], ['lighting', ['soft_mist', 'candle']]], message: 'A crash zoom is abrupt; with soft, calm light it can feel out of place.' },
];

const matches = (selection: KnowledgeSelection, kind: KnowledgeKind, ids: string[]): string | null => {
  const chosen = selection[kind];
  if (!chosen) return null;
  const entry = resolveKnowledge(kind, chosen);
  const id = entry ? entry.id : chosen;
  return ids.includes(id) ? id : null;
};

/** The conflicts in a set of choices (ids or wordings; both are understood). */
export const knowledgeConflicts = (selection: KnowledgeSelection): KnowledgeConflict[] => {
  const found: KnowledgeConflict[] = [];
  for (const rule of CONFLICT_RULES) {
    const between: Array<[KnowledgeKind, string]> = [];
    for (const [kind, ids] of rule.when) {
      const id = matches(selection, kind, ids);
      if (id) between.push([kind, id]);
    }
    if (between.length === rule.when.length) found.push({ id: rule.id, severity: rule.severity, message: rule.message, between });
  }
  return found;
};

// ---------------------------------------------------------------------------------------------------------------------------
// What the Director may say, and what a shot adds to a prompt

/** The ids the Director's prompt lists and its answer is checked against: the whole library, not a shorter copy. */
export const directorVocabulary = (kind: 'shotType' | 'lighting'): string[] => KNOWLEDGE[kind].map((entry) => entry.id);

export type ShotKnowledgeFields = {
  compositionPresetId?: string;
  weatherPresetId?: string;
  focalLengthMm?: number;
  apertureStop?: number;
  lensPresetId?: string;
  /** Where the subject looks (data/eyelineData). */
  eyelinePresetId?: string;
  /** Which side of the frame the subject is on (data/eyelineData). */
  screenSideId?: string;
  /** Distance to the point in focus, in metres. */
  focusDistanceM?: number;
};

/**
 * The words a shot's composition, weather and numbers add to a picture prompt. A focal length or an f-stop written as a number is
 * used only when no lens preset is chosen (the preset already says it). The numbers are a request in words, not a setting the
 * image model enforces.
 */
export const shotKnowledgePrompt = (shot: ShotKnowledgeFields): string[] => {
  const parts: string[] = [];
  const composition = getKnowledge('composition', shot.compositionPresetId) || resolveKnowledge('composition', shot.compositionPresetId);
  if (composition?.prompt) parts.push(composition.prompt);
  const weather = getKnowledge('weather', shot.weatherPresetId) || resolveKnowledge('weather', shot.weatherPresetId);
  if (weather?.prompt) parts.push(weather.prompt);
  const lensChosen = Boolean(shot.lensPresetId && shot.lensPresetId !== 'auto');
  const focal = Number(shot.focalLengthMm);
  if (!lensChosen && Number.isFinite(focal) && focal >= 8 && focal <= 800) parts.push(`shot on a ${Math.round(focal)}mm lens`);
  const eyeline = getKnowledge('eyeline', shot.eyelinePresetId) || resolveKnowledge('eyeline', shot.eyelinePresetId);
  if (eyeline?.prompt) parts.push(eyeline.prompt);
  const side = getKnowledge('screenSide', shot.screenSideId) || resolveKnowledge('screenSide', shot.screenSideId);
  if (side?.prompt) parts.push(side.prompt);
  const focus = Number(shot.focusDistanceM);
  if (Number.isFinite(focus) && focus >= 0.1 && focus <= 1000) {
    parts.push(focus <= 1 ? `focus on something very close, about ${focus} m from the camera` : focus >= 30 ? `focus far away, about ${Math.round(focus)} m from the camera` : `focus on a point about ${focus} m from the camera`);
  }
  const stop = Number(shot.apertureStop);
  if (Number.isFinite(stop) && stop >= 0.95 && stop <= 32) {
    parts.push(stop <= 2.8 ? `wide aperture f/${stop}, shallow depth of field` : stop >= 8 ? `narrow aperture f/${stop}, deep depth of field` : `aperture f/${stop}`);
  }
  return parts;
};

/**
 * The lens text a clip gets: the shot's own lens, else the project's default lens. A focal length typed on a shot that has no lens
 * of its own wins over the project's default, so the prompt never names two lenses.
 */
export const shotVideoLensWords = (
  shot: ShotKnowledgeFields,
  projectLensId: string | undefined,
  lensPrompt: (id: string) => string | undefined,
): string => {
  if (shot.lensPresetId) return lensPrompt(shot.lensPresetId) || '';
  const focal = Number(shot.focalLengthMm);
  if (Number.isFinite(focal) && focal >= 8 && focal <= 800) return '';
  return (projectLensId && lensPrompt(projectLensId)) || '';
};

/**
 * Adds a shot's structured choices (composition, weather, eyeline, screen side, focal length, aperture, focus distance) to a video prompt, once
 * (audit B-019: the video request got none of them before). Words the prompt already contains are not repeated.
 * `lensWords` is the chosen lens preset's text (see `shotVideoLensWords`); a picture prompt adds that text elsewhere.
 */
export const appendShotKnowledge = (prompt: string, shot: ShotKnowledgeFields, lensWords = ''): string => {
  const base = String(prompt || '').trim();
  const lower = base.toLowerCase();
  const parts = [lensWords.trim(), ...shotKnowledgePrompt(shot)].filter((part) => part && !lower.includes(part.toLowerCase()));
  if (parts.length === 0) return base;
  return `${base}${base && !/[.!?]$/.test(base) ? '.' : ''} Framing and focus: ${parts.join('; ')}.`.trim();
};

/** A readable summary of what the registry holds, for the agent tool and the generated coverage document. */
export const knowledgeSummary = (): Array<{ kind: KnowledgeKind; count: number; withPrompt: number }> =>
  KNOWLEDGE_KINDS.map((kind) => ({ kind, count: KNOWLEDGE[kind].length, withPrompt: KNOWLEDGE[kind].filter((entry) => entry.prompt).length }));
