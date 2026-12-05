// Sends the Voice page's requests to the user's own voice server (VoiceStudio, voxwell, Mirli, LocalAI, a remote GPU
// machine, a paid cloud API). It runs in the main process on purpose: a server's web-page rules (CORS) and its
// Host check do not apply to a Node request, and the user's key never passes through page code that could
// send it elsewhere. The renderer builds the request (src/services/voiceServer.ts); this file only sends it:
//  - http and https only, no sign-in in the address, GET and POST only;
//  - redirects are not followed, so the key is never sent to another address;
//  - the answer is limited in size and time; error answers keep their first bytes so the page can explain them.
const http = require('node:http');
const https = require('node:https');

const MAX_REQUEST_BYTES = 2 * 1024 * 1024;
const DEFAULT_MAX_RESPONSE_BYTES = 200 * 1024 * 1024;
const MIN_TIMEOUT_MS = 100;
const MAX_TIMEOUT_MS = 10 * 60 * 1000;
const ERROR_TEXT_BYTES = 4000;
const USER_AGENT = 'ai-video-production-editor';
// The browser and the HTTP library set these; a page must not.
const DENIED_HEADERS = new Set(['host', 'content-length', 'connection', 'transfer-encoding', 'upgrade', 'te', 'trailer', 'keep-alive', 'proxy-authorization', 'origin', 'referer']);

const fail = (code, error, extra = {}) => ({ ok: false, code, error, ...extra });

/** Link-local and cloud metadata addresses, which hand out machine credentials. */
const isMetadataHost = (hostname) => {
  const host = String(hostname).toLowerCase().replace(/^\[|\]$/g, '').replace(/\.$/, '');
  return host === 'metadata.google.internal' || /^169\.254\./.test(host) || /^fe[89ab][0-9a-f]:/.test(host) || host === 'fd00:ec2::254' || /^::ffff:(169\.254\.|a9fe:)/.test(host);
};

/** The request as it will be sent, or the reason it is refused. */
const checkRequest = (spec) => {
  if (!spec || typeof spec !== 'object') return fail('BAD_REQUEST', 'There is no request to send.');
  let url;
  try { url = new URL(String(spec.url || '')); } catch { return fail('BAD_REQUEST', 'The address of the voice server is not valid.'); }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return fail('BAD_REQUEST', 'The voice server address must start with http:// or https://.');
  if (url.username || url.password) return fail('BAD_REQUEST', 'Put the key in the API key field, not in the address.');
  if (isMetadataHost(url.hostname)) return fail('BAD_REQUEST', 'That address is a cloud machine\'s internal service, not a voice server.');
  const method = String(spec.method || 'POST').toUpperCase();
  if (method !== 'GET' && method !== 'POST') return fail('BAD_REQUEST', 'Only GET and POST requests are sent.');
  let body = null;
  if (spec.body !== undefined && spec.body !== null) {
    if (typeof spec.body !== 'string') return fail('BAD_REQUEST', 'The request body must be text.');
    body = Buffer.from(spec.body, 'utf8');
    if (body.length > MAX_REQUEST_BYTES) return fail('BAD_REQUEST', `The request is larger than ${MAX_REQUEST_BYTES / 1024 / 1024} MB.`);
  }
  const headers = { 'User-Agent': USER_AGENT };
  for (const [name, value] of Object.entries(spec.headers && typeof spec.headers === 'object' ? spec.headers : {})) {
    if (!/^[A-Za-z0-9-]{1,60}$/.test(name)) return fail('BAD_REQUEST', `"${String(name).slice(0, 40)}" is not a valid header name.`);
    if (DENIED_HEADERS.has(name.toLowerCase())) continue;
    if (typeof value !== 'string' || /[\r\n\u0000]/.test(value) || value.length > 4000) return fail('BAD_REQUEST', `The value of header "${name}" is not valid.`);
    headers[name] = value;
  }
  if (body) headers['Content-Length'] = String(body.length);
  const timeoutMs = Math.max(MIN_TIMEOUT_MS, Math.min(MAX_TIMEOUT_MS, Math.round(Number(spec.timeoutMs)) || 120000));
  const maxBytes = Math.max(1024, Math.min(DEFAULT_MAX_RESPONSE_BYTES, Math.round(Number(spec.maxBytes)) || DEFAULT_MAX_RESPONSE_BYTES));
  return { ok: true, url, method, headers, body, timeoutMs, maxBytes };
};

const asBytes = (buffer) => new Uint8Array(buffer.buffer, buffer.byteOffset, buffer.byteLength);

/**
 * Sends one request. Resolves (never rejects) with
 * { ok: true, status, contentType, bytes } for a 2xx answer, or
 * { ok: false, status?, contentType?, text?, code, error?, location? } otherwise.
 */
const sendRequest = (spec) => new Promise((resolve) => {
  const checked = checkRequest(spec);
  if (!checked.ok) { resolve(checked); return; }
  const { url, method, headers, body, timeoutMs, maxBytes } = checked;
  let settled = false;
  let request;
  const finish = (value) => {
    if (settled) return;
    settled = true;
    clearTimeout(deadline);
    resolve(value);
  };
  // One deadline for the whole answer, so a server that trickles bytes cannot hold the page forever.
  const deadline = setTimeout(() => {
    finish(fail('TIMEOUT', 'The voice server did not answer in time.'));
    request?.destroy();
  }, timeoutMs);

  try {
    request = (url.protocol === 'https:' ? https : http).request(url, { method, headers }, (res) => {
      const status = res.statusCode || 0;
      const contentType = String(res.headers['content-type'] || '');
      if (status >= 300 && status < 400) {
        res.resume();
        finish(fail('REDIRECT', `The server answered with a redirect (HTTP ${status}).`, { status, contentType, location: String(res.headers.location || '') }));
        return;
      }
      const success = status >= 200 && status < 300;
      const chunks = [];
      let received = 0;
      res.on('data', (chunk) => {
        received += chunk.length;
        if (received > maxBytes) {
          finish(fail('TOO_LARGE', 'The answer is larger than the app accepts.', { status, contentType }));
          request.destroy();
          return;
        }
        // An error answer is only read for its message; keep the start.
        if (success || received - chunk.length < ERROR_TEXT_BYTES) chunks.push(chunk);
      });
      res.on('error', (error) => finish(fail(error.code || 'FAILED', error.message, { status, contentType })));
      res.on('end', () => {
        const all = Buffer.concat(chunks);
        if (success) finish({ ok: true, status, contentType, bytes: asBytes(all) });
        else finish({ ok: false, status, contentType, text: all.subarray(0, ERROR_TEXT_BYTES).toString('utf8'), code: `HTTP_${status}` });
      });
    });
    request.on('error', (error) => finish(fail(error.code || 'FAILED', error.message)));
    if (body) request.write(body);
    request.end();
  } catch (error) {
    finish(fail(error.code || 'FAILED', error instanceof Error ? error.message : String(error)));
  }
});

const registerCustomVoiceIpc = (ipcMain) => {
  ipcMain.handle('customVoice:request', (_event, payload) => sendRequest(payload));
};

module.exports = { registerCustomVoiceIpc, sendRequest, _test: { checkRequest, DENIED_HEADERS } };
