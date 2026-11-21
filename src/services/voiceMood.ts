// How a line is said: a mood ("worried", "very angry", "whispering") or a speed becomes a change of the voice's controls.
//   - Edge, Azure and Windows have speed, pitch and volume (Windows no pitch); MiniMax and a custom server have speed only.
//   - ElevenLabs has no pitch or volume: a mood changes its speed and how steady (stability) and how exaggerated (style) the voice is.
//   - Gemini has none of these: its voice stays as it is. A mood never reaches any engine as words, so it is never read aloud.
// Written in a script as [mood: worried], [emotion: sad, tired], a bare [whispering], [speed: 1.2], or after a speaker's name,
// "Meera (worried): …". The numbers are a starting point written for this editor and not yet judged by ear.
// No imports: pure logic, shared by the script parser, the speaker and the pages.

export type Prosody = { rate: number; pitch: number; volume: number };

/** What a mood asks of ElevenLabs, as changes to the voice's own settings: speed in percent, stability and style in steps of 1 (0.1 = a tenth). */
export type Expression = { rate: number; stability: number; style: number };

type MoodEntry = { label: string; rate: number; pitch: number; volume: number; stability: number; style: number; words: string[] };

/**
 * Speed in percent, pitch in Hz and volume in percent for Edge and the like, added to the voice's own settings; stability and style
 * for ElevenLabs (lower stability gives the voice a broader emotional range, a higher style exaggerates its manner).
 */
export const MOODS: Record<string, MoodEntry> = {
  whisper: { label: 'whispering', rate: -10, pitch: -2, volume: -40, stability: 0.15, style: 0, words: ['whisper', 'whispers', 'whispering', 'whispered', 'hushed', 'quietly', 'softly'] },
  shout: { label: 'shouting', rate: 8, pitch: 6, volume: 40, stability: -0.2, style: 0.3, words: ['shout', 'shouts', 'shouting', 'shouted', 'yell', 'yells', 'yelling', 'yelled', 'loud', 'loudly'] },
  angry: { label: 'angry', rate: 8, pitch: -2, volume: 20, stability: -0.2, style: 0.3, words: ['angry', 'anger', 'angrily', 'furious', 'rage', 'enraged', 'mad', 'irritated', 'annoyed'] },
  sad: { label: 'sad', rate: -15, pitch: -6, volume: -10, stability: -0.1, style: 0.1, words: ['sad', 'sadly', 'sorrowful', 'crying', 'tearful', 'grieving', 'mournful', 'depressed', 'heartbroken', 'gloomy'] },
  happy: { label: 'happy', rate: 8, pitch: 5, volume: 5, stability: -0.15, style: 0.2, words: ['happy', 'happily', 'cheerful', 'joyful', 'delighted', 'glad', 'pleased', 'smiling'] },
  excited: { label: 'excited', rate: 15, pitch: 8, volume: 15, stability: -0.25, style: 0.35, words: ['excited', 'thrilled', 'eager', 'enthusiastic', 'elated'] },
  afraid: { label: 'afraid', rate: 10, pitch: 8, volume: -10, stability: -0.2, style: 0.2, words: ['afraid', 'scared', 'frightened', 'terrified', 'fearful', 'nervous', 'trembling'] },
  worried: { label: 'worried', rate: 4, pitch: 3, volume: -8, stability: -0.1, style: 0.1, words: ['worried', 'anxious', 'concerned', 'uneasy', 'troubled'] },
  calm: { label: 'calm', rate: -10, pitch: -2, volume: -10, stability: 0.15, style: 0, words: ['calm', 'calmly', 'relaxed', 'peaceful', 'soothing', 'steady'] },
  tender: { label: 'tender', rate: -10, pitch: 0, volume: -20, stability: 0.05, style: 0.1, words: ['tender', 'tenderly', 'gentle', 'gently', 'soft', 'loving', 'warm', 'affectionate'] },
  tired: { label: 'tired', rate: -20, pitch: -6, volume: -15, stability: 0.1, style: 0, words: ['tired', 'exhausted', 'sleepy', 'weary', 'drained'] },
  serious: { label: 'serious', rate: -6, pitch: -4, volume: 5, stability: 0.15, style: 0, words: ['serious', 'stern', 'grave', 'solemn', 'firm', 'severe'] },
  urgent: { label: 'urgent', rate: 20, pitch: 3, volume: 15, stability: -0.1, style: 0.2, words: ['urgent', 'urgently', 'hurried', 'hurry', 'rushed', 'panicked', 'panicking'] },
  slow: { label: 'slowly', rate: -25, pitch: 0, volume: 0, stability: 0, style: 0, words: ['slow', 'slowly'] },
  fast: { label: 'quickly', rate: 25, pitch: 0, volume: 0, stability: 0, style: 0, words: ['fast', 'quickly', 'quick', 'rapid', 'rapidly'] },
};

const WORD_TO_MOOD = new Map<string, string>(Object.entries(MOODS).flatMap(([id, entry]) => entry.words.map((word) => [word, id] as const)));

/** "very" and the like make a mood stronger, "slightly" and the like weaker, for the next mood word. */
const MODIFIERS = new Map<string, number>([
  ['very', 1.5], ['really', 1.5], ['extremely', 1.5], ['deeply', 1.5], ['terribly', 1.5], ['so', 1.5], ['super', 1.5],
  ['slightly', 0.5], ['somewhat', 0.5], ['mildly', 0.5], ['bit', 0.5], ['little', 0.5], ['faintly', 0.5], ['a', 1], ['but', 1], ['and', 1], ['of', 1],
]);

export type MoodRead = {
  /** The moods found (ids of MOODS), in order, each once. */
  used: string[];
  /** Words that are not a mood the editor knows. */
  unknown: string[];
  /** The sum of what the moods ask for Edge and the like (before it is applied to a voice). */
  delta: Prosody;
  /** The sum of what the moods ask for ElevenLabs (stability and style; speed is in `delta.rate`). */
  expression: { stability: number; style: number };
};

const words = (text: string): string[] => String(text || '').toLowerCase().split(/[^\p{L}\p{N}'’-]+/u).filter(Boolean);
const round2 = (value: number) => Math.round(value * 100) / 100;

/** Reads "very angry, a bit tired" into moods and their sum; modifiers count for the next mood word only. */
export const readMood = (text: string): MoodRead => {
  const used: string[] = [];
  const unknown: string[] = [];
  const delta: Prosody = { rate: 0, pitch: 0, volume: 0 };
  const expression = { stability: 0, style: 0 };
  let factor = 1;
  for (const word of words(text)) {
    const id = WORD_TO_MOOD.get(word);
    if (id) {
      // A mood named twice counts once.
      if (!used.includes(id)) {
        used.push(id);
        delta.rate += MOODS[id].rate * factor;
        delta.pitch += MOODS[id].pitch * factor;
        delta.volume += MOODS[id].volume * factor;
        expression.stability += MOODS[id].stability * factor;
        expression.style += MOODS[id].style * factor;
      }
      factor = 1;
    } else if (MODIFIERS.has(word)) {
      if (MODIFIERS.get(word)! !== 1) factor = MODIFIERS.get(word)!;
    } else {
      unknown.push(word);
    }
  }
  return {
    used, unknown,
    delta: { rate: Math.round(delta.rate), pitch: Math.round(delta.pitch), volume: Math.round(delta.volume) },
    expression: { stability: round2(expression.stability), style: round2(expression.style) },
  };
};

/** True when every word is a mood or a modifier and there is at least one mood: such a bare tag ([whispering], [very angry]) is a mood. */
export const isMoodPhrase = (text: string): boolean => {
  const read = readMood(text);
  return read.used.length > 0 && read.unknown.length === 0;
};

/** A sentence about the words of a mood the editor does not know, or null. */
export const moodProblem = (text: string): string | null => {
  const read = readMood(text);
  if (!read.unknown.length) return null;
  const known = Object.values(MOODS).map((entry) => entry.label).join(', ');
  return `"${read.unknown.join(' ')}" is not a mood the editor knows${read.used.length ? ' (the rest is used)' : ', so it changes nothing'}. Known: ${known}.`;
};

/** What a line asks for: moods as written, and a speed as a ratio (1.2 = a fifth faster). */
export type Delivery = { mood?: string; speed?: number };

export const mergeDelivery = (a: Delivery | undefined, b: Delivery | undefined): Delivery | undefined => {
  if (!a) return b;
  if (!b) return a;
  const mood = [a.mood, b.mood].filter(Boolean).join(', ');
  const speed = b.speed ?? a.speed;
  return { ...(mood ? { mood } : {}), ...(speed !== undefined ? { speed } : {}) };
};

const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, Math.round(value)));

/** Which of speed, pitch and volume each engine takes (ElevenLabs is handled apart: speed, stability and style). */
export const PROSODY_ENGINES: Record<string, Array<keyof Prosody>> = {
  edge: ['rate', 'pitch', 'volume'],
  azure: ['rate', 'pitch', 'volume'],
  windows: ['rate', 'volume'],
  minimax: ['rate'],
  custom: ['rate'],
};

/** ElevenLabs' speed is kept to 0.7–1.2 (the reference gives no range, so a conservative one that is never refused). */
export const ELEVENLABS_RATE_RANGE = { low: -30, high: 20 } as const;

const speedPercent = (delivery: Delivery | undefined): number =>
  (delivery?.speed !== undefined && Number.isFinite(delivery.speed) && delivery.speed > 0 ? Math.round((delivery.speed - 1) * 100) : 0);

/** The change a delivery asks for: its moods added, and its speed as a change of rate (1.2 = +20). */
export const deliveryProsody = (delivery: Delivery | undefined): Prosody => {
  const delta = delivery?.mood ? readMood(delivery.mood).delta : { rate: 0, pitch: 0, volume: 0 };
  return { rate: delta.rate + speedPercent(delivery), pitch: delta.pitch, volume: delta.volume };
};

/** The change a delivery asks of an ElevenLabs voice: speed in percent (0.7–1.2 overall), stability and style within ±1. */
export const deliveryExpression = (delivery: Delivery | undefined): Expression => {
  const read = delivery?.mood ? readMood(delivery.mood) : null;
  const rate = (read?.delta.rate ?? 0) + speedPercent(delivery);
  const limit = (value: number) => Math.max(-1, Math.min(1, round2(value)));
  return {
    rate: clamp(rate, ELEVENLABS_RATE_RANGE.low, ELEVENLABS_RATE_RANGE.high),
    stability: limit(read?.expression.stability ?? 0),
    style: limit(read?.expression.style ?? 0),
  };
};

/**
 * The voice settings with a line's delivery added. Edge, Azure and Windows get speed, pitch and volume (-50 to +100 %, -50 to +50 Hz,
 * -50 to +50 %), MiniMax and a custom server speed. An ElevenLabs voice gets `expression`: changes to its own speed, stability and
 * style, applied to the voice's stored settings when the line is spoken. Gemini, and a line without delivery, get the settings back unchanged.
 */
export const withDelivery = <T extends { engine: string; rate: number; pitch: number; volume: number }>(settings: T, delivery: Delivery | undefined): T => {
  if (!delivery || (!delivery.mood && delivery.speed === undefined)) return settings;
  if (settings.engine === 'elevenlabs') {
    const expression = deliveryExpression(delivery);
    return expression.rate || expression.stability || expression.style ? { ...settings, expression } : settings;
  }
  const dimensions = PROSODY_ENGINES[settings.engine];
  if (!dimensions) return settings;
  const delta = deliveryProsody(delivery);
  const next = { ...settings };
  if (dimensions.includes('rate')) next.rate = clamp(settings.rate + delta.rate, -50, 100);
  if (dimensions.includes('pitch')) next.pitch = clamp(settings.pitch + delta.pitch, -50, 50);
  if (dimensions.includes('volume')) next.volume = clamp(settings.volume + delta.volume, -50, 50);
  return next.rate === settings.rate && next.pitch === settings.pitch && next.volume === settings.volume ? settings : next;
};

/** "speed -10%, pitch -3 Hz, volume -40%" for what a delivery changes, or '' when it changes nothing. */
export const describeProsody = (prosody: Prosody): string => [
  prosody.rate ? `speed ${prosody.rate > 0 ? '+' : ''}${prosody.rate}%` : '',
  prosody.pitch ? `pitch ${prosody.pitch > 0 ? '+' : ''}${prosody.pitch} Hz` : '',
  prosody.volume ? `volume ${prosody.volume > 0 ? '+' : ''}${prosody.volume}%` : '',
].filter(Boolean).join(', ');

const signed = (value: number) => `${value > 0 ? '+' : ''}${value}`;

/** "speed -10%, stability -0.2, style +0.3" for what a delivery changes in an ElevenLabs voice. */
export const describeExpression = (expression: Expression): string => [
  expression.rate ? `speed ${signed(expression.rate)}%` : '',
  expression.stability ? `stability ${signed(expression.stability)}` : '',
  expression.style ? `style ${signed(expression.style)}` : '',
].filter(Boolean).join(', ');

/** A line's delivery for people: "worried: speed +4%, pitch +3 Hz, volume -8%", and a note when the engine ignores it. */
export const describeDelivery = (delivery: Delivery | undefined, engine: string): string => {
  if (!delivery || (!delivery.mood && delivery.speed === undefined)) return '';
  const name = [delivery.mood, delivery.speed !== undefined ? `speed ${delivery.speed}×` : ''].filter(Boolean).join(', ');
  if (engine === 'elevenlabs') return `${name}: ${describeExpression(deliveryExpression(delivery)) || 'no change for this voice'}`;
  const dimensions = PROSODY_ENGINES[engine];
  if (!dimensions) return `${name}: this voice has no speed, pitch or volume to change, so the line is said as usual`;
  const delta = deliveryProsody(delivery);
  const used: Prosody = { rate: dimensions.includes('rate') ? delta.rate : 0, pitch: dimensions.includes('pitch') ? delta.pitch : 0, volume: dimensions.includes('volume') ? delta.volume : 0 };
  return `${name}: ${describeProsody(used) || 'no change for this voice'}`;
};
