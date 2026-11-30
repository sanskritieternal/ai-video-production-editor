import test from 'node:test';
import assert from 'node:assert/strict';
import { addEntry, dayLabel, describeEntry, enginesIn, entryFromClip, groupByDay, historyExtension, isSafeHistoryId, removeEntry, sanitiseIndex, searchEntries, totalBytes, type VoiceHistoryEntry } from './voiceHistory.ts';

const NOW = new Date(2026, 10, 30, 15, 0).getTime();
const entry = (id: string, over: Partial<VoiceHistoryEntry> = {}): VoiceHistoryEntry => ({ id, createdAt: NOW, text: `line ${id}`, engine: 'edge', voice: 'en-US-AriaNeural', name: `${id}.mp3`, mime: 'audio/mpeg', size: 1000, ...over });

test('an entry is made from a finished clip with only what is needed to play or make it again', () => {
  const made = entryFromClip(
    { text: 'Hello there.', raw: '[calm] Hello there.', voice: { engine: 'elevenlabs', voice: 'abc123', rate: 5, model: 'eleven_v3' }, speaker: 'Anna' },
    { id: 'item-1', name: 'Anna_Hello.mp3', duration: 1.8, wordTimings: [{ text: 'Hello', start: 0, end: 0.4 }], wordTimingSource: 'edge', generatedBy: 'ElevenLabs' },
    { size: 4096, mime: 'audio/mpeg' }, NOW,
  );
  assert.deepEqual(made, {
    id: 'item-1', createdAt: NOW, text: 'Hello there.', raw: '[calm] Hello there.', engine: 'elevenlabs', voice: 'abc123', speaker: 'Anna', rate: 5, model: 'eleven_v3',
    name: 'Anna_Hello.mp3', mime: 'audio/mpeg', size: 4096, duration: 1.8, wordTimings: [{ text: 'Hello', start: 0, end: 0.4 }], wordTimingSource: 'edge', generatedBy: 'ElevenLabs',
  });
  const plain = entryFromClip({ text: 'Hi', raw: 'Hi', engine: 'edge' }, { id: 'i2', name: 'x.mp3' }, { size: 1, mime: 'audio/wav' }, NOW);
  assert.equal('raw' in plain, false);
  assert.equal(plain.engine, 'edge');
});

test('newest first; saving the same id again replaces it; the oldest go when the count or the size is over, never the new one', () => {
  let index: VoiceHistoryEntry[] = [];
  for (const id of ['a', 'b', 'c']) index = addEntry(index, entry(id), { maxEntries: 10, maxBytes: 10_000 }).index;
  assert.deepEqual(index.map((e) => e.id), ['c', 'b', 'a']);
  const again = addEntry(index, entry('a', { text: 'changed' }), { maxEntries: 10, maxBytes: 10_000 });
  assert.deepEqual(again.index.map((e) => e.id), ['a', 'c', 'b']);
  assert.equal(again.index[0].text, 'changed');
  const cut = addEntry(index, entry('d'), { maxEntries: 3, maxBytes: 10_000 });
  assert.deepEqual(cut.index.map((e) => e.id), ['d', 'c', 'b']);
  assert.deepEqual(cut.dropped, ['a']);
  const big = addEntry(index, entry('big', { size: 5000 }), { maxEntries: 10, maxBytes: 5500 });
  assert.deepEqual(big.index.map((e) => e.id), ['big']);
  assert.deepEqual(big.dropped, ['a', 'b', 'c']);
  const huge = addEntry([], entry('huge', { size: 99_999 }), { maxEntries: 10, maxBytes: 5500 });
  assert.deepEqual(huge.index.map((e) => e.id), ['huge'], 'a single clip over the size limit is still kept');
  assert.equal(totalBytes(index), 3000);
  assert.deepEqual(removeEntry(index, 'b').map((e) => e.id), ['c', 'a']);
});

test('search needs every word, in any case, in the text, voice, speaker or name; engine narrows it', () => {
  const index = [entry('1', { text: 'Welcome to the show', speaker: 'Anna' }), entry('2', { text: 'Goodbye for now', engine: 'elevenlabs', voice: 'Rachel' }), entry('3', { text: 'Welcome back', engine: 'elevenlabs' })];
  assert.deepEqual(searchEntries(index, { query: 'WELCOME' }).map((e) => e.id), ['1', '3']);
  assert.deepEqual(searchEntries(index, { query: 'welcome show' }).map((e) => e.id), ['1']);
  assert.deepEqual(searchEntries(index, { query: 'anna' }).map((e) => e.id), ['1']);
  assert.deepEqual(searchEntries(index, { query: 'rachel' }).map((e) => e.id), ['2']);
  assert.deepEqual(searchEntries(index, { engine: 'elevenlabs' }).map((e) => e.id), ['2', '3']);
  assert.deepEqual(searchEntries(index, { query: 'welcome', engine: 'elevenlabs' }).map((e) => e.id), ['3']);
  assert.equal(searchEntries(index, {}).length, 3);
  assert.deepEqual(enginesIn(index), ['edge', 'elevenlabs']);
});

test('days read Today, Yesterday, then the date; groups keep newest first', () => {
  const day = 86_400_000;
  assert.equal(dayLabel(NOW - 3_600_000, NOW), 'Today');
  assert.equal(dayLabel(NOW - day, NOW), 'Yesterday');
  assert.match(dayLabel(NOW - 5 * day, NOW, 'en-GB'), /25 November/);
  assert.match(dayLabel(new Date(2025, 2, 4).getTime(), NOW, 'en-GB'), /4 March 2025/);
  const groups = groupByDay([entry('old', { createdAt: NOW - 5 * day }), entry('y', { createdAt: NOW - day }), entry('t1', { createdAt: NOW - 1000 }), entry('t2', { createdAt: NOW })], NOW, 'en-GB');
  assert.deepEqual(groups.map((g) => [g.label.slice(0, 9), g.entries.map((e) => e.id)]), [['Today', ['t2', 't1']], ['Yesterday', ['y']], ['25 Novemb', ['old']]]);
});

test('a saved index is read back safely: bad rows, unsafe ids and repeats are dropped', () => {
  const good = entry('ok-1.a', { wordTimings: [{ text: 'a', start: 0, end: 1 }], wordTimingSource: 'edge', duration: 2 });
  const read = sanitiseIndex({ entries: [good, { ...good }, { ...good, id: '../../evil' }, { ...good, id: 'C:\\x' }, { ...good, id: '..' }, { ...good, id: 'nope', text: '' }, { ...good, id: 'nosize', size: 'big' }, null, 'text', { ...good, id: 'timings', wordTimings: [{ text: 'a', start: 0, end: 1 }, { text: 5 }, { text: 'b', start: 'x' }] }] });
  assert.deepEqual(read.map((e) => e.id), ['ok-1.a', 'timings']);
  assert.equal(read[1].wordTimings?.length, 1);
  assert.deepEqual(sanitiseIndex(null), []);
  assert.deepEqual(sanitiseIndex('nonsense'), []);
  assert.equal(sanitiseIndex([good]).length, 1, 'a bare array is read too');
});

test('ids are safe file names; extensions follow the type', () => {
  for (const id of ['a', 'edge-tts-1700000000000-ab12c', 'x.y_z-1']) assert.equal(isSafeHistoryId(id), true, id);
  for (const id of ['', '..', '.', 'a/b', 'a\\b', 'a b', 'c:x', 'x'.repeat(121), 5, null]) assert.equal(isSafeHistoryId(id), false, String(id));
  assert.equal(historyExtension('audio/wav'), 'wav');
  assert.equal(historyExtension('audio/MPEG'), 'mp3');
  assert.equal(historyExtension('weird/thing'), 'mp3');
});

test('the line for the list shows engine, voice, length and size', () => {
  assert.equal(describeEntry(entry('a', { duration: 4.25, size: 63_000 })), 'edge · en-US-AriaNeural · 4.3 s · 62 KB');
  assert.equal(describeEntry(entry('b', { size: 3 * 1024 * 1024, voice: '' })), 'edge · 3.0 MB');
});
