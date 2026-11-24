// The kept answers of the transcription and translation services: the question is hashed, the answer is checked on its way back, and a
// "session" is a new memory over a new store on the same database, which is what closing and opening the editor does.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createAnswerStore } from './voiceAnswerStore.ts';
import { cleanTranscript, createAnswerMemory, textCodec, transcriptCodec } from './voiceAnswers.ts';
import { createMemoryAnswerBackend } from './voiceLineStoreMemory.ts';
import { findLanguage, translateScript } from './voiceTranslate.ts';
import type { TimedTranscript } from './transcriptionService.ts';

const sha256 = async (text: string) => Buffer.from(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))).toString('hex');
type Bundle = ReturnType<typeof createMemoryAnswerBackend>;

const session = async (bundle: Bundle, hash: (text: string) => Promise<string | undefined> = sha256) => {
  const store = createAnswerStore({ backend: bundle.backend });
  await store.ready();
  return { store, memory: createAnswerMemory({ store, hash }) };
};

/** Lets the hash of a question finish and the answer be written (a kept reply is written without anyone waiting for it). */
const settle = async (store: { whenIdle: () => Promise<void> }) => { await new Promise((resolve) => setTimeout(resolve, 15)); await store.whenIdle(); };

const transcript = (text = 'Hello there'): TimedTranscript => ({
  transcript: text, provider: 'elevenlabs', modelId: 'scribe_v3', languageCode: 'eng',
  words: text.split(' ').map((word, index) => ({ text: word, start: index * 0.5, end: index * 0.5 + 0.4, ...(index === 0 ? { speakerId: 'speaker_0' } : {}) })),
});

test('the same question is asked once, in this session and in the next', async () => {
  const bundle = createMemoryAnswerBackend();
  const first = await session(bundle);
  let calls = 0;
  const ask = async () => { calls += 1; return transcript(); };
  const one = await first.memory.remember('transcript', ['scribe', 'audio-1'], ask, transcriptCodec);
  assert.deepEqual([one.kept, calls], [false, 1]);
  const again = await first.memory.remember('transcript', ['scribe', 'audio-1'], ask, transcriptCodec);
  assert.deepEqual([again.kept, calls], [true, 1]);
  assert.deepEqual(again.value, one.value);
  await first.store.whenIdle();
  const second = await session(bundle);
  const next = await second.memory.remember('transcript', ['scribe', 'audio-1'], ask, transcriptCodec);
  assert.deepEqual([next.kept, calls], [true, 1], 'a new session finds it');
  assert.deepEqual(next.value, one.value);
});

test('another provider, model, audio or key terms is another question', async () => {
  const { memory, store } = await session(createMemoryAnswerBackend());
  let calls = 0;
  const ask = async () => { calls += 1; return transcript(); };
  for (const parts of [['scribe', 'a'], ['gemini', 'a'], ['scribe', 'b'], ['scribe', 'a', '["Ekadashi"]'], ['scribe', 'a']]) await memory.remember('transcript', parts, ask, transcriptCodec);
  assert.equal(calls, 4, 'the fifth is the first again');
  await store.whenIdle();
  // The parts are kept apart: "ab"+"c" is not "a"+"bc".
  assert.notEqual(await memory.keyFor('t', ['ab', 'c']), await memory.keyFor('t', ['a', 'bc']));
  assert.notEqual(await memory.keyFor('t', ['x']), await memory.keyFor('u', ['x']));
});

test('fresh asks again and the new answer takes the place of the kept one', async () => {
  const bundle = createMemoryAnswerBackend();
  const { memory, store } = await session(bundle);
  let version = 0;
  const ask = async () => { version += 1; return `answer ${version}`; };
  assert.equal((await memory.remember('translation', ['p'], ask, textCodec)).value, 'answer 1');
  await store.whenIdle();
  const fresh = await memory.remember('translation', ['p'], ask, textCodec, { fresh: true });
  assert.deepEqual([fresh.value, fresh.kept], ['answer 2', false]);
  await store.whenIdle();
  const after = await memory.remember('translation', ['p'], ask, textCodec);
  assert.deepEqual([after.value, after.kept, version], ['answer 2', true, 2]);
});

test('a service that fails leaves nothing behind and its fault is the caller\'s', async () => {
  const bundle = createMemoryAnswerBackend();
  const { memory, store } = await session(bundle);
  await assert.rejects(() => memory.remember('transcript', ['a'], async () => { throw new Error('402 no credits'); }, transcriptCodec), /402/);
  await store.whenIdle();
  assert.equal(bundle.answers.size, 0);
});

test('an answer that is not worth keeping is returned but not kept', async () => {
  const bundle = createMemoryAnswerBackend();
  const { memory, store } = await session(bundle);
  const empty: TimedTranscript = { transcript: '', words: [], provider: 'gemini', modelId: 'm' };
  const heard = await memory.remember('transcript', ['silence'], async () => empty, transcriptCodec);
  assert.deepEqual(heard.value, empty);
  const blank = await memory.remember('translation', ['blank'], async () => '   ', textCodec);
  assert.equal(blank.value, '   ');
  await store.whenIdle();
  assert.equal(bundle.answers.size, 0);
});

test('a damaged kept answer is asked again, and the new answer is kept in its place', async () => {
  const bundle = createMemoryAnswerBackend();
  const first = await session(bundle);
  let calls = 0;
  const ask = async () => { calls += 1; return transcript(); };
  await first.memory.remember('transcript', ['x'], ask, transcriptCodec);
  await first.store.whenIdle();
  for (const answer of bundle.answers.values()) answer.value = '{"transcript":"x","words":[{"text":"a","start":"bad","end":1}],"provider":"p","modelId":"m"}';
  const second = await session(bundle);
  const result = await second.memory.remember('transcript', ['x'], ask, transcriptCodec);
  assert.deepEqual([result.kept, calls], [false, 2]);
  await second.store.whenIdle();
  const third = await session(bundle);
  assert.equal((await third.memory.remember('transcript', ['x'], ask, transcriptCodec)).kept, true);
});

test('no store, no way to hash, or a store that fails in every way: the service is asked as before', async () => {
  let calls = 0;
  const ask = async () => { calls += 1; return 'reply'; };
  const none = createAnswerMemory({ hash: sha256 });
  const noHash = createAnswerMemory({ store: createAnswerStore({ backend: createMemoryAnswerBackend().backend }), hash: async () => undefined });
  const hashFails = createAnswerMemory({ store: createAnswerStore({ backend: createMemoryAnswerBackend().backend }), hash: async () => { throw new Error('no subtle'); } });
  const broken = createAnswerMemory({
    hash: sha256,
    store: { get: async () => { throw new Error('read failed'); }, set: () => { throw new Error('write failed'); } },
  });
  for (const memory of [none, noHash, hashFails, broken]) {
    const result = await memory.remember('translation', ['p'], ask, textCodec);
    assert.deepEqual([result.value, result.kept], ['reply', false]);
  }
  assert.equal(calls, 4);
});

test('cleanTranscript keeps a transcript and refuses everything that is not one', () => {
  assert.deepEqual(cleanTranscript({ ...transcript(), junk: 1 }), transcript());
  for (const raw of [undefined, null, 5, 'x', [], {}, { transcript: 1 }, { ...transcript(), words: 'no' }, { ...transcript(), provider: 4 }]) assert.equal(cleanTranscript(raw), undefined);
  for (const word of [{ text: '', start: 0, end: 1 }, { text: 'a', start: NaN, end: 1 }, { text: 'a', start: 2, end: 1 }, { text: 'a', start: -1, end: 1 }, null, { text: 5, start: 0, end: 1 }]) {
    assert.equal(cleanTranscript({ ...transcript(), words: [word] }), undefined, JSON.stringify(word));
  }
  assert.equal(cleanTranscript({ transcript: '  ', words: [], provider: 'p', modelId: 'm' }), undefined, 'nothing heard');
  assert.deepEqual(cleanTranscript({ transcript: 'hi', words: [], provider: 'p', modelId: 'm' })?.words, [], 'a transcript without word times still counts');
  assert.equal(transcriptCodec.decode('not json'), undefined);
  assert.equal(transcriptCodec.encode({ ...transcript(), words: [{ text: 'a', start: 3, end: 1 }] }), undefined);
});

// --- Translation, the way the Translate box uses it ------------------------------------------------------------------

const german = findLanguage('de')!;
/** A model that answers "<text> (de)" for every line it is asked about and counts how often it is asked. */
const fakeModel = (options: { skip?: (id: number, call: number) => boolean } = {}) => {
  const prompts: string[] = [];
  const ask = async (prompt: string) => {
    prompts.push(prompt);
    const input = JSON.parse(prompt.slice(prompt.indexOf('Input:\n') + 7)) as { lines: Array<{ id: number; text: string }> };
    return JSON.stringify({ lines: input.lines.filter((line) => !options.skip?.(line.id, prompts.length)).map((line) => ({ id: line.id, text: `${line.text} (de) #${prompts.length}` })) });
  };
  return { ask, prompts };
};

test('a translation run again after a restart asks the model for nothing and gives the same words', async () => {
  const bundle = createMemoryAnswerBackend();
  const script = 'Ravi: Good morning.\nMeera: Good evening.\n\nRavi: See you soon.';
  const model = fakeModel();
  const first = await session(bundle);
  const one = await translateScript(script, { target: german, mode: 'same', ask: model.ask, answers: first.memory.promptKeeper('translation', 'Gemini · pro') });
  assert.equal(model.prompts.length, 1);
  assert.equal(one.reused, 0);
  await settle(first.store);
  const second = await session(bundle);
  const two = await translateScript(script, { target: german, mode: 'same', ask: model.ask, answers: second.memory.promptKeeper('translation', 'Gemini · pro') });
  assert.equal(model.prompts.length, 1, 'no new call');
  assert.equal(two.reused, 1);
  assert.equal(two.text, one.text, 'the same words, so the voice lines kept for them are found too');
});

test('another provider or model, another language, or new wording asks the model again', async () => {
  const bundle = createMemoryAnswerBackend();
  const script = 'Hello there.';
  const model = fakeModel();
  const { memory, store } = await session(bundle);
  const run = async (namespace: string, target = german, fresh = false) => translateScript(script, { target, mode: 'same', ask: model.ask, answers: memory.promptKeeper('translation', namespace), fresh });
  await run('Gemini · pro');
  await settle(store);
  await run('Local · llama');
  await run('Gemini · pro', findLanguage('fr')!);
  assert.equal(model.prompts.length, 3);
  await settle(store);
  const kept = await run('Gemini · pro');
  assert.deepEqual([kept.reused, model.prompts.length], [1, 3]);
  const text = kept.text;
  const fresh = await run('Gemini · pro', german, true);
  assert.equal(model.prompts.length, 4);
  assert.notEqual(fresh.text, text, 'new wording');
  await settle(store);
  assert.equal((await run('Gemini · pro')).text, fresh.text, 'and the new wording is the one kept now');
});

test('one changed line asks only for the batch it is in; the other batches are kept', async () => {
  const bundle = createMemoryAnswerBackend();
  const lines = Array.from({ length: 6 }, (_, i) => `Line number ${i + 1} here.`);
  const model = fakeModel();
  const { memory, store } = await session(bundle);
  const run = (script: string) => translateScript(script, { target: german, mode: 'same', ask: model.ask, batchLines: 3, answers: memory.promptKeeper('translation', 'ns') });
  await run(lines.join('\n'));
  assert.equal(model.prompts.length, 2);
  await settle(store);
  const edited = [...lines]; edited[4] = 'A different fifth line.';
  const result = await run(edited.join('\n'));
  assert.equal(model.prompts.length, 3, 'only the second batch');
  assert.equal(result.reused, 1);
});

test('a reply that left lines out is not kept, and a kept reply that no longer answers every line is not believed', async () => {
  const bundle = createMemoryAnswerBackend();
  const { memory, store } = await session(bundle);
  const script = 'One line.\nTwo lines.\nThree lines.';
  const stingy = fakeModel({ skip: (id, call) => id === 2 && call === 1 });
  await translateScript(script, { target: german, mode: 'same', ask: stingy.ask, answers: memory.promptKeeper('translation', 'ns') });
  await settle(store);
  // Only the answer to the second, shorter question (the left-out line) was complete, so it is the only one kept.
  assert.equal(bundle.answers.size, 1);
  const kept = [...bundle.answers.values()][0];
  kept.value = '{"lines":[{"id":1,"text":"damaged"}]}';
  const second = await session(bundle);
  const model = fakeModel();
  const result = await translateScript('Two lines.', { target: german, mode: 'same', ask: model.ask, answers: second.memory.promptKeeper('translation', 'ns') });
  assert.equal(result.reused, 0);
  assert.equal(result.translatedCount, 1);
});

test('without kept answers translateScript is exactly as before', async () => {
  const model = fakeModel();
  const result = await translateScript('Hello there.', { target: german, mode: 'same', ask: model.ask });
  assert.equal(result.reused, undefined);
  assert.equal(result.translatedCount, 1);
  const broken = await translateScript('Hello there.', {
    target: german, mode: 'same', ask: model.ask,
    answers: { get: async () => { throw new Error('read failed'); }, set: () => { throw new Error('write failed'); } },
  });
  assert.equal(broken.translatedCount, 1);
  assert.equal(broken.reused, 0);
});

test('a keeper that throws at once, before it answers, is a keeper that kept nothing', async () => {
  const model = fakeModel();
  const result = await translateScript('Hello there.', {
    target: german, mode: 'same', ask: model.ask,
    answers: { get: (() => { throw new Error('read failed at once'); }) as never, set: (() => { throw new Error('write failed at once'); }) as never },
  });
  assert.equal(result.translatedCount, 1);
  assert.equal(result.reused, 0);
});
