// Reads how many videos a VEO Studio plan lets run at the same time (GET /account of https://veostudio.net/docs/api), so the
// "At the same time" number can be taken from the plan instead of typed. Pure apart from the fetch it is given, so it runs under node's test runner.
// The other account and voice helpers of this API are in veoStudioAccount.ts.
import { clampGenerationLanes } from './generationLanes.ts';
import { isVeoStudioHost } from './veoStudioOnline.ts';
import type { CustomEndpoint } from './customEndpoints.ts';

export type PlanLimitResult = { ok: true; limit: number; plan?: string } | { ok: false; error: string };

/**
 * The docs name no field for the limit. The real answer of GET /account (seen 2026-12-19 on an API Unlimited plan) carries it as
 * `concurrency: { active, max }`; the VEO Studio connector calls the same thing `in_progress`. `max_concurrent` and a few plain names are fallbacks.
 */
export const parsePlanLimit = (json: unknown): number | null => {
  const root = (json && typeof json === 'object' ? json : {}) as Record<string, unknown>;
  const account = (root.account && typeof root.account === 'object' ? root.account : root) as Record<string, unknown>;
  const inProgress = (account.in_progress && typeof account.in_progress === 'object' ? account.in_progress : {}) as Record<string, unknown>;
  const concurrency = (account.concurrency && typeof account.concurrency === 'object' ? account.concurrency : {}) as Record<string, unknown>;
  const candidates = [concurrency.max, inProgress.max, inProgress.limit, account.max_concurrent, account.concurrent_limit, typeof account.concurrency === 'number' ? account.concurrency : undefined, account.max_in_progress];
  for (const value of candidates) {
    const number = Number(value);
    if (Number.isFinite(number) && number >= 1) return clampGenerationLanes(number);
  }
  return null;
};

/** The account request of the API, for a saved endpoint on the VEO Studio host. */
export const accountRequest = (baseUrl: string, apiKey: string): { url: string; headers: Record<string, string> } => ({
  url: `${baseUrl.replace(/\/+$/, '')}/account`,
  headers: apiKey ? { Authorization: `Bearer ${apiKey}` } : {},
});

export const fetchPlanLimit = async (
  target: { baseUrl: string; apiKey: string },
  fetchFn: typeof fetch = (input, init) => fetch(input, init),
): Promise<PlanLimitResult> => {
  try {
    if (!target.apiKey) return { ok: false, error: 'No key is saved for this endpoint. Add it in Settings, AI providers.' };
    const request = accountRequest(target.baseUrl, target.apiKey);
    const response = await fetchFn(request.url, { headers: request.headers, credentials: 'omit' });
    const text = await response.text();
    let json: unknown = null;
    try { json = JSON.parse(text); } catch { /* not JSON: reported below */ }
    if (!response.ok) {
      const body = (json && typeof json === 'object' ? json : {}) as Record<string, unknown>;
      const message = (body.error as Record<string, unknown> | string | undefined);
      const reason = typeof message === 'string' ? message : typeof message?.message === 'string' ? message.message : typeof body.message === 'string' ? body.message : '';
      return { ok: false, error: `HTTP ${response.status}${reason ? `: ${reason}` : ''}` };
    }
    if (json === null) return { ok: false, error: 'The account answer was not JSON.' };
    const limit = parsePlanLimit(json);
    if (limit === null) return { ok: false, error: 'The account answer has no number for how many may run at the same time.' };
    const planName = ((json as Record<string, unknown>).plan as Record<string, unknown> | undefined)?.name;
    return { ok: true, limit, ...(typeof planName === 'string' ? { plan: planName } : {}) };
  } catch (error: any) {
    return { ok: false, error: String(error?.message || error) };
  }
};

/** The saved endpoint to ask: one on the VEO Studio host that has a key, videos first (the clip limit is the one that bites). */
export const pickPlanEndpoint = (
  endpoints: readonly CustomEndpoint[],
  hasKey: (endpointId: string) => boolean,
): CustomEndpoint | null => {
  const onHost = endpoints.filter((endpoint) => isVeoStudioHost(endpoint) && hasKey(endpoint.id));
  return onHost.find((endpoint) => endpoint.media === 'video') || onHost[0] || null;
};
