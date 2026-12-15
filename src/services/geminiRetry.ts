// How the Gemini calls are retried, and what to do when the quota is gone (tracker APP-109).
//
// The old helper treated every 429 as "wait a few seconds and try again". A key whose quota has run out ("You exceeded your
// current quota, please check your plan and billing details") will not come back in 30 seconds, so a review of 15 shots spent
// about 40 minutes retrying (2, 4, 8, 16 s, five times per shot) and ended empty with no message. A quota that has run out now
// stops at once with a plain sentence; a short per-minute limit waits as long as Gemini says it must and then goes on.

export type QuotaKind = 'none' | 'transient' | 'exhausted';
export type QuotaVerdict = { kind: QuotaKind; retryAfterMs?: number };

/** Longest wait that is still worth it for a per-minute limit; anything longer is treated as the quota being gone. */
export const MAX_QUOTA_WAIT_MS = 90_000;

/** "Please retry in 21.9s", "retryDelay":"37s", "retry in 2m". Returns undefined when the text names no wait. */
export const parseRetryAfterMs = (message: string): number | undefined => {
  const match = /retry(?:\s*in|Delay"?\s*:\s*")\s*([0-9]+(?:\.[0-9]+)?)\s*(ms|s|m)\b/i.exec(message);
  if (!match) return undefined;
  const value = Number(match[1]);
  const unit = match[2].toLowerCase();
  return Math.round(unit === 'ms' ? value : unit === 'm' ? value * 60_000 : value * 1000);
};

export const classifyQuotaError = (message: string): QuotaVerdict => {
  const text = String(message || '');
  const isQuota = /\b429\b|RESOURCE_EXHAUSTED|quota/i.test(text);
  if (!isQuota) return { kind: 'none' };
  // Prepaid credits that are used up ("Your prepayment credits are depleted", HTTP 402) also arrive as RESOURCE_EXHAUSTED. They do not
  // come back in 30 s: they were retried five times per call (about 30 s each), so every storyboard frame crawled while the credits were gone. (APP-926)
  const retryAfterMs = parseRetryAfterMs(text);
  const perMinute = /PerMinute|per minute|per-minute|\bRPM\b|\bTPM\b/i.test(text);
  const gone = /PerDay|per day|daily|limit:\s*0\b|exceeded your current quota|plan and billing|billing details|credits are depleted|prepayment|\b402\b/i.test(text);
  // A per-minute limit that says how long to wait: wait that long.
  if (perMinute && retryAfterMs !== undefined && retryAfterMs <= MAX_QUOTA_WAIT_MS) return { kind: 'transient', retryAfterMs };
  if (gone) return { kind: 'exhausted' };
  // A plain "Resource has been exhausted (e.g. check quota)": the old backoff, or the wait Gemini named when it is short.
  return { kind: 'transient', retryAfterMs: retryAfterMs !== undefined && retryAfterMs <= MAX_QUOTA_WAIT_MS ? retryAfterMs : undefined };
};

/** "16 h 31 min", "45 min", "40 s". */
export const describeWait = (seconds: number): string => {
  const total = Math.max(0, Math.round(seconds));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  if (hours > 0) return minutes > 0 ? `${hours} h ${minutes} min` : `${hours} h`;
  if (minutes > 0) return `${minutes} min`;
  return `${total} s`;
};

/** How long Google says the quota is gone: "retryDelay":"59469s" or "Please retry in 16h31m9.4s". Undefined when it names none. */
export const quotaWaitSeconds = (text: string): number | undefined => {
  const delay = /"retryDelay":\s*"(\d+(?:\.\d+)?)s"/.exec(text)?.[1];
  if (delay !== undefined) return Number(delay);
  const match = /Please retry in\s+(?:(\d+)h)?\s*(?:(\d+)m(?!s))?\s*(?:(\d+(?:\.\d+)?)s)?/i.exec(text);
  if (!match || (!match[1] && !match[2] && !match[3])) return undefined;
  return Number(match[1] || 0) * 3600 + Number(match[2] || 0) * 60 + Number(match[3] || 0);
};

/**
 * The sentence the user reads when the quota is gone. Google's answer names the model, the daily limit and when the quota comes
 * back; those are used when they are there, and the raw JSON of the answer is not shown (tracker APP-113).
 */
export const quotaMessageFor = (original: string): string => {
  const text = String(original || '');
  const model = /"model":\s*"([^"]+)"/.exec(text)?.[1] || /model:\s*([A-Za-z0-9._-]+)/.exec(text)?.[1];
  const limitText = /"quotaValue":\s*"(\d+)"/.exec(text)?.[1] || /limit:\s*(\d+)/.exec(text)?.[1];
  const limit = limitText && Number(limitText) > 0 ? Number(limitText) : undefined;
  const daily = /PerDay|per day/i.test(text);
  const wait = quotaWaitSeconds(text);
  const back = wait !== undefined ? ` It comes back in about ${describeWait(wait)}.` : '';
  if (daily) {
    return `Gemini's daily free-tier limit${model ? ` for ${model}` : ''} is used up${limit ? ` (${limit} requests a day)` : ''}.${back} Turn on billing for the key's Google project, or try again later.`;
  }
  return `Gemini says this API key has run out of quota, so nothing more can be sent to it for now.${back} Check the plan and billing for the key, or try again later.`;
};

/** The key's quota is used up. Not worth retrying; the message says what to do. */
export class GeminiQuotaError extends Error {
  readonly quotaExhausted = true;
  readonly original: string;
  constructor(original: string) {
    super(quotaMessageFor(original));
    this.name = 'GeminiQuotaError';
    this.original = original;
  }
}

export const isGeminiQuotaError = (error: unknown): error is GeminiQuotaError =>
  error instanceof GeminiQuotaError || (typeof error === 'object' && error !== null && (error as { name?: string }).name === 'GeminiQuotaError');

/** A raw Gemini error that says the quota is gone becomes the plain GeminiQuotaError; every other error is returned as it is. */
export const asQuotaErrorIfExhausted = (error: unknown): unknown => {
  if (isGeminiQuotaError(error)) return error;
  const message = String((error as { message?: unknown } | null)?.message || '');
  return classifyQuotaError(message).kind === 'exhausted' ? new GeminiQuotaError(message) : error;
};

export type RetryOptions = {
  maxRetries?: number;
  initialDelay?: number;
  /** Errors that retrying cannot fix (permission, a pipeline that is not set up). */
  isPermanent?: (error: unknown) => boolean;
  sleep?: (ms: number) => Promise<void>;
  warn?: (message: string) => void;
  /** Random extra wait added to quota waits; tests pass 0. */
  jitter?: () => number;
};

const realSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export const runWithRetry = async <T>(apiCall: () => Promise<T>, options: RetryOptions = {}): Promise<T> => {
  const maxRetries = options.maxRetries ?? 5;
  const initialDelay = options.initialDelay ?? 2000;
  const sleep = options.sleep ?? realSleep;
  const warn = options.warn ?? (() => undefined);
  const jitter = options.jitter ?? (() => Math.random() * 1000);
  let attempt = 0;
  while (true) {
    try {
      return await apiCall();
    } catch (error: any) {
      const message = String(error?.message || '');
      const isPermissionError = message.includes('403') || message.includes('PERMISSION_DENIED') || message.includes('The caller does not have permission');
      if (isPermissionError || options.isPermanent?.(error)) throw error;

      const quota = classifyQuotaError(message);
      if (quota.kind === 'exhausted') throw new GeminiQuotaError(message);

      attempt += 1;
      if (attempt >= maxRetries) throw error;
      const delay = initialDelay * Math.pow(2, attempt - 1);

      if (quota.kind === 'transient') {
        const wait = (quota.retryAfterMs ?? delay) + jitter();
        warn(`Quota limit (429). Retrying in ${Math.round(wait)}ms... (Attempt ${attempt}/${maxRetries})`);
        await sleep(wait);
      } else if (message.includes('overloaded')) {
        warn(`Model overloaded. Retrying in ${delay}ms... (Attempt ${attempt}/${maxRetries})`);
        await sleep(delay);
      } else if (!message.includes('400') && !message.includes('404')) {
        warn(`API Error (${message}). Retrying in ${delay}ms... (Attempt ${attempt}/${maxRetries})`);
        await sleep(delay);
      } else {
        throw error;
      }
    }
  }
};
