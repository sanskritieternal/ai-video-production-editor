/**
 * Remembers where a local file was uploaded at fal (APP-393).
 *
 * The job ledger knows a request by its input, and the input holds the address of the uploaded file. A retry that uploads
 * the same bytes again gets a new address, so the running (and already billed) job is not recognised and a second one is
 * submitted. Keeping the address per file content gives the retry the same input.
 */

import { MAX_JOB_AGE_MS, type LedgerStore } from './providerJobLedger.ts';
import { hashText } from '../utils/hashText.ts';

export const FAL_UPLOAD_CACHE_KEY = 'fal_uploads_v1';
const MAX_ENTRIES = 200;
/** A little longer than the ledger keeps a job: the upload is older than its job, and must not expire first. */
export const UPLOAD_MAX_AGE_MS = MAX_JOB_AGE_MS + 60 * 60 * 1000;

type Upload = { key: string; url: string; uploadedAt: number };

const defaultStore = (): LedgerStore | null => {
  try { return typeof localStorage === 'undefined' ? null : localStorage; } catch { return null; }
};

const read = (store: LedgerStore | null, now: number): Upload[] => {
  try {
    const parsed = JSON.parse(store?.getItem(FAL_UPLOAD_CACHE_KEY) || '[]');
    if (!Array.isArray(parsed)) return [];
    // After the ledger has dropped the job, a new upload costs nothing a retry could have saved.
    return parsed.filter((entry): entry is Upload => Boolean(entry) && typeof entry.key === 'string' && typeof entry.url === 'string'
      && typeof entry.uploadedAt === 'number' && now - entry.uploadedAt < UPLOAD_MAX_AGE_MS);
  } catch {
    return [];
  }
};

const write = (store: LedgerStore | null, uploads: Upload[]) => {
  try { store?.setItem(FAL_UPLOAD_CACHE_KEY, JSON.stringify(uploads.slice(-MAX_ENTRIES))); } catch { /* storage full or blocked: the file is uploaded again next time */ }
};

/** The same bytes, type and account give the same key. Null when the platform cannot hash (nothing is cached then). */
export const uploadKey = async (blob: Blob, account: string): Promise<string | null> => {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) return null;
  const digest = new Uint8Array(await subtle.digest('SHA-256', await blob.arrayBuffer()));
  const hex = Array.from(digest, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return `${hashText(account)}:${blob.type}:${blob.size}:${hex}`;
};

/** The address this file already has at fal, else the result of `upload`, which is then remembered. */
export const uploadOnce = async (
  blob: Blob,
  account: string,
  upload: () => Promise<string>,
  store: LedgerStore | null = defaultStore(),
  now: () => number = Date.now,
): Promise<string> => {
  const key = await uploadKey(blob, account);
  if (!key) return upload();
  const known = read(store, now()).find((entry) => entry.key === key);
  if (known) return known.url;
  const url = await upload();
  write(store, [...read(store, now()).filter((entry) => entry.key !== key), { key, url, uploadedAt: now() }]);
  return url;
};

/** The address this file already has at fal, or null. Uploads nothing. */
export const knownUpload = async (blob: Blob, account: string, store: LedgerStore | null = defaultStore(), now: number = Date.now()): Promise<string | null> => {
  const key = await uploadKey(blob, account);
  return (key && read(store, now).find((entry) => entry.key === key)?.url) || null;
};

/** Drops an address, for a run that failed with no job left to pick up: the next try uploads afresh. */
export const forgetUpload = (url: string, store: LedgerStore | null = defaultStore(), now: number = Date.now()): void => {
  const uploads = read(store, now);
  const kept = uploads.filter((entry) => entry.url !== url);
  if (kept.length !== uploads.length) write(store, kept);
};
