/**
 * Video breakdown (plan 38, step 4): cut points into a shot table, the request that reads a few shots' middle frames,
 * the reading of its answer, the CSV and the shots file in the app's package format (docs/PRODUCTION_BIBLE_FORMAT.md,
 * the `### Shot S01-01 — Scene 1` blocks of 5_Shots.md that project_import_package reads). Pure.
 */
import { LIMITS } from './guards.ts';
import { toCsv } from './csv.ts';
import { formatTimecode } from './framePlanner.ts';
import { SHOT_TYPE_PRESET_OPTIONS } from '../data/shotPresetIds.ts';

export type Shot = {
  /** 1-based, in time order. */
  index: number;
  start: number;
  end: number;
  duration: number;
  /** An id of SHOT_TYPE_PRESET_OPTIONS, set when the model read the shot. */
  sizeId?: string;
  angle?: string;
  onScreenText?: string;
  description?: string;
  /** Where the model's reading stands: not asked, read, failed (with the reason), or past the cap. */
  reading?: 'read' | 'failed' | 'past-cap';
  error?: string;
};

const round1 = (value: number) => Math.round(value * 10) / 10;

/**
 * Shots from cut times (seconds). A cut that would leave a shot shorter than `minShot` is dropped (a flash or a flicker is not a cut),
 * and the list stops at `maxShots`, with `truncated` set.
 */
export const cutsToShots = (cuts: ReadonlyArray<number>, duration: number, minShot = 0.5, maxShots: number = LIMITS.maxShotsListed): { shots: Shot[]; truncated: boolean } => {
  if (!Number.isFinite(duration) || duration <= 0) return { shots: [], truncated: false };
  const sorted = [...new Set(cuts.filter((cut) => Number.isFinite(cut)).map((cut) => Math.round(cut * 1000) / 1000))].sort((a, b) => a - b);
  const bounds = [0];
  for (const cut of sorted) {
    if (cut - bounds[bounds.length - 1] < minShot) continue;
    if (duration - cut < minShot) continue;
    bounds.push(cut);
  }
  bounds.push(duration);
  const all: Shot[] = [];
  for (let i = 0; i < bounds.length - 1; i += 1) {
    all.push({ index: i + 1, start: bounds[i], end: bounds[i + 1], duration: round1(bounds[i + 1] - bounds[i]) });
  }
  const truncated = all.length > maxShots;
  return { shots: truncated ? all.slice(0, maxShots) : all, truncated };
};

// ---------------------------------------------------------------------------
// The model's reading of a few shots

/** The sizes and angles the model may name: ids from the app's own shot type list. */
export const SHOT_SIZE_CHOICES = ['extreme_wide', 'wide', 'medium_long', 'medium', 'medium_closeup', 'closeup', 'big_closeup', 'extreme_closeup', 'insert', 'overhead', 'low_angle', 'high_angle', 'pov', 'ots'] as const;

const ALIASES: Record<string, string> = {
  'extreme wide': 'extreme_wide', 'extreme long': 'extreme_wide', 'very wide': 'extreme_wide', ews: 'extreme_wide', els: 'extreme_wide',
  wide: 'wide', 'long shot': 'wide', long: 'wide', ws: 'wide', ls: 'wide', establishing: 'wide',
  'medium long': 'medium_long', 'medium wide': 'medium_long', 'cowboy': 'medium_long', mls: 'medium_long', mws: 'medium_long',
  medium: 'medium', 'mid shot': 'medium', mid: 'medium', ms: 'medium',
  'medium close': 'medium_closeup', 'medium close up': 'medium_closeup', 'medium closeup': 'medium_closeup', mcu: 'medium_closeup',
  'close up': 'closeup', closeup: 'closeup', close: 'closeup', cu: 'closeup',
  'big close up': 'big_closeup', 'big closeup': 'big_closeup', bcu: 'big_closeup',
  'extreme close up': 'extreme_closeup', 'extreme closeup': 'extreme_closeup', ecu: 'extreme_closeup', macro: 'extreme_closeup',
  insert: 'insert', detail: 'insert', 'cutaway': 'insert',
  overhead: 'overhead', 'top down': 'overhead', 'top-down': 'overhead', 'birds eye': 'overhead', "bird's eye": 'overhead',
  'low angle': 'low_angle', 'high angle': 'high_angle', pov: 'pov', 'point of view': 'pov', 'over the shoulder': 'ots', 'over-the-shoulder': 'ots', ots: 'ots',
};

export const normalizeShotSize = (value: unknown): string | undefined => {
  const raw = String(value ?? '').trim().toLowerCase().replace(/[_]+/g, ' ').replace(/\s+/g, ' ');
  if (!raw) return undefined;
  const id = raw.replace(/ /g, '_');
  if ((SHOT_SIZE_CHOICES as readonly string[]).includes(id)) return id;
  // Models write "medium shot", "wide shot", "close-up shot": the word "shot" at the end adds nothing.
  const spaced = raw.replace(/-/g, ' ').replace(/\s+shot$/, '').trim();
  const spacedId = spaced.replace(/ /g, '_');
  if ((SHOT_SIZE_CHOICES as readonly string[]).includes(spacedId)) return spacedId;
  return ALIASES[raw] ?? ALIASES[spaced];
};

export const shotSizeLabel = (id: string | undefined): string => SHOT_TYPE_PRESET_OPTIONS.find((option) => option.id === id)?.label ?? '';

export const buildShotBatchInstruction = (batch: ReadonlyArray<{ number: number; start: number; end: number }>): string => [
  `The ${batch.length} attached pictures are the middle frame of ${batch.length} shots of one video, in this order: ${batch.map((shot, i) => `picture ${i + 1} = shot ${shot.number} (${formatTimecode(shot.start)} to ${formatTimecode(shot.end)})`).join('; ')}.`,
  'Answer with a JSON array only, one object per picture, in the same order, no markdown:',
  '[{"n": <the shot number>, "size": "<one of: ' + SHOT_SIZE_CHOICES.join(', ') + ', or an empty string when there is no camera shot (see the rules)>", "angle": "<eye level, low, high, overhead or dutch, or an empty string when there is no camera shot>", "text": "<words that are clearly readable on screen, copied as shown, or an empty string>", "description": "<one short line: what kind of subject and setting, and the look>"}]',
  'Rules: take the size from how large the main subject is in the frame. A title card, a flat graphic, a plain colour, a logo card or a black frame was not filmed with a camera: for those give "" (an empty string) as both "size" and "angle", never a size, and still read the words on a card into "text". Anything that was filmed or rendered as a scene always gets a size. Put words in "text" only when you can read them; never guess a word. Describe people by age range and clothing, never by name; do not name real people, living artists, studios or brands in "description". Describe the style and the kind of shot, not an exact scene to copy.',
].join('\n');

/** The first JSON array in a reply, or throws. */
export const extractJsonArray = (reply: string): unknown[] => {
  const cleaned = String(reply || '').replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  try { const direct = JSON.parse(cleaned); if (Array.isArray(direct)) return direct; } catch { /* look inside the text */ }
  const start = cleaned.indexOf('[');
  const end = cleaned.lastIndexOf(']');
  if (start === -1 || end <= start) throw new Error('The model did not return the list this page reads.');
  const parsed = JSON.parse(cleaned.slice(start, end + 1));
  if (!Array.isArray(parsed)) throw new Error('The model did not return the list this page reads.');
  return parsed;
};

export type ShotReading = { n: number; sizeId?: string; angle?: string; onScreenText?: string; description?: string };

/**
 * The model's answer for one batch, matched to the shot numbers asked for. An entry with a wrong or missing number is placed by its
 * position. Missing entries are simply absent (the caller marks those shots as not read).
 */
export const parseShotReadings = (reply: string, askedNumbers: ReadonlyArray<number>): ShotReading[] => {
  const list = extractJsonArray(reply);
  const readings: ShotReading[] = [];
  list.forEach((entry, position) => {
    if (!entry || typeof entry !== 'object') return;
    const record = entry as Record<string, unknown>;
    const given = typeof record.n === 'number' ? record.n : Number(record.n);
    const n = askedNumbers.includes(given) ? given : askedNumbers[position];
    if (n === undefined || readings.some((reading) => reading.n === n)) return;
    const text = String(record.text ?? record.onScreenText ?? '').replace(/\s+/g, ' ').trim();
    const description = String(record.description ?? '').replace(/\s+/g, ' ').trim();
    const rawAngle = String(record.angle ?? '').replace(/\s+/g, ' ').trim().toLowerCase();
    // A frame with no camera (a title card) is answered with "" or "none"; neither is an angle.
    const angle = /^(none|n\/a|na|no angle|not applicable|no camera|-|—)$/.test(rawAngle) ? '' : rawAngle;
    readings.push({
      n,
      sizeId: normalizeShotSize(record.size),
      ...(angle ? { angle: angle.slice(0, 40) } : {}),
      ...(text && !/^(none|n\/a|no text|-|—)$/i.test(text) ? { onScreenText: text.slice(0, 300) } : {}),
      ...(description ? { description: description.slice(0, 400) } : {}),
    });
  });
  if (readings.length === 0) throw new Error('The model\'s list had no usable entry.');
  return readings;
};

export const applyReadings = (shots: ReadonlyArray<Shot>, readings: ReadonlyArray<ShotReading>): Shot[] =>
  shots.map((shot) => {
    const reading = readings.find((entry) => entry.n === shot.index);
    return reading ? { ...shot, sizeId: reading.sizeId, angle: reading.angle, onScreenText: reading.onScreenText, description: reading.description, reading: 'read' as const, error: undefined } : shot;
  });

/** Groups the shots the model reads into requests of `size` shots (consecutive). */
export const batchShots = (shots: ReadonlyArray<Shot>, size: number = LIMITS.shotsPerRequest, maxShots: number = LIMITS.maxShotsAnalysed): Shot[][] => {
  const take = shots.slice(0, maxShots);
  const batches: Shot[][] = [];
  for (let i = 0; i < take.length; i += size) batches.push(take.slice(i, i + size));
  return batches;
};

// ---------------------------------------------------------------------------
// Exports

export const SHOT_CSV_COLUMNS = [
  { key: 'shot', header: 'shot' },
  { key: 'start', header: 'start' },
  { key: 'end', header: 'end' },
  { key: 'duration_seconds', header: 'duration_seconds' },
  { key: 'shot_size', header: 'shot_size' },
  { key: 'angle', header: 'angle' },
  { key: 'on_screen_text', header: 'on_screen_text' },
  { key: 'description', header: 'description' },
] as const;

export const shotsToCsv = (shots: ReadonlyArray<Shot>): string => toCsv(SHOT_CSV_COLUMNS, shots.map((shot) => ({
  shot: shot.index,
  start: formatTimecode(shot.start),
  end: formatTimecode(shot.end),
  duration_seconds: shot.duration,
  shot_size: shotSizeLabel(shot.sizeId),
  angle: shot.angle ?? '',
  on_screen_text: shot.onScreenText ?? '',
  description: shot.description ?? '',
})));

const SHORT_SIZE: Record<string, string> = {
  extreme_wide: 'EWS', wide: 'WS', medium_long: 'MLS', medium: 'MS', medium_closeup: 'MCU', closeup: 'CU', big_closeup: 'BCU', extreme_closeup: 'ECU', insert: 'INSERT', overhead: 'OH', low_angle: 'LA', high_angle: 'HA', pov: 'POV', ots: 'OTS',
};

const pad = (value: number, width = 2) => String(value).padStart(width, '0');

/**
 * A 5_Shots.md for the shots of a breakdown, in the generator's layout: one `### Shot S01-NN — Scene 1` block each with the keys the importer reads.
 * Everything is one scene. No characters, place or codes are written (the video's own people are never named), so the import has nothing to look up.
 */
export type ShotsFileOptions = {
  /** The project's shot number for the first shot (default 1). A project that already has shots takes the file after its last one. */
  firstShotNumber?: number;
  /** The scene the shots go in (default 1). */
  sceneNumber?: number;
};

export const buildShotsFile = (shots: ReadonlyArray<Shot>, source: { name: string; durationSeconds: number }, options: ShotsFileOptions = {}): string => {
  const first = Math.max(1, Math.round(options.firstShotNumber ?? 1));
  const scene = Math.max(1, Math.round(options.sceneNumber ?? 1));
  const title = source.name.replace(/\.[A-Za-z0-9]{1,5}$/, '');
  const lines: string[] = [
    `# Shots — Breakdown of ${title}`,
    '',
    `${shots.length} shot${shots.length === 1 ? '' : 's'} in 1 scene, cut at the scene changes found in ${source.name} (${Math.round(source.durationSeconds * 10) / 10} seconds).`,
    '',
  ];
  for (const shot of shots) {
    const label = `S${pad(scene)}-${pad(shot.index)}`;
    const shotNumber = first + shot.index - 1;
    const size = shotSizeLabel(shot.sizeId);
    const short = shot.sizeId ? SHORT_SIZE[shot.sizeId] ?? '' : '';
    const look = shot.description ? shot.description.replace(/[.\s]+$/, '') : '';
    const angle = shot.angle ? `${size ? size.toLowerCase() : 'shot'}, ${shot.angle}${/angle|level|view/.test(shot.angle) ? '' : ' angle'}` : size.toLowerCase();
    const prompt = [size ? size.toLowerCase() : '', look].filter(Boolean).join(', ');
    const description = [
      `${pad(shotNumber, 3)} / ${label} | ${shot.duration}s${short ? ` | ${short}` : ''}`,
      `SOURCE: ${formatTimecode(shot.start)} to ${formatTimecode(shot.end)} of ${source.name}`,
      look ? `ACTION: ${look}.` : 'ACTION: (not read: run the shot reading to fill this in)',
      ...(shot.onScreenText ? [`ON-SCREEN TEXT: ${shot.onScreenText}`] : []),
      'STATUS: Planned, unrendered.',
    ];
    lines.push(
      '```',
      `### Shot ${label} — Scene ${scene}`,
      '',
      `shot: ${shotNumber}`,
      `sceneNumber: ${scene}`,
      `sceneShotNumber: ${shot.index}`,
      `shotLabel: ${label}`,
      '',
      '# Storyboard',
      `prompt: ${prompt}`,
      'description: |',
      ...description.map((line) => `  ${line}`),
      `cameraAngle: ${angle}`,
      ...(shot.sizeId && SHOT_TYPE_PRESET_OPTIONS.some((option) => option.id === shot.sizeId) ? [`shotTypePresetId: ${shot.sizeId}`] : []),
      '```',
      '',
    );
  }
  return `${lines.join('\n').replace(/\n+$/, '')}\n`;
};
