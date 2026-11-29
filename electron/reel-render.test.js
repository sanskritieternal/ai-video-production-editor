const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { renderReel } = require('./reel-render');
const { resolveFfmpegPath } = require('./studio-render');
const { ownScriptToLines } = require('../src/reel/linePlanner.ts');
const { layoutVoiceTrack } = require('../src/reel/reelVoice.ts');

const FFMPEG = resolveFfmpegPath();

test('a short reel renders with a voice clip, a bed and captions: right length, sound and picture present', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'reel-render-test-'));
  const tone = path.join(dir, 'voice.wav');
  spawnSync(FFMPEG, ['-y', '-f', 'lavfi', '-i', 'sine=frequency=330:duration=2', tone]);
  const bed = path.join(dir, 'bed.wav');
  spawnSync(FFMPEG, ['-y', '-f', 'lavfi', '-i', 'sine=frequency=110:duration=2', bed]);
  const lines = ownScriptToLines('Stop scrolling right now.', 6);
  const words = lines[0].text.split(' ').map((text, i, all) => ({ text, start: (i * 2) / all.length, end: ((i + 1) * 2) / all.length - 0.05 }));
  const track = layoutVoiceTrack(lines, [{ url: tone, duration: 2, wordTimings: words }]);
  const out = path.join(dir, 'reel.mp4');
  const result = await renderReel({ track, look: 'bold-type', music: { url: bed }, captionStyleId: 'clean-white', outPath: out, width: 270, height: 480, fps: 10 });
  assert.equal(result.captions, true);
  assert.ok(fs.statSync(out).size > 2000);
  const info = spawnSync(FFMPEG, ['-i', out], { encoding: 'utf8' }).stderr;
  assert.match(info, /Video: h264.*270x480/);
  assert.match(info, /Audio: aac/);
  const seconds = /Duration: 00:00:([\d.]+)/.exec(info);
  assert.ok(seconds && Math.abs(Number(seconds[1]) - track.totalSeconds) < 0.3, `length ${seconds && seconds[1]} vs ${track.totalSeconds}`);
  fs.rmSync(dir, { recursive: true, force: true });
});

test('a wide reel in a data look with a brand colour renders at the wide size', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'reel-wide-test-'));
  const tone = path.join(dir, 'voice.wav');
  spawnSync(FFMPEG, ['-y', '-f', 'lavfi', '-i', 'sine=frequency=330:duration=2', tone]);
  const lines = ownScriptToLines('Weeks feel too busy.', 6);
  const track = layoutVoiceTrack(lines, [{ url: tone, duration: 2 }]);
  const out = path.join(dir, 'wide.mp4');
  await renderReel({ track, look: 'brand-bar', brand: '#cc3300', outPath: out, width: 320, height: 180, fps: 10 });
  const info = spawnSync(FFMPEG, ['-i', out], { encoding: 'utf8' }).stderr;
  assert.match(info, /Video: h264.*320x180/);
  fs.rmSync(dir, { recursive: true, force: true });
});

test('a reel with nothing to draw, or a relative output path, is refused', async () => {
  await assert.rejects(renderReel({ track: { lines: [] }, look: 'bold-type', outPath: path.join(os.tmpdir(), 'x.mp4') }), /no lines/);
  await assert.rejects(renderReel({ track: { lines: [{}] }, look: 'bold-type', outPath: 'x.mp4' }), /absolute/);
});
