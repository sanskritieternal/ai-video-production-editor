/**
 * The VEO Studio calls that are not a generation: the voice list (`GET /voices`),
 * the account (`GET /account`), and listing or removing finished jobs (APP-419).
 * The docs give the voice list's reply in full; for the account and the job lists
 * they give only the calls, so those replies are only checked to be JSON.
 *
 * Pure code, so it runs under node's test runner. The HTTP call is passed in.
 */

export type VeoHttp = (url: string, init?: { method?: string; headers?: Record<string, string>; timeoutMs?: number }) => Promise<{ ok: boolean; status: number; text: string }>;

export type VeoVoice = { id: string; name: string; language?: string; tone?: string; gender?: string };
export type VeoVoiceType = { id: string; name: string; defaultVoice?: string; supportsInstructions: boolean; supportsSpeed: boolean; voices: VeoVoice[] };
export type VeoVoiceList = { allowed?: boolean; dailyLimit?: number; usedToday?: number; maxConcurrent?: number; types: VeoVoiceType[] };

const num = (value: unknown): number | undefined => (typeof value === 'number' && Number.isFinite(value) ? value : undefined);
const text = (value: unknown): string | undefined => (typeof value === 'string' && value.trim() ? value.trim() : undefined);

/** The voice list from the answer of `GET /voices`. Unknown or missing parts are left out. */
export const readVeoVoices = (json: unknown): VeoVoiceList => {
  const root = (json && typeof json === 'object' ? json : {}) as Record<string, unknown>;
  const types = Array.isArray(root.types) ? root.types : [];
  return {
    ...(typeof root.allowed === 'boolean' ? { allowed: root.allowed } : {}),
    ...(num(root.daily_limit) !== undefined ? { dailyLimit: num(root.daily_limit) } : {}),
    ...(num(root.used_today) !== undefined ? { usedToday: num(root.used_today) } : {}),
    ...(num(root.max_concurrent) !== undefined ? { maxConcurrent: num(root.max_concurrent) } : {}),
    types: types.map((entry): VeoVoiceType => {
      const item = (entry && typeof entry === 'object' ? entry : {}) as Record<string, unknown>;
      const voices = Array.isArray(item.voices) ? item.voices : [];
      return {
        id: text(item.id) || '',
        name: text(item.name) || text(item.id) || '',
        ...(text(item.default_voice) ? { defaultVoice: text(item.default_voice) } : {}),
        supportsInstructions: item.supports_instructions === true,
        supportsSpeed: item.supports_speed === true,
        voices: voices.map((voice) => {
          const v = (voice && typeof voice === 'object' ? voice : {}) as Record<string, unknown>;
          return {
            id: text(v.id) || '',
            name: text(v.name) || text(v.id) || '',
            ...(text(v.language) ? { language: text(v.language) } : {}),
            ...(text(v.tone) ? { tone: text(v.tone) } : {}),
            ...(text(v.gender) ? { gender: text(v.gender) } : {}),
          };
        }).filter((voice) => voice.id),
      };
    }).filter((type) => type.id),
  };
};

const pathOn = (baseUrl: string, path: string): string => `${baseUrl.replace(/\/+$/, '')}/${path.replace(/^\/+/, '')}`;

/** A short line for the Test button: what the account and voice list answered. Says so when the reply is not one the docs show. */
export const veoStudioProbeNote = async (media: string, baseUrl: string, headers: Record<string, string>, http: VeoHttp): Promise<string> => {
  const parts: string[] = [];
  try {
    const account = await http(pathOn(baseUrl, 'account'), { method: 'GET', headers, timeoutMs: 8000 });
    parts.push(account.ok ? 'The account answered.' : `The account refused (HTTP ${account.status}).`);
  } catch (error) {
    parts.push(`The account did not answer: ${error instanceof Error ? error.message : String(error)}`);
  }
  if (media === 'audio') {
    try {
      const voices = await http(pathOn(baseUrl, 'voices'), { method: 'GET', headers, timeoutMs: 8000 });
      if (voices.ok) {
        const list = readVeoVoices(JSON.parse(voices.text));
        const count = list.types.reduce((sum, type) => sum + type.voices.length, 0);
        const used = list.dailyLimit !== undefined && list.usedToday !== undefined ? ` Voiceovers today: ${list.usedToday} of ${list.dailyLimit}.` : '';
        parts.push(`${count} voices in ${list.types.length} types.${used}`);
      } else parts.push(`The voice list refused (HTTP ${voices.status}).`);
    } catch {
      parts.push('The voice list did not answer as the docs show.');
    }
  }
  return parts.join(' ');
};

export type VeoJobKind = 'videos' | 'images' | 'voiceovers';

/** `GET /videos`, `/images` or `/voiceovers` with the documented `limit` and `before` (a created_at value for the next page). Returns the answer as read. */
export const listVeoJobs = async (baseUrl: string, kind: VeoJobKind, headers: Record<string, string>, http: VeoHttp, options: { limit?: number; before?: string } = {}): Promise<unknown> => {
  const query = new URLSearchParams();
  if (options.limit !== undefined) query.set('limit', String(Math.min(100, Math.max(1, Math.round(options.limit)))));
  if (options.before) query.set('before', options.before);
  const suffix = query.toString() ? `?${query.toString()}` : '';
  const result = await http(`${pathOn(baseUrl, kind)}${suffix}`, { method: 'GET', headers, timeoutMs: 15000 });
  if (!result.ok) throw new Error(`VEO Studio returned HTTP ${result.status} for the list.`);
  try { return JSON.parse(result.text); } catch { throw new Error('VEO Studio did not answer the list with JSON.'); }
};

/** `DELETE` of a finished, failed or canceled job and its file. The id is the job id from its reply. */
export const deleteVeoJob = async (baseUrl: string, kind: VeoJobKind, id: string, headers: Record<string, string>, http: VeoHttp): Promise<void> => {
  const clean = id.trim();
  if (!/^[A-Za-z0-9._-]+$/.test(clean)) throw new Error('That is not a VEO Studio job id.');
  const result = await http(pathOn(baseUrl, `${kind}/${encodeURIComponent(clean)}`), { method: 'DELETE', headers, timeoutMs: 15000 });
  if (!result.ok) throw new Error(`VEO Studio returned HTTP ${result.status} for the delete.`);
};

/** `POST .../cancel`. Only a job that has not started can be canceled; the answer 409 CANNOT_CANCEL means it already runs. */
export const cancelVeoJob = async (baseUrl: string, kind: 'videos' | 'images', id: string, headers: Record<string, string>, http: VeoHttp): Promise<boolean> => {
  const result = await http(pathOn(baseUrl, `${kind}/${encodeURIComponent(id)}/cancel`), { method: 'POST', headers, timeoutMs: 15000 });
  return result.ok;
};
