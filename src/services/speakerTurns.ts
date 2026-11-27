// Who speaks when (research D8): the turns the offline diarization found, tidied, and put onto the words of a transcript so a dub can use
// them where the transcription gave no speakers (Gemini does not; ElevenLabs Scribe does). Pure code, so it runs under node's test runner.
import type { TimedWord } from './voiceTiming.ts';

export type Turn = { start: number; end: number; speaker: number };

/** Turns of one speaker with less than this between them are one turn. */
export const MERGE_GAP_SECONDS = 0.3;
/** A turn shorter than this is a click or a breath, not a person speaking. */
export const MIN_TURN_SECONDS = 0.15;
/** A word that falls in a gap between turns takes the speaker of a turn this close. */
const NEAR_SECONDS = 0.5;

const num = (value: unknown): number => (typeof value === 'number' && Number.isFinite(value) ? value : NaN);

/**
 * The turns from the diarization as the rest of the app wants them: sorted, with speakers numbered 0, 1, 2… in the order they first speak,
 * turns of one speaker that nearly touch joined, and slivers dropped. Anything that is not a finite time range is ignored.
 */
export const tidyTurns = (segments: unknown, seconds: number = Number.POSITIVE_INFINITY): Turn[] => {
  const list = (Array.isArray(segments) ? segments : [])
    .map((segment) => (segment && typeof segment === 'object' ? segment as Record<string, unknown> : {}))
    .map((segment) => ({ start: Math.max(0, num(segment.start)), end: Math.min(seconds, num(segment.end)), speaker: num(segment.speaker) }))
    .filter((segment) => Number.isFinite(segment.start) && Number.isFinite(segment.end) && Number.isInteger(segment.speaker) && segment.speaker >= 0 && segment.end - segment.start >= MIN_TURN_SECONDS)
    .sort((a, b) => a.start - b.start || a.end - b.end);
  const order = new Map<number, number>();
  const renumbered = list.map((segment) => {
    if (!order.has(segment.speaker)) order.set(segment.speaker, order.size);
    return { ...segment, speaker: order.get(segment.speaker) as number };
  });
  const merged: Turn[] = [];
  for (const turn of renumbered) {
    const before = [...merged].reverse().find((candidate) => candidate.speaker === turn.speaker);
    if (before && turn.start - before.end < MERGE_GAP_SECONDS && !merged.some((other) => other !== before && other.speaker !== turn.speaker && other.start >= before.end && other.start < turn.start)) {
      before.end = Math.max(before.end, turn.end);
    } else {
      merged.push({ ...turn });
    }
  }
  return merged;
};

export type SpeakerSummary = { speaker: number; label: string; seconds: number; turns: number; first: number };

export const speakerName = (speaker: number): string => `Speaker ${speaker + 1}`;

export const summarizeTurns = (turns: Turn[]): SpeakerSummary[] => {
  const by = new Map<number, SpeakerSummary>();
  for (const turn of turns) {
    const entry = by.get(turn.speaker) || { speaker: turn.speaker, label: speakerName(turn.speaker), seconds: 0, turns: 0, first: turn.start };
    entry.seconds += turn.end - turn.start;
    entry.turns += 1;
    entry.first = Math.min(entry.first, turn.start);
    by.set(turn.speaker, entry);
  }
  return [...by.values()].map((entry) => ({ ...entry, seconds: Math.round(entry.seconds * 10) / 10 })).sort((a, b) => a.speaker - b.speaker);
};

/** The id the dub code and the transcription's own ids share ("speaker_0"). */
export const speakerIdOf = (speaker: number): string => `speaker_${speaker}`;

/**
 * Gives each word the speaker whose turn it overlaps most; a word in a gap takes the nearest turn within half a second, else the speaker
 * of the word before it (the first words take the speaker of the first turn). Words the turns do not reach at all stay as they were.
 */
export const labelWordsWithTurns = <T extends TimedWord>(words: T[], turns: Turn[]): { words: T[]; labelled: number; unlabelled: number } => {
  if (!turns.length) return { words, labelled: 0, unlabelled: words.length };
  let previous: number | null = null;
  let labelled = 0;
  const out = words.map((word) => {
    const start = word.start;
    const end = Math.max(word.end, word.start + 0.01);
    let best = -1;
    let bestOverlap = 0;
    for (let i = 0; i < turns.length; i += 1) {
      const turn = turns[i];
      if (turn.start > end) break;
      const overlap = Math.min(end, turn.end) - Math.max(start, turn.start);
      if (overlap > bestOverlap) { bestOverlap = overlap; best = turn.speaker; }
    }
    if (best < 0) {
      const middle = (start + end) / 2;
      let nearest = Infinity;
      for (const turn of turns) {
        const distance = middle < turn.start ? turn.start - middle : middle > turn.end ? middle - turn.end : 0;
        if (distance < nearest) { nearest = distance; best = turn.speaker; }
      }
      if (nearest > NEAR_SECONDS) best = previous ?? -1;
    }
    if (best < 0) return word;
    previous = best;
    labelled += 1;
    return { ...word, speakerId: speakerIdOf(best) };
  });
  return { words: out, labelled, unlabelled: words.length - labelled };
};

/** One line for people: "2 speakers: Speaker 1 54 s in 9 turns, Speaker 2 31 s in 8 turns". */
export const describeTurns = (turns: Turn[]): string => {
  const summary = summarizeTurns(turns);
  if (!summary.length) return 'No speech was found.';
  return `${summary.length} speaker${summary.length === 1 ? '' : 's'}: ${summary.map((entry) => `${entry.label} ${Math.round(entry.seconds)} s in ${entry.turns} turn${entry.turns === 1 ? '' : 's'}`).join(', ')}.`;
};

/** What the finding can and cannot be trusted for, for people and for agents (measured with 3 Kokoro voices, 2026-11-27). */
export const DIARIZE_NOTE = 'The turns (who speaks when) are found from the sound alone, offline. Where one person stops and another starts is found well. On four real recordings (three of two English speakers, one of four Chinese speakers) the automatic count was right every time; voices that sound alike, such as synthetic voices of one voice model, can still be merged into one speaker. If you know how many people speak, say so (speakers): it is used when it helps and a result with fewer speakers than you said is reported. Overlapping speech goes to the louder person. Check the result by ear before trusting it.';
