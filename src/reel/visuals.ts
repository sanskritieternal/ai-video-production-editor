import type { ReelScriptLine } from './reelTypes.ts';
import type { ReelVoiceTrack } from './reelVoice.ts';
import { pickKeyWords } from './linePlanner.ts';

/**
 * Reel Maker plan 33, phase 2: pictures and word cards on the video, and WHEN each one appears.
 *
 * "Synced to the voice": a visual is cued to one word of one script line, and appears at the moment the voice says that word (the word times
 * come from the voice itself where it gave them: the free Edge voices do). "Classic layouts": the same visual appears with the first word of its
 * line, like a fixed scene layout. In both modes a visual stays until the next one replaces it, so the top of the picture always shows the
 * latest shot. Pure code (no DOM, no network): the page and the render both use it, so the preview and the export agree.
 */

export type ReelAnimation = 'synced' | 'classic';

export const REEL_ANIMATIONS: Array<{ id: ReelAnimation; name: string; blurb: string }> = [
  { id: 'synced', name: 'Synced to the voice', blurb: 'Each picture or word card appears on the word that cues it, and every word shows as it is said.' },
  { id: 'classic', name: 'Classic layouts', blurb: 'Each picture or word card appears with its line, in a fixed layout.' },
];

export type ReelVisualKind = 'picture' | 'word';

/** One thing shown above the words: a picture (a site picture or the user's own) or a word card (a key word, big). */
export type ReelVisual = {
  id: string;
  kind: ReelVisualKind;
  /** A picture's name for the list, or the word card's text. */
  label: string;
  /** Index of the script line the visual belongs to (0 is the first line). */
  line: number;
  /** The word of that line the voice says when the visual should appear. Empty: the first word of the line. */
  word: string;
};

export type VisualCue = {
  line: number;
  /** Index of the cue word within its line (0 when the word was not found: the line's first word). */
  wordIndex: number;
  /** Where the time came from: the voice's own word time, an estimate over the clip, or the start of the line (Classic mode or a missing word). */
  source: 'voice' | 'estimated' | 'line';
};

export type PlacedVisual = {
  visual: ReelVisual;
  /** Seconds from the start of the reel. */
  start: number;
  /** When the next visual replaces this one (or the reel ends). */
  end: number;
  /** The moment of the cue word itself, which `start` equals in Synced mode. */
  wordTime: number;
  cue: VisualCue;
};

const wordsOf = (text: string): string[] => text.split(/\s+/).filter(Boolean);
/** A word without its punctuation, lower case, for matching the cue against the line. */
export const cleanWord = (word: string): string => word.replace(/^[^\p{L}\p{M}\p{N}]+|[^\p{L}\p{M}\p{N}]+$/gu, '').toLowerCase();

/** The words of a line, as the cue picker lists them. */
export const lineWords = (line: ReelScriptLine | undefined): string[] => wordsOf(line?.text ?? '');

/** Index of the cue word in the line: the first word that matches (punctuation and case ignored); 0 when it is empty or not found. */
export const findCueWord = (lineText: string, cue: string): number => {
  const target = cleanWord(cue);
  if (!target) return 0;
  const index = wordsOf(lineText).findIndex((word) => cleanWord(word) === target);
  return index < 0 ? 0 : index;
};

/**
 * Where each visual appears on the reel's clock, and how long it stays.
 * `animation` 'synced' uses the cue word's time; 'classic' uses the start of the line. Visuals cued to a line the reel does not have are left out.
 */
export const placeVisuals = (visuals: ReelVisual[], track: ReelVoiceTrack, animation: ReelAnimation): PlacedVisual[] => {
  const counts = track.lines.map((line) => wordsOf(line.text).length);
  const firstWord = counts.map((_, i) => counts.slice(0, i).reduce((sum, n) => sum + n, 0));
  const placed: PlacedVisual[] = [];
  for (const visual of visuals) {
    const line = track.lines[visual.line];
    if (!line) continue;
    const wordIndex = findCueWord(line.text, visual.word);
    const timed = track.words[firstWord[visual.line] + wordIndex];
    const clipTiming = track.clips[visual.line]?.timing ?? 'estimated';
    const wordTime = timed ? timed.start : line.start;
    const synced = animation === 'synced';
    placed.push({
      visual,
      start: synced ? wordTime : line.start,
      end: track.totalSeconds,
      wordTime,
      cue: { line: visual.line, wordIndex, source: synced ? (timed ? clipTiming : 'line') : 'line' },
    });
  }
  placed.sort((a, b) => a.start - b.start || a.visual.line - b.visual.line);
  placed.forEach((item, i) => { item.end = placed[i + 1]?.start ?? track.totalSeconds; });
  return placed;
};

/** Visuals that are replaced so soon after they appear that they cannot be seen properly, as one sentence each. */
export const crowdedVisuals = (placed: PlacedVisual[], minSeconds = 0.5): string[] =>
  placed.slice(0, -1).filter((item) => item.end - item.start < minSeconds)
    .map((item) => `“${item.visual.label}” is replaced after ${(item.end - item.start).toFixed(1)} s. Move one of the two to another line.`);

/**
 * The word a visual is cued to by default: the line's strongest key word (the first of its key words that is in the line; the model lists the ones that
 * carry the meaning, and the planner's own pick lists the longest words first), else the first word of the line.
 */
export const defaultCueWord = (line: ReelScriptLine): string => {
  const words = wordsOf(line.text);
  const keys = (line.keyWords.length ? line.keyWords : pickKeyWords(line.text)).map(cleanWord).filter(Boolean);
  for (const key of keys) {
    const hit = words.find((word) => cleanWord(word) === key);
    if (hit) return hit;
  }
  return words[0] ?? '';
};

export type PictureRef = { id: string; label: string };
export type CueOverride = { line: number; word: string };

/**
 * The visuals for a reel: the ticked pictures spread evenly over the lines (the first on the first line, one picture per line at most; a picture
 * beyond the number of lines is left out), each cued to its line's key word; and, when asked, a word card on the key word of every other line.
 * `overrides` holds the cue the user chose for a picture, which wins over the plan.
 */
export const planVisuals = (lines: ReelScriptLine[], pictures: PictureRef[], options: { wordCards?: boolean; overrides?: Record<string, CueOverride> } = {}): ReelVisual[] => {
  const out: ReelVisual[] = [];
  const taken = new Set<number>();
  const n = lines.length;
  if (!n) return out;
  const overrides = options.overrides ?? {};
  // Pictures with a chosen cue first, so the evenly spread ones step around them.
  for (const picture of pictures) {
    const own = overrides[picture.id];
    if (own && own.line >= 0 && own.line < n && !taken.has(own.line)) { taken.add(own.line); out.push({ id: picture.id, kind: 'picture', label: picture.label, line: own.line, word: own.word }); }
  }
  const rest = pictures.filter((picture) => !out.some((visual) => visual.id === picture.id));
  const free = Array.from({ length: n }, (_, i) => i).filter((i) => !taken.has(i));
  rest.slice(0, free.length).forEach((picture, k) => {
    const line = free[Math.min(free.length - 1, Math.floor((k * free.length) / Math.min(rest.length, free.length)))];
    taken.add(line);
    out.push({ id: picture.id, kind: 'picture', label: picture.label, line, word: defaultCueWord(lines[line]) });
  });
  if (options.wordCards) {
    lines.forEach((line, index) => {
      if (taken.has(index)) return;
      const word = defaultCueWord(line);
      const key = (line.keyWords.length ? line.keyWords : pickKeyWords(line.text)).map(cleanWord);
      if (!word || !key.includes(cleanWord(word))) return; // a card is made only for a real key word
      out.push({ id: `word-${index}`, kind: 'word', label: word.replace(/^[^\p{L}\p{M}\p{N}]+|[^\p{L}\p{M}\p{N}]+$/gu, ''), line: index, word });
    });
  }
  return out.sort((a, b) => a.line - b.line);
};

/** One plain sentence for the list: when this visual will appear. */
export const describePlacement = (placed: PlacedVisual, animation: ReelAnimation, voiced = true): string => {
  const at = `${placed.start.toFixed(1)} s`;
  if (animation === 'classic') return `With line ${placed.cue.line + 1}, at ${at}`;
  return `On “${placed.visual.word || '(first word)'}” in line ${placed.cue.line + 1}, at ${at}${voiced && placed.cue.source === 'estimated' ? ' (estimated: the voice gave no word times for this line)' : ''}`;
};
