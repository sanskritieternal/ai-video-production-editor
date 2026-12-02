const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { createCanvas } = require('@napi-rs/canvas');
const { buildStage, checkVisuals, animationOf } = require('./reel-visuals');
const { renderReel } = require('./reel-render');
const { resolveFfmpegPath } = require('./studio-render');
const { layoutVoiceTrack } = require('../src/reel/reelVoice.ts');
const { stageRect } = require('../src/reel/looks/stage.ts');

const FFMPEG = resolveFfmpegPath();
const LINES = [
  { text: 'Meet the bottle today', role: 'hook', keyWords: ['bottle'] },
  { text: 'It keeps drinks cold all day', role: 'body', keyWords: ['drinks'] },
  { text: 'Order yours now', role: 'cta', keyWords: [] },
];
/** A voice whose words are 0.4 s each, the same for every line (a tone file stands in for the sound; the word times are what the picture follows). */
const clips = (dir) => LINES.map((line, i) => {
  const file = path.join(dir, `tone${i}.wav`);
  const words = line.text.split(' ');
  const seconds = words.length * 0.4;
  spawnSync(FFMPEG, ['-y', '-f', 'lavfi', '-i', `sine=frequency=${300 + i * 40}:duration=${seconds}`, file]);
  return { url: file, duration: seconds, wordTimings: words.map((word, k) => ({ word, start: k * 0.4, end: (k + 1) * 0.4 })) };
});
const png = (r, g, b) => { const canvas = createCanvas(200, 120); const ctx = canvas.getContext('2d'); ctx.fillStyle = `rgb(${r},${g},${b})`; ctx.fillRect(0, 0, 200, 120); return canvas.toBuffer('image/png'); };
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'reel-visuals-test-'));

test('checkVisuals refuses what the decoder must never see: a wrong kind, a missing line, an empty or oversized picture, a repeated id', () => {
  const ok = { id: 'a', kind: 'picture', label: 'a', line: 0, word: 'x', bytes: new Uint8Array([1]) };
  assert.equal(checkVisuals(undefined, 3).length, 0);
  assert.throws(() => checkVisuals('nope', 3), /could not be read/);
  assert.throws(() => checkVisuals([{ ...ok, kind: 'video' }], 3), /not a picture or a word card/);
  assert.throws(() => checkVisuals([{ ...ok, line: 3 }], 3), /line the reel does not have/);
  assert.throws(() => checkVisuals([{ ...ok, line: -1 }], 3), /line the reel does not have/);
  assert.throws(() => checkVisuals([{ ...ok, bytes: new Uint8Array(0) }], 3), /empty/);
  assert.throws(() => checkVisuals([{ ...ok, bytes: Buffer.alloc(13 * 1024 * 1024) }], 3), /too big/);
  assert.throws(() => checkVisuals([ok, ok], 3), /listed twice/);
  assert.throws(() => checkVisuals([{ id: 'w', kind: 'word', label: ' ', line: 0, word: '' }], 3), /no word/);
  assert.throws(() => checkVisuals(Array.from({ length: 41 }, (_, i) => ({ ...ok, id: `p${i}` })), 3), /at most 40/);
  assert.equal(animationOf('synced'), 'synced');
  assert.equal(animationOf('whatever'), 'classic');
  assert.equal(animationOf(undefined), 'classic');
});

test('buildStage places a picture on its cue word in synced mode and on its line in classic mode, using the decoder it is given', async () => {
  const dir = tmp();
  const track = layoutVoiceTrack(LINES, clips(dir));
  const visuals = [{ id: 'p1', kind: 'picture', label: 'bottle photo', line: 1, word: 'cold', bytes: new Uint8Array([1, 2, 3]) }, { id: 'w1', kind: 'word', label: 'Order', line: 2, word: 'Order' }];
  const decode = async (bytes) => ({ width: 10, height: 10, bytes });
  const synced = await buildStage({ visuals, track, animation: 'synced', decode });
  const classic = await buildStage({ visuals, track, animation: 'classic', decode });
  const cold = track.words[4 + 3];
  assert.equal(cold.word, 'cold');
  assert.equal(synced[0].start, cold.start);
  assert.equal(classic[0].start, track.lines[1].start);
  assert.equal(synced[0].end, synced[1].start);
  assert.equal(synced[1].text, 'Order');
  assert.equal(synced[1].end, track.totalSeconds);
  assert.deepEqual(await buildStage({ visuals: [], track, animation: 'synced', decode }), []);
  fs.rmSync(dir, { recursive: true, force: true });
});

test('a picture that is cut short or is not a picture is refused with its name, before the decoder can crash the app', async () => {
  const dir = tmp();
  const track = layoutVoiceTrack(LINES, clips(dir));
  const good = png(10, 200, 10);
  const cut = good.subarray(0, good.length - 20);
  await assert.rejects(buildStage({ visuals: [{ id: 'a', kind: 'picture', label: 'half.png', line: 0, word: '', bytes: cut }], track, animation: 'synced' }), /“half\.png” cannot be used/);
  await assert.rejects(buildStage({ visuals: [{ id: 'b', kind: 'picture', label: 'notes.txt', line: 0, word: '', bytes: Buffer.from('hello there') }], track, animation: 'synced' }), /“notes\.txt” cannot be used/);
  const ok = await buildStage({ visuals: [{ id: 'c', kind: 'picture', label: 'good.png', line: 0, word: '', bytes: good }], track, animation: 'synced' });
  assert.equal(ok.length, 1);
  assert.ok(ok[0].image.width === 200 && ok[0].image.height === 120);
  fs.rmSync(dir, { recursive: true, force: true });
});

const frameAt = (file, seconds, w, h) => spawnSync(FFMPEG, ['-v', 'error', '-i', file, '-ss', String(seconds), '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: 40 * 1024 * 1024 }).stdout;
const reddish = (rgb, w, rect) => {
  let n = 0; let total = 0;
  for (let y = Math.floor(rect.y + rect.h * 0.25); y < Math.floor(rect.y + rect.h * 0.75); y += 1) for (let x = Math.floor(rect.x + rect.w * 0.25); x < Math.floor(rect.x + rect.w * 0.75); x += 1) {
    const i = (y * w + x) * 3; total += 1;
    if (rgb[i] > 170 && rgb[i + 1] < 90 && rgb[i + 2] < 90) n += 1;
  }
  return n / total;
};

test('a real render: the picture is on the video from its cue word in synced mode and from its line in classic mode (frames read with ffmpeg)', async () => {
  const dir = tmp();
  const track = layoutVoiceTrack(LINES, clips(dir));
  const W = 270; const H = 480; const rect = stageRect(W, H);
  const visuals = [{ id: 'p1', kind: 'picture', label: 'red', line: 1, word: 'cold', bytes: png(220, 20, 20) }];
  const cold = track.words[4 + 3].start;
  const lineStart = track.lines[1].start;
  assert.ok(cold - lineStart > 1, 'the cue word is more than a second after the start of its line');
  const results = {};
  for (const animation of ['synced', 'classic']) {
    const stage = await buildStage({ visuals, track, animation });
    const out = path.join(dir, `${animation}.mp4`);
    await renderReel({ track, look: 'bold-type', outPath: out, width: W, height: H, fps: 10, animation, visuals: stage });
    const at = (t) => reddish(frameAt(out, t, W, H), W, rect);
    results[animation] = { before: at(cold - 0.2), after: at(cold + 0.4), atLine: at(lineStart + 0.4) };
  }
  // synced: nothing red 0.2 s before the cue word, the picture is there 0.4 s after it, and it was NOT there at the start of the line
  assert.ok(results.synced.before < 0.02, `synced, before the word: ${results.synced.before}`);
  assert.ok(results.synced.after > 0.9, `synced, after the word: ${results.synced.after}`);
  assert.ok(results.synced.atLine < 0.02, `synced, at the start of the line: ${results.synced.atLine}`);
  // classic: the picture comes with the line, well before the word
  assert.ok(results.classic.atLine > 0.9, `classic, at the start of the line: ${results.classic.atLine}`);
  fs.rmSync(dir, { recursive: true, force: true });
});
