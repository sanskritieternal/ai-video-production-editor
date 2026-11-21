// How a line is said: a mood ("worried", "very angry", "whispering") or a speed becomes a change of speed, pitch and volume of
// the voice, for the engines that have those controls (Edge, Azure, Windows, MiniMax and a custom server's speed). Engines
// that do not (Gemini, ElevenLabs) keep the voice as it is: a mood never reaches them as words, so it is never read aloud.
// Written in a script as [mood: worried], [emotion: sad, tired], a bare [whispering], [speed: 1.2], or after a speaker's name,
// "Meera (worried): …". The numbers are a starting point written for this editor and not yet judged by ear.
// No imports: pure logic, shared by the script parser, the speaker and the pages.

export type Prosody = { rate: number; pitch: number; volume: number };

type MoodEntry = { label: string; rate: number; pitch: number; volume: number; words: string[] };

/** Speed in percent, pitch in Hz, volume in percent, added to the voice's own settings. */
export const MOODS: Record<string, MoodEntry> = {
  whisper: { label: 'whispering', rate: -10, pitch: -2, volume: -40, words: ['whisper', 'whispers', 'whispering', 'whispered', 'hushed', 'quietly', 'softly'] },
  shout: { label: 'shouting', rate: 8, pitch: 6, volume: 40, words: ['shout', 'shouts', 'shouting', 'shouted', 'yell', 'yells', 'yelling', 'yelled', 'loud', 'loudly'] },
  angry: { label: 'angry', rate: 8, pitch: -2, volume: 20, words: ['angry', 'anger', 'angrily', 'furious', 'rage', 'enraged', 'mad', 'irritated', 'annoyed'] },
  sad: { label: 'sad', rate: -15, pitch: -6, volume: -10, words: ['sad', 'sadly', 'sorrowful', 'crying', 'tearful', 'grieving', 'mournful', 'depressed', 'heartbroken', 'gloomy'] },
  happy: { label: 'happy', rate: 8, pitch: 5, volume: 5, words: ['happy', 'happily', 'cheerful', 'joyful', 'delighted', 'glad', 'pleased', 'smiling'] },
  excited: { label: 'excited', rate: 15, pitch: 8, volume: 15, words: ['excited', 'thrilled', 'eager', 'enthusiastic', 'elated'] },
  afraid: { label: 'afraid', rate: 10, pitch: 8, volume: -10, words: ['afraid', 'scared', 'frightened', 'terrified', 'fearful', 'nervous', 'trembling'] },
  worried: { label: 'worried', rate: 4, pitch: 3, volume: -8, words: ['worried', 'anxious', 'concerned', 'uneasy', 'troubled'] },
  calm: { label: 'calm', rate: -10, pitch: -2, volume: -10, words: ['calm', 'calmly', 'relaxed', 'peaceful', 'soothing', 'steady'] },
  tender: { label: 'tender', rate: -10, pitch: 0, volume: -20, words: ['tender', 'tenderly', 'gentle', 'gently', 'soft', 'loving', 'warm', 'affectionate'] },
  tired: { label: 'tired', rate: -20, pitch: -6, volume: -15, words: ['tired', 'exhausted', 'sleepy', 'weary', 'drained'] },
  serious: { label: 'serious', rate: -6, pitch: -4, volume: 5, words: ['serious', 'stern', 'grave', 'solemn', 'firm', 'severe'] },
  urgent: { label: 'urgent', rate: 20, pitch: 3, volume: 15, words: ['urgent', 'urgently', 'hurried', 'hurry', 'rushed', 'panicked', 'panicking'] },
  slow: { label: 'slowly', rate: -25, pitch: 0, volume: 0, words: ['slow', 'slowly'] },
  fast: { label: 'quickly', rate: 25, pitch: 0, volume: 0, words: ['fast', 'quickly', 'quick', 'rapid', 'rapidly'] },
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
  /** The sum of what the moods ask for (before it is applied to a voice). */
  delta: Prosody;
};

const words = (text: string): string[] => String(text || '').toLowerCase().split(/[^\p{L}\p{N}'’-]+/u).filter(Boolean);

/** Reads "very angry, a bit tired" into moods and their sum; modifiers count for the next mood word only. */
export const readMood = (text: string): MoodRead => {
  const used: string[] = [];
  const unknown: string[] = [];
  const delta: Prosody = { rate: 0, pitch: 0, volume: 0 };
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
      }
      factor = 1;
    } else if (MODIFIERS.has(word)) {
      if (MODIFIERS.get(word)! !== 1) factor = MODIFIERS.get(word)!;
    } else {
      unknown.push(word);
    }
  }
  return { used, unknown, delta: { rate: Math.round(delta.rate), pitch: Math.round(delta.pitch), volume: Math.round(delta.volume) } };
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

/** Which of speed, pitch and volume each engine takes. */
export const PROSODY_ENGINES: Record<string, Array<keyof Prosody>> = {
  edge: ['rate', 'pitch', 'volume'],
  azure: ['rate', 'pitch', 'volume'],
  windows: ['rate', 'volume'],
  minimax: ['rate'],
  custom: ['rate'],
};

/** The change a delivery asks for: its moods added, and its speed as a change of rate (1.2 = +20). */
export const deliveryProsody = (delivery: Delivery | undefined): Prosody => {
  const delta = delivery?.mood ? readMood(delivery.mood).delta : { rate: 0, pitch: 0, volume: 0 };
  const speed = delivery?.speed !== undefined && Number.isFinite(delivery.speed) && delivery.speed > 0 ? Math.round((delivery.speed - 1) * 100) : 0;
  return { rate: delta.rate + speed, pitch: delta.pitch, volume: delta.volume };
};

/**
 * The voice settings with a line's delivery added, for the dimensions the engine has (speed -50 to +100 %, pitch -50 to +50 Hz,
 * volume -50 to +50 %). An engine without prosody controls, or a line without delivery, gets the settings back unchanged.
 */
export const withDelivery = <T extends { engine: string; rate: number; pitch: number; volume: number }>(settings: T, delivery: Delivery | undefined): T => {
  if (!delivery || (!delivery.mood && delivery.speed === undefined)) return settings;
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

/** A line's delivery for people: "worried: speed +4%, pitch +3 Hz, volume -8%", and a note when the engine ignores it. */
export const describeDelivery = (delivery: Delivery | undefined, engine: string): string => {
  if (!delivery || (!delivery.mood && delivery.speed === undefined)) return '';
  const name = [delivery.mood, delivery.speed !== undefined ? `speed ${delivery.speed}×` : ''].filter(Boolean).join(', ');
  const dimensions = PROSODY_ENGINES[engine];
  if (!dimensions) return `${name}: this voice has no speed, pitch or volume to change, so the line is said as usual`;
  const delta = deliveryProsody(delivery);
  const used: Prosody = { rate: dimensions.includes('rate') ? delta.rate : 0, pitch: dimensions.includes('pitch') ? delta.pitch : 0, volume: dimensions.includes('volume') ? delta.volume : 0 };
  return `${name}: ${describeProsody(used) || 'no change for this voice'}`;
};
