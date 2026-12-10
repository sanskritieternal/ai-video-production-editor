import test from 'node:test';
import assert from 'node:assert/strict';
import { letterLikeness, readStretch, trimLoops, withModelFallback } from './whisperRepeats.ts';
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

// ---- APP-543: the model falls into a loop on real speech ---------------------------------------------------------------------------

test('a word said four or more times in a row is a loop and is kept once; two or three times is speech', () => {
  assert.deepEqual(trimLoops('मनो विज्ञान के विजदा पर पर पर पर पर पर पर'), { text: 'मनो विज्ञान के विजदा पर', looped: true });
  assert.deepEqual(trimLoops('very very good'), { text: 'very very good', looped: false });
  assert.deepEqual(trimLoops('no no no way'), { text: 'no no no way', looped: false });
  assert.deepEqual(trimLoops('मद्य यूक के अंत में पर्' + 'प'.repeat(40)), { text: 'मद्य यूक के अंत में पर्प', looped: true });
});

test('a loop that swallowed nearly everything leaves nothing, not one word', () => {
  assert.deepEqual(trimLoops(Array(40).fill('अगर').join(' ')), { text: '', looped: true });
  assert.deepEqual(trimLoops(''), { text: '', looped: false });
});

test('a reading that loops at its end keeps its good start, and one that is all loop gives nothing', async () => {
  const said = [{ start: 1, end: 4, text: 'x' }, { start: 5.5, end: 9, text: 'y' }];
  const tail = async (chunk: WhisperChunk) => ({ text: chunk.runs.length > 1 ? `the first sentence ${Array(12).fill('पर').join(' ')}` : '', lang: 'en' });
  assert.equal(assembleTranscript(await readStretch(chunkOf(said), tail)).transcript, 'the first sentence पर');
  const allLoop = async () => ({ text: Array(30).fill('अगर').join(' '), lang: 'hi' });
  assert.deepEqual(await readStretch(chunkOf(said), allLoop), []);
});

test('noise that is not a loop (a stock phrase, silence) is left out without a second reading', async () => {
  const said = [{ start: 1, end: 5, text: 'a' }, { start: 6.5, end: 10.5, text: 'b' }];
  const reads: WhisperChunk[] = [];
  const read = async (chunk: WhisperChunk) => { reads.push(chunk); return { text: '...', lang: 'en' }; };
  assert.deepEqual(await readStretch(chunkOf(said), read), []);
  assert.equal(reads.length, 1);
});

test('APP-543: a stretch that looped with the chosen model is read with the other, and the other is used when it did not loop', async () => {
  const chunk = chunkOf([{ start: 1, end: 5, text: 'x' }]);
  const asked: string[] = [];
  const read = async (_c: WhisperChunk, model: string) => { asked.push(model); return model === 'small' ? { text: Array(30).fill('अगर').join(' '), lang: 'hi' } : { text: 'स्कीइंग मार्ग को एक हाईकिंग मार्ग जैसा सोचें', lang: 'hi' }; };
  const found = await readStretch(chunk, withModelFallback(read, 'small', ['turbo']));
  assert.equal(found.map((r) => r.text).join(' '), 'स्कीइंग मार्ग को एक हाईकिंग मार्ग जैसा सोचें');
  assert.deepEqual(asked, ['small', 'turbo']);
});

test('the other model is not asked when the first read well, nor when there is no other installed; a second loop keeps the first answer', async () => {
  const chunk = chunkOf([{ start: 1, end: 5, text: 'x' }]);
  const asked: string[] = [];
  const good = async (_c: WhisperChunk, model: string) => { asked.push(model); return { text: 'a good reading of the sentence', lang: 'en' }; };
  await withModelFallback(good, 'small', ['turbo'])(chunk);
  assert.deepEqual(asked, ['small']);
  const loop = async (_c: WhisperChunk, model: string) => { asked.push(model); return { text: `start of it ${Array(20).fill('पर').join(' ')}`, lang: 'hi' }; };
  asked.length = 0;
  const kept = await withModelFallback(loop, 'small', [])(chunk);
  assert.deepEqual(asked, ['small']);
  assert.match(kept.text, /^start of it/);
  asked.length = 0;
  const both = await withModelFallback(loop, 'small', ['turbo'])(chunk);
  assert.deepEqual(asked, ['small', 'turbo'], 'both looped');
  assert.match(both.text, /^start of it/, 'the first answer is kept');
});

// ---- APP-553: a repeated sentence in a language Whisper reads poorly --------------------------------------------------------------------

const words = (text: string) => text.split(/\s+/).filter(Boolean);

test('letter likeness: the same sentence read twice with half its words different is alike, different sentences are not', () => {
  // Real Hindi readings of one sentence by two speakers (Whisper small): few words alike, most letters alike.
  const a = words('अदिकान्श छोटे द्वीप स्वतन्त्र राष्टर हैं या फ्रान्च थे समबन्दित हैं');
  const b = words('अधिकांश छोटे दीप स्वतंत्र राष्ट्र हैं या फ्रांस से संबंधित हैं');
  const other = words('मनोविग्यान सहित विग्यान के सबी मामलों पर अरस्टूस्त के विचारो को');
  assert.ok(letterLikeness(a, b) >= 0.55, `the same sentence, ${letterLikeness(a, b)}`);
  assert.ok(letterLikeness(a, other) < 0.3, `different sentences, ${letterLikeness(a, other)}`);
  assert.equal(letterLikeness(a, a), 1);
  assert.equal(letterLikeness([], []), 0);
});

/**
 * A reader like Whisper on a language it reads poorly: each phrase alone is read with its own mistakes, and the whole stretch, which has the same
 * sentence twice, is written once (the lost repeat), with yet other mistakes, so that no word of the phrase alone is found as it is in the whole.
 */
const poorReader = (once: string, secondSpeaker: string, whole: string) => async (chunk: WhisperChunk) => {
  const long = chunk.runs.length > 1;
  if (long) return { text: whole, lang: 'hi' };
  return { text: chunk.runs[0].start < 5 ? once : secondSpeaker, lang: 'hi' };
};

test('APP-553: a sentence said twice and written once is found again when the readings of it differ in more than a fifth of their words', async () => {
  const said = [{ start: 0.5, end: 6, text: 'x' }, { start: 7, end: 12.5, text: 'x' }];
  const one = 'अदिकान्श छोटे द्वीप स्वतन्त्र राष्टर हैं या फ्रान्च थे समबन्दित हैं';
  const two = 'अधिकांश छोटे दीप स्वतंत्र राष्ट्र हैं या फ्रांस से संबंधित हैं';
  const wholeOnce = 'अदिकान्श छोटे द्वीप स्वतन्त्र राष्ट्र हैं या फ्रान्स थे सम्बन्धित हैं';
  const chunk = chunkOf(said);
  const found = await readStretch(chunk, poorReader(one, two, wholeOnce));
  assert.equal(found.length, 2, 'the two phrases are read on their own');
  assert.deepEqual(found.map((reading) => reading.text), [one, two]);
});

test('APP-553: two different sentences of the same length are not taken for a repeat, and a whole reading that has both is left as it is', async () => {
  const said = [{ start: 0.5, end: 6, text: 'x' }, { start: 7, end: 12.5, text: 'x' }];
  const chunk = chunkOf(said);
  const sentenceA = 'अदिकान्श छोटे द्वीप स्वतन्त्र राष्टर हैं या फ्रान्च थे समबन्दित हैं';
  const sentenceB = 'मनोविग्यान सहित विग्यान के सबी मामलों पर अरस्टूस्त के विचारो को';
  const reads: WhisperChunk[] = [];
  const read = async (c: WhisperChunk) => { reads.push(c); return c.runs.length > 1 ? { text: `${sentenceA} ${sentenceB}`, lang: 'hi' } : { text: c.runs[0].start < 5 ? sentenceA : sentenceB, lang: 'hi' }; };
  const found = await readStretch(chunk, read);
  assert.equal(found.length, 1, 'one reading, nothing cut');
  assert.equal(reads.length, 3, 'the whole and the two phrases once each, as before (the phrases differ, so nothing more is read)');
  // The same sentence twice, both written: nothing is lost.
  const both = async (c: WhisperChunk) => (c.runs.length > 1 ? { text: `${sentenceA} ${sentenceA}`, lang: 'hi' } : { text: sentenceA, lang: 'hi' });
  assert.equal((await readStretch(chunk, both)).length, 1);
});
