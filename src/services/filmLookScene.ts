// Scene adaptation of the film look (APP-150, part 2). The same look reads differently at night than in daylight, and inside than
// outside. When the project switch is on, each shot's film look text gets one extra sentence for the kind of scene the shot is.
// The kind comes from the shot itself, in this order: its scene heading ("INT. KITCHEN - NIGHT"), its lighting preset, then a few
// plain words in its prompt. Nothing is guessed from anything else. Pure functions.

export type SceneTime = 'day' | 'dusk' | 'night';
export type ScenePlace = 'interior' | 'exterior';
export type SceneKind = { time?: SceneTime; place?: ScenePlace };

export type SceneSource = {
  sceneSlugline?: string;
  lightingPresetId?: string;
  prompt?: string;
  description?: string;
};

/** What a lighting preset says about the time of day, only where it is clear. */
const TIME_OF_LIGHTING: Record<string, SceneTime> = {
  moonlight: 'night', neon: 'night', biolum: 'night', candle: 'night', firelight: 'night',
  blue_hour: 'dusk', sunrise: 'dusk', sunset: 'dusk', golden: 'dusk',
  even_daylight: 'day', overcast: 'day',
};

const timeFromWords = (text: string): SceneTime | undefined => {
  const t = text.toLowerCase();
  if (/\b(night|midnight|moonlit|nighttime|night-time)\b/.test(t)) return 'night';
  if (/\b(dusk|dawn|sunset|sunrise|twilight|golden hour|blue hour|evening)\b/.test(t)) return 'dusk';
  if (/\b(daylight|daytime|day-time|noon|midday|morning|afternoon|sunny)\b/.test(t) || /\bday\b/.test(t)) return 'day';
  return undefined;
};

const placeFromHeading = (heading: string): ScenePlace | undefined => {
  const m = /^\s*(INT\.?\s*\/\s*EXT|EXT\.?\s*\/\s*INT|I\s*\/\s*E|INT|EXT)\b\.?/i.exec(heading);
  if (!m) return undefined;
  const head = m[1].toUpperCase().replace(/\s|\./g, '');
  if (head === 'INT') return 'interior';
  if (head === 'EXT') return 'exterior';
  return undefined; // INT/EXT and I/E are both: no single answer
};

/** The kind of scene a shot is, from its heading first, then its lighting preset, then plain words. Empty when nothing says. */
export const detectSceneKind = (source: SceneSource | null | undefined): SceneKind => {
  if (!source) return {};
  const heading = (source.sceneSlugline || '').trim();
  const kind: SceneKind = {};
  if (heading) {
    const place = placeFromHeading(heading);
    if (place) kind.place = place;
    // The time of day is the part after the last dash of the heading.
    const tail = heading.split(/\s[-–—]\s/).slice(1).join(' ');
    const time = timeFromWords(tail || heading);
    if (time) kind.time = time;
  }
  if (!kind.time && source.lightingPresetId && TIME_OF_LIGHTING[source.lightingPresetId]) kind.time = TIME_OF_LIGHTING[source.lightingPresetId];
  if (!kind.time) {
    const time = timeFromWords(`${source.prompt || ''} ${source.description || ''}`);
    if (time) kind.time = time;
  }
  return kind;
};

const TIME_TEXT: Record<SceneTime, string> = {
  night: 'night scene: keep the shadows deep and let the lights glow, without lifting the darkness',
  dusk: 'dusk or dawn light: keep the low warm light and the soft gradient of the sky',
  day: 'daylight scene: keep the highlights from clipping and the shadows clean',
};
const PLACE_TEXT: Record<ScenePlace, string> = {
  interior: 'interior: keep the room\'s depth and its practical lights',
  exterior: 'exterior: keep the sky and the horizon from washing out',
};

/** The one extra sentence for a kind of scene; empty when the kind is unknown. */
export const sceneAdaptationText = (kind: SceneKind | null | undefined): string => {
  if (!kind) return '';
  const parts: string[] = [];
  if (kind.time) parts.push(TIME_TEXT[kind.time]);
  if (kind.place) parts.push(PLACE_TEXT[kind.place]);
  return parts.join('; ');
};

/** Adds the scene sentence to a film look text. Nothing is added when the text is empty or the scene is unknown. */
export const adaptFilmLookToScene = (filmLookText: string, source: SceneSource | null | undefined): string => {
  const text = (filmLookText || '').trim();
  if (!text) return '';
  const extra = sceneAdaptationText(detectSceneKind(source));
  return extra ? `${text}, ${extra}` : text;
};
