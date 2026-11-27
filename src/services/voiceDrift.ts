// Voice-drift check (research B4): does each clip of a voice still sound like that voice? Each clip is turned into a fingerprint of the
// speaker (512 numbers, by WeSpeaker CAM++ in the desktop app, offline), two fingerprints are compared by cosine similarity, and a clip
// that does not sound like the rest of its voice's clips, or like a reference clip, is flagged. Pure code, so it runs under node's test runner.
//
// The bands were measured on this model with 6 Kokoro voices, 3 lines each (2026-11-27): 17 of 18 pairs of one voice scored 0.90 or more
// (lowest 0.86), and of 135 pairs of different voices 88 scored under 0.80, 46 between 0.80 and 0.90 (voices of the same kind, such as two
// male voices or two female voices, score there) and 1 scored 0.91. So a low score is a sure sign of a different voice, a high one of the
// same, and the middle cannot be told: it is flagged "check", and a person listens. Clips of under 1.5 s of speech are not judged: the
// same voice scored as low as 0.57 on half a second to a second.

export const DRIFT = {
  /** At or above this a clip sounds like the reference. */
  same: 0.9,
  /** Below this a clip is a different voice; between the two it is worth a listen. */
  different: 0.8,
  /** Less speech than this cannot be fingerprinted reliably. */
  minSeconds: 1.5,
  /** Less than this is judged, with a note that the score is less sure. */
  goodSeconds: 3,
} as const;

export type DriftVerdict = 'reference' | 'same' | 'check' | 'different' | 'too-short' | 'alone';

export const cosineSimilarity = (a: ArrayLike<number>, b: ArrayLike<number>): number => {
  if (!a || !b || a.length !== b.length || !a.length) return 0;
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < a.length; i += 1) { dot += a[i] * b[i]; na += a[i] * a[i]; nb += b[i] * b[i]; }
  return na > 0 && nb > 0 ? dot / Math.sqrt(na * nb) : 0;
};

export const judgeSimilarity = (similarity: number): 'same' | 'check' | 'different' => (similarity >= DRIFT.same ? 'same' : similarity >= DRIFT.different ? 'check' : 'different');

export type DriftInput = {
  id: string;
  name?: string;
  /** Whose voice it should be (a speaker's name or a voice name); clips of one group are compared with each other. Empty for the page's own voice. */
  group?: string | null;
  /** Seconds of speech in the stretch that was fingerprinted. */
  seconds: number;
  embedding: ArrayLike<number> | null | undefined;
};

export type DriftRow = {
  id: string;
  name: string;
  group: string;
  seconds: number;
  /** Cosine similarity to the reference, rounded to two places; null for the reference itself and for a clip that was not judged. */
  similarity: number | null;
  verdict: DriftVerdict;
  isReference: boolean;
  note?: string;
};

export type DriftGroup = { group: string; referenceId: string | null; /** The name of the character reference the group was compared with, when it was not compared with one of its own clips. */ fromReference?: string; clips: number; same: number; check: number; different: number; notJudged: number };

const round2 = (value: number) => Math.round(value * 100) / 100;

type Usable = DriftInput & { embedding: ArrayLike<number> };

/** A reference kept elsewhere (a character's reference voice): the clips of a group that has one are compared with it, not with each other. */
export type ExternalReference = { name: string; embedding: ArrayLike<number> };
const EXTERNAL_ID = '__reference__';
const usable = (input: DriftInput): boolean => Boolean(input.embedding && input.embedding.length) && input.seconds >= DRIFT.minSeconds;

const median = (values: number[]): number => {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
};

/**
 * The clip that stands for a voice: with three or more, the one whose median similarity to the others is highest (the median, so that one
 * odd clip does not pull the choice toward itself); with two, the longer one (more speech, a surer fingerprint); one alone has none.
 */
const consensus = (members: Usable[]): Usable | null => {
  if (members.length < 2) return null;
  if (members.length === 2) return [...members].sort((a, b) => b.seconds - a.seconds)[0];
  let best = members[0];
  let bestScore = -Infinity;
  for (const candidate of members) {
    const others = members.filter((member) => member !== candidate);
    const score = median(others.map((member) => cosineSimilarity(candidate.embedding, member.embedding)));
    if (score > bestScore + 1e-9 || (Math.abs(score - bestScore) <= 1e-9 && candidate.seconds > best.seconds)) { best = candidate; bestScore = score; }
  }
  return best;
};

/**
 * Compares clips with a reference. With `referenceId` every other clip is compared with that clip; without it the clips are grouped by
 * `group` and each clip is compared with the clip that stands for its group (see consensus). The rows come back in the order given.
 */
export const checkDrift = (inputs: DriftInput[], options: { referenceId?: string; references?: Record<string, ExternalReference> } = {}): { rows: DriftRow[]; groups: DriftGroup[]; referenceMissing?: string } => {
  const named = inputs.map((input) => ({ ...input, group: String(input.group ?? '').trim() }));
  const explicit = options.referenceId ? named.find((input) => input.id === options.referenceId) : undefined;
  const explicitUsable = explicit && usable(explicit) ? (explicit as Usable) : null;
  const referenceMissing = options.referenceId && !explicitUsable
    ? (explicit ? `The reference clip has less than ${DRIFT.minSeconds} s of speech or no fingerprint, so it cannot stand for a voice.` : `There is no clip "${options.referenceId}" among the clips to check.`)
    : undefined;

  const referenceFor = new Map<string, Usable | null>();
  const groupsInOrder = [...new Set(named.map((input) => input.group))];
  for (const group of groupsInOrder) {
    const external = options.references?.[group];
    const own: Usable | null = external && external.embedding && external.embedding.length
      ? { id: EXTERNAL_ID, name: external.name, group, seconds: 999, embedding: external.embedding }
      : null;
    // A chosen reference clip counts for every group; else the group's own reference voice; else the group's most typical clip.
    referenceFor.set(group, explicitUsable || own || consensus(named.filter((input) => input.group === group && usable(input)) as Usable[]));
  }

  const rows: DriftRow[] = named.map((input) => {
    const base = { id: input.id, name: input.name || input.id, group: input.group, seconds: round2(input.seconds) };
    if (!usable(input)) {
      return { ...base, similarity: null, verdict: 'too-short', isReference: false, note: input.embedding && input.embedding.length ? `Only ${round2(input.seconds)} s of speech: under ${DRIFT.minSeconds} s cannot be judged.` : 'No fingerprint could be made from this clip.' };
    }
    const reference = referenceFor.get(input.group) || null;
    if (!reference) return { ...base, similarity: null, verdict: 'alone', isReference: false, note: 'No other clip of this voice to compare with.' };
    if (reference.id === input.id) return { ...base, similarity: null, verdict: 'reference', isReference: true };
    if (reference.embedding.length !== (input.embedding as ArrayLike<number>).length) return { ...base, similarity: null, verdict: 'alone', isReference: false, note: 'The reference has another fingerprint size (it was made by another model): keep the reference again.' };
    const similarity = round2(cosineSimilarity(input.embedding as ArrayLike<number>, reference.embedding));
    const verdict = judgeSimilarity(similarity);
    const notes: string[] = [];
    if (input.seconds < DRIFT.goodSeconds) notes.push(`Only ${round2(input.seconds)} s of speech: the score is less sure.`);
    if (verdict === 'check') notes.push('Between the same voice and a different one: listen to it.');
    return { ...base, similarity, verdict, isReference: false, ...(notes.length ? { note: notes.join(' ') } : {}) };
  });

  const groups: DriftGroup[] = groupsInOrder.map((group) => {
    const members = rows.filter((row) => row.group === group);
    const reference = referenceFor.get(group);
    return {
      group, referenceId: reference && reference.id !== EXTERNAL_ID ? reference.id : null, ...(reference && reference.id === EXTERNAL_ID ? { fromReference: reference.name || 'reference' } : {}), clips: members.length,
      same: members.filter((row) => row.verdict === 'same').length, check: members.filter((row) => row.verdict === 'check').length,
      different: members.filter((row) => row.verdict === 'different').length,
      notJudged: members.filter((row) => row.verdict === 'too-short' || row.verdict === 'alone').length,
    };
  });
  return { rows, groups, ...(referenceMissing ? { referenceMissing } : {}) };
};

export const VERDICT_LABELS: Record<DriftVerdict, string> = {
  reference: 'reference', same: 'same voice', check: 'check', different: 'different voice', 'too-short': 'too short', alone: 'nothing to compare',
};

/** A sentence for what the check found. */
export const describeDrift = (result: { rows: DriftRow[]; groups: DriftGroup[]; referenceMissing?: string }): string => {
  const judged = result.rows.filter((row) => row.similarity !== null);
  const different = judged.filter((row) => row.verdict === 'different').length;
  const check = judged.filter((row) => row.verdict === 'check').length;
  const skipped = result.rows.filter((row) => row.verdict === 'too-short' || row.verdict === 'alone').length;
  if (!judged.length) return result.referenceMissing || (skipped ? 'Nothing could be compared: each voice needs at least two clips with 1.5 s of speech or more.' : 'There are no clips to check.');
  const parts = [`${judged.length} clip${judged.length === 1 ? '' : 's'} compared`];
  parts.push(different ? `${different} sound${different === 1 ? 's' : ''} like a different voice` : 'none sounds like a different voice');
  if (check) parts.push(`${check} to check by ear`);
  if (skipped) parts.push(`${skipped} not judged`);
  return `${parts.join(', ')}.`;
};

/** What a score is and is not, for people and for agents (the numbers are those measured above). */
export const DRIFT_NOTE = `The score compares voice fingerprints, from 0 to 1. ${DRIFT.same} or more sounds like the same voice and under ${DRIFT.different} like a different one; in between, two voices of the same kind (two men, two women) also score, so listen. A measurement is not a judgement: it does not say whether a voice sounds good, and it can be fooled by noise, music under the voice, or whispering. Clips need ${DRIFT.minSeconds} s of speech or more (${DRIFT.goodSeconds} s for a sure score).`;
