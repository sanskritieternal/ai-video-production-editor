/**
 * Provider jobs that were submitted but not yet seen finished.
 *
 * A queued provider job (fal, for one) is billed when it is submitted. If the app waits too long, is closed, or a retry
 * submits the same request again, the same work is paid for twice. This keeps the provider's job id, keyed by what was
 * asked (model + input), so a second attempt at the SAME request polls the job that is already running instead of
 * submitting a new one. Once a job finishes or fails, its entry is removed, so asking again later makes a fresh one.
 */

export type LedgerStore = { getItem: (key: string) => string | null; setItem: (key: string, value: string) => void };

export type PendingJob = {
  /** Hash of the request (see requestKey). */
  key: string;
  provider: string;
  model: string;
  requestId: string;
  statusUrl?: string;
  responseUrl?: string;
  cancelUrl?: string;
  submittedAt: number;
};

export const JOB_LEDGER_KEY = 'provider_jobs_v1';
/** Providers keep results for a limited time; an older job is not worth polling again. */
export const MAX_JOB_AGE_MS = 6 * 60 * 60 * 1000;
const MAX_ENTRIES = 200;

const defaultStore = (): LedgerStore | null => {
  try { return typeof localStorage === 'undefined' ? null : localStorage; } catch { return null; }
};

const stableStringify = (value: unknown): string => {
  if (value === null || typeof value !== 'object') return JSON.stringify(value) ?? 'null';
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  const object = value as Record<string, unknown>;
  return `{${Object.keys(object).sort().map((k) => `${JSON.stringify(k)}:${stableStringify(object[k])}`).join(',')}}`;
};

/** 53-bit string hash (cyrb53): small, synchronous, stable. Not for security. */
const hash = (text: string): string => {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
};

/** The same model and the same input always give the same key, whatever order the input's fields were built in. */
export const requestKey = (provider: string, model: string, input: unknown): string => `${provider}:${model}:${hash(stableStringify(input))}`;

const read = (store: LedgerStore | null, now: number): PendingJob[] => {
  try {
    const parsed = JSON.parse(store?.getItem(JOB_LEDGER_KEY) || '[]');
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((job): job is PendingJob => Boolean(job) && typeof job.key === 'string' && typeof job.requestId === 'string'
      && typeof job.submittedAt === 'number' && now - job.submittedAt < MAX_JOB_AGE_MS);
  } catch {
    return [];
  }
};

const write = (store: LedgerStore | null, jobs: PendingJob[]) => {
  try { store?.setItem(JOB_LEDGER_KEY, JSON.stringify(jobs.slice(-MAX_ENTRIES))); } catch { /* storage full or blocked: the job simply is not remembered */ }
};

export const rememberJob = (job: Omit<PendingJob, 'submittedAt'> & { submittedAt?: number }, store: LedgerStore | null = defaultStore(), now: number = Date.now()): void => {
  const jobs = read(store, now).filter((existing) => existing.key !== job.key);
  jobs.push({ ...job, submittedAt: job.submittedAt ?? now });
  write(store, jobs);
};

export const findPendingJob = (key: string, store: LedgerStore | null = defaultStore(), now: number = Date.now()): PendingJob | undefined =>
  read(store, now).find((job) => job.key === key);

export const forgetJob = (key: string, store: LedgerStore | null = defaultStore(), now: number = Date.now()): void => {
  const jobs = read(store, now);
  const kept = jobs.filter((job) => job.key !== key);
  if (kept.length !== jobs.length) write(store, kept);
};

export const listPendingJobs = (store: LedgerStore | null = defaultStore(), now: number = Date.now()): PendingJob[] => read(store, now);

/** Thrown when a provider job did not finish in time but is still running there: do not submit it again. */
export class ProviderJobStillRunningError extends Error {
  readonly jobKey: string;
  readonly requestId: string;
  constructor(provider: string, requestId: string, jobKey: string) {
    super(`The ${provider} job ${requestId} is still running at the provider. It was not submitted again; try the same request again later to pick up its result.`);
    this.name = 'ProviderJobStillRunningError';
    this.jobKey = jobKey;
    this.requestId = requestId;
  }
}
