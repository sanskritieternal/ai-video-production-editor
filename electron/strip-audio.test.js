const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { EventEmitter } = require('events');
const { stripAudioFromProjectFile } = require('./strip-audio');

const fakeSpawn = (exitCode = 0, write = true) => (binary, args) => {
  const child = new EventEmitter();
  child.stderr = new EventEmitter();
  setImmediate(() => {
    if (exitCode === 0 && write) fs.writeFileSync(args[args.length - 1], 'silent video');
    child.emit('close', exitCode);
  });
  child.args = args;
  fakeSpawn.last = { binary, args };
  return child;
};

const projectWithClip = () => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'strip-audio-'));
  fs.mkdirSync(path.join(folder, 'media'), { recursive: true });
  fs.writeFileSync(path.join(folder, 'media', 'shot_06_video.mp4'), 'video with audio');
  return folder;
};

test('the audio is removed with a stream copy and the original is kept', async () => {
  const folder = projectWithClip();
  const result = await stripAudioFromProjectFile({ folderPath: folder, relativePath: 'media/shot_06_video.mp4', ffmpegPath: 'ffmpeg', spawn: fakeSpawn() });
  assert.equal(result.ok, true);
  assert.ok(fakeSpawn.last.args.includes('-an') && fakeSpawn.last.args.includes('copy'));
  assert.equal(fs.readFileSync(path.join(folder, 'media', 'shot_06_video.mp4'), 'utf8'), 'silent video');
  assert.equal(fs.readFileSync(path.join(folder, 'media', 'shot_06_video.with-audio.mp4'), 'utf8'), 'video with audio');
});

test('stripping twice keeps the first original', async () => {
  const folder = projectWithClip();
  const args = { folderPath: folder, relativePath: 'media/shot_06_video.mp4', ffmpegPath: 'ffmpeg', spawn: fakeSpawn() };
  await stripAudioFromProjectFile(args);
  await stripAudioFromProjectFile(args);
  assert.equal(fs.readFileSync(path.join(folder, 'media', 'shot_06_video.with-audio.mp4'), 'utf8'), 'video with audio');
});

test('a failed ffmpeg run leaves the clip as it was and no temp file', async () => {
  const folder = projectWithClip();
  await assert.rejects(() => stripAudioFromProjectFile({ folderPath: folder, relativePath: 'media/shot_06_video.mp4', ffmpegPath: 'ffmpeg', spawn: fakeSpawn(1, false) }), /ffmpeg exited with 1/);
  assert.equal(fs.readFileSync(path.join(folder, 'media', 'shot_06_video.mp4'), 'utf8'), 'video with audio');
  assert.deepEqual(fs.readdirSync(path.join(folder, 'media')), ['shot_06_video.mp4']);
});

test('paths outside the project and non-video files are refused', async () => {
  const folder = projectWithClip();
  await assert.rejects(() => stripAudioFromProjectFile({ folderPath: folder, relativePath: '../outside.mp4', ffmpegPath: 'ffmpeg', spawn: fakeSpawn() }), /escapes the project folder/);
  fs.writeFileSync(path.join(folder, 'media', 'note.txt'), 'x');
  await assert.rejects(() => stripAudioFromProjectFile({ folderPath: folder, relativePath: 'media/note.txt', ffmpegPath: 'ffmpeg', spawn: fakeSpawn() }), /Only video files/);
});
