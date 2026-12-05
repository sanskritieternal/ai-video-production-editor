import test from 'node:test';
import assert from 'node:assert/strict';
import { readStretch } from './whisperRepeats.ts';
import { assembleTranscript, type WhisperChunk } from './whisperChunks.ts';

type Said = { start: number; end: number; text: string };

/** A reader that behaves as Whisper was seen to: a sentence that comes twice in a row in what it is given is written once. */
const whisper = (said: Said[]) => {
  const reads: WhisperChunk[] = [];
  const read = async (chunk: WhisperChunk) => {
    reads.push(chunk);
    const inside = said.filter((sentence) => sentence.start >= chunk.start - 0.01 && sentence.end <= chunk.end + 0.01);
    return { text: inside.filter((sentence, i) => i === 0 || sentence.text !== inside[i - 1].text).map((sentence) => sentence.text).join(' '), lang: 'en' };
  };
  return { read, reads };
};
const chunkOf = (said: Said[]): WhisperChunk => ({ start: said[0].start - 0.25, end: said[said.length - 1].end + 0.25, runs: said.map(({ start, end }) => ({ start, end })) });

test('a sentence said twice but written once is found again, and the words after it keep their place', async () => {
  const said = [{ start: 0.5, end: 1.8, text: 'I told you the truth.' }, { start: 2.5, end: 3.8, text: 'I told you the truth.' }, { start: 4.5, end: 9, text: 'You never listened to a single word of it.' }];
  const { read } = whisper(said);
  const chunk = chunkOf(said);
  const lost = assembleTranscript([{ chunk, ...(await read(chunk)) }]);
  const found = assembleTranscript(await readStretch(chunk, read));
  assert.equal(found.transcript, 'I told you the truth. I told you the truth. You never listened to a single word of it.');
  const you = found.words.filter((word) => word.text === 'You')[0];
  assert.ok(Math.abs(you.start - 4.5) < 0.3, `"You" starts at ${you.start}`);
  assert.equal(found.words.length - lost.words.length, 5, 'without the check the five words are missing');
});

test('a sentence said three times is all found', async () => {
  const said = [0, 1, 2].map((n) => ({ start: 0.5 + n * 2, end: 1.8 + n * 2, text: 'We meet at the old bridge.' }));
  const found = assembleTranscript(await readStretch(chunkOf(said), whisper(said).read));
  assert.equal(found.transcript, Array(3).fill('We meet at the old bridge.').join(' '));
});

test('different sentences of the same length cost two short readings at most for each of two pairs, and nothing changes', async () => {
  const said = ['The harbour was quiet.', 'The boats came back late.', 'Nobody saw them arrive.', 'The market opened early.', 'It rained all afternoon.']
    .map((text, n) => ({ start: 0.5 + n * 2, end: 1.8 + n * 2, text }));
  const { read, reads } = whisper(said);
  const readings = await readStretch(chunkOf(said), read);
  assert.equal(readings.length, 1);
  assert.ok(reads.length <= 5, `${reads.length} readings`);
});

test('phrases of unlike length, short ones and short pauses are not checked, and noise gives nothing', async () => {
  for (const said of [
    [{ start: 0.5, end: 1.8, text: 'I told you the truth.' }, { start: 2.5, end: 7, text: 'You never listened to me.' }],
    [{ start: 0.5, end: 1, text: 'Yes.' }, { start: 2, end: 2.5, text: 'Yes.' }],
    [{ start: 0.5, end: 1.8, text: 'I told you the truth.' }, { start: 2, end: 3.3, text: 'I told you the truth.' }],
  ]) {
    const { read, reads } = whisper(said);
    await readStretch(chunkOf(said), read);
    assert.equal(reads.length, 1);
  }
  assert.deepEqual(await readStretch({ start: 0, end: 2, runs: [{ start: 0.2, end: 1.8 }] }, async () => ({ text: '...' })), []);
});
