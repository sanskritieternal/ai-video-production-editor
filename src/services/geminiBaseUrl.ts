/**
 * The one place that decides which address the Gemini calls go to (test tool for APP-926 / O-288).
 *
 * Normally the address is Google's. A test run can point the Gemini calls at a stand-in server on the same computer
 * (scripts/fake-gemini-server.mjs) so no paid call is made:
 *  - the environment variable AIVS_GEMINI_BASE_URL (Node tests, a browser dev server started with it), or
 *  - the page storage key `aivs_gemini_base_url` (the packaged editor: the page cannot read environment variables).
 * Both are ignored unless they hold an address on this computer (http://127.0.0.1:PORT, http://localhost:PORT or
 * http://[::1]:PORT, no path). Anything else is ignored, so the Gemini key can never be sent to another host by this switch.
 */
export const GEMINI_DEFAULT_BASE_URL = 'https://generativelanguage.googleapis.com';
export const GEMINI_BASE_URL_ENV = 'AIVS_GEMINI_BASE_URL';
export const GEMINI_BASE_URL_STORAGE_KEY = 'aivs_gemini_base_url';

/** The address if it is a plain loopback origin, without a trailing slash; null otherwise. */
export const parseGeminiBaseUrlOverride = (raw: unknown): string | null => {
  if (typeof raw !== 'string') return null;
  const value = raw.trim().replace(/\/+$/, '');
  if (!value) return null;
  let url: URL;
  try { url = new URL(value); } catch { return null; }
  if (url.protocol !== 'http:' || url.username || url.password || url.search || url.hash || url.pathname !== '/') return null;
  if (!['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname)) return null;
  if (!url.port) return null;
  return `http://${url.hostname}:${url.port}`;
};

/** The stand-in address when one is set, else null (the normal case). */
export const getGeminiBaseUrlOverride = (): string | null => {
  const fromEnv = typeof process !== 'undefined' ? process.env?.[GEMINI_BASE_URL_ENV] : undefined;
  const envValue = parseGeminiBaseUrlOverride(fromEnv);
  if (envValue) return envValue;
  try {
    if (typeof localStorage !== 'undefined') return parseGeminiBaseUrlOverride(localStorage.getItem(GEMINI_BASE_URL_STORAGE_KEY));
  } catch { /* no page storage here */ }
  return null;
};

/** Options to spread into `new GoogleGenAI({ apiKey, ...geminiClientOptions() })`; empty unless an override is set. */
export const geminiClientOptions = (): { httpOptions?: { baseUrl: string } } => {
  const override = getGeminiBaseUrlOverride();
  return override ? { httpOptions: { baseUrl: override } } : {};
};

/** A full Gemini REST address for a path such as `/v1beta/models?pageSize=1`. */
export const geminiApiUrl = (path: string): string => `${getGeminiBaseUrlOverride() ?? GEMINI_DEFAULT_BASE_URL}${path}`;
