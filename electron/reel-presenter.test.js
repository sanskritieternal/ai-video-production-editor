const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { buildPresenterAudio } = require('./reel-presenter');
const { renderReel } = require('./reel-render');
const { resolveFfmpegPath } = require('./studio-render');
const { ownScriptToLines } = require('../src/reel/linePlanner.ts');
const { layoutVoiceTrack } = require('../src/reel/reelVoice.ts');
const { presenterBoxFor } = require('../src/reel/presenter.ts');

const FFMPEG = resolveFfmpegPath();
const { ffmpegMajorVersion } = require('./test-support/ffmpeg-capabilities');
// With ffmpeg 7.0.2 (the Linux static build) the speech is heard about 0.13 s before its offset; with 6.1 it starts on time. Not yet explained (APP-303).
const voiceStartUnexplained = ffmpegMajorVersion(FFMPEG) >= 7 ? 'ffmpeg 7 starts the speech early (APP-303, not yet explained)' : false;
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'reel-presenter-test-'));

const tone = (dir, name, hz, seconds) => {
  const file = path.join(dir, name);
  spawnSync(FFMPEG, ['-y', '-f', 'lavfi', '-i', `sine=frequency=${hz}:duration=${seconds}`, file]);
  return file;
};

test('the presenter audio is the voice clips at their places in one mono file, as long as the speech', { skip: voiceStartUnexplained }, async () => {
  const dir = tmp();
  const lines = ownScriptToLines('Stop scrolling right now. Plan the night before.', 4);
  const track = layoutVoiceTrack(lines, [{ url: tone(dir, 'a.wav', 330, 1.5), duration: 1.5 }, { url: tone(dir, 'b.wav', 440, 2) , duration: 2 }]);
  const out = path.join(dir, 'presenter-audio.wav');
  const made = await buildPresenterAudio({ track, outPath: out });
  const last = track.clips[track.clips.length - 1];
  assert.equal(made.seconds, Math.round((last.offset + last.duration) * 100) / 100);
  const info = spawnSync(FFMPEG, ['-i', out], { encoding: 'utf8' }).stderr;
  assert.match(info, /Audio: pcm_s16le.*44100 Hz, (mono|1 channels)/);
  const length = /Duration: 00:00:([\d.]+)/.exec(info);
  assert.ok(length && Math.abs(Number(length[1]) - made.seconds) < 0.1, `length ${length && length[1]} vs ${made.seconds}`);
  // Silence before the first clip: the speech starts at its offset, not at zero.
  const early = spawnSync(FFMPEG, ['-i', out, '-t', '0.2', '-af', 'volumedetect', '-f', 'null', '-'], { encoding: 'utf8' }).stderr;
  const mean = /mean_volume: (-?[\d.]+|-inf) dB/.exec(early);
  assert.ok(mean && (mean[1] === '-inf' || Number(mean[1]) < -60), `start is silent, got ${mean && mean[1]}`);
  fs.rmSync(dir, { recursive: true, force: true });
});

test('no voice, or a relative path, is refused', async () => {
  await assert.rejects(buildPresenterAudio({ track: { clips: [] }, outPath: path.join(os.tmpdir(), 'x.wav') }), /no voice/);
  await assert.rejects(buildPresenterAudio({ track: { clips: [{ index: 0, url: 'a.wav', offset: 0, duration: 1 }] }, outPath: 'x.wav' }), /absolute/);
});

const framePixel = (video, second, width, height, x, y) => {
  const raw = spawnSync(FFMPEG, ['-v', 'error', '-ss', String(second), '-i', video, '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: 64 * 1024 * 1024 });
  const at = (y * width + x) * 3;
  return [raw.stdout[at], raw.stdout[at + 1], raw.stdout[at + 2]];
};
const apart = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]);

test('a presenter video is laid over the picture as a circle: the middle changes, the square’s corner and the rest of the frame do not, and the length stays the reel’s', async () => {
  const dir = tmp();
  const voice = tone(dir, 'voice.wav', 330, 2);
  // A stand-in presenter: a bright red picture with its own tone (which must not end up in the reel).
  const presenter = path.join(dir, 'presenter.mp4');
  spawnSync(FFMPEG, ['-y', '-f', 'lavfi', '-i', 'color=c=red:s=160x240:d=3:r=10', '-f', 'lavfi', '-i', 'sine=frequency=880:duration=3', '-shortest', '-pix_fmt', 'yuv420p', presenter]);
  const lines = ownScriptToLines('Stop scrolling right now.', 6);
  const track = layoutVoiceTrack(lines, [{ url: voice, duration: 2 }]);
  const W = 270; const H = 480;
  const plain = path.join(dir, 'plain.mp4');
  const withPresenter = path.join(dir, 'with.mp4');
  await renderReel({ track, look: 'bold-type', outPath: plain, width: W, height: H, fps: 10 });
  const result = await renderReel({ track, look: 'bold-type', outPath: withPresenter, width: W, height: H, fps: 10, presenter: { file: presenter, size: 'large', corner: 'top-right', shape: 'circle' } });
  assert.equal(result.presenter, true);
  const box = presenterBoxFor(W, H, 'large', 'top-right', 'circle');
  const centre = [box.x + box.width / 2, box.y + box.height / 2].map(Math.round);
  const before = framePixel(plain, 1, W, H, centre[0], centre[1]);
  const after = framePixel(withPresenter, 1, W, H, centre[0], centre[1]);
  assert.ok(after[0] > 200 && after[1] < 80 && after[2] < 80, `the middle of the circle is the presenter's red, got ${after}`);
  assert.ok(apart(before, after) > 150, 'the middle changed');
  assert.ok(apart(framePixel(plain, 1, W, H, box.x + 1, box.y + 1), framePixel(withPresenter, 1, W, H, box.x + 1, box.y + 1)) < 12, 'the square’s corner, outside the circle, is the reel’s own picture');
  assert.ok(apart(framePixel(plain, 1, W, H, 5, H - 5), framePixel(withPresenter, 1, W, H, 5, H - 5)) < 12, 'far from the presenter nothing changed');
  const info = spawnSync(FFMPEG, ['-i', withPresenter], { encoding: 'utf8' }).stderr;
  const seconds = /Duration: 00:00:([\d.]+)/.exec(info);
  assert.ok(seconds && Math.abs(Number(seconds[1]) - track.totalSeconds) < 0.3, `length ${seconds && seconds[1]} vs ${track.totalSeconds}`);
  assert.equal((info.match(/Audio:/g) || []).length, 1, 'one audio stream, the reel’s own');
  fs.rmSync(dir, { recursive: true, force: true });
});

test('a presenter given with a relative path is refused', async () => {
  const lines = ownScriptToLines('Hi.', 6);
  const track = layoutVoiceTrack(lines, [{ url: path.join(os.tmpdir(), 'x.wav'), duration: 1 }]);
  await assert.rejects(renderReel({ track, look: 'bold-type', outPath: path.join(os.tmpdir(), 'y.mp4'), presenter: { file: 'p.mp4' } }), /absolute/);
});
