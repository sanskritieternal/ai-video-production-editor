import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, it } from 'node:test';
import { spawn } from 'node:child_process';
import { classifyGenerate, makePng, startFakeGemini } from './fake-gemini-server.mjs';

const running = [];
const start = async (options = {}) => {
  const fake = await startFakeGemini({ port: 0, quiet: true, ...options });
  running.push(fake);
  return fake;
};
afterEach(async () => { while (running.length) await running.pop().close(); });

const post = async (fake, route, body) => {
  const response = await fetch(`${fake.url}${route}`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': 'k' }, body: JSON.stringify(body) });
  return { status: response.status, json: await response.json() };
};
const parseText = (json) => JSON.parse(json.candidates[0].content.parts[0].text);
const inlinePng = (json) => json.candidates[0].content.parts.find((part) => part.inlineData)?.inlineData.data;

const renderBody = (text) => ({
  contents: [{ role: 'user', parts: [{ text }] }],
  generationConfig: { responseModalities: ['TEXT', 'IMAGE'], imageConfig: { aspectRatio: '16:9', imageSize: '1K' } },
});
const reviewBody = (pngBase64, label = '2.1') => ({
  contents: [{ role: 'user', parts: [
    { text: 'prompt\n\nJSON fields: score, status, summary, issues[{category, severity, message}], promptFix, needsReverseAngle, reverseYaw, reverseReason.' },
    { text: `Image 1: current frame — shot ${label}` },
    { inlineData: { data: pngBase64, mimeType: 'image/png' } },
  ] }],
  generationConfig: { responseMimeType: 'application/json', responseJsonSchema: { type: 'object', properties: { score: { type: 'number' }, status: { type: 'string' } } } },
});
const refineBody = (currentPrompt) => ({
  contents: `You are a storyboard continuity prompt refiner.\n\nCurrent Full Prompt:\n${currentPrompt}\n\nContinuity Review:\n{}\n`,
  generationConfig: { responseMimeType: 'application/json', responseSchema: { type: 'OBJECT', properties: { shouldRetry: { type: 'BOOLEAN' }, refinedPrompt: { type: 'STRING' }, summary: { type: 'STRING' } } } },
});

/** One frame the way the editor does it with self-refine on; returns what happened. */
const runFrame = async (fake, promptText, { maxRenders = 2 } = {}) => {
  let prompt = promptText;
  const verdicts = [];
  for (let attempt = 1; attempt <= maxRenders; attempt += 1) {
    const render = await post(fake, '/v1beta/models/gemini-3.1-flash-image-preview:generateContent', renderBody(prompt));
    const review = await post(fake, '/v1beta/models/gemini-3.1-flash-preview:generateContent', reviewBody(inlinePng(render.json)));
    const verdict = parseText(review.json);
    verdicts.push(verdict.status);
    if (verdict.status === 'aligned' || attempt >= maxRenders) break;
    const refine = await post(fake, '/v1beta/models/gemini-3.1-flash-preview:generateContent', refineBody(prompt));
    prompt = parseText(refine.json).refinedPrompt;
  }
  return verdicts;
};

describe('PNG maker', () => {
  it('makes a valid PNG that differs per serial', () => {
    const a = makePng(1);
    assert.deepEqual([...a.subarray(0, 8)], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    assert.equal(a.readUInt32BE(16), 256);
    assert.equal(a.readUInt32BE(20), 144);
    assert.notEqual(makePng(1).toString('base64'), makePng(2).toString('base64'));
    assert.equal(makePng(3).toString('base64'), makePng(3).toString('base64'));
  });
});

describe('classifyGenerate', () => {
  it('tells render, review, refine, previous-shot and text apart', () => {
    assert.equal(classifyGenerate(renderBody('a frame'), 'gemini-3.1-flash-image-preview'), 'render');
    assert.equal(classifyGenerate({ contents: 'x', generationConfig: { imageConfig: { aspectRatio: '1:1' } } }, 'gemini-3-pro-image-preview'), 'render');
    assert.equal(classifyGenerate(reviewBody('AAAA'), 'gemini-3.1-flash-preview'), 'review');
    assert.equal(classifyGenerate(refineBody('p'), 'gemini-3.1-flash-preview'), 'refine');
    assert.equal(classifyGenerate({ contents: 'x', generationConfig: { responseSchema: { type: 'OBJECT', properties: { usePreviousShot: { type: 'BOOLEAN' } } } } }, 'm'), 'previous-shot');
    assert.equal(classifyGenerate({ contents: 'hello' }, 'gemini-3.1-flash-preview'), 'text');
  });
});

describe('fake Gemini server endpoints', () => {
  it('answers health, the model list, a render with a PNG, embeddings, Imagen and a generic schema', async () => {
    const fake = await start();
    assert.equal((await (await fetch(`${fake.url}/health`)).json()).ok, true);

    const list = await (await fetch(`${fake.url}/v1beta/models?pageSize=200`, { headers: { 'x-goog-api-key': 'k' } })).json();
    assert.ok(list.models.some((model) => model.name === 'models/gemini-3.1-flash-preview'));

    const render = await post(fake, '/v1beta/models/gemini-3.1-flash-image-preview:generateContent', renderBody('a frame'));
    assert.equal(render.status, 200);
    const png = Buffer.from(inlinePng(render.json), 'base64');
    assert.deepEqual([...png.subarray(1, 4)], [0x50, 0x4e, 0x47]);
    assert.equal(render.json.candidates[0].content.parts.find((part) => part.inlineData).inlineData.mimeType, 'image/png');

    const embed = await post(fake, '/v1beta/models/gemini-embedding-2-preview:batchEmbedContents', {
      requests: [{ content: { parts: [{ text: 'a' }] }, taskType: 'RETRIEVAL_QUERY', outputDimensionality: 8 }, { content: { parts: [{ text: 'b' }] }, taskType: 'RETRIEVAL_DOCUMENT', outputDimensionality: 8 }],
    });
    assert.equal(embed.json.embeddings.length, 2);
    assert.equal(embed.json.embeddings[0].values.length, 8);

    const imagen = await post(fake, '/v1beta/models/imagen-4.0-generate-001:predict', { instances: [{ prompt: 'x' }] });
    assert.ok(imagen.json.predictions[0].bytesBase64Encoded.length > 20);

    const generic = await post(fake, '/v1beta/models/gemini-3.1-flash-preview:generateContent', {
      contents: 'x', generationConfig: { responseSchema: { type: 'OBJECT', properties: { title: { type: 'STRING' }, list: { type: 'ARRAY' }, n: { type: 'NUMBER' } } } },
    });
    assert.deepEqual(parseText(generic.json), { title: 'ok', list: [], n: 0 });

    const unknown = await fetch(`${fake.url}/v1beta/nothing`);
    assert.equal(unknown.status, 404);

    const preflight = await fetch(`${fake.url}/v1beta/models/x:generateContent`, { method: 'OPTIONS' });
    assert.equal(preflight.status, 204);
    assert.equal(preflight.headers.get('access-control-allow-origin'), '*');
  });

  it('answers the previous-shot check and the key test call', async () => {
    const fake = await start();
    const previous = await post(fake, '/v1beta/models/gemini-3.1-flash-preview:generateContent', { contents: 'x', generationConfig: { responseSchema: { type: 'OBJECT', properties: { usePreviousShot: { type: 'BOOLEAN' }, reason: { type: 'STRING' } } } } });
    assert.equal(parseText(previous.json).usePreviousShot, true);
    const ask = await post(fake, '/v1beta/models/gemini-flash-latest:generateContent', { contents: [{ parts: [{ text: 'ok' }] }], generationConfig: { maxOutputTokens: 1 } });
    assert.equal(ask.status, 200);
  });
});

describe('verdict modes and per-frame counts', () => {
  it('fail: every frame is rendered twice, reviewed twice, refined once', async () => {
    const fake = await start({ verdict: 'fail' });
    assert.deepEqual(await runFrame(fake, 'Frame one: a girl in a red coat at a station.'), ['drift', 'drift']);
    assert.deepEqual(await runFrame(fake, 'Frame two: an old man at a window.'), ['drift', 'drift']);
    const stats = await (await fetch(`${fake.url}/stats`)).json();
    assert.equal(stats.renders, 4);
    assert.equal(stats.reviews, 4);
    assert.equal(stats.refines, 2);
    assert.equal(stats.maxRendersPerFrame, 2);
    assert.deepEqual(stats.framesOverTwoRenders, []);
    assert.deepEqual(stats.frames.map((frame) => [frame.id, frame.renders, frame.reviews, frame.refines, frame.label]), [['frame-1', 2, 2, 1, '2.1'], ['frame-2', 2, 2, 1, '2.1']]);
  });

  it('pass: one render and one review per frame, no refine', async () => {
    const fake = await start({ verdict: 'pass' });
    assert.deepEqual(await runFrame(fake, 'Frame one'), ['aligned']);
    const stats = fake.stats();
    assert.deepEqual([stats.renders, stats.reviews, stats.refines], [1, 1, 0]);
  });

  it('alternate: fail first, then pass on the second review of the same frame', async () => {
    const fake = await start({ verdict: 'alternate' });
    assert.deepEqual(await runFrame(fake, 'Frame one', { maxRenders: 3 }), ['drift', 'aligned']);
    const stats = fake.stats();
    assert.deepEqual([stats.renders, stats.reviews, stats.refines], [2, 2, 1]);
  });

  it('counts a third render, so a loop that does not stop at two is caught', async () => {
    const fake = await start({ verdict: 'fail' });
    await runFrame(fake, 'Frame one', { maxRenders: 3 });
    const stats = fake.stats();
    assert.equal(stats.maxRendersPerFrame, 3);
    assert.deepEqual(stats.framesOverTwoRenders, ['frame-1']);
  });

  it('refine rewrites the prompt with a marker and a changed text', async () => {
    const fake = await start();
    const refine = await post(fake, '/v1beta/models/gemini-3.1-flash-preview:generateContent', refineBody('Some prompt'));
    const answer = parseText(refine.json);
    assert.equal(answer.shouldRetry, true);
    assert.notEqual(answer.refinedPrompt.trim(), 'Some prompt');
  });

  it('embeddings follow the verdict (query and document vectors point apart on fail, together on pass)', async () => {
    const make = async (verdict) => {
      const fake = await start({ verdict });
      const result = await post(fake, '/v1beta/models/gemini-embedding-2-preview:batchEmbedContents', {
        requests: [{ taskType: 'RETRIEVAL_QUERY', content: {} }, { taskType: 'RETRIEVAL_DOCUMENT', content: {} }],
      });
      return result.json.embeddings.map((entry) => entry.values[0]);
    };
    assert.deepEqual(await make('fail'), [1, -1]);
    assert.deepEqual(await make('pass'), [1, 1]);
  });

  it('reset clears the counts', async () => {
    const fake = await start();
    await runFrame(fake, 'Frame one');
    await fetch(`${fake.url}/reset`, { method: 'POST' });
    const stats = await (await fetch(`${fake.url}/stats`)).json();
    assert.deepEqual([stats.renders, stats.reviews, stats.refines, stats.frames.length], [0, 0, 0, 0]);
  });

  it('rejects a bad verdict or status', async () => {
    await assert.rejects(() => startFakeGemini({ port: 0, quiet: true, verdict: 'maybe' }), /--verdict/);
    await assert.rejects(() => startFakeGemini({ port: 0, quiet: true, status: 500 }), /--status/);
  });
});

describe('error modes', () => {
  for (const [status, pattern] of [[402, /prepayment credits are depleted/], [429, /exceeded your current quota/]]) {
    it(`answers every Gemini call with ${status} and still counts the attempts`, async () => {
      const fake = await start({ status });
      const render = await post(fake, '/v1beta/models/gemini-3.1-flash-image-preview:generateContent', renderBody('a frame'));
      const review = await post(fake, '/v1beta/models/gemini-3.1-flash-preview:generateContent', reviewBody('AAAA'));
      const embed = await post(fake, '/v1beta/models/gemini-embedding-2-preview:batchEmbedContents', { requests: [{ content: {} }] });
      const list = await fetch(`${fake.url}/v1beta/models?pageSize=1`);
      for (const answer of [render, review, embed]) {
        assert.equal(answer.status, status);
        assert.match(answer.json.error.message, pattern);
        assert.equal(answer.json.error.code, status);
      }
      assert.equal(list.status, status);
      // The stats and health endpoints are the test tool itself and still answer.
      const stats = await (await fetch(`${fake.url}/stats`)).json();
      assert.equal(stats.forcedStatus, status);
      assert.equal(stats.rejected, 4);
      assert.equal(stats.renders, 1);
      assert.equal(stats.reviews, 1);
    });
  }
});

describe('logging', () => {
  it('appends one JSON line per request to the log file', async () => {
    const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'fake-gemini-')), 'log.jsonl');
    const fake = await start({ logFile: file });
    await runFrame(fake, 'Frame one');
    const lines = fs.readFileSync(file, 'utf8').trim().split('\n').map((line) => JSON.parse(line));
    assert.deepEqual(lines.map((line) => line.kind), ['render', 'review', 'other', 'render', 'review']);
    assert.deepEqual(lines.map((line) => line.what), ['render', 'review', 'refine', 'render', 'review']);
    assert.ok(lines.every((line) => line.time && line.endpoint.startsWith('/v1beta/models/') && line.status === 200));
    assert.ok(lines.every((line) => line.frame === 'frame-1'));
  });

  it('runs from the command line, prints a line per request and serves /stats', async () => {
    const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'fake-gemini-')), 'cli.jsonl');
    const script = path.join(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), 'fake-gemini-server.mjs');
    // Find a free port first.
    const probe = await start();
    const port = probe.port;
    await probe.close();
    running.pop();
    const child = spawn(process.execPath, [script, `--port=${port}`, '--verdict=pass', `--log=${file}`], { stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '';
    child.stdout.on('data', (piece) => { out += piece; });
    try {
      let healthy = false;
      for (let i = 0; i < 50 && !healthy; i += 1) {
        try { healthy = (await fetch(`http://127.0.0.1:${port}/health`)).ok; } catch { await new Promise((resolve) => setTimeout(resolve, 100)); }
      }
      assert.ok(healthy, 'the server started');
      await post({ url: `http://127.0.0.1:${port}` }, '/v1beta/models/gemini-3.1-flash-image-preview:generateContent', renderBody('x'));
      const stats = await (await fetch(`http://127.0.0.1:${port}/stats`)).json();
      assert.equal(stats.verdict, 'pass');
      assert.equal(stats.renders, 1);
      assert.match(out, /"kind":"render"/);
      assert.match(fs.readFileSync(file, 'utf8'), /"kind":"render"/);
    } finally {
      child.kill();
    }
  });
});
