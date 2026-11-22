// Speaking with the lines of earlier sessions kept (voiceLineStore.ts): a "session" here is a new speaker with an empty
// memory and a new store over the same database, which is what closing and opening the editor does.
import test from 'node:test';
import assert from 'node:assert/strict';
import type { MediaItem } from '../types.ts';
import type { VoiceSettings } from './voiceStudio.ts';
import { ClipCache } from './voiceLineCache.ts';
import { createSpeaker, type SpeakStats } from './voiceSpeak.ts';
import { createLineStore } from './voiceLineStore.ts';
import { createMemoryLineBackend } from './voiceLineStoreMemory.ts';

const RATE = 24000;
const SETTINGS: VoiceSettings = { engine: 'elevenlabs', voice: 'voice-abc', rate: 0, pitch: 0, volume: 0 };
const tone = (seconds: number) => Float32Array.from({ length: Math.round(seconds * RATE) }, (_, i) => 0.5 * Math.sin((2 * Math.PI * 220 * i) / RATE));
const dataUrl = (bytes: Uint8Array, mime: string) => `data:${mime};base64,${Buffer.from(bytes).toString('base64')}`;
const toBytes = (url: string) => {
  const match = /^data:([^;,]+);base64,(.*)$/.exec(url);
  return match ? { bytes: new Uint8Array(Buffer.from(match[2], 'base64')), mime: match[1] } : undefined;
};

type Bundle = ReturnType<typeof createMemoryLineBackend>;

const session = async (bundle: Bundle, options: { maxChars?: number; timings?: boolean; broken?: boolean } = {}) => {
  const calls: string[] = [];
  let counter = 0;
  const store = createLineStore({ backend: bundle.backend, toBytes, toUrl: dataUrl, newId: () => `back-${(counter += 1)}` });
  await store.ready();
  const speaker = createSpeaker({
    synth: async (text) => {
      calls.push(text);
      counter += 1;
      const words = text.split(/\s+/).filter(Boolean);
      return {
        id: `tts-${counter}`, name: `Voice_${counter}.mp3`, type: 'audio', source: 'generated', generatedBy: 'ElevenLabs voice',
        prompt: text, duration: words.length, url: dataUrl(new Uint8Array(Buffer.from(text)), 'audio/mpeg'),
        ...(options.timings ? { wordTimings: words.map((word, index) => ({ text: word, start: index, end: index + 1 })), wordTimingSource: 'edge' as const } : {}),
      } satisfies MediaItem;
    },
    decode: async (item) => ({ samples: tone(item.duration || 1), rate: RATE }),
    toUrl: (bytes, mime) => `blob:${mime}:${bytes.length}`,
    cache: new ClipCache<MediaItem>(),
    store: options.broken ? {
      has: () => true,
      restore: async () => { throw new Error('restore failed'); },
      save: () => { throw new Error('save failed'); },
    } : store,
    maxCharsFor: () => options.maxChars ?? 0,
  });
  return { speaker, store, calls };
};

test('after a restart the lines already said are not asked of the voice again', async () => {
  const bundle = createMemoryLineBackend();
  const first = await session(bundle);
  for (const line of ['One.', 'Two.', 'Three.']) await first.speaker.speak(line, SETTINGS);
  assert.equal(first.calls.length, 3);
  await first.store.whenIdle();
  assert.equal(bundle.lines.size, 3);

  const second = await session(bundle);
  assert.equal(second.speaker.pendingCalls('One.', SETTINGS), 0);
  assert.equal(second.speaker.pendingCalls('Four.', SETTINGS), 1);
  const seen: SpeakStats[] = [];
  const again = await second.speaker.speak('Two.', SETTINGS, { onStats: (stats) => seen.push(stats) });
  assert.equal(second.calls.length, 0);
  assert.deepEqual(seen, [{ calls: 0, reused: 1 }]);
  assert.equal(again.prompt, 'Two.');
  assert.ok(again.url.startsWith('data:audio/mpeg'));
  await second.speaker.speak('Two!', SETTINGS);
  await second.speaker.speak('Three.', SETTINGS);
  assert.deepEqual(second.calls, ['Two!'], 'only the line that changed was asked of the voice');
});

test('a line that came back is in the memory of the session, so it is read from the database once', async () => {
  const bundle = createMemoryLineBackend();
  const first = await session(bundle);
  await first.speaker.speak('Once only.', SETTINGS);
  await first.store.whenIdle();
  const second = await session(bundle);
  bundle.log.length = 0;
  await second.speaker.speak('Once only.', SETTINGS);
  await second.speaker.speak('Once only.', SETTINGS);
  await second.speaker.speak('Once only.', SETTINGS);
  assert.equal(bundle.log.filter((entry) => entry.startsWith('read ')).length, 1);
  assert.equal(second.calls.length, 0);
});

test('the same words with another voice, speed or take are another line, and a new take is kept too', async () => {
  const bundle = createMemoryLineBackend();
  const first = await session(bundle);
  await first.speaker.speak('Hello there.', SETTINGS);
  await first.store.whenIdle();
  const second = await session(bundle);
  await second.speaker.speak('Hello there.', { ...SETTINGS, voice: 'voice-xyz' });
  await second.speaker.speak('Hello there.', { ...SETTINGS, rate: 10 });
  await second.speaker.speak('Hello there.', SETTINGS, { take: 1 });
  assert.equal(second.calls.length, 3);
  await second.store.whenIdle();
  const third = await session(bundle);
  await third.speaker.speak('Hello there.', SETTINGS, { take: 1 });
  await third.speaker.speak('Hello there.', { ...SETTINGS, voice: 'voice-xyz' });
  assert.equal(third.calls.length, 0);
});

test('with the memory switched off nothing is read from the database and nothing is kept', async () => {
  const bundle = createMemoryLineBackend();
  const first = await session(bundle);
  await first.speaker.speak('Keep me.', SETTINGS);
  await first.store.whenIdle();
  const second = await session(bundle);
  bundle.log.length = 0;
  await second.speaker.speak('Keep me.', SETTINGS, { useCache: false });
  await second.speaker.speak('Not me.', SETTINGS, { useCache: false });
  await second.store.whenIdle();
  assert.equal(second.calls.length, 2);
  assert.deepEqual(bundle.log.filter((entry) => entry.startsWith('read ') || entry.startsWith('write ')), []);
  assert.equal(second.speaker.pendingCalls('Keep me.', SETTINGS, { useCache: false }), 1);
});

test('a long line is kept piece by piece, and comes back as the same clip with its word times', async () => {
  const bundle = createMemoryLineBackend();
  const text = 'First sentence is here. Second sentence follows it. Third sentence ends it.';
  const first = await session(bundle, { maxChars: 28, timings: true });
  const made = await first.speaker.speak(text, SETTINGS);
  assert.ok(first.calls.length >= 2, `${first.calls.length} calls`);
  await first.store.whenIdle();
  const second = await session(bundle, { maxChars: 28, timings: true });
  assert.equal(second.speaker.pendingCalls(text, SETTINGS), 0);
  const back = await second.speaker.speak(text, SETTINGS);
  assert.equal(second.calls.length, 0);
  assert.equal(back.duration, made.duration);
  assert.deepEqual(back.wordTimings, made.wordTimings);
  assert.equal(back.prompt, made.prompt);
});

test('a line with a pause and a mood is found again in the next session', async () => {
  const bundle = createMemoryLineBackend();
  const line = '[mood: sad] Hello there. [pause 1s] Goodbye now.';
  const first = await session(bundle);
  await first.speaker.speak(line, SETTINGS);
  await first.store.whenIdle();
  const second = await session(bundle);
  assert.equal(second.speaker.pendingCalls(line, SETTINGS), 0);
  await second.speaker.speak(line, SETTINGS);
  assert.equal(second.calls.length, 0);
  assert.equal(second.speaker.pendingCalls('[mood: happy] Hello there. [pause 1s] Goodbye now.', SETTINGS), 2, 'another mood is another recording');
});

test('a kept line that is damaged is asked of the voice again and the new answer is kept in its place', async () => {
  const bundle = createMemoryLineBackend();
  const first = await session(bundle);
  await first.speaker.speak('Fragile line.', SETTINGS);
  await first.store.whenIdle();
  // The index still says all is well; only reading the line shows that it is not sound.
  for (const line of bundle.lines.values()) line.mime = 'text/plain';
  const second = await session(bundle);
  assert.equal(second.speaker.pendingCalls('Fragile line.', SETTINGS), 0, 'it is believed until it is read');
  const item = await second.speaker.speak('Fragile line.', SETTINGS);
  assert.deepEqual(second.calls, ['Fragile line.']);
  assert.equal(item.prompt, 'Fragile line.');
  await second.store.whenIdle();
  const third = await session(bundle);
  await third.speaker.speak('Fragile line.', SETTINGS);
  assert.equal(third.calls.length, 0);
});

test('a store that fails in every way never stops a line from being spoken', async () => {
  const bundle = createMemoryLineBackend();
  const { speaker, calls } = await session(bundle, { broken: true });
  const item = await speaker.speak('Spoken anyway.', SETTINGS);
  assert.equal(item.prompt, 'Spoken anyway.');
  assert.deepEqual(calls, ['Spoken anyway.']);
  const again = await speaker.speak('Spoken anyway.', SETTINGS);
  assert.equal(again.prompt, 'Spoken anyway.');
  assert.equal(calls.length, 1, 'the memory of the session still works');
});

test('a database that cannot be opened leaves the speaker as it was', async () => {
  const bundle = createMemoryLineBackend();
  bundle.fail.list = true;
  const { speaker, calls, store } = await session(bundle);
  await speaker.speak('No database.', SETTINGS);
  await speaker.speak('No database.', SETTINGS);
  await store.whenIdle();
  assert.equal(calls.length, 1);
  assert.equal(bundle.lines.size, 0);
  assert.equal(speaker.pendingCalls('No database.', SETTINGS), 0, 'the memory of the session knows it');
  assert.equal(speaker.pendingCalls('Other.', SETTINGS), 1);
});

test('two identical lines asked for at the start of a session share one read and no call', async () => {
  const bundle = createMemoryLineBackend();
  const first = await session(bundle);
  await first.speaker.speak('Shared line.', SETTINGS);
  await first.store.whenIdle();
  const second = await session(bundle);
  bundle.log.length = 0;
  const [a, b] = await Promise.all([second.speaker.speak('Shared line.', SETTINGS), second.speaker.speak('Shared line.', SETTINGS)]);
  assert.equal(second.calls.length, 0);
  assert.notEqual(a.id, b.id);
  assert.equal(bundle.log.filter((entry) => entry.startsWith('read ')).length, 1);
});

test('turning the keeping off stops the reuse of what was kept', async () => {
  const bundle = createMemoryLineBackend();
  const first = await session(bundle);
  await first.speaker.speak('Gone soon.', SETTINGS);
  await first.store.whenIdle();
  const second = await session(bundle);
  second.store.setEnabled(false);
  assert.equal(second.speaker.pendingCalls('Gone soon.', SETTINGS), 1);
  await second.speaker.speak('Gone soon.', SETTINGS);
  assert.equal(second.calls.length, 1);
  await second.store.whenIdle();
  assert.equal(bundle.lines.size, 0, 'what was kept was forgotten, and the new line was not kept');
});
