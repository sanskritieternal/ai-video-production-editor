// What went wrong with a provider call, whether it is worth trying again, and how long to wait (audit D-010, D-011).
//
// Every provider answers a failure differently (an HTTP status, an error object with a code, a plain sentence). Only Gemini had its own
// reading of a quota error (geminiRetry.ts). This reads any of them into one small set of kinds, so a queue can retry what may pass
// by itself, stop at once on what will not (a refused key, a spent quota, a refused prompt), and tell the person which it was.

import { classifyQuotaError, parseRetryAfterMs, MAX_QUOTA_WAIT_MS } from './geminiRetry.ts';

export type FailureKind =
  | 'cancelled' | 'auth' | 'quota-exhausted' | 'rate-limited' | 'content-policy' | 'bad-request' | 'timeout' | 'network' | 'server' | 'unknown';

export type Failure = {
  kind: FailureKind;
  /** A second try may work without the person doing anything. */
  retryable: boolean;
  /** How long the provider asked to wait, when it said. */
  retryAfterMs?: number;
  /** One plain sentence on what happened. */
  summary: string;
  /** One line on what to do. */
  nextStep: string;
};

const messageOf = (input: unknown): string => {
  if (input instanceof Error) return input.message;
  if (typeof input === 'string') return input;
  if (input && typeof input === 'object') {
    const record = input as Record<string, unknown>;
    const nested = record.error && typeof record.error === 'object' ? (record.error as Record<string, unknown>).message : record.error;
    return String(record.message ?? nested ?? record.detail ?? JSON.stringify(input));
  }
  return String(input ?? '');
};

const statusOf = (input: unknown, explicit?: number): number | undefined => {
  if (Number.isFinite(explicit)) return explicit;
  if (input && typeof input === 'object') {
    const record = input as Record<string, unknown>;
    for (const key of ['status', 'statusCode', 'code']) {
      const value = record[key];
      if (typeof value === 'number' && value >= 100 && value < 600) return value;
    }
  }
  // A bare number is not a status ("at most 512 pixels"): it has to be written as one.
  const match = /(?:\bHTTP(?:\/[\d.]+)?\s*|\bstatus(?:\s*code)?["'\s:=]*|\b(?:error|code)["'\s:=]*|\(\s*|^\s*)(4\d\d|5\d\d)\b(?!\s*(?:px|pixels?|characters?|words?|seconds?|frames?|MB|KB)\b)/i.exec(messageOf(input));
  return match ? Number(match[1]) : undefined;
};

const make = (kind: FailureKind, retryable: boolean, summary: string, nextStep: string, retryAfterMs?: number): Failure => ({ kind, retryable, summary, nextStep, ...(retryAfterMs !== undefined ? { retryAfterMs } : {}) });

export const classifyFailure = (input: unknown, status?: number): Failure => {
  const text = messageOf(input);
  const code = statusOf(input, status);
  const name = input && typeof input === 'object' ? String((input as { name?: unknown }).name ?? '') : '';

  // The job id may hold digits or words that look like another failure, so this is read by name.
  if (name === 'ProviderJobStillRunningError') {
    return make('timeout', false, 'The job is still running at the provider.', 'Look for its result there before sending it again.');
  }
  if (name === 'AbortError' || /\baborted\b|\bcancell?ed\b|stopped by you/i.test(text)) {
    return make('cancelled', false, 'The request was stopped.', 'Start it again when you want it.');
  }
  if (code === 401 || code === 403 || /PERMISSION_DENIED|UNAUTHENTICATED|invalid api key|incorrect api key|api key (?:not valid|is invalid|missing)|unauthori[sz]ed|forbidden/i.test(text)) {
    return make('auth', false, 'The provider refused the key.', 'Check the key in Settings (it may be wrong, expired, or without access to this model).');
  }
  // A quota or credit that has run out will not come back by waiting a few seconds.
  const quota = classifyQuotaError(text);
  const noCredit = /insufficient (?:credit|funds|balance)|out of credits?|credit balance|payment required|billing (?:hard )?limit|exceeded your current quota|plan and billing/i.test(text);
  if (code === 402 || noCredit || quota.kind === 'exhausted') {
    return make('quota-exhausted', false, 'The quota or credit with this provider has run out.', 'Add credit or wait until the quota resets, or use another provider.');
  }
  if (code === 429 || quota.kind === 'transient' || /rate.?limit|too many requests|slow down/i.test(text)) {
    const wait = parseRetryAfterMs(text) ?? quota.retryAfterMs;
    return make('rate-limited', true, 'The provider is limiting how fast requests may come.', 'Wait a little; a queue retries by itself.', wait !== undefined ? Math.min(wait, MAX_QUOTA_WAIT_MS) : undefined);
  }
  if (/safety|content (?:policy|filter)|moderation|blocked|prohibited|not allowed|nsfw|violat/i.test(text) && code !== 500) {
    return make('content-policy', false, 'The provider refused the prompt or the picture.', 'Change the wording or the reference picture; trying the same again gives the same answer.');
  }
  if (code === 400 || code === 404 || code === 413 || code === 415 || code === 422 || /invalid (?:parameter|request|argument|input)|unsupported|bad request|missing required|validation/i.test(text)) {
    return make('bad-request', false, 'The provider did not accept the request.', 'Check the settings of the row (size, length, picture). The same request will fail again.');
  }
  if (code === 408 || code === 504 || /timed? ?out|timeout|ETIMEDOUT/i.test(text)) {
    return make('timeout', true, 'The provider took too long.', 'A queue retries; if it keeps happening the server may be busy or stuck.');
  }
  if (/ECONNRESET|ECONNREFUSED|ENOTFOUND|EAI_AGAIN|socket hang up|fetch failed|failed to fetch|network|offline/i.test(text)) {
    return make('network', true, 'The provider could not be reached.', 'Check the connection (or that a local server is running); a queue retries.');
  }
  if ((code !== undefined && code >= 500) || /overloaded|busy|temporarily unavailable|internal server error|service unavailable|bad gateway/i.test(text)) {
    return make('server', true, 'The provider had a problem on its side.', 'A queue retries; if it keeps happening, try again later or use another model.');
  }
  return make('unknown', false, text ? text.slice(0, 200) : 'The request failed without a reason.', 'Read the message; no automatic retry because the cause is not known.');
};

/** Wait before try number `attempt` (1 is the first retry): what the provider asked, else 2 s, 4 s, 8 s ... up to 30 s. */
export const retryDelayMs = (failure: Failure, attempt: number): number => {
  if (failure.retryAfterMs !== undefined) return Math.max(0, failure.retryAfterMs);
  return Math.min(30_000, 2000 * 2 ** Math.max(0, attempt - 1));
};

/** Rejects as soon as the signal aborts, even when the provider call underneath cannot be called back (the work may still finish and be billed there). */
export const raceAbort = <T>(promise: Promise<T>, signal?: AbortSignal): Promise<T> => {
  if (!signal) return promise;
  return new Promise<T>((resolve, reject) => {
    const onAbort = () => reject(Object.assign(new Error('Stopped by you. The provider may still finish this request and charge for it.'), { name: 'AbortError' }));
    if (signal.aborted) { onAbort(); return; }
    signal.addEventListener('abort', onAbort, { once: true });
    promise.then(
      (value) => { signal.removeEventListener('abort', onAbort); resolve(value); },
      (error) => { signal.removeEventListener('abort', onAbort); reject(error); },
    );
  });
};

export type RetryOptions = {
  /** Tries in all, the first included. Default 1: no retry unless asked. */
  maxAttempts?: number;
  signal?: AbortSignal;
  sleep?: (ms: number, signal?: AbortSignal) => Promise<void>;
  /** Called before each wait with the failure and the try that failed (1-based). */
  onRetry?: (failure: Failure, failedAttempt: number, waitMs: number) => void;
};

const defaultSleep = (ms: number, signal?: AbortSignal) => new Promise<void>((resolve, reject) => {
  if (signal?.aborted) { reject(Object.assign(new Error('Stopped by you.'), { name: 'AbortError' })); return; }
  const timer = setTimeout(() => { signal?.removeEventListener('abort', onAbort); resolve(); }, ms);
  const onAbort = () => { clearTimeout(timer); reject(Object.assign(new Error('Stopped by you.'), { name: 'AbortError' })); };
  signal?.addEventListener('abort', onAbort, { once: true });
});

/**
 * Runs `task` and tries again only when the failure is one that may pass by itself, up to maxAttempts. Each try is a new submission to
 * the provider and may be billed again, which is why the default is one try. A stop (abort) ends it at once, also during the wait.
 */
export const withProviderRetry = async <T>(task: (attempt: number) => Promise<T>, options: RetryOptions = {}): Promise<T> => {
  const maxAttempts = Math.max(1, Math.floor(options.maxAttempts ?? 1));
  const sleep = options.sleep ?? defaultSleep;
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await raceAbort(task(attempt), options.signal);
    } catch (error) {
      const failure = classifyFailure(error);
      if (attempt >= maxAttempts || !failure.retryable || options.signal?.aborted) throw error;
      const wait = retryDelayMs(failure, attempt);
      options.onRetry?.(failure, attempt, wait);
      await sleep(wait, options.signal);
    }
  }
};
