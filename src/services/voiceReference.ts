// A character's reference voice (research B4): the fingerprint of a clip that sounds the way the character should, kept with the character's locked
// voice. A new line is compared with it, and a line that sounds like a different voice is stopped before it goes on the Timeline. Only the fingerprint is
// kept (512 numbers), never the clip, so the project file stays small and no recording of a person is copied into it. Pure code, so it runs under node's test runner.
import { DRIFT, cosineSimilarity, judgeSimilarity } from './voiceDrift.ts';

/** A reference needs a sure fingerprint, so more speech than a clip needs to be judged at all. */
export const REFERENCE_MIN_SECONDS = DRIFT.goodSeconds;
/** The fingerprint of the speaker model has 512 numbers; any size within these bounds is read (a later model may have another). */
const MIN_DIMENSIONS = 64;
const MAX_DIMENSIONS = 1024;

export type VoiceReference = {
  /** The fingerprint, rounded to four places. */
  embedding: number[];
  /** Seconds of speech it was made from. */
  seconds: number;
  /** Where it came from, for people: a clip name or "recording of the actor". */
  label: string;
  /** When it was kept. */
  at: string;
};

const round = (value: number, places: number) => { const k = 10 ** places; return Math.round(value * k) / k; };

const validEmbedding = (value: ArrayLike<number> | null | undefined): value is ArrayLike<number> => {
  if (!value || typeof value.length !== 'number' || value.length < MIN_DIMENSIONS || value.length > MAX_DIMENSIONS) return false;
  let energy = 0;
  for (let i = 0; i < value.length; i += 1) {
    const n = Number(value[i]);
    if (!Number.isFinite(n)) return false;
    energy += n * n;
  }
  return energy > 0;
};

export type MadeReference = { ok: true; reference: VoiceReference } | { ok: false; message: string };

/** The reference to keep for a fingerprint, or why it cannot stand for a voice. */
export const makeReference = (input: { embedding: ArrayLike<number> | null | undefined; seconds: number; label: string }, now: string = new Date().toISOString()): MadeReference => {
  if (!validEmbedding(input.embedding)) return { ok: false, message: 'No fingerprint could be made from this clip.' };
  const seconds = Number(input.seconds);
  if (!Number.isFinite(seconds) || seconds < REFERENCE_MIN_SECONDS) {
    return { ok: false, message: `The clip has ${Number.isFinite(seconds) ? round(seconds, 1) : 0} s of speech; a reference needs at least ${REFERENCE_MIN_SECONDS} s, or the fingerprint is not sure enough.` };
  }
  const label = String(input.label || '').replace(/\s+/g, ' ').trim().slice(0, 120) || 'a clip';
  return { ok: true, reference: { embedding: Array.from(input.embedding, (n) => round(Number(n), 4)), seconds: round(seconds, 1), label, at: now } };
};

/** A reference read from a saved project: a wrong shape is dropped. */
export const sanitizeReference = (value: unknown): VoiceReference | undefined => {
  if (!value || typeof value !== 'object') return undefined;
  const input = value as Record<string, unknown>;
  if (!Array.isArray(input.embedding) || !validEmbedding(input.embedding as number[])) return undefined;
  const seconds = Number(input.seconds);
  return {
    embedding: (input.embedding as number[]).map((n) => round(Number(n), 4)),
    seconds: Number.isFinite(seconds) ? Math.max(0, Math.min(3600, round(seconds, 1))) : 0,
    label: typeof input.label === 'string' ? input.label.slice(0, 120) : 'a clip',
    at: typeof input.at === 'string' ? input.at.slice(0, 40) : new Date(0).toISOString(),
  };
};

export type ReferenceVerdict = 'same' | 'check' | 'different' | 'too-short' | 'not-comparable';

export type ReferenceCheck = {
  verdict: ReferenceVerdict;
  /** Cosine similarity with the reference, two places; null when the clip was not judged. */
  similarity: number | null;
  note?: string;
};

/** How a new line compares with the reference. The bands are those of the drift check (voiceDrift.ts). */
export const compareWithReference = (reference: VoiceReference, embedding: ArrayLike<number> | null | undefined, seconds: number): ReferenceCheck => {
  if (!embedding || !embedding.length) return { verdict: 'too-short', similarity: null, note: 'No fingerprint could be made from this line.' };
  if (!Number.isFinite(seconds) || seconds < DRIFT.minSeconds) return { verdict: 'too-short', similarity: null, note: `Only ${Number.isFinite(seconds) ? round(seconds, 1) : 0} s of speech: under ${DRIFT.minSeconds} s cannot be judged.` };
  if (embedding.length !== reference.embedding.length) return { verdict: 'not-comparable', similarity: null, note: 'The fingerprint has another size than the reference (made by another model): keep the reference again.' };
  const similarity = round(cosineSimilarity(embedding, reference.embedding), 2);
  const verdict = judgeSimilarity(similarity);
  const notes: string[] = [];
  if (seconds < DRIFT.goodSeconds) notes.push(`Only ${round(seconds, 1)} s of speech: the score is less sure.`);
  if (verdict === 'check') notes.push('Between the same voice and a different one: listen to it.');
  return { verdict, similarity, ...(notes.length ? { note: notes.join(' ') } : {}) };
};

/** Whether a line must be stopped for a person to decide: only a voice that is surely different. A "check" is flagged but does not stop a run. */
export const stopsTheRun = (check: ReferenceCheck): boolean => check.verdict === 'different';

export const describeReference = (reference: VoiceReference): string => `${reference.label}, ${reference.seconds} s of speech, kept ${reference.at.slice(0, 10)}`;

/** The sentence for a line that was stopped: what happened, what was and was not done, and what the person (or the agent asking them) can do. */
export const stoppedLineMessage = (name: string, check: ReferenceCheck): string =>
  `The line for ${name} sounds like a different voice than ${name}'s reference (similarity ${check.similarity}; ${DRIFT.same} or more is the same voice, under ${DRIFT.different} a different one). `
  + 'It was added to the Media Bin but not placed on the Timeline. Listen to it: if it is fine, place it; otherwise speak the line again or change the voice. The run is waiting for you.';

export type LineCheckRunner = {
  status: () => Promise<{ available: boolean; installed: boolean }>;
  lineCheck: (item: unknown, reference: VoiceReference) => Promise<ReferenceCheck>;
};

export type JudgedLine = {
  /** What the tool result says about the comparison: the verdict, or why it was not made. Empty when there was nothing to compare with. */
  info: { referenceCheck?: { verdict?: ReferenceVerdict; similarity?: number | null; note?: string; skipped?: string } };
  /** The line must wait for a person: it is not placed on the Timeline. */
  stop: boolean;
  message?: string;
};

/**
 * Compares a new line with its character's reference voice and says what to do with it. It never throws: a comparison that cannot be made (the speaker tools
 * are not installed, or they failed) is reported in the result and the line is kept as it was, so a run is not stopped by a missing tool, only by a voice.
 */
export const judgeNewLine = async (runner: LineCheckRunner, item: unknown, reference: VoiceReference, name: string, options: { ignore?: boolean } = {}): Promise<JudgedLine> => {
  let skipped = '';
  try {
    const status = await runner.status();
    if (!status.available) skipped = 'the speaker tools run in the desktop app';
    else if (!status.installed) skipped = 'the speaker tools are not installed (Voice page, Speaker tools, Install)';
    else {
      const check = await runner.lineCheck(item, reference);
      const info = { referenceCheck: { verdict: check.verdict, similarity: check.similarity, ...(check.note ? { note: check.note } : {}) } };
      if (stopsTheRun(check) && !options.ignore) return { info, stop: true, message: stoppedLineMessage(name, check) };
      return { info, stop: false };
    }
  } catch (error) {
    skipped = error instanceof Error ? error.message : String(error);
  }
  return { info: { referenceCheck: { skipped: 'The line was not compared with the reference voice: ' + skipped + '.' } }, stop: false };
};

/** What a reference is and is not, for people and for agents. */
export const REFERENCE_NOTE = `A reference is the fingerprint of one clip, kept with the character's locked voice (the clip itself is not kept). A new line is compared with it by the voice-drift check: ${DRIFT.same} or more is the same voice, under ${DRIFT.different} a different one, and in between it is worth a listen. It checks that the voice is the same, not that it sounds good, and noise, music under the voice or whispering can fool it. Lines of under ${DRIFT.minSeconds} s are not judged.`;
