// Free Microsoft Edge neural voices (the "Read aloud" service), the same engine VEO Studio's TTS page
// uses. No account or key: the service is reached with Edge's public client token and a time-based
// Sec-MS-GEC hash. It is an unofficial endpoint, so every failure comes back as a plain error message.
const crypto = require('node:crypto');
const https = require('node:https');

const { secMsGecV2, TRUSTED_CLIENT_TOKEN } = require('./edge-tts-token');
const CHROMIUM_FULL_VERSION = '143.0.3650.75';
const CHROMIUM_MAJOR = CHROMIUM_FULL_VERSION.split('.')[0];
const SEC_MS_GEC_VERSION = `2-${CHROMIUM_FULL_VERSION}`;
const BASE = 'speech.platform.bing.com/consumer/speech/synthesize/readaloud';
const WSS_URL = `wss://${BASE}/edge/v1?TrustedClientToken=${TRUSTED_CLIENT_TOKEN}`;
const VOICE_LIST_URL = `https://${BASE}/voices/list?trustedclienttoken=${TRUSTED_CLIENT_TOKEN}`;
const USER_AGENT = `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${CHROMIUM_MAJOR}.0.0.0 Safari/537.36 Edg/${CHROMIUM_MAJOR}.0.0.0`;
const ORIGIN = 'chrome-extension://jdiccldimpdaibmpdkjnbmckianbfold';
const OUTPUT_FORMAT = 'audio-24khz-48kbitrate-mono-mp3';
const MAX_CHUNK_BYTES = 3000;
const MAX_TEXT_CHARS = 20000;

// Seconds to add to the local clock, learned from the service's Date header after a 403.
let clockSkewSeconds = 0;
const secMsGec = (nowMs = Date.now()) => secMsGecV2(nowMs / 1000 + clockSkewSeconds);
const adjustClockSkew = (dateHeader) => {
  const server = Date.parse(String(dateHeader || ''));
  if (!Number.isFinite(server)) return false;
  clockSkewSeconds = (server - Date.now()) / 1000;
  return true;
};

const escapeXml = (text) => String(text)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&apos;');

// Characters the service rejects (control characters other than tab and newline).
const cleanText = (text) => String(text || '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, ' ');

const signed = (value, unit, min, max) => {
  const number = Math.round(Number(value) || 0);
  const clamped = Math.max(min, Math.min(max, number));
  return `${clamped >= 0 ? '+' : ''}${clamped}${unit}`;
};

/** Edge voice names look like "en-US-AriaNeural"; anything else is refused before it reaches the service. */
const isVoiceName = (voice) => typeof voice === 'string' && /^[a-z]{2,3}-[A-Za-z0-9]{2,8}(-[A-Za-z0-9]+)*-[A-Za-z0-9]+Neural$/.test(voice);

const buildSsml = ({ text, voice, rate = 0, pitch = 0, volume = 0 }) => {
  const lang = voice.split('-').slice(0, 2).join('-');
  return `<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xml:lang='${lang}'>`
    + `<voice name='${voice}'><prosody pitch='${signed(pitch, 'Hz', -100, 100)}' rate='${signed(rate, '%', -100, 200)}' volume='${signed(volume, '%', -100, 100)}'>`
    + `${escapeXml(text)}</prosody></voice></speak>`;
};

/** Splits long text at sentence or word boundaries so each request stays under the service's size limit. */
const splitText = (text, maxBytes = MAX_CHUNK_BYTES) => {
  const chunks = [];
  let rest = String(text).trim();
  while (Buffer.byteLength(escapeXml(rest), 'utf8') > maxBytes) {
    let cut = Math.min(rest.length, maxBytes);
    while (cut > 1 && Buffer.byteLength(escapeXml(rest.slice(0, cut)), 'utf8') > maxBytes) cut -= 1;
    const window = rest.slice(0, cut);
    const sentence = Math.max(window.lastIndexOf('. '), window.lastIndexOf('! '), window.lastIndexOf('? '), window.lastIndexOf('\n'),
      window.lastIndexOf('। '), window.lastIndexOf('。'));
    const space = window.lastIndexOf(' ');
    const at = sentence > cut * 0.5 ? sentence + 1 : space > cut * 0.5 ? space : cut;
    chunks.push(rest.slice(0, at).trim());
    rest = rest.slice(at).trim();
  }
  if (rest) chunks.push(rest);
  return chunks.filter(Boolean);
};

const timestamp = () => new Date().toUTCString().replace('GMT', 'GMT+0000 (Coordinated Universal Time)');
const newId = () => crypto.randomUUID().replace(/-/g, '');

const requestHeaders = () => ({
  'User-Agent': USER_AGENT,
  'Accept-Encoding': 'gzip, deflate, br, zstd',
  'Accept-Language': 'en-US,en;q=0.9',
  Pragma: 'no-cache',
  'Cache-Control': 'no-cache',
  Cookie: `muid=${crypto.randomBytes(16).toString('hex').toUpperCase()};`,
});

/** Reads the audio payload out of one binary frame: 2-byte header length, header, then MP3 data. */
const audioFromFrame = (buffer) => {
  if (buffer.length < 2) return null;
  const headerLength = buffer.readUInt16BE(0);
  if (headerLength + 2 > buffer.length) return null;
  const header = buffer.subarray(2, 2 + headerLength).toString('utf8');
  if (!/Path:audio/i.test(header)) return null;
  return buffer.subarray(2 + headerLength);
};

const synthesizeChunk = ({ text, voice, rate, pitch, volume, timeoutMs = 60000, WebSocketImpl }) => new Promise((resolve, reject) => {
  const WebSocket = WebSocketImpl || require('ws');
  const url = `${WSS_URL}&ConnectionId=${newId()}&Sec-MS-GEC=${secMsGec()}&Sec-MS-GEC-Version=${SEC_MS_GEC_VERSION}`;
  const socket = new WebSocket(url, { headers: { ...requestHeaders(), Origin: ORIGIN }, origin: ORIGIN });
  const audio = [];
  let settled = false;
  const finish = (error, value) => {
    if (settled) return;
    settled = true;
    clearTimeout(timer);
    try { socket.close(); } catch { /* already closed */ }
    if (error) reject(error); else resolve(value);
  };
  const timer = setTimeout(() => finish(new Error('The Edge voice service did not answer in time.')), timeoutMs);
  socket.on('open', () => {
    socket.send(`X-Timestamp:${timestamp()}\r\nContent-Type:application/json; charset=utf-8\r\nPath:speech.config\r\n\r\n`
      + `{"context":{"synthesis":{"audio":{"metadataoptions":{"sentenceBoundaryEnabled":"false","wordBoundaryEnabled":"false"},"outputFormat":"${OUTPUT_FORMAT}"}}}}\r\n`);
    socket.send(`X-RequestId:${newId()}\r\nContent-Type:application/ssml+xml\r\nX-Timestamp:${timestamp()}Z\r\nPath:ssml\r\n\r\n`
      + buildSsml({ text, voice, rate, pitch, volume }));
  });
  socket.on('message', (data, isBinary) => {
    const buffer = Buffer.isBuffer(data) ? data : Buffer.from(data);
    if (isBinary) {
      const chunk = audioFromFrame(buffer);
      if (chunk && chunk.length) audio.push(chunk);
      return;
    }
    if (/Path:turn\.end/i.test(buffer.toString('utf8'))) {
      if (audio.length === 0) finish(new Error('The Edge voice service returned no audio. Check the voice name and text.'));
      else finish(null, Buffer.concat(audio));
    }
  });
  socket.on('unexpected-response', (_req, res) => {
    const error = new Error(res.statusCode === 403
      ? 'The Edge voice service refused the request (HTTP 403). Microsoft may have changed its check; the free voices need an app update.'
      : `The Edge voice service returned HTTP ${res.statusCode}.`);
    error.status = res.statusCode;
    error.serverDate = res.headers?.date;
    res.resume?.();
    finish(error);
  });
  socket.on('error', (error) => finish(new Error(`Edge voice connection failed: ${error.message}`)));
  socket.on('close', () => finish(audio.length ? null : new Error('The Edge voice service closed the connection before sending audio.'), audio.length ? Buffer.concat(audio) : undefined));
});

/** Synthesizes text with one Edge voice; long text is split and the MP3 parts are joined. */
const synthesize = async ({ text, voice, rate = 0, pitch = 0, volume = 0 } = {}, deps = {}) => {
  const clean = cleanText(text).trim();
  if (!clean) return { ok: false, error: 'There is no text to speak.' };
  if (clean.length > MAX_TEXT_CHARS) return { ok: false, error: `Text is too long for one clip (${clean.length} characters, at most ${MAX_TEXT_CHARS}). Split it into paragraphs.` };
  if (!isVoiceName(voice)) return { ok: false, error: `"${voice}" is not an Edge voice name (for example en-US-AriaNeural).` };
  // QA switch: behave as if Microsoft were refusing every request, to test the Voice page's backup rule.
  if (process.env.STUDIO_EDGE_TTS_SIMULATE_OUTAGE === '1') {
    return { ok: false, error: 'The Edge voice service refused the request (HTTP 403). Microsoft may have changed its check; the free voices need an app update. (Simulated outage)' };
  }
  try {
    const parts = [];
    for (const chunk of splitText(clean)) {
      const request = { text: chunk, voice, rate, pitch, volume, WebSocketImpl: deps.WebSocketImpl };
      try {
        parts.push(await synthesizeChunk(request));
      } catch (error) {
        // Same recovery as edge-tts: on a 403, correct for clock skew from the server's Date and retry once.
        if (error?.status !== 403 || !adjustClockSkew(error.serverDate)) throw error;
        parts.push(await synthesizeChunk(request));
      }
    }
    const bytes = Buffer.concat(parts);
    return { ok: true, bytes: new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength), mimeType: 'audio/mpeg' };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) };
  }
};

const getJson = (url) => new Promise((resolve, reject) => {
  const req = https.get(url, { headers: { ...requestHeaders(), Authority: 'speech.platform.bing.com', 'Sec-CH-UA-Mobile': '?0', Accept: '*/*' }, timeout: 30000 }, (res) => {
    if (res.statusCode !== 200) { res.resume(); reject(new Error(`Voice list returned HTTP ${res.statusCode}.`)); return; }
    const zlib = require('node:zlib');
    const encoding = String(res.headers['content-encoding'] || '').toLowerCase();
    const stream = encoding === 'gzip' ? res.pipe(zlib.createGunzip())
      : encoding === 'br' ? res.pipe(zlib.createBrotliDecompress())
        : encoding === 'deflate' ? res.pipe(zlib.createInflate()) : res;
    const chunks = [];
    stream.on('data', (chunk) => chunks.push(chunk));
    stream.on('error', reject);
    stream.on('end', () => {
      try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); } catch (error) { reject(error); }
    });
  });
  req.on('timeout', () => req.destroy(new Error('Voice list request timed out.')));
  req.on('error', reject);
});

/** Normalizes the service's voice entries into the small shape the renderer shows. */
const normalizeVoices = (list) => (Array.isArray(list) ? list : [])
  .filter((voice) => voice && isVoiceName(voice.ShortName))
  .map((voice) => ({
    name: voice.ShortName,
    locale: voice.Locale || voice.ShortName.split('-').slice(0, 2).join('-'),
    gender: voice.Gender === 'Female' ? 'Female' : voice.Gender === 'Male' ? 'Male' : 'Neutral',
    friendlyName: String(voice.FriendlyName || voice.ShortName),
    styles: Array.isArray(voice.VoiceTag?.VoicePersonalities) ? voice.VoiceTag.VoicePersonalities.map(String) : [],
    categories: Array.isArray(voice.VoiceTag?.ContentCategories) ? voice.VoiceTag.ContentCategories.map(String) : [],
  }))
  .sort((a, b) => a.locale.localeCompare(b.locale) || a.name.localeCompare(b.name));

let voiceCache = null;
const listVoices = async ({ refresh = false } = {}, deps = {}) => {
  if (voiceCache && !refresh) return { ok: true, voices: voiceCache };
  try {
    const raw = await (deps.getJson || getJson)(`${VOICE_LIST_URL}&Sec-MS-GEC=${secMsGec()}&Sec-MS-GEC-Version=${SEC_MS_GEC_VERSION}`);
    const voices = normalizeVoices(raw);
    if (voices.length === 0) return { ok: false, error: 'The voice list came back empty.' };
    voiceCache = voices;
    return { ok: true, voices };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) };
  }
};

const registerEdgeTtsIpc = (ipcMain) => {
  ipcMain.handle('edgeTts:listVoices', (_event, payload) => listVoices(payload || {}));
  ipcMain.handle('edgeTts:synthesize', (_event, payload) => synthesize(payload || {}));
};

module.exports = {
  registerEdgeTtsIpc,
  synthesize,
  listVoices,
  // Shared with the Azure engine, which takes the same SSML and voice names.
  buildSsml,
  splitText,
  cleanText,
  isVoiceName,
  normalizeVoices,
  _test: { secMsGec, adjustClockSkew, buildSsml, splitText, escapeXml, isVoiceName, audioFromFrame, normalizeVoices, cleanText, signed },
};
