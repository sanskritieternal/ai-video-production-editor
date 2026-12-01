/**
 * Reads one public web page for Reel Maker's "From a website" tab, in the main process (the page cannot do it itself: the browser engine
 * blocks it, and the desktop request bridge only talks to a fixed list of provider hosts, on purpose).
 *
 *   readPage(url) -> { ok: true, text, finalUrl } | { ok: false, error }
 *
 * What it will and will not do:
 *   - https only, no user name or password, no port, a host name rather than an address, and only addresses that are public: the
 *     address the connection really uses is checked (not a separate earlier look-up), so a local address, a private network or a
 *     host that changes its answer cannot be reached;
 *   - at most 5 redirects, each checked the same way;
 *   - one GET, 15 seconds, at most 1.5 MB, and only pages that say they are HTML or plain text;
 *   - nothing is sent but a plain request: no cookies, no keys, no headers of the app.
 * Pure of Electron, so it runs under node's test runner.
 */

const { lookup } = require('node:dns').promises;
const { Agent, fetch: undiciFetch } = require('undici');
const { createPublicLookup, isPublicAddress } = require('./secure-network-proxy');

const MAX_BYTES = 1_500_000;
const TIMEOUT_MS = 15_000;
const MAX_REDIRECTS = 5;
const USER_AGENT = 'Mozilla/5.0 (compatible; StudioReelReader/1.0)';

const dispatcher = new Agent({ connect: { lookup: createPublicLookup() } });
const realFetch = (url, options) => undiciFetch(url, { ...options, dispatcher });

const checkUrl = (raw) => {
  let url;
  try { url = new URL(String(raw || '').trim()); } catch { throw new Error('That is not a web address.'); }
  if (url.protocol !== 'https:') throw new Error('Only https addresses can be read.');
  if (url.username || url.password) throw new Error('An address with a user name or password cannot be read.');
  if (url.port) throw new Error('An address with a port number cannot be read.');
  if (/^\[|^\d+(\.\d+){3}$/.test(url.hostname) || !url.hostname.includes('.')) throw new Error('Use a website name, not an address or a local name.');
  return url;
};

/** The host must resolve to public addresses only (a first check with a clear message; the connection checks again). */
const checkHost = async (url, lookupHost) => {
  let addresses;
  try { addresses = await lookupHost(url.hostname, { all: true }); } catch { throw new Error('That website could not be found.'); }
  if (!addresses.length || addresses.some(({ address }) => !isPublicAddress(address))) throw new Error('That address is not a public website.');
};

const readLimited = async (body, limit) => {
  const reader = body.getReader();
  const chunks = []; let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > limit) { await reader.cancel().catch(() => undefined); break; }
    chunks.push(value);
  }
  return Buffer.concat(chunks.map((chunk) => Buffer.from(chunk)));
};

const readPage = async (raw, { fetchRemote = realFetch, lookupHost = lookup } = {}) => {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), TIMEOUT_MS);
  try {
    let url = checkUrl(raw);
    for (let hops = 0; hops <= MAX_REDIRECTS; hops += 1) {
      await checkHost(url, lookupHost);
      const response = await fetchRemote(url.toString(), { method: 'GET', redirect: 'manual', signal: abort.signal, headers: { 'user-agent': USER_AGENT, accept: 'text/html,text/plain;q=0.9,*/*;q=0.1' } });
      if ([301, 302, 303, 307, 308].includes(response.status)) {
        const location = response.headers.get('location');
        if (response.body) await response.body.cancel().catch(() => undefined);
        if (!location) throw new Error('The website sent a redirect without a place to go.');
        if (hops === MAX_REDIRECTS) throw new Error('The website redirected too many times.');
        url = checkUrl(new URL(location, url).toString());
        continue;
      }
      if (!response.ok) { if (response.body) await response.body.cancel().catch(() => undefined); return { ok: false, error: `The page could not be read (HTTP ${response.status}). Some sites block it.` }; }
      const type = String(response.headers.get('content-type') || '').toLowerCase();
      if (type && !/^(text\/html|text\/plain|application\/xhtml\+xml)/.test(type)) { if (response.body) await response.body.cancel().catch(() => undefined); return { ok: false, error: 'That address is not a web page (it is not HTML).' }; }
      const bytes = response.body ? await readLimited(response.body, MAX_BYTES) : Buffer.alloc(0);
      return { ok: true, text: bytes.toString('utf8'), finalUrl: url.toString() };
    }
    return { ok: false, error: 'The website redirected too many times.' };
  } catch (error) {
    if (abort.signal.aborted) return { ok: false, error: 'The website took too long to answer.' };
    return { ok: false, error: error instanceof Error ? error.message : String(error) };
  } finally {
    clearTimeout(timer);
  }
};

const register = ({ ipcMain }) => {
  ipcMain.handle('reel:readPage', async (_event, payload) => readPage(payload && payload.url));
};

module.exports = { readPage, register, checkUrl, MAX_BYTES, MAX_REDIRECTS };
