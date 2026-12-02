import test from 'node:test';
import assert from 'node:assert/strict';
import { fitPictureSize, isPictureUrl, keepStoredPictures, pictureCount, pictureOf, samplePrompt, withPicture, friendlyImageError, routeForImageModel } from './stylePictures.ts';
import { createMemoryBackend, createScriptGenStore } from './store.ts';
import { backupText, makeBackup, parseBackup, restoreBackup } from './backup.ts';
import type { VisualStyle } from './types.ts';

const PNG = 'data:image/png;base64,iVBORw0KGgo=';

test('a picture is shrunk so its long side is at most 640, and never enlarged', () => {
  assert.deepEqual(fitPictureSize(1280, 720), { width: 640, height: 360 });
  assert.deepEqual(fitPictureSize(720, 1280), { width: 360, height: 640 });
  assert.deepEqual(fitPictureSize(300, 200), { width: 300, height: 200 });
  assert.deepEqual(fitPictureSize(0, 0), { width: 1, height: 1 });
});

test('only image data urls count as pictures', () => {
  assert.equal(isPictureUrl(PNG), true);
  assert.equal(isPictureUrl('https://example.com/a.png'), false);
  assert.equal(isPictureUrl('data:text/html;base64,AAA'), false);
  assert.equal(isPictureUrl(undefined), false);
});

test('a picture is set, read and removed for the style and for a variation, without changing the original', () => {
  const style = { line: 'x' } as Pick<VisualStyle, 'samplePicture' | 'variationPictures'>;
  const one = withPicture(style, '', PNG);
  const two = withPicture(one, 'dusk', PNG);
  assert.equal(pictureOf(style), '');
  assert.equal(pictureOf(two), PNG);
  assert.equal(pictureOf(two, 'dusk'), PNG);
  assert.equal(pictureOf(two, 'dawn'), '');
  assert.equal(pictureCount(two), 2);
  const none = withPicture(withPicture(two, '', ''), 'dusk', '');
  assert.equal(pictureCount(none), 0);
  assert.equal('variationPictures' in none, false);
  assert.equal('samplePicture' in none, false);
});

test('saving edited text keeps the pictures stored on the style', () => {
  const stored = withPicture(withPicture({} as VisualStyle, '', PNG), 'dusk', PNG);
  const edited = { name: 'edited', samplePicture: 'old' } as VisualStyle;
  const merged = keepStoredPictures(edited, stored);
  assert.equal(merged.name, 'edited');
  assert.equal(merged.samplePicture, PNG);
  assert.equal(merged.variationPictures?.dusk, PNG);
  assert.equal('samplePicture' in keepStoredPictures(edited, null), false);
});

test('the prompt is the look line plus a simple sample scene', () => {
  assert.equal(samplePrompt('flat ink look, saffron.'), 'flat ink look, saffron. A simple sample scene.');
  assert.equal(samplePrompt(' flat ink look '), 'flat ink look. A simple sample scene.');
  assert.equal(samplePrompt(''), 'A simple sample scene.');
});

test('pictures travel in Export everything and Import a backup', async () => {
  const store = createScriptGenStore(createMemoryBackend());
  const style = withPicture(withPicture({ id: 'VS-01', name: 'Ink', origin: 'user', edited: false, createdAt: 'a', updatedAt: 'a', group: 'g', summary: '', line: 'ink', avoid: '', details: {}, suitsNiches: [], watchOut: '', variationIds: ['dusk'] } as VisualStyle, '', PNG), 'dusk', PNG);
  await store.styles.put(style);
  const backup = await makeBackup(store);
  const other = createScriptGenStore(createMemoryBackend());
  await restoreBackup(other, parseBackup(backupText(backup)), { overwrite: true });
  const back = await other.styles.get('VS-01');
  assert.equal(back?.samplePicture, PNG);
  assert.equal(back?.variationPictures?.dusk, PNG);
});

test('an image service error becomes one plain sentence, and a wrong key says where to change it', () => {
  const raw = JSON.stringify({ error: { code: 400, message: 'API key not valid. Please pass a valid API key.', status: 'INVALID_ARGUMENT', details: [{ reason: 'API_KEY_INVALID' }] } });
  assert.match(friendlyImageError(new Error(raw)), /did not accept the saved Gemini key .*Settings/);
  assert.equal(friendlyImageError('Network down'), 'The picture could not be made: Network down');
  assert.match(friendlyImageError(new Error(JSON.stringify({ error: { message: 'Quota exceeded' } }))), /Quota exceeded/);
});

test('the sample picture follows the app image model when it has a route, and falls back to the Gemini call when it has none', () => {
  const routes = ['veo-studio-image', 'nano-banana-2', 'imagen-4'];
  assert.equal(routeForImageModel('veo-studio-image', routes), 'veo-studio-image');
  assert.equal(routeForImageModel('IMAGEN-4', routes), 'imagen-4');
  assert.equal(routeForImageModel('gemini-pro', routes), null);
  assert.equal(routeForImageModel('', routes), null);
});
