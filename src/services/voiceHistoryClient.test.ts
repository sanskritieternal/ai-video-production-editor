import test from 'node:test';
import assert from 'node:assert/strict';
import { clipsToSave, costsCredits, mediaItemFromHistory, saveFinishedClip, speakAgainText, type FinishedClip } from './voiceHistoryClient.ts';
import type { VoiceHistoryEntry } from './voiceHistory.ts';

const done = (id: string, over: Partial<FinishedClip> = {}): FinishedClip => ({ id: `clip-${id}`, status: 'done', text: `Line ${id}`, raw: `Line ${id}`, engine: 'edge', item: { id: `item-${id}`, name: `${id}.mp3`, url: `blob:${id}`, duration: 2 }, ...over });

test('only finished, spoken clips that are not saved yet are picked; pauses, running and failed clips are not', () => {
  const saved = new Set(['item-b']);
  const clips: FinishedClip[] = [done('a'), done('b'), done('c', { silent: true }), done('d', { status: 'making' }), done('e', { status: 'error' }), { id: 'x', status: 'done', text: 'no item' }];
  assert.deepEqual(clipsToSave(clips, saved).map((s) => s.item.id), ['item-a']);
  assert.deepEqual(clipsToSave([], saved), []);
});

test('a finished clip is saved with its text, voice and the real size and type of its audio', async () => {
  let sent: { entry: VoiceHistoryEntry; bytes: Uint8Array } | null = null;
  const clip = done('a', { voice: { engine: 'elevenlabs', voice: 'v1', rate: 3 }, raw: '[calm] Line a' });
  const result = await saveFinishedClip({ save: async (payload) => { sent = payload; return { ok: true, entry: payload.entry, dropped: [] }; } }, clip, clip.item!, {
    readAudio: async (url) => { assert.equal(url, 'blob:a'); return { bytes: new Uint8Array([1, 2, 3, 4]), mime: 'audio/wav' }; }, now: () => 1234,
  });
  assert.equal(result.ok, true);
  assert.deepEqual({ id: sent!.entry.id, size: sent!.entry.size, mime: sent!.entry.mime, engine: sent!.entry.engine, voice: sent!.entry.voice, raw: sent!.entry.raw, createdAt: sent!.entry.createdAt }, { id: 'item-a', size: 4, mime: 'audio/wav', engine: 'elevenlabs', voice: 'v1', raw: '[calm] Line a', createdAt: 1234 });
  assert.deepEqual([...sent!.bytes], [1, 2, 3, 4]);
});

test('saving never throws: an unreadable clip, an empty clip or a refusing store comes back as a reason', async () => {
  const clip = done('a');
  const ok = { save: async () => ({ ok: true }) };
  const unreadable = await saveFinishedClip(ok, clip, clip.item!, { readAudio: async () => { throw new Error('blob revoked'); }, now: () => 1 });
  assert.deepEqual(unreadable, { ok: false, error: 'blob revoked' });
  const empty = await saveFinishedClip(ok, clip, clip.item!, { readAudio: async () => ({ bytes: new Uint8Array(0), mime: 'audio/mpeg' }), now: () => 1 });
  assert.equal(empty.ok, false);
  const refused = await saveFinishedClip({ save: async () => ({ ok: false, error: 'too big' }) }, clip, clip.item!, { readAudio: async () => ({ bytes: new Uint8Array([1]), mime: 'audio/mpeg' }), now: () => 1 });
  assert.deepEqual(refused, { ok: false, error: 'too big' });
  const thrown = await saveFinishedClip({ save: async () => { throw new Error('ipc down'); } }, clip, clip.item!, { readAudio: async () => ({ bytes: new Uint8Array([1]), mime: 'audio/mpeg' }), now: () => 1 });
  assert.deepEqual(thrown, { ok: false, error: 'ipc down' });
  const noMime = await saveFinishedClip({ save: async (p) => ({ ok: true, entry: p.entry }) }, clip, clip.item!, { readAudio: async () => ({ bytes: new Uint8Array([1]), mime: '' }), now: () => 1 });
  assert.equal(noMime.entry?.mime, 'audio/mpeg');
});

test('an entry becomes a media item with the id it was made with, so Media never holds it twice', () => {
  const entry: VoiceHistoryEntry = { id: 'item-a', createdAt: 1, text: 'Hello', raw: '[calm] Hello', engine: 'edge', voice: 'V', name: 'a.mp3', mime: 'audio/mpeg', size: 3, duration: 1.5, generatedBy: 'Edge voice V', wordTimings: [{ text: 'Hello', start: 0, end: 1 }], wordTimingSource: 'edge' };
  const item = mediaItemFromHistory(entry, 'data:audio/mpeg;base64,AAA');
  assert.deepEqual(item, { id: 'item-a', name: 'a.mp3', type: 'audio', url: 'data:audio/mpeg;base64,AAA', source: 'generated', generatedBy: 'Edge voice V', prompt: 'Hello', duration: 1.5, wordTimings: [{ text: 'Hello', start: 0, end: 1 }], wordTimingSource: 'edge' });
  assert.equal(speakAgainText(entry), '[calm] Hello');
  assert.equal(speakAgainText({ ...entry, raw: undefined }), 'Hello');
});

test('paid engines are flagged so "speak again" can say it uses credits', () => {
  const base = { id: 'a', createdAt: 1, text: 't', voice: '', name: 'a', mime: 'audio/mpeg', size: 1 };
  assert.equal(costsCredits({ ...base, engine: 'elevenlabs' }), true);
  assert.equal(costsCredits({ ...base, engine: 'edge' }), false);
  assert.equal(costsCredits({ ...base, engine: 'local' }), false);
});
