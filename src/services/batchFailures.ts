import { useSyncExternalStore } from 'react';

// Which items failed in the last batch on each page, with the reason. The batch runner writes
// here and the cards read it, so a card can show "Failed" without every page passing it down.
// A page's marks are replaced when a new batch starts there.

export type BatchFailureMark = { id: string; error?: string };

let marks = new Map<string, string>();
const listeners = new Set<() => void>();
const keyOf = (page: string, id: string) => `${page}:${id}`;
const publish = (next: Map<string, string>) => { marks = next; listeners.forEach((listener) => listener()); };

/** Replaces the marks of one page with the given failures. */
export const setBatchFailures = (page: string, failures: BatchFailureMark[]) => {
  const prefix = `${page}:`;
  const next = new Map([...marks].filter(([key]) => !key.startsWith(prefix)));
  for (const failure of failures) next.set(keyOf(page, failure.id), failure.error || 'No reason was reported.');
  const unchanged = next.size === marks.size && [...next].every(([key, value]) => marks.get(key) === value);
  if (!unchanged) publish(next);
};

/** Removes one item's mark, for example after it was made again by hand. */
export const clearBatchFailure = (page: string, id: string) => {
  if (!marks.has(keyOf(page, id))) return;
  const next = new Map(marks);
  next.delete(keyOf(page, id));
  publish(next);
};

export const getBatchFailure = (page: string, id: string): string | null => marks.get(keyOf(page, id)) ?? null;

const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
const snapshot = () => marks;

/** The reason this item failed in the last batch on the page, or null. */
export const useBatchFailure = (page: string, id: string | number): string | null => {
  const current = useSyncExternalStore(subscribe, snapshot, snapshot);
  return current.get(keyOf(page, String(id))) ?? null;
};

export const resetBatchFailuresForTest = () => { marks = new Map(); listeners.clear(); };
