import test from 'node:test';
import assert from 'node:assert/strict';
import { MAX_PICTURES, SITE_PICTURE_RIGHTS_NOTICE, base64ToBytes, bytesToBase64, checkPictureFile, pictureFromBytes, pictureRefs, prunedOverrides, sitePicturesFromCapture, visualsForRender } from './pictures.ts';
import { planVisuals } from './visuals.ts';
import { estimateTrack } from './reelSession.ts';
import { buildRenderPayload } from './reelSession.ts';
import { layoutVoiceTrack } from './reelVoice.ts';
import type { ReelScriptLine } from './reelTypes.ts';

const line = (text: string): ReelScriptLine => ({ text, role: 'body', keyWords: [] });

test('picture files: PNG, JPEG and WebP up to the size limit, and no more than the limit of pictures', () => {
  assert.equal(checkPictureFile({ name: 'a.png', type: 'image/png', size: 1000 }, 0), null);
  assert.equal(checkPictureFile({ name: 'a.jpg', type: 'image/jpeg', size: 1000 }, 3), null);
  assert.equal(checkPictureFile({ name: 'a.webp', type: 'image/webp', size: 1000 }, 3), null);
  assert.match(checkPictureFile({ name: 'a.gif', type: 'image/gif', size: 1000 }, 0) ?? '', /not a PNG, JPEG or WebP/);
  assert.match(checkPictureFile({ name: 'a.svg', type: 'image/svg+xml', size: 1000 }, 0) ?? '', /not a PNG, JPEG or WebP/);
  assert.match(checkPictureFile({ name: 'a.png', type: 'image/png', size: 0 }, 0) ?? '', /empty/);
  assert.match(checkPictureFile({ name: 'big.png', type: 'image/png', size: 13 * 1024 * 1024 }, 0) ?? '', /too big/);
  assert.match(checkPictureFile({ name: 'a.png', type: 'image/png', size: 10 }, MAX_PICTURES) ?? '', /at most 12/);
});

test('base64 round trip, and a picture the user adds starts ticked while a photograph of a site starts unticked', () => {
  const bytes = new Uint8Array([0, 1, 2, 250, 251, 252, 255]);
  assert.deepEqual([...base64ToBytes(bytesToBase64(bytes))], [...bytes]);
  const big = new Uint8Array(100_000).map((_, i) => i % 251);
  assert.deepEqual([...base64ToBytes(bytesToBase64(big))].slice(-5), [...big].slice(-5));
  const mine = pictureFromBytes('mug.png', 'image/png', bytes, 'file');
  assert.equal(mine.on, true);
  assert.ok(mine.url.startsWith('data:image/png;base64,'));
  const site = pictureFromBytes('example.org (top of the page)', 'image/jpeg', bytes, 'site', { width: 1280, height: 800 });
  assert.equal(site.on, false, 'the user ticks what they may use');
  assert.equal(site.width, 1280);
  assert.notEqual(mine.id, site.id);
});

test('photographs from the main process become unticked pictures, only of the known types, only as many as there is room for', () => {
  const captured = [{ name: 'a', mime: 'image/jpeg', base64: bytesToBase64(new Uint8Array([1, 2])), width: 1280, height: 800 }, { name: 'b', mime: 'text/html', base64: 'AAAA' }, { name: 'c', mime: 'image/jpeg', base64: '' }, { name: 'd', mime: 'image/jpeg', base64: bytesToBase64(new Uint8Array([3])) }];
  const made = sitePicturesFromCapture(captured, 0);
  assert.deepEqual(made.map((p) => p.name), ['a', 'd']);
  assert.ok(made.every((p) => p.source === 'site' && !p.on));
  assert.equal(sitePicturesFromCapture(captured, MAX_PICTURES - 1).length, 1);
  assert.equal(sitePicturesFromCapture(captured, MAX_PICTURES).length, 0);
  assert.match(SITE_PICTURE_RIGHTS_NOTICE, /own the site or have permission/);
});

test('only ticked pictures are planned, and their bytes go with them to the render', () => {
  const a = pictureFromBytes('a.png', 'image/png', new Uint8Array([1]), 'file');
  const b = { ...pictureFromBytes('b.jpg', 'image/jpeg', new Uint8Array([2]), 'site'), on: false };
  const c = { ...pictureFromBytes('c.jpg', 'image/jpeg', new Uint8Array([3]), 'site'), on: true };
  assert.deepEqual(pictureRefs([a, b, c]).map((p) => p.label), ['a.png', 'c.jpg']);
  const lines = [line('First line here today'), line('Second line is here'), line('Third line ends it')];
  const visuals = planVisuals(lines, pictureRefs([a, b, c]), { wordCards: true });
  const forRender = visualsForRender(visuals, [a, b, c]);
  assert.deepEqual(forRender.filter((v) => v.kind === 'picture').map((v) => [...(v.bytes ?? [])]), [[1], [3]]);
  assert.equal(forRender.filter((v) => v.kind === 'word').every((v) => v.bytes === undefined), true);
  // a cue chosen for a picture that is later unticked or removed is dropped
  assert.deepEqual(Object.keys(prunedOverrides({ [a.id]: { line: 1, word: 'x' }, [b.id]: { line: 2, word: 'y' }, gone: { line: 0, word: 'z' } }, [a, b, c])), [a.id]);
});

test('an estimated track lays the lines out like a recording, so the preview can place pictures before the voice exists', () => {
  const lines = [line('Meet the Aurora bottle'), line('It keeps drinks cold all day'), line('Order yours today')];
  const estimated = estimateTrack(lines, 'en');
  assert.equal(estimated.lines.length, 3);
  assert.equal(estimated.words.length, 4 + 6 + 3);
  assert.ok(estimated.clips.every((clip) => clip.timing === 'estimated'));
  assert.ok(estimated.lines[1].start > estimated.lines[0].end && estimated.totalSeconds > estimated.lines[2].end);
  // a slower language takes longer for the same number of words
  assert.ok(estimateTrack(lines, 'de').totalSeconds > estimateTrack(lines, 'es').totalSeconds);
  const recorded = layoutVoiceTrack(lines, lines.map((l) => ({ url: 'x', duration: l.text.split(' ').length * 0.4 })));
  assert.equal(estimated.lines.length, recorded.lines.length);
});

test('the render request carries the animation and the pictures with their bytes, and nothing when there are none', async () => {
  const lines = [line('Meet the bottle')];
  const track = layoutVoiceTrack(lines, [{ url: 'blob:x', duration: 1.2 }]);
  const picture = pictureFromBytes('a.png', 'image/png', new Uint8Array([9, 8]), 'file');
  const visuals = visualsForRender(planVisuals(lines, pictureRefs([picture])), [picture]);
  const withVisuals = await buildRenderPayload({ jobId: 'j', track, look: 'bold-type', rtl: false, captionStyleId: null, suggestedName: 'x', animation: 'synced', visuals }, async () => new Uint8Array([1]));
  assert.equal(withVisuals.animation, 'synced');
  assert.equal(withVisuals.visuals?.length, 1);
  assert.deepEqual([...(withVisuals.visuals![0].bytes ?? [])], [9, 8]);
  const plain = await buildRenderPayload({ jobId: 'j', track, look: 'bold-type', rtl: false, captionStyleId: null, suggestedName: 'x', visuals: [] }, async () => new Uint8Array([1]));
  assert.equal('visuals' in plain, false);
  assert.equal('animation' in plain, false);
});

test('Hindi, Bengali and Urdu words keep their vowel signs in file names, key words and word cards (a real Hindi reel was saved as "सबह क भगदड स थक गए")', async () => {
  const { reelTitle } = await import('./reelSession.ts');
  const { pickKeyWords } = await import('./linePlanner.ts');
  const { cleanWord, defaultCueWord } = await import('./visuals.ts');
  const { productFileName } = await import('./catalogueBatch.ts');
  assert.equal(reelTitle(undefined, [line('सुबह की भागदौड़ से थक गए हैं?')]), 'सुबह की भागदौड़ से थक गए');
  assert.equal(reelTitle('সকালের তাড়াহুড়ো ক্লান্ত করে', []), 'সকালের তাড়াহুড়ো ক্লান্ত করে');
  assert.equal(reelTitle('Small steps, big change!', []), 'Small steps big change');
  assert.equal(cleanWord('की?'), 'की');
  assert.equal(cleanWord('«योजना»'), 'योजना');
  assert.ok(pickKeyWords('एक छोटी सी योजना बनाइए।').includes('योजना'));
  assert.ok(pickKeyWords('एक छोटी सी योजना बनाइए।').includes('बनाइए'));
  const hindi: ReelScriptLine = { text: 'एक छोटी सी योजना बनाइए।', role: 'body', keyWords: pickKeyWords('एक छोटी सी योजना बनाइए।') };
  const cue = defaultCueWord(hindi);
  assert.ok(hindi.text.includes(cue) && cue !== 'एक', `the cue is a real key word of the line: ${cue}`);
  const planned = planVisuals([hindi], [], { wordCards: true });
  assert.equal(planned.length, 1);
  assert.ok(hindi.text.split(' ').some((w) => w.replace('।', '') === planned[0].label), `the word card shows a whole word: ${planned[0].label}`);
  assert.ok(!productFileName({ id: 'p1', title: 'हाथ से बना मग', price: '' } as never, new Set()).includes('हथ'), 'a product file name keeps vowel signs');
});

test('the Make button does not claim progress while the save window is open: it says so until the first progress arrives', async () => {
  const { renderButtonLabel } = await import('./reelSession.ts');
  assert.match(renderButtonLabel(false, 0), /Choose where to save/);
  assert.equal(renderButtonLabel(true, 0.004), 'Making the video… 0%');
  assert.equal(renderButtonLabel(true, 0.456), 'Making the video… 46%');
});
