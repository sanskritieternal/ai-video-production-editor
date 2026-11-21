// Microsoft Azure AI Speech: the official, paid API for the same neural voices as the free Edge
// service. Same voice names and SSML, so a clip sounds identical whichever of the two made it.
// The user's key and region come from the renderer with each request and are never logged.
const https = require('node:https');
const { buildSsml, splitText, cleanText, isVoiceName, normalizeVoices } = require('./edge-tts');

const OUTPUT_FORMAT = 'audio-24khz-48kbitrate-mono-mp3';
const MAX_TEXT_CHARS = 20000;

const isRegion = (region) => typeof region === 'string' && /^[a-z0-9]{3,30}$/.test(region);

const checkCredentials = ({ key, region }) => {
  if (typeof key !== 'string' || !/^[A-Za-z0-9]{20,100}$/.test(key.trim())) return 'Enter your Azure Speech key (Azure portal → your Speech resource → Keys and Endpoint).';
  if (!isRegion(region)) return 'Enter your Azure Speech region, for example "centralindia" or "eastus".';
  return null;
};

const explainStatus = (status) => {
  if (status === 401) return 'Azure Speech refused the key (HTTP 401). Check the key and that the region matches your Speech resource.';
  if (status === 403) return 'Azure Speech refused the request (HTTP 403). The resource may be disabled or out of quota.';
  if (status === 429) return 'Azure Speech is rate-limiting (HTTP 429). Wait a moment or make fewer clips at once.';
  if (status === 400) return 'Azure Speech could not read the request (HTTP 400). Check the voice name.';
  return `Azure Speech returned HTTP ${status}.`;
};

const request = ({ method, url, headers, body, timeoutMs = 90000 }, deps = {}) => new Promise((resolve, reject) => {
  const req = (deps.https || https).request(url, { method, headers, timeout: timeoutMs }, (res) => {
    const chunks = [];
    res.on('data', (chunk) => chunks.push(chunk));
    res.on('error', reject);
    res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks) }));
  });
  req.on('timeout', () => req.destroy(new Error('Azure Speech did not answer in time.')));
  req.on('error', reject);
  if (body) req.write(body);
  req.end();
});

const synthesize = async ({ key, region, text, voice, rate = 0, pitch = 0, volume = 0 } = {}, deps = {}) => {
  const bad = checkCredentials({ key, region });
  if (bad) return { ok: false, error: bad };
  const clean = cleanText(text).trim();
  if (!clean) return { ok: false, error: 'There is no text to speak.' };
  if (clean.length > MAX_TEXT_CHARS) return { ok: false, error: `Text is too long for one clip (${clean.length} characters, at most ${MAX_TEXT_CHARS}).` };
  if (!isVoiceName(voice)) return { ok: false, error: `"${voice}" is not a Microsoft neural voice name (for example hi-IN-SwaraNeural).` };
  try {
    const parts = [];
    for (const chunk of splitText(clean)) {
      const res = await request({
        method: 'POST',
        url: `https://${region}.tts.speech.microsoft.com/cognitiveservices/v1`,
        headers: {
          'Ocp-Apim-Subscription-Key': key.trim(),
          'Content-Type': 'application/ssml+xml',
          'X-Microsoft-OutputFormat': OUTPUT_FORMAT,
          'User-Agent': 'ai-video-production-editor',
        },
        body: Buffer.from(buildSsml({ text: chunk, voice, rate, pitch, volume }), 'utf8'),
      }, deps);
      if (res.status !== 200) return { ok: false, error: explainStatus(res.status), status: res.status };
      if (!res.body.length) return { ok: false, error: 'Azure Speech returned no audio.' };
      parts.push(res.body);
    }
    const bytes = Buffer.concat(parts);
    return { ok: true, bytes: new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength), mimeType: 'audio/mpeg' };
  } catch (error) {
    return { ok: false, error: `Azure Speech connection failed: ${error instanceof Error ? error.message : String(error)}` };
  }
};

const listVoices = async ({ key, region } = {}, deps = {}) => {
  const bad = checkCredentials({ key, region });
  if (bad) return { ok: false, error: bad };
  try {
    const res = await request({ method: 'GET', url: `https://${region}.tts.speech.microsoft.com/cognitiveservices/voices/list`, headers: { 'Ocp-Apim-Subscription-Key': key.trim() }, timeoutMs: 30000 }, deps);
    if (res.status !== 200) return { ok: false, error: explainStatus(res.status), status: res.status };
    const voices = normalizeVoices(JSON.parse(res.body.toString('utf8')));
    return voices.length ? { ok: true, voices } : { ok: false, error: 'Azure Speech returned no voices for this region.' };
  } catch (error) {
    return { ok: false, error: `Azure Speech connection failed: ${error instanceof Error ? error.message : String(error)}` };
  }
};

const registerAzureTtsIpc = (ipcMain) => {
  ipcMain.handle('azureTts:listVoices', (_event, payload) => listVoices(payload || {}));
  ipcMain.handle('azureTts:synthesize', (_event, payload) => synthesize(payload || {}));
};

module.exports = { registerAzureTtsIpc, synthesize, listVoices, _test: { checkCredentials, explainStatus, isRegion } };
