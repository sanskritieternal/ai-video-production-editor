// Shared batch engine for the project pages (Concept, Storyboard, Filming).
//
// A batch is a list of item ids worked through by one or more lanes. Pause lets the items that
// are already being generated finish, then holds. Stop does the same and ends the batch. The
// state is plain data so a page can show it, and a checkpoint of it is kept in local storage so
// a batch cut short by closing the editor can be picked up again.

import { classifyFailure } from './providerFailure.ts';

export type BatchItem = {
  id: string;
  label: string;
  /** Section heading in the picker, e.g. "Scene 3" or "Characters". */
  group?: string;
  /** Already has a result. */
  done: boolean;
  /** Has a result that no longer matches what the item now says (see shotIdentity): worth making again. */
  stale?: boolean;
  /** Cannot run now, with the reason shown to the user. */
  blocked?: string;
};

export type BatchPlanMode = 'remaining' | 'all' | 'from' | 'selected' | 'failed' | 'outOfDate';

export type BatchPlanOptions = {
  fromId?: string;
  selectedIds?: string[];
  failedIds?: string[];
  /** With 'from': also redo items that already have a result. */
  redoDone?: boolean;
};

export type BatchPlan = {
  queue: string[];
  /** How many queued items already have a result and will get a new version. */
  redoCount: number;
  blocked: Array<{ id: string; label: string; reason: string }>;
};

export const planBatchQueue = (items: BatchItem[], mode: BatchPlanMode, options: BatchPlanOptions = {}): BatchPlan => {
  let wanted: BatchItem[];
  if (mode === 'remaining') wanted = items.filter((item) => !item.done);
  else if (mode === 'all') wanted = items;
  else if (mode === 'outOfDate') wanted = items.filter((item) => item.stale);
  else if (mode === 'from') {
    const start = items.findIndex((item) => item.id === options.fromId);
    wanted = start < 0 ? [] : items.slice(start).filter((item) => options.redoDone || !item.done);
  } else {
    const ids = new Set(mode === 'selected' ? options.selectedIds || [] : options.failedIds || []);
    wanted = items.filter((item) => ids.has(item.id));
  }
  const runnable = wanted.filter((item) => !item.blocked);
  return {
    queue: runnable.map((item) => item.id),
    redoCount: runnable.filter((item) => item.done).length,
    blocked: wanted.filter((item) => item.blocked).map((item) => ({ id: item.id, label: item.label, reason: item.blocked as string })),
  };
};

export type BatchStatus = 'idle' | 'running' | 'pausing' | 'paused' | 'stopping' | 'stopped' | 'finished';

export type BatchFailure = { id: string; error?: string };

export type BatchSnapshot = {
  status: BatchStatus;
  mode: BatchPlanMode;
  total: number;
  pending: string[];
  active: string[];
  completed: string[];
  failed: BatchFailure[];
  /** Items the user stopped one by one (see stopItem). They are neither done nor failed. */
  stopped: string[];
  /** Waiting items the user is holding back (see holdItem); the batch skips them until they are released. */
  held: string[];
  startedAt: number;
  /** Estimated time left for the pending and active items, or null before the first one finishes. */
  etaMs: number | null;
  /** Why the batch paused by itself, when it did. */
  pauseReason?: string;
};

export type BatchItemResult = boolean | { ok: boolean; error?: string; fatal?: boolean };

export type BatchRunOptions = {
  queue: string[];
  mode?: BatchPlanMode;
  parallel?: number;
  runItem: (id: string) => Promise<BatchItemResult>;
  onChange?: (snapshot: BatchSnapshot) => void;
  now?: () => number;
  /** Counts carried over when a checkpoint is resumed. */
  completed?: string[];
  failed?: BatchFailure[];
  total?: number;
  /** Pause by itself after this many failures in a row (0 turns it off). */
  pauseAfterFailures?: number;
  /** Tries an item again this many times when it failed for a reason that may pass (a timeout, a busy server). 0 = never. */
  retries?: number;
  /** Which failures are worth another try. Defaults to isTransientFailure. */
  isRetryable?: (error?: string) => boolean;
  /** Wait before try number n (1-based). Defaults to 5 s, 10 s, 15 s ... */
  retryDelayMs?: (attempt: number) => number;
  sleep?: (ms: number) => Promise<void>;
  onRetry?: (id: string, attempt: number, error?: string) => void;
  /**
   * Asked before each submission (the first try and every retry) with how many this run has already started.
   * When it says no, the batch pauses with that reason instead of starting the item, so a spending limit holds.
   */
  spendCheck?: (startedInRun: number) => { ok: boolean; reason?: string };
  /** Called once for each submission that was allowed to start (the caller counts it). */
  onAttempt?: () => void;
  /** Called when the user stops an item that is already running, so the page can cancel its provider job. */
  abortItem?: (id: string) => void;
};

export type BatchRun = {
  start: () => Promise<BatchSnapshot>;
  pause: () => void;
  resume: () => void;
  stop: () => void;
  /**
   * Stops one item. A waiting item leaves the queue; a running one is cancelled (abortItem) and the batch moves on at once,
   * even when the provider cannot cancel. The item counts as stopped, not failed, so it never triggers the pause after failures.
   * Returns false when the item is not waiting or running in this batch.
   */
  stopItem: (id: string) => boolean;
  /** Keeps a waiting item out of the queue until it is released. A running item cannot be held. */
  holdItem: (id: string) => boolean;
  releaseItem: (id: string) => boolean;
  snapshot: () => BatchSnapshot;
};

/** Where one item is in a batch (plan 99): 'none' when there is no batch or the item is not in it. */
export type BatchItemState = 'none' | 'queued' | 'held' | 'running' | 'done' | 'failed' | 'stopped';
export const batchItemState = (snapshot: BatchSnapshot | null, id: string): BatchItemState => {
  if (!snapshot) return 'none';
  if (snapshot.active.includes(id)) return 'running';
  if (snapshot.pending.includes(id)) return snapshot.held.includes(id) ? 'held' : 'queued';
  if (snapshot.stopped.includes(id)) return 'stopped';
  if (snapshot.failed.some((entry) => entry.id === id)) return 'failed';
  if (snapshot.completed.includes(id)) return 'done';
  return 'none';
};

export const DEFAULT_PAUSE_AFTER_FAILURES = 3;

/** A failure that may pass by itself: the server was slow, busy or briefly unreachable. Not a refused key, a missing frame or a bad request. */
export const isTransientFailure = (error?: string): boolean => {
  const text = String(error || '');
  if (!text) return false;
  // The text of the batch's own messages (a missing frame, a needed recording) never passes by itself.
  if (/No storyboard frame|needs a (recorded|reference|start)/i.test(text)) return false;
  return classifyFailure(text).retryable;
};

/** One line on what to do next, for the notice when a batch pauses by itself. */
export const suggestNextStep = (error?: string): string => {
  const text = String(error || '');
  if (/timed? ?out|timeout|ETIMEDOUT/i.test(text)) return 'Timeouts usually mean the video server is busy or stuck. Check that it is running and not overloaded, then Resume. If it is just slow, raise "Request timeout" under Settings > Custom video, or switch to another video model.';
  if (/ECONNREFUSED|fetch failed|failed to fetch|ECONNRESET|socket hang up|network/i.test(text)) return 'The video server could not be reached. Start it or check its address in Settings, then Resume.';
  if (/\b429\b|quota|rate.?limit|RESOURCE_EXHAUSTED/i.test(text)) return 'The provider is limiting requests. Wait a while and Resume, or switch to another video model.';
  if (/\b(401|403)\b|PERMISSION_DENIED|API key/i.test(text)) return 'The provider refused the key. Check it in Settings, then Resume.';
  const failure = classifyFailure(text);
  if (failure.kind === 'quota-exhausted' || failure.kind === 'content-policy' || failure.kind === 'bad-request') return `${failure.summary} ${failure.nextStep}`;
  return 'Open the failed list for the reason on each shot. Fix the cause and Resume, or switch to another video model.';
};

export const estimateBatchEtaMs = (durationsMs: number[], itemsLeft: number, parallel: number): number | null => {
  if (!durationsMs.length || itemsLeft <= 0) return itemsLeft <= 0 ? 0 : null;
  const recent = durationsMs.slice(-8);
  const average = recent.reduce((sum, value) => sum + value, 0) / recent.length;
  return Math.round((average * itemsLeft) / Math.max(1, parallel));
};

export const createBatchRun = (options: BatchRunOptions): BatchRun => {
  const now = options.now || (() => Date.now());
  const parallel = Math.max(1, Math.floor(options.parallel || 1));
  const pauseAfter = options.pauseAfterFailures ?? DEFAULT_PAUSE_AFTER_FAILURES;
  const retries = Math.max(0, Math.floor(options.retries || 0));
  const isRetryable = options.isRetryable || isTransientFailure;
  const retryDelay = options.retryDelayMs || ((attempt: number) => 5000 * attempt);
  const sleep = options.sleep || ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));
  const pending = [...options.queue];
  const active: string[] = [];
  const completed = [...(options.completed || [])];
  const failed = [...(options.failed || [])];
  const stopped: string[] = [];
  const held = new Set<string>();
  /** Running items the user stopped; their result is dropped when it comes back. */
  const stoppedActive = new Set<string>();
  const stopWaiters = new Map<string, () => void>();
  let heldPause = false;
  /** The status as of now: TypeScript narrows `status` inside a closure after a check, but settle() changes it. */
  const statusNow = (): BatchStatus => status;
  const durations: number[] = [];
  const total = options.total ?? pending.length + completed.length + failed.length;
  const startedAt = now();
  let status: BatchStatus = 'idle';
  let pauseReason: string | undefined;
  let failuresInARow = 0;
  let started = 0;
  let wake: (() => void) | null = null;
  let finish: ((snapshot: BatchSnapshot) => void) | null = null;
  let lanes = 0;

  const snapshot = (): BatchSnapshot => ({
    status, mode: options.mode || 'remaining', total,
    pending: [...pending], active: [...active], completed: [...completed], failed: failed.map((entry) => ({ ...entry })),
    stopped: [...stopped], held: pending.filter((id) => held.has(id)),
    startedAt, pauseReason,
    etaMs: estimateBatchEtaMs(durations, pending.length + active.length, parallel),
  });
  const emit = () => options.onChange?.(snapshot());
  const settle = () => {
    // A pause or stop takes effect once the items in flight have come back.
    if (active.length > 0) return;
    if (status === 'stopping') status = 'stopped';
    else if (pending.length === 0 && (status === 'running' || status === 'pausing' || status === 'paused')) status = 'finished';
    else if (status === 'pausing') status = 'paused';
    else if (status === 'running' && pending.length > 0 && pending.every((id) => held.has(id))) {
      // Every shot left is held: wait for a release instead of ending the batch.
      status = 'paused';
      heldPause = true;
      pauseReason = pending.length === 1 ? 'The shot left is held.' : `The ${pending.length} items left are held.`;
    }
  };

  const lane = async () => {
    lanes += 1;
    try {
      for (;;) {
        if (status === 'pausing' || status === 'paused') {
          settle();
          emit();
          if (status === 'paused') await new Promise<void>((resolve) => { const previous = wake; wake = () => { previous?.(); resolve(); }; });
          else return; // another lane still has an item in flight; it will settle the pause
          continue;
        }
        if (status !== 'running') return;
        const index = pending.findIndex((candidate) => !held.has(candidate));
        if (index < 0) return; // nothing left that is not held; settle() pauses the batch when no lane is busy
        const id = pending.splice(index, 1)[0];
        const firstGate = options.spendCheck?.(started);
        if (firstGate && !firstGate.ok) {
          // Nothing was sent for this item: put it back, and hold the whole batch with the reason.
          pending.unshift(id);
          status = 'pausing';
          pauseReason = firstGate.reason || 'The spending limit was reached.';
          settle();
          emit();
          continue;
        }
        active.push(id);
        emit();
        const began = now();
        let result: BatchItemResult = false;
        for (let attempt = 0; ; attempt += 1) {
          if (attempt > 0 && stoppedActive.has(id)) break;
          if (attempt > 0) {
            const retryGate = options.spendCheck?.(started);
            if (retryGate && !retryGate.ok) { result = { ok: false, error: retryGate.reason || 'The spending limit was reached.', fatal: true }; break; }
          }
          started += 1;
          options.onAttempt?.();
          // A stop on this item ends the wait at once, even when the provider job cannot be cancelled.
          const stopSignal = new Promise<'stopped'>((resolve) => { stopWaiters.set(id, () => resolve('stopped')); });
          const outcome = await Promise.race([
            options.runItem(id).catch((error: unknown): BatchItemResult => ({ ok: false, error: error instanceof Error ? error.message : String(error) })),
            stopSignal,
          ]);
          stopWaiters.delete(id);
          if (outcome === 'stopped' || stoppedActive.has(id)) break;
          result = outcome;
          const failedNow = typeof result === 'boolean' ? !result : !result.ok;
          const detailNow = typeof result === 'boolean' ? undefined : result;
          if (!failedNow || attempt >= retries || detailNow?.fatal || status !== 'running' || !isRetryable(detailNow?.error)) break;
          options.onRetry?.(id, attempt + 1, detailNow?.error);
          await sleep(retryDelay(attempt + 1));
          if (status !== 'running') break; // paused or stopped while waiting: keep the failure
        }
        active.splice(active.indexOf(id), 1);
        if (stoppedActive.has(id)) {
          // The user stopped this item: it is neither a result nor a failure.
          stoppedActive.delete(id);
          stopped.push(id);
          settle();
          emit();
          continue;
        }
        const ok = typeof result === 'boolean' ? result : result.ok;
        if (ok) {
          completed.push(id);
          durations.push(now() - began);
          failuresInARow = 0;
        } else {
          const detail = typeof result === 'boolean' ? undefined : result;
          failed.push({ id, error: detail?.error });
          failuresInARow += 1;
          const fatal = Boolean(detail?.fatal);
          if (status === 'running' && pending.length > 0 && (fatal || (pauseAfter > 0 && failuresInARow >= pauseAfter))) {
            status = 'pausing';
            pauseReason = fatal
              ? (detail?.error || 'The provider refused the request.')
              : `${failuresInARow} items failed in a row.`;
          }
        }
        settle();
        emit();
      }
    } finally {
      lanes -= 1;
      if (lanes === 0) {
        settle();
        if (status === 'finished' || status === 'stopped') { emit(); finish?.(snapshot()); }
        else if (status === 'paused' && heldPause) emit();
      }
    }
  };

  const launch = () => { for (let index = 0; index < Math.min(parallel, Math.max(1, pending.length)); index += 1) void lane(); };

  return {
    snapshot,
    start: () => new Promise<BatchSnapshot>((resolve) => {
      finish = resolve;
      if (status !== 'idle') return;
      status = pending.length === 0 ? 'finished' : 'running';
      emit();
      if (status === 'finished') { resolve(snapshot()); return; }
      launch();
    }),
    pause: () => {
      if (status !== 'running') return;
      status = 'pausing';
      pauseReason = undefined;
      settle();
      emit();
    },
    resume: () => {
      if (status !== 'paused' && status !== 'pausing') return;
      const wasHeld = status === 'paused';
      status = 'running';
      pauseReason = undefined;
      heldPause = false;
      failuresInARow = 0;
      emit();
      const release = wake;
      wake = null;
      release?.();
      // Lanes that left while the pause was settling are started again.
      if (wasHeld || lanes < parallel) for (let index = lanes; index < Math.min(parallel, pending.length + lanes); index += 1) void lane();
    },
    stop: () => {
      if (status === 'finished' || status === 'stopped' || status === 'idle') return;
      status = 'stopping';
      settle();
      emit();
      const release = wake;
      wake = null;
      release?.();
      if (lanes === 0) finish?.(snapshot());
    },
    stopItem: (id) => {
      if (status === 'finished' || status === 'stopped' || status === 'idle') return false;
      const queued = pending.indexOf(id);
      if (queued >= 0) {
        pending.splice(queued, 1);
        held.delete(id);
        stopped.push(id);
        settle();
        emit();
        if (statusNow() === 'finished' || statusNow() === 'stopped') {
          // A lane waiting for a release (every item left was held) must wake up to close the batch.
          const release = wake;
          wake = null;
          release?.();
          if (lanes === 0) finish?.(snapshot());
        }
        return true;
      }
      if (active.includes(id) && !stoppedActive.has(id)) {
        stoppedActive.add(id);
        try { options.abortItem?.(id); } catch { /* the page's cancel is a bonus; the stop below still counts */ }
        stopWaiters.get(id)?.();
        return true;
      }
      return false;
    },
    holdItem: (id) => {
      if (status === 'finished' || status === 'stopped' || status === 'idle') return false;
      if (!pending.includes(id) || held.has(id)) return false;
      held.add(id);
      settle();
      emit();
      return true;
    },
    releaseItem: (id) => {
      if (!held.has(id)) return false;
      held.delete(id);
      emit();
      if (status === 'paused' && heldPause) {
        status = 'running';
        pauseReason = undefined;
        heldPause = false;
        emit();
        const release = wake;
        wake = null;
        release?.();
        for (let index = lanes; index < Math.min(parallel, pending.length + lanes); index += 1) void lane();
      }
      return true;
    },
  };
};

// ---------------------------------------------------------------------------
// Words for the page

export const formatBatchDuration = (ms: number | null | undefined): string => {
  if (ms === null || ms === undefined || !Number.isFinite(ms)) return '';
  const minutes = Math.round(ms / 60000);
  if (minutes < 1) return 'under a minute';
  if (minutes < 60) return `about ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `about ${hours} h ${rest} min` : `about ${hours} h`;
};

export const describeBatchProgress = (snapshot: BatchSnapshot, labelOf: (id: string) => string = (id) => id): string => {
  const handled = snapshot.completed.length + snapshot.failed.length + snapshot.stopped.length;
  const parts = [`${handled} of ${snapshot.total}`];
  if (snapshot.active.length) parts.push(`now ${snapshot.active.map(labelOf).join(', ')}`);
  if (snapshot.failed.length) parts.push(`${snapshot.failed.length} failed`);
  if (snapshot.stopped.length) parts.push(`${snapshot.stopped.length} stopped`);
  if (snapshot.held.length) parts.push(`${snapshot.held.length} held`);
  const left = snapshot.status === 'running' || snapshot.status === 'pausing' ? formatBatchDuration(snapshot.etaMs) : '';
  if (left && snapshot.pending.length + snapshot.active.length > 0) parts.push(`${left} left`);
  return parts.join(' · ');
};

// ---------------------------------------------------------------------------
// Checkpoint: enough to continue a batch after the editor was closed.

export type BatchCheckpoint = {
  page: string;
  projectKey: string;
  mode: BatchPlanMode;
  total: number;
  /** Still to do, including the items that were in flight when the checkpoint was written. */
  pending: string[];
  completed: string[];
  failed: BatchFailure[];
  savedAt: number;
};

type CheckpointStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
const defaultStorage = (): CheckpointStorage | null => {
  try { return typeof window !== 'undefined' && window.localStorage ? window.localStorage : null; } catch { return null; }
};
export const batchCheckpointKey = (projectKey: string, page: string) => `studio_batch_checkpoint_v1:${page}:${projectKey}`;

export const checkpointFromSnapshot = (snapshot: BatchSnapshot, page: string, projectKey: string, savedAt = Date.now()): BatchCheckpoint | null => {
  const pending = [...snapshot.active, ...snapshot.pending];
  if (snapshot.status === 'finished' || snapshot.status === 'stopped' || snapshot.status === 'idle' || pending.length === 0) return null;
  return { page, projectKey, mode: snapshot.mode, total: snapshot.total, pending, completed: snapshot.completed, failed: snapshot.failed, savedAt };
};

/** When set, every saved or cleared checkpoint is also written to the project folder (see projectQueueFiles.ts). */
let checkpointMirror: ((storageKey: string, checkpoint: BatchCheckpoint | null) => void) | null = null;
export const setCheckpointMirror = (mirror: ((storageKey: string, checkpoint: BatchCheckpoint | null) => void) | null) => { checkpointMirror = mirror; };

export const saveBatchCheckpoint = (checkpoint: BatchCheckpoint | null, page: string, projectKey: string, storage: CheckpointStorage | null = defaultStorage()) => {
  if (!storage || !projectKey) return;
  try {
    if (checkpoint) storage.setItem(batchCheckpointKey(projectKey, page), JSON.stringify(checkpoint));
    else storage.removeItem(batchCheckpointKey(projectKey, page));
  } catch { /* storage full or unavailable: the batch itself is not affected */ }
  try { checkpointMirror?.(batchCheckpointKey(projectKey, page), checkpoint); } catch { /* the file copy is a bonus */ }
};

export const loadBatchCheckpoint = (page: string, projectKey: string, storage: CheckpointStorage | null = defaultStorage()): BatchCheckpoint | null => {
  if (!storage || !projectKey) return null;
  try {
    const parsed = JSON.parse(storage.getItem(batchCheckpointKey(projectKey, page)) || 'null') as BatchCheckpoint | null;
    if (!parsed || parsed.page !== page || parsed.projectKey !== projectKey || !Array.isArray(parsed.pending) || parsed.pending.length === 0) return null;
    return {
      ...parsed,
      completed: Array.isArray(parsed.completed) ? parsed.completed : [],
      failed: Array.isArray(parsed.failed) ? parsed.failed : [],
    };
  } catch { return null; }
};

/**
 * What is left of a checkpoint against the project as it is now: items that no longer exist are
 * dropped, and in a 'remaining' batch so are items that got a result in the meantime.
 */
export const pendingFromCheckpoint = (checkpoint: BatchCheckpoint, items: BatchItem[]): string[] => resumeFromCheckpoint(checkpoint, items).queue;

/**
 * The same, plus the counts to carry over. A result that was made but not yet saved when the
 * editor closed is gone from the project, so that item is put back in the queue.
 */
export const resumeFromCheckpoint = (checkpoint: BatchCheckpoint, items: BatchItem[]): { queue: string[]; completed: string[]; failed: BatchFailure[] } => {
  const byId = new Map(items.map((item) => [item.id, item]));
  const skipDone = checkpoint.mode === 'remaining';
  const lost = new Set(checkpoint.completed.filter((id) => { const item = byId.get(id); return Boolean(item) && !item!.done && !item!.blocked; }));
  const wanted = new Set([...checkpoint.pending, ...lost]);
  const queue = items.filter((item) => wanted.has(item.id) && !item.blocked && !(skipDone && item.done)).map((item) => item.id);
  return { queue, completed: checkpoint.completed.filter((id) => !lost.has(id)), failed: checkpoint.failed };
};

/** Failures whose item has a result by now (made by hand, or by a later run) no longer need the user. */
export const unresolvedFailures = <T extends { id: string }>(failures: T[], items: BatchItem[]): T[] => {
  const done = new Set(items.filter((item) => item.done).map((item) => item.id));
  return failures.filter((failure) => !done.has(failure.id));
};

/** Every item that can run already has a result, so a held "remaining" batch has nothing left to do. */
export const isBatchSettled = (items: BatchItem[]): boolean => items.length > 0 && items.every((item) => item.done || Boolean(item.blocked));

/**
 * Lets one batch start at a time. Starting a batch waits on a confirmation dialog, and the check "is a batch
 * running?" is made before that wait, so two starts in quick succession (a fast double click, Enter pressed
 * twice) both passed it and both launched: the first shot was made twice and the last not at all (APP-106).
 * While one start is waiting, a second is turned away.
 */
export type StartGate = { isBusy: () => boolean; run: <T>(task: () => Promise<T>, whenBusy: T) => Promise<T> };
export const createStartGate = (): StartGate => {
  let busy = false;
  return {
    isBusy: () => busy,
    run: async <T>(task: () => Promise<T>, whenBusy: T): Promise<T> => {
      if (busy) return whenBusy;
      busy = true;
      try { return await task(); } finally { busy = false; }
    },
  };
};
