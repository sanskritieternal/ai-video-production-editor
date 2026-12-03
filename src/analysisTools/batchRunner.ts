/**
 * Runs a list of jobs (one picture, one video frame, one batch of shots) with a few at a time, a retry for each,
 * a stop button and one rule above all: a job that fails never stops the others. Pure of the DOM and of every
 * provider: the caller passes the worker, so the same runner is tested with a fake model.
 */

export type JobStatus = 'queued' | 'running' | 'done' | 'error' | 'stopped';

export type JobState<R> = {
  status: JobStatus;
  /** How many times the worker was started for this job (1 = no retry was needed). */
  attempts: number;
  result?: R;
  error?: string;
};

export type BatchOptions<T, R> = {
  /** How many jobs run at once. 1 to 4. */
  concurrency?: number;
  /** Extra tries after the first one. 0 to 4. */
  retries?: number;
  /** Wait before retry n (1 = first retry): backoffMs * n. */
  backoffMs?: number;
  /** Raising this stops new jobs from starting; jobs already running finish (their model call cannot be taken back). */
  signal?: { aborted: boolean };
  /** A reason a retry cannot help (no key, not signed in): the job fails at once. */
  isPermanent?: (error: unknown) => boolean;
  /**
   * A failure that every other job would meet too (the sign-in ran out, there is no key, the daily limit is used up): the run stops
   * there, the jobs not yet started are marked stopped, and `onFatal` is told the reason once. A failure of one picture is not this.
   */
  isFatal?: (error: unknown) => boolean;
  onFatal?: (message: string) => void;
  /** Called after every change of a job's state, with the full list. */
  onUpdate?: (states: ReadonlyArray<JobState<R>>, index: number) => void;
  sleep?: (ms: number) => Promise<void>;
  worker: (item: T, index: number, attempt: number) => Promise<R>;
};

const clamp = (value: unknown, min: number, max: number, fallback: number) => {
  const n = typeof value === 'number' && Number.isFinite(value) ? Math.round(value) : fallback;
  return Math.min(max, Math.max(min, n));
};

/** A provider's JSON error body ({"error":{"code":400,"message":"…"}}), possibly after a status prefix, as the sentence inside it. */
const sentenceFromJson = (text: string): string => {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start === -1 || end <= start) return text;
  try {
    const parsed = JSON.parse(text.slice(start, end + 1)) as { error?: { message?: unknown; code?: unknown }; message?: unknown };
    const message = parsed?.error?.message ?? parsed?.message;
    if (typeof message === 'string' && message.trim()) {
      const code = parsed?.error?.code;
      return `${message.trim()}${typeof code === 'number' || typeof code === 'string' ? ` (error ${code})` : ''}`;
    }
  } catch { /* not JSON: show the text as it is */ }
  return text;
};

export const describeError = (error: unknown): string => {
  const raw = error instanceof Error ? error.message : String(error ?? '');
  const text = sentenceFromJson(raw.replace(/^Error invoking remote method '[^']+':\s*(?:Error:\s*)?/, '')).replace(/\s+/g, ' ').trim();
  return (text || 'The request failed.').slice(0, 300);
};

/** Errors every job of a run would meet: the sign-in ran out, no key, no vision model, the daily limit used up. */
export const isFatalAnalysisError = (error: unknown): boolean =>
  /api key|not signed in|sign in to|failed to authenticate|authenticat|oauth|session expired|log ?in|desktop app only|does not read images|not connected|quota|resource_exhausted|billing/i.test(describeError(error));

/** Errors where a second try cannot change the answer. */
export const isPermanentAnalysisError = (error: unknown): boolean =>
  isFatalAnalysisError(error) || /no picture to check|could not be read|too large to send/i.test(describeError(error));

export const runBatch = async <T, R>(items: ReadonlyArray<T>, options: BatchOptions<T, R>): Promise<JobState<R>[]> => {
  const concurrency = clamp(options.concurrency, 1, 4, 2);
  const retries = clamp(options.retries, 0, 4, 2);
  const backoffMs = clamp(options.backoffMs, 0, 60000, 1500);
  const sleep = options.sleep ?? ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));
  const isPermanent = options.isPermanent ?? isPermanentAnalysisError;
  const isFatal = options.isFatal ?? isFatalAnalysisError;
  const stopSignal = options.signal ?? { aborted: false };
  let fatalMessage = '';
  const states: JobState<R>[] = items.map(() => ({ status: 'queued', attempts: 0 }));
  const publish = (index: number) => { try { options.onUpdate?.(states.map((state) => ({ ...state })), index); } catch { /* a broken listener must not stop the run */ } };
  let next = 0;

  const runOne = async (index: number) => {
    const state = states[index];
    state.status = 'running';
    state.error = undefined;
    publish(index);
    for (let attempt = 1; attempt <= retries + 1; attempt += 1) {
      state.attempts = attempt;
      try {
        state.result = await options.worker(items[index], index, attempt);
        state.status = 'done';
        state.error = undefined;
        publish(index);
        return;
      } catch (error) {
        state.error = describeError(error);
        const fatal = isFatal(error);
        if (fatal && !fatalMessage) { fatalMessage = state.error; stopSignal.aborted = true; }
        const last = attempt > retries || fatal || isPermanent(error) || Boolean(stopSignal.aborted);
        if (last) {
          state.status = 'error';
          publish(index);
          return;
        }
        publish(index);
        await sleep(backoffMs * attempt);
      }
    }
  };

  const lane = async () => {
    while (next < items.length) {
      if (stopSignal.aborted) return;
      const index = next;
      next += 1;
      await runOne(index);
    }
  };

  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, () => lane()));
  states.forEach((state, index) => {
    if (state.status === 'queued') { state.status = 'stopped'; publish(index); }
  });
  if (fatalMessage) { try { options.onFatal?.(fatalMessage); } catch { /* a broken listener must not hide the result */ } }
  return states;
};

export const countStates = (states: ReadonlyArray<{ status: JobStatus }>) => ({
  total: states.length,
  done: states.filter((state) => state.status === 'done').length,
  error: states.filter((state) => state.status === 'error').length,
  stopped: states.filter((state) => state.status === 'stopped').length,
  running: states.filter((state) => state.status === 'running').length,
  queued: states.filter((state) => state.status === 'queued').length,
});
