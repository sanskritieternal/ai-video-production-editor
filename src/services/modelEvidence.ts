/**
 * Model evidence history (APP-809, engineering review roadmap 03).
 *
 * The registry says whether a model's output was ever seen working. This adds
 * the dated trail behind that word: each check or sample is one small record,
 * kept per model (newest first, at most MODEL_EVIDENCE_LIMIT), saved next to
 * the other model preferences. Registry evidence written in code is shown as
 * the oldest entry, so nothing that was already recorded is lost.
 *
 * "Credentials checked" means a key was accepted. It is never a sample: only a
 * "sample-succeeded" entry means output was seen. A check that spends money
 * never runs without an explicit opt-in that names the cost.
 */
import type { ModelCapabilityRecord, ModelTask } from './modelCapabilityRegistry.ts';

export const MODEL_EVIDENCE_STORAGE_KEY = 'model_registry_evidence_v1';
export const MODEL_EVIDENCE_LIMIT = 10;

export type ModelEvidenceKind = 'credentials-checked' | 'sample-succeeded' | 'sample-failed' | 'fixture-tested';
export type ModelEvidenceOutput = 'image' | 'video' | 'audio' | 'text' | 'other' | 'none';

export type ModelEvidenceEntry = {
  /** ISO date or date-time. */
  at: string;
  kind: ModelEvidenceKind;
  provider: string;
  /** What was run, for example "text-to-image". Free text for operations the registry has no task for. */
  operation: ModelTask | string;
  /** What came back. "none" when nothing was produced (a key check, a failure). */
  outputType: ModelEvidenceOutput;
  /** Cost of the check in US dollars; null when it is not known. */
  costUsd: number | null;
  note?: string;
  /** "registry" entries come from the evidence written in code, not from this device. */
  source: 'recorded' | 'registry';
};

export type ModelEvidenceStore = { version: 1; byKey: Record<string, ModelEvidenceEntry[]> };

type StorageLike = Pick<Storage, 'getItem' | 'setItem'>;

const KINDS: readonly ModelEvidenceKind[] = ['credentials-checked', 'sample-succeeded', 'sample-failed', 'fixture-tested'];
const OUTPUTS: readonly ModelEvidenceOutput[] = ['image', 'video', 'audio', 'text', 'other', 'none'];

const defaultStorage = (): StorageLike | null => {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
};

/** Cleans one stored entry; returns null when it is unusable. Unknown fields are dropped. */
export const sanitizeEvidenceEntry = (value: unknown): ModelEvidenceEntry | null => {
  if (!value || typeof value !== 'object') return null;
  const raw = value as Record<string, unknown>;
  if (typeof raw.at !== 'string' || Number.isNaN(Date.parse(raw.at))) return null;
  if (typeof raw.kind !== 'string' || !KINDS.includes(raw.kind as ModelEvidenceKind)) return null;
  const costUsd = typeof raw.costUsd === 'number' && Number.isFinite(raw.costUsd) && raw.costUsd >= 0 ? raw.costUsd : null;
  return {
    at: raw.at,
    kind: raw.kind as ModelEvidenceKind,
    provider: typeof raw.provider === 'string' ? raw.provider : '',
    operation: typeof raw.operation === 'string' ? raw.operation : '',
    outputType: OUTPUTS.includes(raw.outputType as ModelEvidenceOutput) ? raw.outputType as ModelEvidenceOutput : 'none',
    costUsd,
    note: typeof raw.note === 'string' && raw.note ? raw.note.slice(0, 200) : undefined,
    source: 'recorded',
  };
};

const byNewest = (a: ModelEvidenceEntry, b: ModelEvidenceEntry) => Date.parse(b.at) - Date.parse(a.at);

/** Keeps the newest MODEL_EVIDENCE_LIMIT entries. */
export const boundEvidence = (entries: readonly ModelEvidenceEntry[]): ModelEvidenceEntry[] => [...entries].sort(byNewest).slice(0, MODEL_EVIDENCE_LIMIT);

/**
 * Reads the saved history. Accepts the current shape, a bare `{ key: entries[] }`
 * map, and a single object per key, so older or hand-edited data is kept.
 */
export const readModelEvidence = (storage: StorageLike | null = defaultStorage()): ModelEvidenceStore => {
  const empty: ModelEvidenceStore = { version: 1, byKey: {} };
  try {
    const raw = storage?.getItem(MODEL_EVIDENCE_STORAGE_KEY);
    if (!raw) return empty;
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') return empty;
    const wrapped = (parsed as { byKey?: unknown }).byKey;
    const source = wrapped && typeof wrapped === 'object' ? wrapped as Record<string, unknown> : parsed as Record<string, unknown>;
    const byKey: Record<string, ModelEvidenceEntry[]> = {};
    for (const [key, value] of Object.entries(source)) {
      if (key === 'version') continue;
      const list = (Array.isArray(value) ? value : [value]).map(sanitizeEvidenceEntry).filter((entry): entry is ModelEvidenceEntry => entry !== null);
      if (list.length) byKey[key] = boundEvidence(list);
    }
    return { version: 1, byKey };
  } catch {
    return empty;
  }
};

const listeners = new Set<() => void>();
export const subscribeModelEvidence = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};

let cachedSnapshot: ModelEvidenceStore | null = null;
/** Stable snapshot for `useSyncExternalStore`. */
export const getModelEvidenceSnapshot = (): ModelEvidenceStore => {
  if (!cachedSnapshot) cachedSnapshot = readModelEvidence();
  return cachedSnapshot;
};

export type NewModelEvidence = Omit<ModelEvidenceEntry, 'source' | 'at' | 'costUsd' | 'outputType'> & Partial<Pick<ModelEvidenceEntry, 'at' | 'costUsd' | 'outputType'>>;

export const recordModelEvidence = (key: string, entry: NewModelEvidence, storage: StorageLike | null = defaultStorage()): ModelEvidenceStore => {
  const clean = sanitizeEvidenceEntry({ at: new Date().toISOString(), costUsd: null, outputType: 'none', ...entry });
  const current = readModelEvidence(storage);
  if (!clean) return current;
  const next: ModelEvidenceStore = { version: 1, byKey: { ...current.byKey, [key]: boundEvidence([clean, ...(current.byKey[key] || [])]) } };
  try { storage?.setItem(MODEL_EVIDENCE_STORAGE_KEY, JSON.stringify(next)); } catch { /* storage blocked: lasts for this session only */ }
  cachedSnapshot = next;
  listeners.forEach((listener) => listener());
  return next;
};

const OUTPUT_BY_MEDIA: Partial<Record<ModelCapabilityRecord['media'], ModelEvidenceOutput>> = {
  image: 'image', video: 'video', voice: 'audio', music: 'audio', sound: 'audio', text: 'text', transcription: 'text',
};

/** The evidence written in code, as the oldest history entry. Null when the record has none. */
export const legacyEvidenceEntry = (record: ModelCapabilityRecord): ModelEvidenceEntry | null => {
  const evidence = record.evidence;
  if (!evidence || Number.isNaN(Date.parse(evidence.checkedAt))) return null;
  const live = record.verification === 'verified' || record.verification === 'live-output-verified';
  const fixture = record.verification === 'fixture-verified';
  return {
    at: evidence.checkedAt,
    kind: live ? 'sample-succeeded' : fixture ? 'fixture-tested' : 'credentials-checked',
    provider: record.provider,
    operation: record.tasks[0] || '',
    outputType: live ? (OUTPUT_BY_MEDIA[record.media] || 'other') : 'none',
    costUsd: null,
    note: evidence.artifactChecks.join(', '),
    source: 'registry',
  };
};

/** Saved entries plus the registry's own evidence, newest first. */
export const getModelEvidenceHistory = (record: ModelCapabilityRecord, store: ModelEvidenceStore = getModelEvidenceSnapshot()): ModelEvidenceEntry[] => {
  const legacy = legacyEvidenceEntry(record);
  return [...(store.byKey[record.key] || []), ...(legacy ? [legacy] : [])].sort(byNewest);
};

export type ModelEvidenceSummary = {
  sample: ModelEvidenceEntry | null;
  credentials: ModelEvidenceEntry | null;
  failure: ModelEvidenceEntry | null;
  /** One line for the control. Names the strongest thing known, never more. */
  label: string;
};

export const summarizeModelEvidence = (history: readonly ModelEvidenceEntry[]): ModelEvidenceSummary => {
  const sorted = [...history].sort(byNewest);
  const sample = sorted.find((entry) => entry.kind === 'sample-succeeded') || null;
  const credentials = sorted.find((entry) => entry.kind === 'credentials-checked') || null;
  const failure = sorted.find((entry) => entry.kind === 'sample-failed') || null;
  const day = (entry: ModelEvidenceEntry) => entry.at.slice(0, 10);
  let label = 'No checks recorded';
  if (sample) label = `Successful sample ${day(sample)}`;
  else if (credentials) label = `Credentials checked ${day(credentials)}, no sample yet`;
  else if (sorted[0]?.kind === 'fixture-tested') label = `Tested with a stand-in ${day(sorted[0])}, no real sample yet`;
  if (failure && (!sample || Date.parse(failure.at) > Date.parse(sample.at))) label += ` (last sample failed ${day(failure)})`;
  return { sample, credentials, failure, label };
};

const KIND_LABEL: Record<ModelEvidenceKind, string> = {
  'credentials-checked': 'Credentials checked',
  'sample-succeeded': 'Successful sample',
  'sample-failed': 'Sample failed',
  'fixture-tested': 'Stand-in test',
};

export const describeEvidenceCost = (costUsd: number | null): string => (costUsd === null ? 'cost not recorded' : costUsd === 0 ? 'free' : `$${costUsd.toFixed(costUsd < 0.1 ? 3 : 2)}`);

/** One row: date, kind, provider, operation, output, cost. */
export const describeEvidenceEntry = (entry: ModelEvidenceEntry): string => [
  entry.at.slice(0, 10),
  KIND_LABEL[entry.kind],
  entry.provider,
  entry.operation,
  entry.outputType === 'none' ? 'no output' : `${entry.outputType} output`,
  describeEvidenceCost(entry.costUsd),
].filter(Boolean).join(' · ');

// ---- Paid check gate -------------------------------------------------------

export type PaidCheckOptIn = { confirmed: boolean; /** The cost the user was shown; must match the estimate. */ acknowledgedCostUsd: number | null };

/** A check is free only when the caller states a cost of exactly 0. An unknown cost counts as paid. */
export const isFreeCheck = (estimatedCostUsd: number | null): boolean => estimatedCostUsd === 0;

/** The sentence shown next to the opt-in button. */
export const describePaidCheckPrompt = (estimatedCostUsd: number | null): string => (estimatedCostUsd === null
  ? 'This check makes a real request that may cost money. The cost is not known. It only runs if you confirm.'
  : `This check makes a real request that costs about ${describeEvidenceCost(estimatedCostUsd)} on your provider account. It only runs if you confirm.`);

export type ModelCheckRequest = {
  record: Pick<ModelCapabilityRecord, 'key' | 'provider'>;
  operation: string;
  estimatedCostUsd: number | null;
  /** Absent means the user has not opted in; there is no default. */
  optIn?: PaidCheckOptIn;
  /** Does the request. Only called after the gate passes. */
  run: () => Promise<{ outputType: ModelEvidenceOutput; costUsd?: number | null; note?: string }>;
  kind?: 'credentials-checked' | 'sample';
  storage?: StorageLike | null;
};

export type ModelCheckResult =
  | { status: 'blocked'; reason: string }
  | { status: 'recorded'; entry: ModelEvidenceEntry }
  | { status: 'failed'; entry: ModelEvidenceEntry };

/** True when the check is free, or the user confirmed the exact cost they were shown. */
export const isPaidCheckAllowed = (estimatedCostUsd: number | null, optIn?: PaidCheckOptIn): boolean => {
  if (isFreeCheck(estimatedCostUsd)) return true;
  return Boolean(optIn && optIn.confirmed === true && optIn.acknowledgedCostUsd === estimatedCostUsd);
};

/** Runs one check and records it. Refuses (and does not call `run`) unless free or opted in. */
export const runModelCheck = async (request: ModelCheckRequest): Promise<ModelCheckResult> => {
  if (!isPaidCheckAllowed(request.estimatedCostUsd, request.optIn)) {
    return { status: 'blocked', reason: 'A check that may cost money needs your explicit confirmation of the cost.' };
  }
  const base = { provider: request.record.provider, operation: request.operation };
  try {
    const result = await request.run();
    const kind = request.kind === 'credentials-checked' ? 'credentials-checked' : 'sample-succeeded';
    const store = recordModelEvidence(request.record.key, {
      ...base, kind, outputType: kind === 'credentials-checked' ? 'none' : result.outputType,
      costUsd: result.costUsd ?? request.estimatedCostUsd, note: result.note,
    }, request.storage);
    return { status: 'recorded', entry: store.byKey[request.record.key][0] };
  } catch (error) {
    const store = recordModelEvidence(request.record.key, {
      ...base, kind: 'sample-failed', outputType: 'none', costUsd: null, note: error instanceof Error ? error.message : 'Check failed',
    }, request.storage);
    return { status: 'failed', entry: store.byKey[request.record.key][0] };
  }
};
