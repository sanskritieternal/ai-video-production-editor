// Sends a voice server request. In the desktop app it goes through the main process (electron/custom-voice-server.js):
// no page rules, no redirects followed, the key stays out of page code. In a plain browser (the dev server, the
// web build) it falls back to fetch, which only works with servers that allow this page (CORS).
import type { ServerRequestSpec, ServerResponse } from './voiceServer';

const ERROR_TEXT_BYTES = 4000;

export const sendVoiceServerRequest = async (spec: ServerRequestSpec): Promise<ServerResponse> => {
  const bridge = typeof window !== 'undefined' ? window.electron?.customVoice : undefined;
  if (bridge) {
    try {
      const answer = await bridge.request({ url: spec.url, method: spec.method, headers: spec.headers, body: spec.body, timeoutMs: spec.timeoutMs });
      // Bytes cross the bridge as a typed array or a plain list, depending on the Electron version.
      if (answer?.bytes && !(answer.bytes instanceof Uint8Array)) return { ...answer, bytes: new Uint8Array(answer.bytes as ArrayLike<number>) };
      return answer;
    } catch (error) {
      return { ok: false, code: 'FAILED', error: error instanceof Error ? error.message : String(error) };
    }
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), spec.timeoutMs);
  try {
    const response = await fetch(spec.url, { method: spec.method, headers: spec.headers, body: spec.body, redirect: 'manual', signal: controller.signal });
    if (response.type === 'opaqueredirect') return { ok: false, code: 'REDIRECT', error: 'The server answered with a redirect.' };
    const contentType = response.headers.get('content-type') || '';
    const bytes = new Uint8Array(await response.arrayBuffer());
    if (response.ok) return { ok: true, status: response.status, contentType, bytes };
    return { ok: false, status: response.status, contentType, code: `HTTP_${response.status}`, text: new TextDecoder().decode(bytes.subarray(0, ERROR_TEXT_BYTES)) };
  } catch (error) {
    if (controller.signal.aborted) return { ok: false, code: 'TIMEOUT', error: 'The voice server did not answer in time.' };
    return { ok: false, code: 'FETCH_FAILED', error: error instanceof Error ? error.message : String(error) };
  } finally {
    clearTimeout(timer);
  }
};
