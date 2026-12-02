// APP-156, slice B6: a promo with a voice-over, captions and music, rendered with the real ffmpeg. The voice is a tone the test makes, so the sound can be
// measured: loud where the voice speaks, quiet where it does not; the captions are burned in only with a voice-over; a voice longer than the template
// keeps the video going on the last scene; a wrong audio payload is refused before anything is asked or written.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { renderPromo } = require('./promo-render');
const { registerPromoIpc, preparePromoAudio } = require('./promo-ipc');
const { resolveFfmpegPath } = require('./studio-render');
const { layoutVoiceTrack } = require('../src/reel/reelVoice.ts');
const { ownScriptToLines } = require('../src/reel/linePlanner.ts');

const FFMPEG = resolveFfmpegPath();
const TEMPLATE = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'src', 'promo', 'templates', 'product-drop.json'), 'utf8'));
const VALUES = Object.fromEntries(TEMPLATE.fields.map((f) => [f.id, f.example || '']));
const dirs = [];
test.after(() => { for (const d of dirs) fs.rmSync(d, { recursive: true, force: true }); });
const tmp = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'promo-sound-test-')); dirs.push(d); return d; };

const tone = (dir, name, seconds, frequency = 440) => {
  const file = path.join(dir, name);
  const r = spawnSync(FFMPEG, ['-y', '-v', 'error', '-f', 'lavfi', '-i', `sine=frequency=${frequency}:duration=${seconds}`, '-ar', '44100', '-ac', '1', file]);
  assert.equal(r.status, 0, String(r.stderr));
  return file;
};
/** A voice track of tones, laid out like the real voice: lead-in, a gap between lines, a tail. */
const voiceTrack = (dir, text, seconds) => {
  const lines = ownScriptToLines(text, 6);
  const spoken = lines.map((line, i) => ({ url: tone(dir, `v${i}.wav`, seconds), duration: seconds }));
  return layoutVoiceTrack(lines, spoken);
};
const info = (file) => spawnSync(FFMPEG, ['-i', file], { encoding: 'utf8' }).stderr;
const durationOf = (file) => { const m = /Duration: (\d+):(\d+):([\d.]+)/.exec(info(file)); return m ? Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) : NaN; };
/** RMS (0 to 1) of the sound between two times. */
const rms = (file, from, to) => {
  const raw = spawnSync(FFMPEG, ['-v', 'error', '-ss', String(from), '-t', String(to - from), '-i', file, '-vn', '-ac', '1', '-ar', '8000', '-f', 's16le', '-'], { maxBuffer: 50 * 1024 * 1024 }).stdout;
  let sum = 0; const n = raw.length / 2;
  for (let i = 0; i < n; i += 1) { const v = raw.readInt16LE(i * 2) / 32768; sum += v * v; }
  return Math.sqrt(sum / Math.max(1, n));
};
const frameBytes = (file, t, w, h) => spawnSync(FFMPEG, ['-v', 'error', '-ss', String(t), '-i', file, '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: 20 * 1024 * 1024 }).stdout;
const differing = (a, b, w, h, fromY, toY) => { let n = 0; for (let y = fromY; y < toY; y += 1) for (let x = 0; x < w; x += 1) { const i = (y * w + x) * 3; if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 60) n += 1; } return n; };

test('a promo with a voice-over and music has one sound track that is loud while the voice speaks and quiet after it', { timeout: 240000 }, async () => {
  const dir = tmp();
  const track = voiceTrack(dir, 'Meet the Aurora bottle. It keeps drinks cold.', 1.5);
  const music = { url: tone(dir, 'music.wav', 3, 220), level: 0.3 };
  const out = path.join(dir, 'a.mp4');
  const result = await renderPromo({ template: TEMPLATE, values: VALUES, images: {}, audio: { track, music }, outPath: out, fps: 4 });
  assert.equal(result.sound, true);
  assert.equal(result.captions, false, 'no caption look chosen');
  assert.equal((info(out).match(/Audio:/g) || []).length, 1);
  assert.ok(Math.abs(durationOf(out) - 15) < 0.4, `length ${durationOf(out)}`);
  const speaking = rms(out, track.clips[0].offset + 0.2, track.clips[0].offset + 1.2);
  const after = rms(out, 8, 12);
  assert.ok(speaking > 0.05, `voice and music while speaking: ${speaking}`);
  assert.ok(after > 0.001 && after < speaking, `the music alone after the voice is quieter: ${after} against ${speaking}`);
});

test('music alone gives a sound track the length of the template, and a promo with no sound has none', { timeout: 240000 }, async () => {
  const dir = tmp();
  const short = { ...TEMPLATE, durationSec: 3.5, scenes: TEMPLATE.scenes.filter((s) => s.end <= 3.5).map((s) => ({ ...s })) };
  const withMusic = path.join(dir, 'm.mp4');
  await renderPromo({ template: short, values: VALUES, images: {}, audio: { music: { url: tone(dir, 'm.wav', 2, 330), level: 0.5 } }, outPath: withMusic, fps: 4 });
  assert.equal((info(withMusic).match(/Audio:/g) || []).length, 1);
  assert.ok(rms(withMusic, 0.5, 2.5) > 0.02, 'the music is heard');
  const silent = path.join(dir, 's.mp4');
  const r = await renderPromo({ template: short, values: VALUES, images: {}, outPath: silent, fps: 4 });
  assert.equal(r.sound, false);
  assert.equal((info(silent).match(/Audio:/g) || []).length, 0);
});

test('captions are burned in only with a voice-over: the bottom of the picture changes while a line is spoken', { timeout: 240000 }, async () => {
  const dir = tmp();
  const track = voiceTrack(dir, 'Meet the Aurora bottle today.', 2);
  const plain = path.join(dir, 'plain.mp4');
  const captioned = path.join(dir, 'captioned.mp4');
  const noVoice = path.join(dir, 'novoice.mp4');
  await renderPromo({ template: TEMPLATE, values: VALUES, images: {}, audio: { track }, outPath: plain, fps: 5 });
  const r = await renderPromo({ template: TEMPLATE, values: VALUES, images: {}, audio: { track, captionStyleId: 'dark-box' }, outPath: captioned, fps: 5 });
  assert.equal(r.captions, true);
  const t = track.clips[0].offset + 1;
  const W = 1080; const H = 1920;
  const changed = differing(frameBytes(plain, t, W, H), frameBytes(captioned, t, W, H), W, H, Math.round(H * 0.6), H);
  assert.ok(changed > 3000, `caption pixels at ${t} s: ${changed}`);
  // A caption look without a voice-over has nothing to time the words by: no captions, no error.
  const none = await renderPromo({ template: TEMPLATE, values: VALUES, images: {}, audio: { captionStyleId: 'dark-box' }, outPath: noVoice, fps: 5 });
  assert.equal(none.captions, false);
});

test('a voice longer than the template keeps the video going on the last scene, whole, with the voice to its end', { timeout: 240000 }, async () => {
  const dir = tmp();
  const last = { kind: 'shape', x: 10, y: 20, w: 80, h: 30, color: '#FF3366', animation: { type: 'fade', enter: 0.3, exit: 1 } };
  const template = { ...TEMPLATE, durationSec: 3, background: '#102030', fields: [], scenes: [{ start: 0, end: 3, layers: [last] }] };
  const track = voiceTrack(dir, 'One long line that runs on and on.', 5);
  const out = path.join(dir, 'long.mp4');
  const result = await renderPromo({ template, values: {}, images: {}, audio: { track }, outPath: out, fps: 5 });
  assert.ok(result.seconds > 3 && Math.abs(result.seconds - Math.ceil(track.totalSeconds * 1000) / 1000) < 0.01, `seconds ${result.seconds}`);
  assert.ok(Math.abs(durationOf(out) - result.seconds) < 0.4, `file ${durationOf(out)}`);
  const W = 1080; const H = 1920;
  const px = (t) => { const raw = frameBytes(out, t, W, H); const i = (Math.round(H * 0.3) * W + 540) * 3; return [raw[i], raw[i + 1], raw[i + 2]]; };
  for (const t of [2.9, 4, result.seconds - 0.5]) assert.ok(px(t).every((v, i) => Math.abs(v - [0xFF, 0x33, 0x66][i]) <= 14), `the last scene is whole at ${t} s: ${px(t)}`);
  assert.ok(rms(out, result.seconds - 1.5, result.seconds - 0.5) > 0.05, 'the voice is heard to its end');
});

test('a long voice-over on a real template (Flash Sale, 12 s) holds its closing scene, button and address included, from the end of the template to the end of the voice', { timeout: 300000 }, async () => {
  const dir = tmp();
  const flash = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'src', 'promo', 'templates', 'flash-sale.json'), 'utf8'));
  const values = Object.fromEntries(flash.fields.map((f) => [f.id, f.example || '']));
  const track = voiceTrack(dir, 'Flash sale today only. Forty percent off everything in the shop. Use the code at checkout. Hurry, it ends on Sunday at midnight. Tap the button and shop now.', 4);
  const out = path.join(dir, 'flash-long.mp4');
  const result = await renderPromo({ template: flash, values, images: {}, audio: { track }, outPath: out, fps: 5 });
  assert.ok(result.seconds > flash.durationSec + 8, `the voice makes the video longer than the template: ${result.seconds} s`);
  assert.ok(Math.abs(durationOf(out) - result.seconds) < 0.5, `file ${durationOf(out)} s, wanted ${result.seconds} s`);
  const W = 1080; const H = 1920;
  // The closing scene is on screen from 10 s: its white button, and the brand colour behind it, are the same when the template ends, long after it and at the very end.
  const reference = frameBytes(out, 11.4, W, H);
  for (const t of [11.9, 14, 18, result.seconds - 0.4]) {
    const moved = differing(reference, frameBytes(out, t, W, H), W, H, 0, H);
    assert.ok(moved < 600, `the closing scene at ${t} s differs from the one at 11.4 s in ${moved} pixels: it faded or moved`);
  }
  const pixel = (t, x, y) => { const raw = frameBytes(out, t, W, H); const i = (Math.round(y * H) * W + Math.round(x * W)) * 3; return [raw[i], raw[i + 1], raw[i + 2]]; };
  for (const t of [11.4, result.seconds - 0.4]) {
    assert.ok(pixel(t, 0.2, 0.4).every((v) => v >= 240), `the white button is there at ${t} s`);
    assert.ok(pixel(t, 0.5, 0.15).every((v, i) => Math.abs(v - [0xDC, 0x26, 0x26][i]) <= 14), `the brand colour is behind it at ${t} s`);
  }
  assert.ok(rms(out, result.seconds - 1.5, result.seconds - 0.5) > 0.05, 'the voice is heard to its end');
});

test('preparePromoAudio writes the clips and the music, and refuses what does not fit, with a reason', () => {
  const dir = tmp();
  const track = { clips: [{ index: 0, url: '', offset: 0.35, duration: 1, timing: 'estimated' }, { index: 1, url: '', offset: 1.6, duration: 1, timing: 'estimated' }], words: [], lines: [{ text: 'a' }, { text: 'b' }], totalSeconds: 3 };
  const bytes = new Uint8Array([1, 2, 3, 4]);
  const ok = preparePromoAudio({ track, clipBytes: [bytes, bytes], music: { bytes, mime: 'audio/wav', level: 0.4 }, captionStyleId: 'dark-box' }, dir);
  assert.equal(ok.track.clips.length, 2);
  assert.ok(ok.track.clips.every((clip) => path.isAbsolute(clip.url) && fs.existsSync(clip.url)));
  assert.ok(ok.music.url.endsWith('.wav') && ok.music.level === 0.4);
  assert.equal(ok.captionStyleId, 'dark-box');
  assert.equal(preparePromoAudio(undefined, dir), undefined);
  assert.throws(() => preparePromoAudio({ track, clipBytes: [bytes] }, dir), /voice clips do not match/);
  assert.throws(() => preparePromoAudio({ track, clipBytes: [bytes, new Uint8Array(0)] }, dir), /Voice line 2 has no sound/);
  assert.throws(() => preparePromoAudio({ track: { ...track, totalSeconds: 0 }, clipBytes: [bytes, bytes] }, dir), /not complete/);
  assert.throws(() => preparePromoAudio({ music: { bytes: new Uint8Array(0) } }, dir), /music file is empty/);
  assert.throws(() => preparePromoAudio({ track, clipBytes: [bytes, bytes], captionStyleId: 'no-such-look' }, dir), /caption look is not known/);
  assert.equal(preparePromoAudio({ music: { bytes, mime: 'audio/mpeg' }, captionStyleId: 'dark-box' }, dir).captionStyleId, undefined, 'a caption look without a voice is dropped');
});

test('the bridge takes the sound through promo:render, and refuses a wrong payload before the save dialog', { timeout: 240000 }, async () => {
  const dir = tmp();
  process.env.STUDIO_PACKAGED_TEST = '1';
  process.env.STUDIO_TEST_REEL_DIR = dir;
  try {
    const handlers = new Map();
    registerPromoIpc({ ipcMain: { handle: (name, fn) => handlers.set(name, fn) }, app: { getPath: () => os.tmpdir() }, dialog: { showSaveDialog: async () => { throw new Error('the save dialog must not open'); } }, BrowserWindow: { fromWebContents: () => null } });
    const event = { sender: { send: () => {} } };
    const call = (payload) => handlers.get('promo:render')(event, payload);
    const bad = await call({ jobId: 'b1', template: TEMPLATE, values: VALUES, images: {}, audio: { track: { clips: [{ url: '' }], words: [], lines: [{ text: 'a' }], totalSeconds: 2 }, clipBytes: [] }, suggestedName: 'x' });
    assert.equal(bad.ok, false);
    assert.match(bad.error, /voice clips do not match/);

    const clipDir = tmp();
    const track = voiceTrack(clipDir, 'Meet the Aurora bottle.', 1.5);
    const clipBytes = track.clips.map((clip) => new Uint8Array(fs.readFileSync(clip.url)));
    const short = { ...TEMPLATE, durationSec: 3.5, scenes: TEMPLATE.scenes.filter((s) => s.end <= 3.5).map((s) => ({ ...s })) };
    const done = await call({ jobId: 'g1', template: short, values: VALUES, images: {}, audio: { track: { ...track, clips: track.clips.map((clip) => ({ ...clip, url: '', mime: 'audio/wav' })) }, clipBytes, captionStyleId: 'dark-box' }, suggestedName: 'With voice' });
    assert.equal(done.ok, true, done.error);
    assert.equal(done.sound, true);
    assert.equal(done.captions, true);
    assert.equal((info(done.path).match(/Audio:/g) || []).length, 1);
    assert.equal(fs.readdirSync(dir).filter((f) => f.endsWith('.rendering.mp4')).length, 0);
  } finally { delete process.env.STUDIO_PACKAGED_TEST; delete process.env.STUDIO_TEST_REEL_DIR; }
});
