/**
 * Review history and result cache for the vision review (APP-501 stage 1b). A review is reused when the clip,
 * the references, the model, the criteria and the thresholds are all unchanged, so a re-check of an unchanged
 * clip costs nothing. Storage is passed in: the app gives localStorage, tests give memory.
 */
import type { CriterionJudgement, VisionProviderId, VisionReviewResult, VisionReviewThresholds, VisionVerdict } from './visionReview.ts';

export type VisionHistoryStorage = { read: () => string | null; write: (value: string) => void };

export type VisionHistoryEntry = {
  key: string;
  shot: number | string;
  at: string;
  provider?: VisionProviderId;
  model?: string;
  verdict: VisionVerdict;
  source: VisionReviewResult['source'];
  correction: string;
  criteria: CriterionJudgement[];
  fallbackReason?: string;
};

export type CacheKeyInput = {
  clipKey: string;
  references: Array<{ name: string; base64: string }>;
  provider: VisionProviderId | 'embedding';
  model: string;
  criteria: readonly string[];
  thresholds: VisionReviewThresholds;
  shotDescription: string;
};

/** Short fingerprint of any text (FNV-1a, 32-bit, hex). Used to tell two review inputs apart. */
export const fingerprint = (text: string): string => fnv(text);

/** 32-bit FNV-1a over a string, as hex. Enough to tell two review inputs apart; not a security hash. */
const fnv = (text: string): string => {
  let hash = 0x811c9dc5;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
};

/** A stable key for one review. The reference images are hashed by content, so a swapped picture gives a new key. */
export const visionReviewCacheKey = (input: CacheKeyInput): string => {
  const referenceHash = input.references
    .map((ref) => `${ref.name}:${fnv(ref.base64)}`)
    .sort()
    .join('|');
  const settings = JSON.stringify({
    provider: input.provider,
    model: input.model,
    criteria: [...input.criteria].sort(),
    thresholds: input.thresholds,
  });
  return fnv(`${input.clipKey}#${referenceHash}#${fnv(input.shotDescription)}#${settings}`);
};

export type VisionReviewHistory = {
  get: (key: string) => VisionHistoryEntry | undefined;
  record: (entry: Omit<VisionHistoryEntry, 'at'>, at?: string) => VisionHistoryEntry;
  list: (shot?: number | string) => VisionHistoryEntry[];
};

/** Keeps the newest `limit` entries. Corrupt stored data is ignored rather than breaking the batch. */
export const createVisionReviewHistory = (storage: VisionHistoryStorage, limit = 200): VisionReviewHistory => {
  const load = (): VisionHistoryEntry[] => {
    try {
      const data = JSON.parse(storage.read() || '[]');
      return Array.isArray(data) ? data.filter((entry) => entry && typeof entry.key === 'string') : [];
    } catch {
      return [];
    }
  };
  const save = (entries: VisionHistoryEntry[]) => storage.write(JSON.stringify(entries.slice(-limit)));
  return {
    get: (key) => load().filter((entry) => entry.key === key).pop(),
    record: (entry, at = new Date().toISOString()) => {
      const full: VisionHistoryEntry = { ...entry, at };
      save([...load(), full]);
      return full;
    },
    list: (shot) => load().filter((entry) => shot === undefined || String(entry.shot) === String(shot)).reverse(),
  };
};

/** Turn a cached entry back into a review result, marked as cached so the batch can show it. */
export const resultFromHistory = (entry: VisionHistoryEntry): VisionReviewResult => ({
  verdict: entry.verdict,
  source: entry.source,
  provider: entry.provider,
  model: entry.model,
  criteria: entry.criteria,
  correction: entry.correction,
  fallbackReason: entry.fallbackReason,
});
