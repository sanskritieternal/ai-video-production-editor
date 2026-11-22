import test from 'node:test';
import assert from 'node:assert/strict';
import { ClipCache, partKey, takesVary } from './voiceLineCache.ts';

const item = (url: string) => ({ url });
const base = { engine: 'edge', voice: 'en-US-AriaNeural', rate: 0, pitch: 0, volume: 0, text: 'Hello' };

test('the same text, voice and settings make the same key; any difference makes another', () => {
  assert.equal(partKey(base), partKey({ ...base }));
  assert.notEqual(partKey(base), partKey({ ...base, text: 'Hello.' }));
  assert.notEqual(partKey(base), partKey({ ...base, voice: 'en-US-GuyNeural' }));
  assert.notEqual(partKey(base), partKey({ ...base, engine: 'azure' }));
  assert.notEqual(partKey(base), partKey({ ...base, rate: 10 }));
  assert.notEqual(partKey(base), partKey({ ...base, pitch: 5 }));
  assert.notEqual(partKey(base), partKey({ ...base, volume: -5 }));
  assert.notEqual(partKey(base), partKey({ ...base, take: 1 }));
  assert.notEqual(partKey(base), partKey({ ...base, server: 'http://127.0.0.1:8000' }));
  assert.equal(partKey(base), partKey({ ...base, take: 0, server: '' }));
});

test('a text that contains the separator cannot be mistaken for another voice', () => {
  assert.notEqual(partKey({ ...base, voice: 'a', text: 'b' }), partKey({ ...base, voice: 'a","b', text: '' }));
});

test('what was stored comes back, and a missing key does not', () => {
  const cache = new ClipCache<{ url: string }>(100);
  cache.set('a', item('1234'));
  assert.equal(cache.get('a')?.url, '1234');
  assert.equal(cache.has('a'), true);
  assert.equal(cache.get('b'), undefined);
  assert.equal(cache.size, 1);
});

test('when the memory is full the oldest entries go first, and reading makes an entry new again', () => {
  const cache = new ClipCache<{ url: string }>(10);
  cache.set('a', item('1234'));
  cache.set('b', item('1234'));
  cache.get('a');
  cache.set('c', item('1234'));
  assert.equal(cache.has('b'), false);
  assert.equal(cache.has('a'), true);
  assert.equal(cache.has('c'), true);
});

test('an entry too big for the whole memory is not stored, and storing again replaces', () => {
  const cache = new ClipCache<{ url: string }>(10);
  cache.set('big', item('x'.repeat(11)));
  assert.equal(cache.has('big'), false);
  cache.set('a', item('1234'));
  cache.set('a', item('12'));
  cache.set('b', item('12345678'));
  assert.equal(cache.has('a') && cache.has('b'), true, 'the replaced entry counts for 2, so 2 + 8 fit');
  cache.set('c', item('1'));
  assert.equal(cache.has('a'), false);
});

test('clearing forgets everything', () => {
  const cache = new ClipCache<{ url: string }>(100);
  cache.set('a', item('1'));
  cache.clear();
  assert.equal(cache.size, 0);
  assert.equal(cache.has('a'), false);
});

test('a new take can differ only for engines whose answer varies', () => {
  assert.equal(takesVary('edge'), false);
  assert.equal(takesVary('azure'), false);
  assert.equal(takesVary('windows'), false);
  for (const engine of ['gemini', 'elevenlabs', 'minimax', 'custom']) assert.equal(takesVary(engine), true);
});

test('an ElevenLabs change of speed, stability or style is another recording', () => {
  const base = { engine: 'elevenlabs', voice: 'abc', rate: 0, pitch: 0, volume: 0, text: 'Hello there.' };
  assert.equal(partKey(base), partKey({ ...base, expression: '' }));
  assert.notEqual(partKey(base), partKey({ ...base, expression: '15|-0.25|0.35' }));
  assert.notEqual(partKey({ ...base, expression: '15|-0.25|0.35' }), partKey({ ...base, expression: '15|-0.25|0.3' }));
});

test('the same words in another ElevenLabs model are another recording', () => {
  const base = { engine: 'elevenlabs', voice: 'abc', rate: 0, pitch: 0, volume: 0, text: 'Hello there.' };
  assert.equal(partKey(base), partKey({ ...base, model: '' }));
  assert.notEqual(partKey(base), partKey({ ...base, model: 'eleven_v3' }));
});
