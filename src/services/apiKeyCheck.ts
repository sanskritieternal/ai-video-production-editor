/**
 * Settings → AI providers → "Test key". One cheap request per provider tells whether a key is accepted and,
 * where the provider shows it, whether the account still has credit. The key is only sent to that provider's
 * own address, the answer is never stored, and the result never contains the key: only its last four
 * characters, so a wrong or old key can be told apart from the right one.
 */

export type KeyCheckProvider = 'gemini' | 'replicate' | 'elevenlabs' | 'xai';
export type KeyCheckStatus = 'works' | 'rejected' | 'no-credit' | 'unreachable' | 'unsupported' | 'empty';

export type KeyCheckResult = {
  status: KeyCheckStatus;
  /** One sentence for the person: provider, the key's last characters and what the provider answered. */
  message: string;
  /** Last four characters of the key that was tested; empty when there was no key. */
  tail: string;
  /** Gemini only: the free model-list call was accepted, whatever the later credit request said (APP-815). */
  listAccepted?: boolean;
};

type FetchLike = (url: string, init?: { method?: string; headers?: Record<string, string>; body?: string }) => Promise<{ ok: boolean; status: number; text: () => Promise<string> }>;

export const KEY_CHECK_PROVIDERS: Record<KeyCheckProvider, string> = {
  gemini: 'Google Gemini',
  replicate: 'Replicate',
  elevenlabs: 'ElevenLabs',
  xai: 'xAI Grok',
};

/** Settings rows that have a test; the others (fal.ai, Runway, …) have no free call to test with. */
export const keyCheckProviderForRow = (rowId: string): KeyCheckProvider | null => {
  if (rowId === 'google') return 'gemini';
  if (rowId === 'replicate' || rowId === 'elevenlabs' || rowId === 'xai') return rowId;
  return null;
};

export const keyTail = (key: string): string => key.trim().slice(-4);

const TEST_TIMEOUT_MS = 15000;

const safeJson = (text: string): any => { try { return JSON.parse(text); } catch { return null; } };

/** The provider's own words, shortened, with the key removed in case it was echoed back. */
const providerWords = (text: string, key: string): string => {
  const data = safeJson(text);
  const raw = typeof data?.error === 'string' ? data.error
    : data?.error?.message || data?.detail?.message || (typeof data?.detail === 'string' ? data.detail : '') || data?.message || '';
  return String(raw || '').replaceAll(key, '[key]').replace(/\s+/g, ' ').trim().slice(0, 160);
};

const done = (provider: KeyCheckProvider, key: string, status: KeyCheckStatus, what: string, extra = ''): KeyCheckResult => {
  const tail = keyTail(key);
  return { status, tail, message: `${KEY_CHECK_PROVIDERS[provider]} key ending …${tail}: ${what}${extra ? ` (${extra})` : ''}.` };
};

type Answer = { status: number; text: string };

const callWith = async (fetchFn: FetchLike, url: string, init: { method?: string; headers: Record<string, string>; body?: string }): Promise<Answer> => {
  const response = await fetchFn(url, init);
  return { status: response.status, text: await response.text() };
};

const unreachable = (provider: KeyCheckProvider, key: string, error: unknown): KeyCheckResult => {
  const reason = error instanceof Error ? error.message : String(error);
  return done(provider, key, 'unreachable', 'could not reach the provider, so the key was not tested', reason.replaceAll(key, '[key]').slice(0, 120));
};

const rejectedStatuses = new Set([400, 401, 403]);

async function checkGemini(key: string, fetchFn: FetchLike): Promise<KeyCheckResult> {
  const headers = { 'x-goog-api-key': key, 'content-type': 'application/json' };
  const list = await callWith(fetchFn, 'https://generativelanguage.googleapis.com/v1beta/models?pageSize=1', { headers });
  if (rejectedStatuses.has(list.status)) return done('gemini', key, 'rejected', 'Google does not accept this key', providerWords(list.text, key) || `HTTP ${list.status}`);
  if (list.status !== 200) return done('gemini', key, 'unreachable', 'Google answered with an error, so the key was not tested', `HTTP ${list.status}`);
  // A key can be valid and still have no balance: the model list is free, a one-word request is not.
  // listAccepted marks the free call alone, so model evidence never rests on the paid request.
  const withList = (result: KeyCheckResult): KeyCheckResult => ({ ...result, listAccepted: true });
  const ask = await callWith(fetchFn, 'https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent', {
    method: 'POST', headers, body: JSON.stringify({ contents: [{ parts: [{ text: 'ok' }] }], generationConfig: { maxOutputTokens: 1 } }),
  });
  if (ask.status === 200) return withList(done('gemini', key, 'works', 'accepted and it has credit'));
  if (ask.status === 402) return withList(done('gemini', key, 'no-credit', 'accepted, but its prepaid balance is empty', providerWords(ask.text, key)));
  if (ask.status === 429) return withList(done('gemini', key, 'no-credit', 'accepted, but its quota or billing is used up', providerWords(ask.text, key)));
  if (rejectedStatuses.has(ask.status)) return withList(done('gemini', key, 'rejected', 'listed models but may not generate', providerWords(ask.text, key) || `HTTP ${ask.status}`));
  return withList(done('gemini', key, 'works', 'accepted (the credit check gave no clear answer)', `HTTP ${ask.status}`));
}

async function checkReplicate(key: string, fetchFn: FetchLike): Promise<KeyCheckResult> {
  const answer = await callWith(fetchFn, 'https://api.replicate.com/v1/account', { headers: { Authorization: `Bearer ${key}` } });
  if (answer.status === 200) return done('replicate', key, 'works', 'accepted (Replicate does not show the balance)');
  if (answer.status === 402) return done('replicate', key, 'no-credit', 'accepted, but the account has no credit', providerWords(answer.text, key));
  if (rejectedStatuses.has(answer.status)) return done('replicate', key, 'rejected', 'Replicate does not accept this key', providerWords(answer.text, key) || `HTTP ${answer.status}`);
  return done('replicate', key, 'unreachable', 'Replicate answered with an error, so the key was not tested', `HTTP ${answer.status}`);
}

async function checkElevenLabs(key: string, fetchFn: FetchLike): Promise<KeyCheckResult> {
  const headers = { 'xi-api-key': key };
  const user = await callWith(fetchFn, 'https://api.elevenlabs.io/v1/user', { headers });
  if (user.status === 200) {
    const data = safeJson(user.text);
    const sub = data?.subscription;
    const used = Number(sub?.character_count);
    const limit = Number(sub?.character_limit);
    if (Number.isFinite(used) && Number.isFinite(limit) && limit > 0) {
      if (used >= limit) return done('elevenlabs', key, 'no-credit', 'accepted, but all characters of this period are used', `${used} of ${limit}`);
      return done('elevenlabs', key, 'works', 'accepted and it has credit', `${limit - used} characters left`);
    }
    return done('elevenlabs', key, 'works', 'accepted');
  }
  // A key limited to some permissions is refused on /user but still valid for speech and transcription.
  if (user.status === 401 && /missing_permissions/i.test(user.text)) {
    const models = await callWith(fetchFn, 'https://api.elevenlabs.io/v1/models', { headers });
    if (models.status === 200) return done('elevenlabs', key, 'works', 'accepted (a key limited to some permissions, so the balance is not shown)');
  }
  if (rejectedStatuses.has(user.status)) return done('elevenlabs', key, 'rejected', 'ElevenLabs does not accept this key', providerWords(user.text, key) || `HTTP ${user.status}`);
  return done('elevenlabs', key, 'unreachable', 'ElevenLabs answered with an error, so the key was not tested', `HTTP ${user.status}`);
}

async function checkXai(key: string, fetchFn: FetchLike): Promise<KeyCheckResult> {
  const answer = await callWith(fetchFn, 'https://api.x.ai/v1/api-key', { headers: { Authorization: `Bearer ${key}` } });
  if (answer.status === 200) {
    const data = safeJson(answer.text);
    if (data?.api_key_blocked || data?.team_blocked || data?.api_key_disabled) return done('xai', key, 'rejected', 'xAI shows this key as blocked or disabled');
    return done('xai', key, 'works', 'accepted');
  }
  if (answer.status === 402) return done('xai', key, 'no-credit', 'accepted, but the team has no credit', providerWords(answer.text, key));
  if (rejectedStatuses.has(answer.status)) return done('xai', key, 'rejected', 'xAI does not accept this key', providerWords(answer.text, key) || `HTTP ${answer.status}`);
  return done('xai', key, 'unreachable', 'xAI answered with an error, so the key was not tested', `HTTP ${answer.status}`);
}

const withTimeout = (fetchFn: FetchLike, ms: number): FetchLike => (url, init) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  return (fetchFn as (u: string, i?: unknown) => ReturnType<FetchLike>)(url, { ...init, signal: controller.signal }).finally(() => clearTimeout(timer));
};

/**
 * Keeps an answer for the key it was asked about: each test takes a ticket, and editing the key (or testing again)
 * voids it, so a slow answer about an old key is never shown under a new one.
 */
export const createKeyCheckTickets = () => {
  const latest = new Map<string, number>();
  const next = (id: string) => { const ticket = (latest.get(id) || 0) + 1; latest.set(id, ticket); return ticket; };
  return {
    /** Returns a function that says whether this test is still the one to show. */
    begin: (id: string) => { const ticket = next(id); return () => latest.get(id) === ticket; },
    cancel: (id: string) => { next(id); },
  };
};

export async function checkApiKey(provider: KeyCheckProvider, rawKey: string, fetchFn: FetchLike = (url, init) => fetch(url, init)): Promise<KeyCheckResult> {
  const key = rawKey.trim();
  if (!key) return { status: 'empty', tail: '', message: `${KEY_CHECK_PROVIDERS[provider]}: there is no key to test. Paste one first.` };
  const guarded = withTimeout(fetchFn, TEST_TIMEOUT_MS);
  try {
    if (provider === 'gemini') return await checkGemini(key, guarded);
    if (provider === 'replicate') return await checkReplicate(key, guarded);
    if (provider === 'elevenlabs') return await checkElevenLabs(key, guarded);
    return await checkXai(key, guarded);
  } catch (error) {
    return unreachable(provider, key, error);
  }
}
