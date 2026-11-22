// "Direct this line" (future-improve/voice-repos-research.md, F5: voxwell turns a note like "angrier, faster" into a category and a fixed table
// turns the category into engine settings). A note in plain words becomes the line's mood and speed, written as the tags the Voice page
// already understands ([mood: very angry] [speed: 1.15]), so every engine follows them the way it follows any mood (voiceMood.ts).
// The words are read by a small fixed grammar, with no model: moods (voiceMood.ts), their strength ("very", "a bit", "slightly"), comparatives
// ("angrier", "calmer", "softer", "louder"), "more" and "less", speed ("faster", "a bit slower", "20% faster", "1.2x", "speed 1.3", "normal speed")
// and "neutral"; a note in Hindi or Gujarati is turned into those English words first (voiceDirectWords.ts). A note is read against what the line says now, so "angrier" on an angry line is "very angry" and "less angry" is "slightly angry".
// When the words are not understood the page may ask the text provider chosen in Settings (only the note and the line's current mood and speed
// are sent, never the line); the answer is checked against the same moods and ranges before it is used.
// Pure code: no browser, no app state, so it runs under node's test runner.
import { MOODS, moodParts, moodText, readMood, type Delivery, type MoodPart } from './voiceMood.ts';
import { directiveSpans, parseDirectives } from './voiceScript.ts';
import { lineWithMood, splitSpeakerPrefix } from './voiceSpeakers.ts';
import { isCommentLine } from './voiceComment.ts';
import { FOREIGN_FILLER, FOREIGN_WORDS, foldWord } from './voiceDirectWords.ts';

export const SPEED_LIMITS = { low: 0.5, high: 2 } as const;

const round2 = (value: number) => Math.round(value * 100) / 100;
const clampSpeed = (value: number) => round2(Math.max(SPEED_LIMITS.low, Math.min(SPEED_LIMITS.high, value)));

/** "angrier" and its kind: the mood they mean, and the strength they start at when the line does not have it yet. */
const COMPARATIVES: Record<string, { id: string; level?: -1 | 0 | 1 }> = {
  angrier: { id: 'angry' }, madder: { id: 'angry' }, sadder: { id: 'sad' }, happier: { id: 'happy' }, calmer: { id: 'calm' },
  gentler: { id: 'tender' }, warmer: { id: 'tender' }, sterner: { id: 'serious' },
  softer: { id: 'whisper', level: -1 }, quieter: { id: 'whisper', level: -1 }, louder: { id: 'shout', level: -1 },
};

/** Moods that cancel each other: adding one takes the other away. */
const OPPOSITES: Array<[string, string]> = [['angry', 'calm'], ['sad', 'happy'], ['excited', 'tired'], ['whisper', 'shout'], ['urgent', 'calm'], ['afraid', 'calm'], ['worried', 'calm'], ['tender', 'angry']];
const opposesOf = (id: string): string[] => OPPOSITES.flatMap(([a, b]) => (a === id ? [b] : b === id ? [a] : []));

const STRONG = new Set(['very', 'really', 'extremely', 'deeply', 'terribly', 'so', 'super', 'much', 'lot', 'way', 'far']);
const WEAK = new Set(['slightly', 'somewhat', 'mildly', 'bit', 'little', 'faintly']);
const SPEED_UP = new Set(['faster', 'quicker']);
const SPEED_DOWN = new Set(['slower']);
const FAST_WORDS = new Set(['fast', 'quick', 'quickly', 'rapid', 'rapidly', 'briskly']);
const SLOW_WORDS = new Set(['slow', 'slowly']);
const RESET_ALL = new Set(['neutral', 'plain', 'reset']);
const RESET_SPEED = new Set(['normal', 'natural', 'default', 'usual', 'regular']);
const FILLER = new Set([
  'make', 'it', 'the', 'line', 'this', 'that', 'sound', 'sounds', 'say', 'said', 'speak', 'read', 'be', 'with', 'in', 'to', 'a', 'an', 'and', 'but', 'then', 'just',
  'please', 'than', 'too', 'like', 'as', 'if', 'you', 'your', 'voice', 'tone', 'delivery', 'mood', 'feel', 'feeling', 'is', 'are', 'of', 'now', 'again', 'kind',
  'sort', 'up', 'down', 'i', 'want', 'would', 'could', 'should', 'can', 'bit', 'little', 'pace', 'speed',
]);

/** Numbers and words of a note, in order: "20%", "1.2x", "x0.8", "faster" (letters with their combining marks, so Hindi and Gujarati words stay whole). */
const TOKENS = /[x×]\d+(?:[.,]\d+)?|\d+(?:[.,]\d+)?\s*(?:%|x|×)?|[\p{L}\p{M}'’-]+/gu;
/** The words of a note; a Hindi or Gujarati word that means a mood, a speed or a strength is replaced by its English word. */
const tokenize = (note: string): string[] => (String(note ?? '').toLowerCase().match(TOKENS) || []).map((token) => token.replace(/\s+/g, '')).map((token) => FOREIGN_WORDS.get(foldWord(token)) ?? token);

type ParsedNumber = { value: number; unit: '' | '%' | 'x' };
const readNumber = (token: string): ParsedNumber | null => {
  const match = /^(?:([x×])(\d+(?:[.,]\d+)?)|(\d+(?:[.,]\d+)?)(%|x|×)?)$/.exec(token);
  if (!match) return null;
  if (match[1]) return { value: Number.parseFloat(match[2].replace(',', '.')), unit: 'x' };
  const value = Number.parseFloat(match[3].replace(',', '.'));
  const unit = match[4] === '%' ? '%' : match[4] ? 'x' : '';
  return Number.isFinite(value) ? { value, unit } : null;
};

export type Direction = {
  /** What the line should say after the note: moods and speed, or undefined for a plain line. */
  delivery: Delivery | undefined;
  /** Words of the note that were not understood (and not just filler). */
  unknown: string[];
  /** True when at least one word of the note meant something. */
  understood: boolean;
};

const stepUp = (parts: MoodPart[], id: string, startLevel: -1 | 0 | 1 = 0): MoodPart[] => {
  const found = parts.find((part) => part.id === id);
  if (found) return parts.map((part) => (part.id === id ? { ...part, level: Math.min(1, part.level + 1) as MoodPart['level'] } : part));
  return [...parts.filter((part) => !opposesOf(id).includes(part.id)), { id, level: startLevel }];
};

const stepDown = (parts: MoodPart[], id: string): MoodPart[] => {
  const found = parts.find((part) => part.id === id);
  if (!found) return parts;
  return found.level <= -1 ? parts.filter((part) => part.id !== id) : parts.map((part) => (part.id === id ? { ...part, level: (part.level - 1) as MoodPart['level'] } : part));
};

const setMood = (parts: MoodPart[], id: string, level: -1 | 0 | 1): MoodPart[] => [...parts.filter((part) => part.id !== id && !opposesOf(id).includes(part.id)), { id, level }];

/** Reads a note in plain words against what the line says now. Never throws. */
export const readDirection = (note: string, current?: Delivery): Direction => {
  const tokens = tokenize(note);
  let parts = moodParts(current?.mood || '');
  // What the line says now is kept as it is (the parser allows 0.25 to 4); only a speed this note changes is kept to 0.5 to 2.
  let speed: number | undefined = current && typeof current.speed === 'number' && Number.isFinite(current.speed) && current.speed > 0 ? Math.max(0.25, Math.min(4, current.speed)) : undefined;
  let strength: -1 | 0 | 1 = 0;
  let direction: -1 | 0 | 1 = 0;
  let replaced = false;
  let understood = false;
  const unknown: string[] = [];
  const done = () => { strength = 0; direction = 0; understood = true; };
  const factor = () => (strength > 0 ? 1.3 : strength < 0 ? 1.08 : 1.15);
  const faster = (by = factor()) => { speed = clampSpeed((speed ?? 1) * by); };
  const slower = (by = factor()) => { speed = clampSpeed((speed ?? 1) / by); };

  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i];
    const number = readNumber(token);
    if (number) {
      if (number.unit === 'x') { speed = clampSpeed(number.value); done(); continue; }
      if (number.unit === '%') {
        const next = tokens[i + 1];
        if (next && SPEED_UP.has(next)) { faster(1 + number.value / 100); i += 1; done(); continue; }
        if (next && SPEED_DOWN.has(next)) { slower(1 + number.value / 100); i += 1; done(); continue; }
        unknown.push(token);
        continue;
      }
      if (tokens[i - 1] === 'speed' || tokens[i - 1] === 'pace') { speed = clampSpeed(number.value > 4 ? number.value / 100 : number.value); done(); continue; }
      unknown.push(token);
      continue;
    }
    if (STRONG.has(token)) { strength = 1; continue; }
    if (WEAK.has(token)) { strength = -1; continue; }
    if (token === 'more') { direction = 1; continue; }
    if (token === 'less') { direction = -1; continue; }
    if ((token === 'speed' || token === 'pace') && (tokens[i + 1] === 'up' || tokens[i + 1] === 'down')) {
      if (tokens[i + 1] === 'up') faster(); else slower();
      i += 1; done(); continue;
    }
    if (token === 'slow' && tokens[i + 1] === 'down') { slower(); i += 1; done(); continue; }
    if (SPEED_UP.has(token)) { faster(); done(); continue; }
    if (SPEED_DOWN.has(token)) { slower(); done(); continue; }
    if (FAST_WORDS.has(token)) { if (direction === 1) faster(); else if (direction === -1) slower(); else speed = clampSpeed(strength > 0 ? 1.4 : strength < 0 ? 1.08 : 1.2); done(); continue; }
    if (SLOW_WORDS.has(token)) { if (direction === 1) slower(); else if (direction === -1) faster(); else speed = clampSpeed(strength > 0 ? 0.7 : strength < 0 ? 0.93 : 0.85); done(); continue; }
    if (RESET_ALL.has(token)) { parts = []; speed = undefined; replaced = true; done(); continue; }
    if (RESET_SPEED.has(token)) {
      const next = tokens[i + 1];
      if (next === 'speed' || next === 'pace') { speed = undefined; i += 1; done(); continue; }
      parts = []; speed = undefined; replaced = true; done(); continue;
    }
    const comparative = COMPARATIVES[token];
    if (comparative) {
      parts = direction === -1 ? stepDown(parts, comparative.id) : stepUp(parts, comparative.id, comparative.level ?? 0);
      done(); continue;
    }
    const mood = readMood(token).used[0];
    if (mood) {
      if (direction === 1) parts = stepUp(parts, mood);
      else if (direction === -1) parts = stepDown(parts, mood);
      else {
        // The first mood named by itself is what the line is now; the ones after it are added to it.
        if (!replaced) { parts = []; replaced = true; }
        parts = setMood(parts, mood, strength);
      }
      done(); continue;
    }
    if (!FILLER.has(token) && !FOREIGN_FILLER.has(foldWord(token))) unknown.push(token);
  }

  const mood = moodText(parts);
  const finalSpeed = speed !== undefined && Math.abs(speed - 1) > 0.01 ? round2(speed) : undefined;
  const delivery: Delivery | undefined = mood || finalSpeed !== undefined ? { ...(mood ? { mood } : {}), ...(finalSpeed !== undefined ? { speed: finalSpeed } : {}) } : undefined;
  return { delivery, unknown: [...new Set(unknown)], understood };
};

/** The tags for a delivery: "[mood: very angry] [speed: 1.15]", or '' for a plain line. */
export const directiveText = (delivery: Delivery | undefined): string => [
  delivery?.mood ? `[mood: ${delivery.mood}]` : '',
  delivery?.speed !== undefined && Number.isFinite(delivery.speed) && delivery.speed > 0 && Math.abs(delivery.speed - 1) > 0.01 ? `[speed: ${round2(delivery.speed)}]` : '',
].filter(Boolean).join(' ');

/** What a line says now: its tags and the mood after the speaker's name ("Ravi (angry): …"). */
export const currentDelivery = (line: string): Delivery | undefined => {
  const split = splitSpeakerPrefix(line);
  const text = split ? lineWithMood({ text: split.rest.trim(), mood: split.mood }) : String(line ?? '');
  return parseDirectives(text).delivery;
};

export type DirectedLine = {
  /** The line after the note (the same line when nothing was understood or the line has no words). */
  line: string;
  before: Delivery | undefined;
  after: Delivery | undefined;
  understood: boolean;
  unknown: string[];
  /** True when the text of the line is different now. */
  changed: boolean;
  /** Set when the line was left alone and why ("no words to direct"). */
  skipped?: string;
};

const MOOD_GROUP = /\s*([(\[])[^()\[\]]*([)\]])(?=[\s*_]*[:：])/u;
/** The longest mood a speaker line carries after the name (voiceSpeakers.ts reads 24 characters). */
const MAX_HEAD_MOOD = 24;

/** The line with its delivery replaced by `delivery`: old [mood:], [speed:] and bare mood tags go, a mood after the speaker's name is rewritten, the rest is untouched. */
export const rewriteDelivery = (line: string, delivery: Delivery | undefined): string => {
  const split = splitSpeakerPrefix(line);
  let head = split ? split.head : '';
  let rest = split ? split.rest : String(line ?? '');
  // Old delivery tags come out of what is said, last first so the places stay right.
  const spans = directiveSpans(rest).filter((span) => span.kind === 'delivery').sort((a, b) => b.start - a.start);
  for (const span of spans) rest = rest.slice(0, span.start) + rest.slice(span.end);
  rest = rest.replace(/[ \t]{2,}/g, ' ').trim();
  const mood = delivery?.mood || '';
  let tags = directiveText(delivery);
  if (split?.mood) {
    if (mood.length > MAX_HEAD_MOOD) {
      // A mood after the name is read only up to 24 characters: a longer list goes into a tag and leaves the name.
      head = head.replace(MOOD_GROUP, '');
    } else {
      // A mood written after the name stays there, with the new words; the speed still goes into a tag.
      head = mood ? head.replace(MOOD_GROUP, (_all, open: string, close: string) => ` ${open}${mood}${close}`) : head.replace(MOOD_GROUP, '');
      tags = delivery?.speed !== undefined ? directiveText({ speed: delivery.speed }) : '';
    }
  }
  const said = [tags, rest].filter(Boolean).join(' ');
  return split ? `${head.trimEnd()} ${said}`.trimEnd() : said;
};

const sameDelivery = (a: Delivery | undefined, b: Delivery | undefined) => (a?.mood || '') === (b?.mood || '') && (a?.speed ?? 1) === (b?.speed ?? 1);

/** Directs one line: reads the note against the line's own delivery (or uses `answer`, the delivery a text provider gave), and rewrites the line. */
export const directLine = (line: string, note: string, answer?: Delivery | null): DirectedLine => {
  const text = String(line ?? '');
  const before = currentDelivery(text);
  const split = splitSpeakerPrefix(text);
  const said = split ? split.rest : text;
  if (!parseDirectives(said).pieces.some((piece) => piece.kind === 'speech')) return { line: text, before, after: before, understood: false, unknown: [], changed: false, skipped: 'no words to direct' };
  const read = answer !== undefined && answer !== null
    ? { delivery: answer, unknown: [] as string[], understood: true }
    : readDirection(note, before);
  if (!read.understood) return { line: text, before, after: before, understood: false, unknown: read.unknown, changed: false };
  const next = rewriteDelivery(text, read.delivery);
  // Taking the old tags away must not make the words read as something else: a line whose text starts like "Name (mood):" is a speaker line once
  // a tag in front of it is gone. Such a line is left alone and says so.
  const after = splitSpeakerPrefix(next);
  if (Boolean(after) !== Boolean(split) || (after && split && after.speaker !== split.speaker)) {
    return { line: text, before, after: before, understood: true, unknown: read.unknown, changed: false, skipped: 'without its old tags the text would read as a speaker line' };
  }
  // The same delivery is no change: the line is given back exactly as it was written, not rewritten in another form.
  const changed = next !== text && !sameDelivery(before, read.delivery);
  return { line: changed ? next : text, before, after: read.delivery, understood: true, unknown: read.unknown, changed };
};

/** Who says each line of a text, the way the speaker lines are read: a line with a name is that speaker's, a line without one continues the speaker before it; blank and comment lines are nobody's. */
const lineOwners = (text: string): Array<string | null> => {
  let current: string | null = null;
  return String(text ?? '').split(/\r\n?|\n/).map((raw) => {
    if (isCommentLine(raw)) return null;
    const prefix = splitSpeakerPrefix(raw);
    if (prefix) { current = prefix.speaker; return current; }
    return raw.trim() ? current : null;
  });
};

/** The indexes (from 0) of every line a speaker says: their own lines and the unnamed lines that go on after them. */
export const linesOfSpeaker = (text: string, speaker: string): number[] => lineOwners(text).flatMap((owner, index) => (owner !== null && owner === String(speaker ?? '').trim() ? [index] : []));

/** The speaker of line `at` (from 0) and all their lines; no speaker (and no lines) when that line is nobody's or the text has no speakers. */
export const speakerAt = (text: string, at: number): { speaker: string | null; indexes: number[] } => {
  const owners = lineOwners(text);
  const owner = owners[Math.max(0, Math.min(owners.length - 1, Number.isFinite(at) ? Math.floor(at) : 0))] ?? null;
  return owner ? { speaker: owner, indexes: owners.flatMap((who, index) => (who === owner ? [index] : [])) } : { speaker: null, indexes: [] };
};

/** The indexes (from 0) of the lines a selection touches; a cursor with nothing selected touches the line it is in. */
export const linesAt = (text: string, start: number, end: number): number[] => {
  const value = String(text ?? '');
  const from = Math.max(0, Math.min(value.length, Number.isFinite(start) ? Math.floor(start) : 0));
  const to = Math.max(from, Math.min(value.length, Number.isFinite(end) ? Math.floor(end) : from));
  const starts: number[] = [0];
  const breaks = /\r\n?|\n/g;
  for (let match = breaks.exec(value); match; match = breaks.exec(value)) starts.push(match.index + match[0].length);
  const lineOf = (offset: number) => { let found = 0; for (let i = 0; i < starts.length; i += 1) if (starts[i] <= offset) found = i; return found; };
  const first = lineOf(from);
  // A selection that ends right at the start of a line does not touch that line.
  const last = to > from && starts.includes(to) ? Math.max(first, lineOf(to) - 1) : lineOf(to);
  return Array.from({ length: last - first + 1 }, (_, i) => first + i);
};

export type DirectedText = {
  text: string;
  /** One entry for each line that was looked at, with its number (from 1). */
  lines: Array<DirectedLine & { number: number }>;
  /** Words of the note that were not understood, over all lines. */
  unknown: string[];
  /** True when the note meant something to at least one line (or `answer` was given). */
  understood: boolean;
  changed: boolean;
};

/** Directs the lines of `text` at `indexes` (from 0) with a note, keeping every line break as it was. `answer` is a delivery a text provider gave. */
export const directLines = (text: string, indexes: number[], note: string, answer?: Delivery | null): DirectedText => {
  const parts = String(text ?? '').split(/(\r\n?|\n)/);
  const wanted = new Set(indexes);
  const lines: DirectedText['lines'] = [];
  for (let line = 0; line * 2 < parts.length; line += 1) {
    if (!wanted.has(line)) continue;
    const directed = directLine(parts[line * 2], note, answer);
    if (directed.changed) parts[line * 2] = directed.line;
    lines.push({ ...directed, number: line + 1 });
  }
  const worked = lines.filter((entry) => !entry.skipped);
  return {
    text: parts.join(''), lines,
    unknown: [...new Set(worked.flatMap((entry) => entry.unknown))],
    understood: worked.some((entry) => entry.understood),
    changed: lines.some((entry) => entry.changed),
  };
};

/** The line as the page lists it for the user: its delivery in words, "very angry, speed 1.15×", or "plain". */
export const describeDeliveryOf = (delivery: Delivery | undefined): string => {
  const parts = [delivery?.mood || '', delivery?.speed !== undefined ? `speed ${delivery.speed}×` : ''].filter(Boolean);
  return parts.length ? parts.join(', ') : 'plain';
};

// --- Asking the text provider when the words are not understood ------------------------------------------------

/** The question for the text provider: the note and what the line says now, never the line. */
export const directionPrompt = (note: string, current: Delivery | undefined): string => {
  const known = Object.values(MOODS).map((entry) => entry.label).join(', ');
  return [
    'You turn a direction for a voice actor into a mood and a speed.',
    `Moods you may use (each can have "very" or "slightly" in front): ${known}.`,
    'Speed is a number: 1 is normal, 1.2 a fifth faster, 0.85 a little slower (between 0.5 and 2), or none.',
    `What the line is now: mood ${current?.mood || 'none'}; speed ${current?.speed ?? 'none'}.`,
    `Direction: ${String(note ?? '').replace(/\s+/g, ' ').trim().slice(0, 300)}`,
    'Answer with exactly one line in this form and nothing else: mood: <moods separated by commas, or none>; speed: <number or none>',
  ].join('\n');
};

/** The delivery in a provider's answer, kept to the moods and the speed range the editor knows. Null when the answer holds neither field. */
export const parseDirectionAnswer = (answer: string): Delivery | undefined | null => {
  const text = String(answer ?? '');
  let moodField: string | undefined;
  let speedField: string | undefined;
  try {
    const json = JSON.parse(text.trim().replace(/^```(?:json)?|```$/g, '').trim());
    if (json && typeof json === 'object') {
      if (typeof json.mood === 'string') moodField = json.mood;
      if (typeof json.speed === 'number' || typeof json.speed === 'string') speedField = String(json.speed);
    }
  } catch { /* not JSON: read the one-line form */ }
  if (moodField === undefined) moodField = /mood\s*[:=]\s*([^;\n|]*)/i.exec(text)?.[1];
  if (speedField === undefined) speedField = /speed\s*[:=]\s*([^;\n|]*)/i.exec(text)?.[1];
  if (moodField === undefined && speedField === undefined) return null;
  const mood = moodText(moodParts(/^\s*none\s*$/i.test(moodField || '') ? '' : (moodField || '')));
  const number = Number.parseFloat(String(speedField ?? '').replace(',', '.'));
  const speed = Number.isFinite(number) && number > 0 ? clampSpeed(number) : undefined;
  const finalSpeed = speed !== undefined && Math.abs(speed - 1) > 0.01 ? speed : undefined;
  return mood || finalSpeed !== undefined ? { ...(mood ? { mood } : {}), ...(finalSpeed !== undefined ? { speed: finalSpeed } : {}) } : undefined;
};
