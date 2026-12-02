import test from 'node:test';
import assert from 'node:assert/strict';
import type { ReelScriptLine } from './reelTypes.ts';
import { buildMusicBriefPrompt, makeMusicBed, musicFileName, musicSeconds, parseMusicBrief, writeMusicBrief } from './reelMusic.ts';

const line = (text: string, role: ReelScriptLine['role'] = 'body'): ReelScriptLine => ({ text, role, keyWords: [] });
const LINES = [line('Tired of slow mornings?', 'hook'), line('Plan the night before.'), line('Try it tonight.', 'cta')];
const INPUT = { lines: LINES, language: 'en' as const, seconds: 24, lookName: 'Paper notes' };

test('the request holds the script, asks for an instrumental bed under a voice, and names no artists', () => {
  const prompt = buildMusicBriefPrompt(INPUT);
  for (const text of ['Tired of slow mornings?', 'Plan the night before.', 'Try it tonight.']) assert.ok(prompt.includes(text));
  assert.match(prompt, /about 24 seconds/);
  assert.match(prompt, /instrumental only, no singing/);
  assert.match(prompt, /Do not name any artist/);
  assert.match(prompt, /Paper notes/);
  assert.match(prompt, /JSON only/);
});

test('an empty script cannot be sent for a brief', () => {
  assert.throws(() => buildMusicBriefPrompt({ ...INPUT, lines: [line('  ')] }), /script first/);
});

test('the reply is read when it has text around it; a reply without a brief gives null', () => {
  assert.deepEqual(parseMusicBrief('Here you go:\n```json\n{"prompt":"  Warm   acoustic guitar,\nslow build ","mood":"warm, hopeful"}\n```'), { prompt: 'Warm acoustic guitar, slow build', mood: 'warm, hopeful' });
  assert.equal(parseMusicBrief('no json here'), null);
  assert.equal(parseMusicBrief('{"prompt":"   ","mood":"x"}'), null);
  assert.equal(parseMusicBrief('{"prompt": broken}'), null);
  assert.equal(parseMusicBrief(undefined as unknown as string), null);
});

test('the length asked for follows the reel and stays inside what the generator takes', () => {
  assert.equal(musicSeconds(24.4), 24);
  assert.equal(musicSeconds(1), 4);
  assert.equal(musicSeconds(400), 120);
  assert.equal(musicSeconds(Number.NaN), 20);
});

test('the file name is safe and shows the mood', () => {
  assert.equal(musicFileName('Warm, hopeful!'), 'reel-music-warm-hopeful.mp3');
  assert.equal(musicFileName('', 'wav'), 'reel-music.wav');
  assert.equal(musicFileName('///'), 'reel-music.mp3');
});

test('writeMusicBrief asks the model once and fails clearly on a bad reply', async () => {
  const asked: string[] = [];
  const brief = await writeMusicBrief(INPUT, { ask: async (p) => { asked.push(p); return '{"prompt":"Soft piano, steady","mood":"calm"}'; } });
  assert.deepEqual(brief, { prompt: 'Soft piano, steady', mood: 'calm' });
  assert.equal(asked.length, 1);
  await assert.rejects(writeMusicBrief(INPUT, { ask: async () => 'sorry' }), /did not return a music brief/);
});

test('makeMusicBed asks the generator for the brief and the reel length, and returns the bytes it read', async () => {
  const calls: Array<[string, number]> = [];
  const bed = await makeMusicBed({ prompt: ' Soft piano ', mood: 'calm' }, 24, {
    compose: async (prompt, opts) => { calls.push([prompt, opts.duration]); return { url: 'blob:abc' }; },
    read: async (url) => { assert.equal(url, 'blob:abc'); return { bytes: new Uint8Array([1, 2, 3]), mime: 'audio/wav' }; },
  });
  assert.deepEqual(calls, [['Soft piano', 24]]);
  assert.deepEqual({ name: bed.name, mime: bed.mime, size: bed.bytes.length }, { name: 'reel-music-calm.wav', mime: 'audio/wav', size: 3 });
});

test('makeMusicBed does not call the generator without a brief, and rejects an empty file; an unknown type becomes mp3', async () => {
  let composed = 0;
  const deps = { compose: async () => { composed += 1; return { url: 'x' }; }, read: async () => ({ bytes: new Uint8Array(0) }) };
  await assert.rejects(makeMusicBed({ prompt: '  ', mood: '' }, 20, deps), /brief first/);
  assert.equal(composed, 0);
  await assert.rejects(makeMusicBed({ prompt: 'x', mood: '' }, 20, deps), /empty file/);
  const bed = await makeMusicBed({ prompt: 'x', mood: 'm' }, 20, { compose: async () => ({ url: 'x' }), read: async () => ({ bytes: new Uint8Array([9]), mime: 'application/octet-stream' }) });
  assert.deepEqual({ name: bed.name, mime: bed.mime }, { name: 'reel-music-m.mp3', mime: 'audio/mpeg' });
});

test('a failure in the generator is passed on, so the page can show it and keep the old music', async () => {
  await assert.rejects(makeMusicBed({ prompt: 'x', mood: '' }, 20, { compose: async () => { throw new Error('No credit left'); }, read: async () => ({ bytes: new Uint8Array([1]) }) }), /No credit left/);
});
