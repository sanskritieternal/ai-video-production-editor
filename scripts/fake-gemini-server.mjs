#!/usr/bin/env node
/*
 * Fake Gemini server: a local stand-in for generativelanguage.googleapis.com, to count renders per Storyboard frame
 * without any paid call (tracker APP-926 / O-288: "a frame is rendered at most twice with self-refine on").
 * Plain Node, no dependencies. Used only for tests; it never forwards anything to Google.
 *
 * RUN NOTES (follow in order)
 * 1. Start it (default port 38999, address 127.0.0.1 only):
 *      node scripts/fake-gemini-server.mjs --verdict=fail --log=C:/some/folder/fake-gemini.log
 *    Flags (or env FAKE_GEMINI_PORT / FAKE_GEMINI_VERDICT / FAKE_GEMINI_STATUS / FAKE_GEMINI_LOG):
 *      --port=N            port (a bare number as the first argument also works), default 38999
 *      --verdict=fail|pass|alternate   what the review (the visual continuity check) answers. Default fail: every first
 *                          render is called "drift", so every frame asks for its one refine render. pass: always aligned
 *                          (no refine). alternate: fail first, then pass, per frame (a refined frame passes its second review).
 *      --status=402|429    answer EVERY Gemini call with that error instead (credits-depleted / quota stop check)
 *      --log=FILE          also append one JSON line per request to FILE
 *      --delay-ms=N        wait N ms before each answer (default 0)
 *    Check: http://127.0.0.1:38999/health  ->  {"ok":true,...}
 * 2. Point the editor at it. The Electron page cannot read environment variables, so use the page storage key
 *    aivs_gemini_base_url (code: src/services/geminiBaseUrl.ts; the env var AIVS_GEMINI_BASE_URL works for Node and a
 *    browser dev server). Only http://127.0.0.1:PORT, http://localhost:PORT and http://[::1]:PORT are accepted.
 *    Use a THROWAWAY profile, never the owner's: start the packaged editor with
 *      STUDIO_USER_DATA_DIR=<new empty folder>  STUDIO_PACKAGED_TEST=1  STUDIO_CONNECT_FILE=<own file>
 *      and the argument --remote-debugging-port=<own port>
 *    (see scripts/measure-memory.mjs for the pattern), then in that window's page (DevTools console or CDP):
 *      localStorage.setItem('aivs_gemini_base_url', 'http://127.0.0.1:38999');
 *      localStorage.setItem('gemini_api_key', 'fake-key-for-local-test');   // any text; the fake accepts every key
 *    and reload the page. Settings "Test key" also goes to the fake then (answers 200 "works").
 * 3. Make the Storyboard use Gemini for the pictures and turn self-refine on:
 *      - Image engine: a Gemini one (Nano Banana / Nano Banana 2 / Gemini 3 Pro Image). Renders by any other engine
 *        (fal, Replicate, VEO Studio, custom endpoint) never reach this server, so they are NOT counted here.
 *      - Storyboard page, row "Gemini Context Memory": tick "Auto-rank multimodal refs for shots", THEN tick
 *        "Self-refine storyboard continuity" (it is off by default and needs a Gemini key plus the first box).
 *      - Generate the storyboard frames (the batch, or one frame).
 *    The flow per frame: previous-shot check (text), context embeddings, RENDER, REVIEW (visual verdict),
 *    and if not aligned: REFINE (prompt rewrite) and a second RENDER, then a second REVIEW. The editor's own limit is 2
 *    renders (STORYBOARD_CONTINUITY_AUTO_REFINE_MAX_ATTEMPTS in src/workspaces/project-hub/hubPrefs.ts).
 * 4. Read the counts while or after the run:
 *      curl http://127.0.0.1:38999/stats          (POST /reset clears the counts)
 *    -> { renders, reviews, refines, embeds, other, maxRendersPerFrame, framesOverTwoRenders: [...],
 *         frames: [ { id, label, renders, reviews, refines } ] }
 *    PASS = maxRendersPerFrame <= 2 and framesOverTwoRenders is empty. With --verdict=fail expect every frame at
 *    renders 2, reviews 2, refines 1. The log lines (stdout and --log) have time, endpoint, kind (render|review|other),
 *    what (render|review|refine|embed|model-list|text|...), frame, status.
 *    How a frame id is found (the app sends no shot id): every render is a distinct picture; the review shows that picture
 *    back, so it is matched by the picture; the refine request carries the first render's prompt and the fake puts the
 *    marker [FAKEGEMINI-CHAIN-n] into the rewritten prompt so the second render is matched. Frame ids are frame-1,
 *    frame-2, ... in order of first render; the review's own shot label is stored as "label". If a match fails the
 *    request is listed under an "unmatched:" id (look at those: a render there is a render the fake could not tie to a frame).
 *
 * WHAT IT ANSWERS (all under /v1beta or /v1, the way the Google SDK and the app's fetch calls send them)
 *    GET  /models                              model list (the model-fallback and the key test)
 *    POST /models/{m}:generateContent          image render (config has IMAGE / imageConfig) -> a small unique PNG
 *                                              review (schema has score+status)               -> verdict JSON
 *                                              refine (schema has refinedPrompt)              -> shouldRetry true + marker
 *                                              anything else with a JSON schema               -> a sample object from the schema
 *    POST /models/{m}:predict                  Imagen -> a PNG as predictions[0].bytesBase64Encoded
 *    POST /models/{m}:batchEmbedContents (and :embedContent)   embeddings (query vs document vectors follow --verdict)
 *    GET  /health, GET /stats, POST /reset     the test tool itself
 * NOT covered: the File API upload (video analysis), streaming, Live API, text-to-speech.
 */
import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { pathToFileURL } from 'node:url';

export const DEFAULT_PORT = 38999;
export const VERDICTS = ['fail', 'pass', 'alternate'];

// ---------- tiny PNG ----------
const CRC_TABLE = (() => {
  const table = new Int32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c;
  }
  return table;
})();
const crc32 = (buffer) => {
  let c = -1;
  for (let i = 0; i < buffer.length; i += 1) c = CRC_TABLE[(c ^ buffer[i]) & 0xff] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
};
const chunk = (type, data) => {
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE(crc32(body), body.length + 4);
  return out;
};

/** A valid solid-colour RGB PNG. The colour comes from `serial`, so every render is a different picture. */
export const makePng = (serial = 0, width = 256, height = 144) => {
  const seed = crypto.createHash('sha1').update(`fake-gemini-${serial}`).digest();
  const [r, g, b] = [64 + (seed[0] % 160), 64 + (seed[1] % 160), 64 + (seed[2] % 160)];
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8; // bit depth
  header[9] = 2; // colour type: RGB
  const row = Buffer.alloc(1 + width * 3);
  for (let x = 0; x < width; x += 1) { row[1 + x * 3] = r; row[2 + x * 3] = g; row[3 + x * 3] = b; }
  const raw = Buffer.concat(Array.from({ length: height }, () => row));
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('tEXt', Buffer.from(`Comment\0fake-gemini render ${serial}`, 'latin1')),
    chunk('IDAT', zlib.deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
};

// ---------- request reading ----------
const normalize = (text) => String(text || '').replace(/\s+/g, ' ').trim();
const sha = (text) => crypto.createHash('sha1').update(text).digest('hex');

const partsOf = (body) => {
  const contents = body?.contents;
  const list = Array.isArray(contents) ? contents : contents ? [contents] : [];
  return list.flatMap((entry) => (typeof entry === 'string' ? [{ text: entry }] : Array.isArray(entry?.parts) ? entry.parts : []));
};
const textOf = (body) => partsOf(body).map((part) => (typeof part?.text === 'string' ? part.text : '')).filter(Boolean).join('\n');
const imagesOf = (body) => partsOf(body)
  .map((part) => part?.inlineData?.data || part?.inline_data?.data)
  .filter((data) => typeof data === 'string');

const schemaOf = (body) => {
  const config = body?.generationConfig || {};
  return config.responseJsonSchema || config.responseSchema || null;
};
const schemaProps = (schema) => Object.keys(schema?.properties || {});

/** What a generateContent request is: render | review | refine | previous-shot | text. */
export const classifyGenerate = (body, model = '') => {
  const config = body?.generationConfig || {};
  const modalities = (config.responseModalities || []).map((m) => String(m).toUpperCase());
  const props = schemaProps(schemaOf(body));
  const text = textOf(body);
  if (props.includes('score') && props.includes('status')) return 'review';
  if (/JSON fields: score, status/.test(text)) return 'review';
  if (props.includes('refinedPrompt') || /storyboard continuity prompt refiner/i.test(text)) return 'refine';
  if (props.includes('usePreviousShot')) return 'previous-shot';
  if (modalities.includes('IMAGE') || config.imageConfig) return 'render';
  if (!props.length && /image|banana/i.test(model) && !config.responseMimeType) return 'render';
  return 'text';
};

const sampleFromSchema = (schema) => {
  if (!schema || typeof schema !== 'object') return 'ok';
  const type = String(schema.type || '').toLowerCase();
  if (schema.enum?.length) return schema.enum[0];
  if (type === 'object' || schema.properties) {
    return Object.fromEntries(Object.entries(schema.properties || {}).map(([key, value]) => [key, sampleFromSchema(value)]));
  }
  if (type === 'array') return [];
  if (type === 'number' || type === 'integer') return 0;
  if (type === 'boolean') return false;
  return 'ok';
};

const generateResponse = (model, parts) => ({
  candidates: [{ content: { role: 'model', parts }, finishReason: 'STOP', index: 0 }],
  usageMetadata: { promptTokenCount: 10, candidatesTokenCount: 10, totalTokenCount: 20 },
  modelVersion: model,
});
const jsonResponse = (model, value) => generateResponse(model, [{ text: JSON.stringify(value) }]);

const errorBody = (status) => ({
  error: {
    code: status,
    message: status === 402
      ? 'Your prepayment credits are depleted. Please go to AI Studio at https://ai.studio/projects to manage your project and billing.'
      : 'You exceeded your current quota, please check your plan and billing details. (fake Gemini server)',
    status: status === 402 ? 'FAILED_PRECONDITION' : 'RESOURCE_EXHAUSTED',
  },
});

// ---------- the server ----------
/**
 * Starts the fake. Returns { server, port, url, stats(), reset(), close() }.
 * options: { port (0 = any free port), host, verdict, status, logFile, delayMs, quiet }
 */
export const startFakeGemini = async (options = {}) => {
  const verdict = options.verdict || 'fail';
  if (!VERDICTS.includes(verdict)) throw new Error(`--verdict must be one of ${VERDICTS.join(', ')}.`);
  const forcedStatus = options.status ? Number(options.status) : 0;
  if (forcedStatus && ![402, 429].includes(forcedStatus)) throw new Error('--status must be 402 or 429.');
  const delayMs = Number(options.delayMs) || 0;
  const host = options.host || '127.0.0.1';

  let serial = 0;
  let chainCount = 0;
  let globalReviewCount = 0;
  let startedAt = new Date().toISOString();
  /** frame id -> { id, num, label, renders, reviews, refines, lastPrompt } */
  let chains = new Map();
  let byImage = new Map(); // sha1 of the PNG base64 -> chain
  let totals = { renders: 0, reviews: 0, refines: 0, embeds: 0, other: 0, rejected: 0, requests: 0 };
  let unmatched = new Map();

  const newChain = () => {
    chainCount += 1;
    const chain = { id: `frame-${chainCount}`, num: chainCount, label: null, renders: 0, reviews: 0, refines: 0, lastPrompt: '' };
    chains.set(chain.id, chain);
    return chain;
  };
  const chainByNumber = (num) => [...chains.values()].find((chain) => chain.num === Number(num)) || null;
  const unmatchedChain = (key) => {
    const id = `unmatched:${key}`;
    if (!unmatched.has(id)) unmatched.set(id, { id, num: 0, label: null, renders: 0, reviews: 0, refines: 0, lastPrompt: '' });
    return unmatched.get(id);
  };

  const logLine = (entry) => {
    const line = JSON.stringify(entry);
    if (!options.quiet) process.stdout.write(`${line}\n`);
    if (options.logFile) {
      try { fs.appendFileSync(options.logFile, `${line}\n`); } catch { /* the log is a convenience */ }
    }
  };

  const reviewVerdict = (chain) => {
    let fail;
    if (verdict === 'fail') fail = true;
    else if (verdict === 'pass') fail = false;
    else fail = chain ? chain.reviews % 2 === 1 : globalReviewCount % 2 === 1; // chain.reviews already counts this review
    return fail
      ? {
          score: 42,
          status: 'drift',
          summary: 'The character and the location do not match the references (fake review: drift).',
          issues: [{ category: 'identity', severity: 'medium', message: 'The face and outfit differ from the character reference.' }],
          promptFix: 'Keep the face, hair and outfit exactly as in the character reference; keep the location as in the establishing shot.',
          needsReverseAngle: false,
          reverseYaw: 0,
          reverseReason: '',
        }
      : {
          score: 96,
          status: 'aligned',
          summary: 'Cuts cleanly (fake review: aligned).',
          issues: [],
          promptFix: '',
          needsReverseAngle: false,
          reverseYaw: 0,
          reverseReason: '',
        };
  };

  const handleGenerate = (model, body, record) => {
    const what = classifyGenerate(body, model);
    record.what = what;
    const text = textOf(body);
    if (what === 'render') {
      record.kind = 'render';
      totals.renders += 1;
      const norm = normalize(text);
      const marker = /FAKEGEMINI-CHAIN-(\d+)/.exec(text);
      const chain = (marker && chainByNumber(marker[1])) || newChain();
      chain.renders += 1;
      chain.lastPrompt = norm;
      serial += 1;
      const aspect = /^(\d+):(\d+)$/.exec(String(body?.generationConfig?.imageConfig?.aspectRatio || ''));
      const width = 256;
      const height = aspect ? Math.max(16, Math.min(512, Math.round((width * Number(aspect[2])) / Number(aspect[1])))) : 144;
      const png = makePng(serial, width, height).toString('base64');
      byImage.set(sha(png), chain);
      record.frame = chain.id;
      record.serial = serial;
      return generateResponse(model, [{ text: 'Here is the picture.' }, { inlineData: { mimeType: 'image/png', data: png } }]);
    }
    if (what === 'review') {
      record.kind = 'review';
      totals.reviews += 1;
      globalReviewCount += 1;
      const images = imagesOf(body);
      let chain = images.length ? byImage.get(sha(images[0])) : null;
      const label = /current frame\s*[\u2014-]+\s*shot\s+([^\n]+)/i.exec(text)?.[1]?.trim() || null;
      if (!chain && label) chain = [...chains.values()].find((entry) => entry.label === label) || null;
      if (!chain) chain = unmatchedChain(label ? `shot-${label}` : 'review');
      chain.reviews += 1;
      if (label && !chain.label) chain.label = label;
      record.frame = chain.id;
      record.label = label;
      return jsonResponse(model, reviewVerdict(chain));
    }
    if (what === 'refine') {
      totals.refines += 1;
      record.kind = 'other';
      const current = /Current Full Prompt:\s*([\s\S]*?)\s*Continuity Review:/.exec(text)?.[1]?.trim() || '';
      const marker = /FAKEGEMINI-CHAIN-(\d+)/.exec(current);
      const key = normalize(current).slice(0, 160);
      let chain = (marker && chainByNumber(marker[1]))
        || [...chains.values()].reverse().find((entry) => key && entry.lastPrompt.includes(key))
        || null;
      if (!chain) chain = unmatchedChain(`refine-${sha(key).slice(0, 8)}`);
      chain.refines += 1;
      record.frame = chain.id;
      const tag = chain.num ? `[FAKEGEMINI-CHAIN-${chain.num}] ` : '';
      const base = current.replace(/\[FAKEGEMINI-CHAIN-\d+\]\s*/g, '');
      return jsonResponse(model, {
        shouldRetry: true,
        refinedPrompt: `${tag}${base} Keep the character face, outfit and location exactly as in the references.`,
        summary: 'Fake refine: tightened the continuity wording.',
      });
    }
    totals.other += 1;
    record.kind = 'other';
    const schema = schemaOf(body);
    if (what === 'previous-shot') return jsonResponse(model, { usePreviousShot: true, reason: 'Fake: same scene, carry the look over.' });
    if (schema) return jsonResponse(model, sampleFromSchema(schema));
    if (body?.generationConfig?.responseMimeType === 'application/json') return generateResponse(model, [{ text: '{}' }]);
    return generateResponse(model, [{ text: 'ok' }]);
  };

  const handleEmbed = (model, body, record) => {
    totals.embeds += 1;
    record.kind = 'other';
    record.what = 'embed';
    const items = Array.isArray(body?.requests) ? body.requests : body?.content ? [body] : [];
    const embeddings = items.map((item) => {
      const dims = Number(item?.outputDimensionality) || 768;
      const values = new Array(dims).fill(0);
      const document = String(item?.taskType || '') === 'RETRIEVAL_DOCUMENT';
      values[0] = document && verdict === 'fail' ? -1 : 1;
      return { values };
    });
    return { embeddings };
  };

  const modelList = {
    models: [
      'gemini-3.1-flash-preview', 'gemini-3-flash-preview', 'gemini-3.1-pro-preview', 'gemini-3-pro-preview',
      'gemini-3.1-flash-image-preview', 'gemini-3-pro-image-preview', 'gemini-flash-latest',
    ].map((name) => ({ name: `models/${name}`, displayName: name, supportedGenerationMethods: ['generateContent'], supportedActions: ['generateContent'] }))
      .concat([{ name: 'models/gemini-embedding-2-preview', displayName: 'gemini-embedding-2-preview', supportedGenerationMethods: ['embedContent', 'batchEmbedContents'], supportedActions: ['embedContent', 'batchEmbedContents'] }]),
  };

  const stats = () => {
    const all = [...chains.values(), ...unmatched.values()];
    const frames = all.map(({ id, label, renders, reviews, refines }) => ({ id, label, renders, reviews, refines }));
    return {
      verdict,
      forcedStatus: forcedStatus || null,
      startedAt,
      ...totals,
      maxRendersPerFrame: frames.reduce((max, frame) => Math.max(max, frame.renders), 0),
      framesOverTwoRenders: frames.filter((frame) => frame.renders > 2).map((frame) => frame.id),
      frames,
    };
  };
  const reset = () => {
    serial = 0; chainCount = 0; globalReviewCount = 0; startedAt = new Date().toISOString();
    chains = new Map(); byImage = new Map(); unmatched = new Map();
    totals = { renders: 0, reviews: 0, refines: 0, embeds: 0, other: 0, rejected: 0, requests: 0 };
  };

  const server = http.createServer((request, response) => {
    const cors = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': '*',
      'Access-Control-Expose-Headers': '*',
      'Access-Control-Allow-Private-Network': 'true',
      'Cache-Control': 'no-store',
    };
    const send = (status, payload) => {
      response.writeHead(status, { ...cors, 'Content-Type': 'application/json; charset=utf-8' });
      response.end(JSON.stringify(payload));
    };
    if (request.method === 'OPTIONS') { response.writeHead(204, cors).end(); return; }
    const url = new URL(request.url || '/', 'http://fake');
    const path = url.pathname;
    if (request.method === 'GET' && path === '/health') { send(200, { ok: true, fake: 'gemini', verdict, forcedStatus: forcedStatus || null }); return; }
    if (request.method === 'GET' && path === '/stats') { send(200, stats()); return; }
    if (request.method === 'POST' && path === '/reset') { reset(); send(200, { ok: true }); return; }

    const chunks = [];
    request.on('data', (piece) => chunks.push(piece));
    request.on('end', async () => {
      let body = null;
      try { body = chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : null; } catch { body = null; }
      totals.requests += 1;
      const record = { time: new Date().toISOString(), method: request.method, endpoint: path, kind: 'other', what: 'other', frame: null, status: 200 };
      const match = /^\/(?:v1beta|v1alpha|v1)\/models\/([^/:]+):(\w+)$/.exec(path);
      const model = match?.[1] || '';
      const action = match?.[2] || '';
      record.model = model || undefined;
      try {
        if (delayMs) await new Promise((resolve) => setTimeout(resolve, delayMs));
        let result;
        let status = 200;
        if (forcedStatus && /^\/(?:v1beta|v1alpha|v1|upload)\//.test(path)) {
          // Still classify, so the log shows what the editor tried to do after the error.
          if (action === 'generateContent' || action === 'streamGenerateContent') {
            record.what = classifyGenerate(body, model);
            record.kind = record.what === 'render' || record.what === 'review' ? record.what : 'other';
            if (record.kind === 'render') totals.renders += 1;
            else if (record.kind === 'review') totals.reviews += 1;
            else totals.other += 1;
          } else if (action === 'predict') { record.kind = 'render'; record.what = 'render'; totals.renders += 1; }
          else if (/embed/i.test(action)) { record.what = 'embed'; totals.embeds += 1; }
          else if (path.endsWith('/models')) record.what = 'model-list';
          totals.rejected += 1;
          status = forcedStatus;
          result = errorBody(forcedStatus);
        } else if (request.method === 'GET' && /^\/(?:v1beta|v1)\/models$/.test(path)) {
          record.what = 'model-list';
          result = modelList;
        } else if (request.method === 'GET' && /^\/(?:v1beta|v1)\/models\/[^/:]+$/.test(path)) {
          record.what = 'model-get';
          result = { name: `models/${path.split('/').pop()}`, supportedGenerationMethods: ['generateContent'] };
        } else if (match && request.method === 'POST' && (action === 'generateContent' || action === 'streamGenerateContent')) {
          result = handleGenerate(model, body, record);
          if (action === 'streamGenerateContent') result = [result];
        } else if (match && request.method === 'POST' && (action === 'batchEmbedContents' || action === 'embedContent')) {
          result = handleEmbed(model, body, record);
        } else if (match && request.method === 'POST' && action === 'predict') {
          record.kind = 'render';
          record.what = 'render';
          totals.renders += 1;
          serial += 1;
          const chain = newChain();
          chain.renders += 1;
          const png = makePng(serial).toString('base64');
          byImage.set(sha(png), chain);
          record.frame = chain.id;
          result = { predictions: [{ bytesBase64Encoded: png, mimeType: 'image/png' }] };
        } else {
          totals.other += 1;
          record.what = 'unknown';
          status = 404;
          result = { error: { code: 404, message: `fake Gemini: no answer for ${request.method} ${path}`, status: 'NOT_FOUND' } };
        }
        record.status = status;
        logLine(record);
        send(status, result);
      } catch (error) {
        record.status = 500;
        record.error = error instanceof Error ? error.message : String(error);
        logLine(record);
        send(500, { error: { code: 500, message: record.error, status: 'INTERNAL' } });
      }
    });
  });

  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(options.port ?? DEFAULT_PORT, host, resolve);
  });
  const port = server.address().port;
  return {
    server,
    port,
    url: `http://${host}:${port}`,
    stats,
    reset,
    close: () => new Promise((resolve) => { server.close(() => resolve()); server.closeAllConnections?.(); }),
  };
};

// ---------- command line ----------
const parseArgs = (argv, env = process.env) => {
  const out = {
    port: env.FAKE_GEMINI_PORT, verdict: env.FAKE_GEMINI_VERDICT, status: env.FAKE_GEMINI_STATUS, logFile: env.FAKE_GEMINI_LOG, delayMs: 0,
  };
  argv.forEach((arg, index) => {
    const [flag, ...rest] = arg.split('=');
    const value = rest.join('=');
    if (flag === '--port') out.port = value;
    else if (flag === '--verdict') out.verdict = value;
    else if (flag === '--status') out.status = value;
    else if (flag === '--log') out.logFile = value;
    else if (flag === '--delay-ms') out.delayMs = Number(value) || 0;
    else if (index === 0 && /^\d+$/.test(arg)) out.port = arg;
    else throw new Error(`Unknown argument: ${arg}`);
  });
  return { ...out, port: out.port === undefined || out.port === '' ? DEFAULT_PORT : Number(out.port) };
};

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const options = parseArgs(process.argv.slice(2));
    const running = await startFakeGemini(options);
    process.stderr.write(`Fake Gemini listening on ${running.url} (verdict=${options.verdict || 'fail'}${options.status ? `, every call answers ${options.status}` : ''}${options.logFile ? `, log ${options.logFile}` : ''})\n`);
    const stop = () => { void running.close().then(() => process.exit(0)); };
    process.on('SIGINT', stop);
    process.on('SIGTERM', stop);
  } catch (error) {
    process.stderr.write(`${error instanceof Error ? error.message : error}\n`);
    process.exit(1);
  }
}
