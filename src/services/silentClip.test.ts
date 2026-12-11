import test from 'node:test';
import assert from 'node:assert/strict';
import { silenceClip, silenceNote } from './silentClip.ts';

const read = async () => ({ base64: 'AAAA', mimeType: 'video/mp4' });

test('a clip with sound is replaced by the silent copy; one without is left exactly as it was', async () => {
  const removed = await silenceClip('https://x/clip.mp4', read, async () => ({ ok: true, hadAudio: true, data: 'BBBB' }));
  assert.deepEqual(removed, { url: 'data:video/mp4;base64,BBBB', kept: 'https://x/clip.mp4', removed: true });
  assert.match(silenceNote(removed), /^Clip sound removed/);
  const quiet = await silenceClip('https://x/clip.mp4', read, async () => ({ ok: true, hadAudio: false }));
  assert.deepEqual(quiet, { url: 'https://x/clip.mp4', removed: false });
  assert.equal(silenceNote(quiet), '');
});

test('a failure keeps the clip and says why', async () => {
  for (const strip of [undefined, async () => ({ ok: false, error: 'ffmpeg failed.' }), async () => { throw new Error('gone'); }]) {
    const kept = await silenceClip('data:video/mp4;base64,AAAA', read, strip);
    assert.equal(kept.url, 'data:video/mp4;base64,AAAA');
    assert.equal(kept.removed, false);
    assert.match(silenceNote(kept), /^Clip sound is still there: .+Remove clip sound/);
  }
});

test('a temporary take with sound is kept as a data address, so saving does not drop it (APP-593)', async () => {
  const removed = await silenceClip('blob:file:///abc', read, async () => ({ ok: true, hadAudio: true, data: 'BBBB' }));
  assert.equal(removed.kept, 'data:video/mp4;base64,AAAA');
});
