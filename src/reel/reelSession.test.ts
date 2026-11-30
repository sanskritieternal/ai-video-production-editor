import test from 'node:test';
import assert from 'node:assert/strict';
import { buildRenderPayload, estimatePreview, linesToText, makeScriptLines, reelMediaItem, reelTitle, textToLines, voiceLines } from './reelSession.ts';
import { ownScriptToLines } from './linePlanner.ts';
import type { MediaItem } from '../types.ts';

const REPLY = '{"lines":[{"role":"hook","text":"Sleep is not optional","keyWords":["optional"]},{"role":"body","text":"Your brain cleans itself at night","keyWords":["brain"]},{"role":"cta","text":"Follow for more","keyWords":[]}]}';
const VOICE = { engine: 'edge' as const, voice: 'en-US-AriaNeural', rate: 0, pitch: 0, volume: 0 };
const item = (text: string): MediaItem => ({ id: 'x', name: 'x', type: 'audio', url: `blob:${text}`, source: 'generated', duration: 1.5 });

test('topic mode asks the model once with the topic, own-script mode never asks, and empty input is refused', async () => {
  let asked = 0;
  const ask = async (prompt: string) => { asked += 1; assert.ok(prompt.includes('Why sleep matters')); return REPLY; };
  const lines = await makeScriptLines({ mode: 'topic', topic: 'Why sleep matters', language: 'en', lengthSec: 30 }, ask);
  assert.equal(asked, 1);
  assert.equal(lines.length, 3);
  const own = await makeScriptLines({ mode: 'script', script: 'Keep this exactly. Word for word.' }, async () => { throw new Error('must not ask'); });
  assert.equal(own.map((l) => l.text).join(' '), 'Keep this exactly. Word for word.');
  await assert.rejects(makeScriptLines({ mode: 'script', script: '   ' }, ask), /script first/);
  await assert.rejects(makeScriptLines({ mode: 'topic', topic: ' ', language: 'en', lengthSec: 30 }, ask), /about first/);
  await assert.rejects(makeScriptLines({ mode: 'topic', topic: 'x', language: 'en', lengthSec: 30 }, async () => 'nonsense'), /could be read/);
});

test('editing one row keeps the roles and key words of the rows that did not change', () => {
  const before = ownScriptToLines('Stop scrolling right now. Productivity is simpler than people believe.');
  const after = textToLines(linesToText(before).replace('Stop scrolling right now.', 'Stop scrolling please.'), before);
  assert.equal(after[0].role, 'hook');
  assert.equal(after[0].text, 'Stop scrolling please.');
  assert.deepEqual(after[1].keyWords, before[1].keyWords);
  assert.equal(textToLines('', before).length, 0);
  assert.equal(textToLines('one\n\n  two  ', []).length, 2);
});

test('a long row is cut at the line-length limit, and a closing call to action stays one', () => {
  const lines = [{ text: 'Hello there', role: 'hook' as const, keyWords: [] }, { text: 'Follow now', role: 'cta' as const, keyWords: [] }];
  const edited = textToLines('Hello there\nthis is a very long row that goes on and on past nine words for sure\nFollow now', lines);
  assert.ok(edited.every((l) => l.text.split(' ').length <= 9));
  assert.equal(edited[edited.length - 1].role, 'cta');
});

test('the estimate lays the lines over a believable length before any voice exists', () => {
  const lines = ownScriptToLines('Stop scrolling right now. Productivity is simpler than people believe.');
  const preview = estimatePreview(lines, 'en');
  assert.equal(preview.lines.length, lines.length);
  assert.ok(preview.totalSeconds > 3 && preview.totalSeconds < 20);
  assert.ok(preview.lines[preview.lines.length - 1].end <= preview.totalSeconds);
  assert.equal(estimatePreview([], 'en').lines.length, 0);
});

test('voiceLines speaks each line with the chosen voice and keeps the media items', async () => {
  const lines = ownScriptToLines('One two three. Four five six.', 3);
  const seen: string[] = [];
  const track = await voiceLines(lines, VOICE, async (text, voice) => { seen.push(`${voice.voice}:${text}`); return item(text); });
  assert.deepEqual(seen, ['en-US-AriaNeural:One two three.', 'en-US-AriaNeural:Four five six.']);
  assert.equal(track.items.length, 2);
  assert.equal(track.clips[0].duration, 1.5);
  assert.equal(track.clips[0].timing, 'estimated');
});

test('the render payload carries the bytes of every clip in order and no addresses, and music only when given', async () => {
  const lines = ownScriptToLines('One two three. Four five six.', 3);
  const track = await voiceLines(lines, VOICE, async (text) => item(text));
  const fetchBytes = async (url: string) => new TextEncoder().encode(url);
  const payload = await buildRenderPayload({ jobId: 'j1', track, look: 'bold-type', rtl: false, captionStyleId: 'clean-white', suggestedName: 'Test' }, fetchBytes);
  assert.deepEqual(payload.clipBytes.map((b) => new TextDecoder().decode(b)), ['blob:One two three.', 'blob:Four five six.']);
  assert.ok(payload.track.clips.every((c) => c.url === ''));
  assert.equal('music' in payload, false);
  const withMusic = await buildRenderPayload({ jobId: 'j2', track, look: 'bold-type', rtl: false, captionStyleId: null, suggestedName: 'T', music: { bytes: new Uint8Array([1]), level: 0.3 } }, fetchBytes);
  assert.equal(withMusic.music?.level, 0.3);
  assert.equal('presenter' in payload, false);
  const withPresenter = await buildRenderPayload({ jobId: 'j3', track, look: 'bold-type', rtl: false, captionStyleId: null, suggestedName: 'T', presenter: { bytes: new Uint8Array([7]), size: 'small', corner: 'top-left', shape: 'rounded' } }, fetchBytes);
  assert.deepEqual({ ...withPresenter.presenter, bytes: [...(withPresenter.presenter?.bytes ?? [])] }, { bytes: [7], size: 'small', corner: 'top-left', shape: 'rounded' });
  assert.equal('presenter' in await buildRenderPayload({ jobId: 'j4', track, look: 'bold-type', rtl: false, captionStyleId: null, suggestedName: 'T', presenter: null }, fetchBytes), false);
});

test('the media item and the file name', () => {
  const media = reelMediaItem('C:\\Users\\me\\Videos\\My reel.mp4', 31.2, 'My reel');
  assert.equal(media.type, 'video');
  assert.equal(media.url, 'file:///C:/Users/me/Videos/My%20reel.mp4');
  assert.equal(media.duration, 31.2);
  assert.equal(reelTitle('  Why sleep matters!! A lot of reasons here today ', []), 'Why sleep matters A lot of');
  assert.equal(reelTitle(undefined, [{ text: 'Hello, world.', role: 'hook', keyWords: [] }]), 'Hello world');
  assert.equal(reelTitle('', []), 'Reel');
});
