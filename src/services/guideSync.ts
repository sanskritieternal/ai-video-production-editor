/**
 * The development side of the guide sync: the Run button, the badge and the first-launch question.
 * Only a development build can sync, because it needs the source tree; an installed copy gets current
 * documents from the sync that runs in the release build. The server side is scripts/guide-sync-plugin.mjs.
 * See docs/GUIDE_SYNC.md.
 */

export const GUIDE_SYNC_ENDPOINT = '/__guide-sync';
const PROMPT_KEY = 'guide_sync_prompt_version_v1';
const RESULT_KEY = 'guide_sync_last_result_v1';

/** True in a development build only. In a packaged app this is false and every sync control stays hidden. */
export const guideSyncAvailable = (): boolean => Boolean(import.meta.env?.DEV);

export type GuideSyncStatus = 'ok' | 'unchanged' | 'stale' | 'failed';
export type GuideSyncReply = {
  status: GuideSyncStatus;
  files: number;
  counts: { new: number; removed: number; changed: number; firstRun?: boolean } | null;
  error: string | null;
};

export type GuideSyncState = { stale: boolean | null; running: boolean; message: string };

/** The first-launch question appears once for each version, and only when there is something to sync. */
export const shouldPromptSync = (version: string, promptedVersion: string | null, stale: boolean | null): boolean =>
  stale === true && Boolean(version) && promptedVersion !== version;

export const summarizeReply = (reply: GuideSyncReply): string => {
  if (reply.status === 'failed') return `Guide sync failed: ${reply.error || 'unknown error'}. The last good guide is still shown.`;
  if (reply.status === 'unchanged') return 'Guide sync: no changes.';
  if (reply.status === 'stale') return `${reply.files} generated file${reply.files === 1 ? '' : 's'} out of date.`;
  const c = reply.counts;
  const items = !c ? '' : c.firstRun ? ' First sync.' : ` ${c.new} new, ${c.removed} removed, ${c.changed} changed.`;
  return `Guide sync done: ${reply.files} file${reply.files === 1 ? '' : 's'} updated.${items}`;
};

let state: GuideSyncState = { stale: null, running: false, message: '' };
const listeners = new Set<() => void>();
const set = (patch: Partial<GuideSyncState>) => { state = { ...state, ...patch }; listeners.forEach((l) => l()); };

export const getGuideSyncState = (): GuideSyncState => state;
export const subscribeGuideSync = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };

const safeStorage = {
  get: (store: Storage | undefined, key: string): string | null => { try { return store?.getItem(key) ?? null; } catch { return null; } },
  set: (store: Storage | undefined, key: string, value: string) => { try { store?.setItem(key, value); } catch { /* private window: the question may show again */ } },
};

export const readPromptedVersion = (): string | null => safeStorage.get(typeof localStorage === 'undefined' ? undefined : localStorage, PROMPT_KEY);
export const markPrompted = (version: string) => safeStorage.set(typeof localStorage === 'undefined' ? undefined : localStorage, PROMPT_KEY, version);

/** The page reloads after a successful sync (Vite sees the files change), so the result is kept for the next page. */
export const takeLastResult = (): string => {
  const store = typeof sessionStorage === 'undefined' ? undefined : sessionStorage;
  const text = safeStorage.get(store, RESULT_KEY) ?? '';
  if (text) { try { store?.removeItem(RESULT_KEY); } catch { /* ignore */ } }
  return text;
};

const call = async (method: 'GET' | 'POST'): Promise<GuideSyncReply> => {
  const response = await fetch(GUIDE_SYNC_ENDPOINT, { method, headers: method === 'POST' ? { 'x-guide-sync': '1' } : undefined, cache: 'no-store' });
  if (!response.ok) throw new Error(`the development server answered ${response.status}`);
  return (await response.json()) as GuideSyncReply;
};

/** Ask the development server whether the generated files are current. Never throws; an unreachable server leaves the badge off. */
export async function refreshGuideSync(): Promise<GuideSyncState> {
  if (!guideSyncAvailable()) return state;
  try {
    const reply = await call('GET');
    set({ stale: reply.status === 'stale' ? true : reply.status === 'failed' ? null : false });
  } catch { set({ stale: null }); }
  return state;
}

/** Run the sync through the development server. */
export async function runGuideSyncNow(): Promise<GuideSyncReply> {
  set({ running: true, message: 'Syncing the guide…' });
  let reply: GuideSyncReply;
  try { reply = await call('POST'); } catch (err) {
    reply = { status: 'failed', files: 0, counts: null, error: err instanceof Error ? err.message : String(err) };
  }
  const message = summarizeReply(reply);
  safeStorage.set(typeof sessionStorage === 'undefined' ? undefined : sessionStorage, RESULT_KEY, message);
  set({ running: false, message, stale: reply.status === 'failed' ? state.stale : false });
  return reply;
}
