const test = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('events');
const { audioStatsForProjectFile, parseVolumeDetect } = require('./audio-stats');

const spawnWith = (stderr) => () => {
  const child = new EventEmitter();
  child.stderr = new EventEmitter();
  setImmediate(() => { child.stderr.emit('data', stderr); child.emit('close', 0); });
  return child;
};

test('volumedetect output is read into mean and peak levels', () => {
  const parsed = parseVolumeDetect('[Parsed_volumedetect_0 @ 0x1] mean_volume: -17.7 dB\n[Parsed_volumedetect_0 @ 0x1] max_volume: -0.0 dB\n');
  assert.equal(parsed.meanDb, -17.7);
  assert.equal(parsed.maxDb, -0);
  assert.equal(parseVolumeDetect('mean_volume: -inf dB\nmax_volume: -inf dB').meanDb, -91);
});

test('a clip with audio gives its levels', async () => {
  const result = await audioStatsForProjectFile({ folderPath: '/p', relativePath: 'media/a.mp4', ffmpegPath: 'ffmpeg', spawn: spawnWith('mean_volume: -30.9 dB\nmax_volume: -9.6 dB\n') });
  assert.deepEqual(result, { ok: true, hasAudio: true, meanDb: -30.9, maxDb: -9.6 });
});

test('a clip with no audio track says so', async () => {
  const result = await audioStatsForProjectFile({ folderPath: '/p', relativePath: 'media/a.mp4', ffmpegPath: 'ffmpeg', spawn: spawnWith("Stream map '0:a' matches no streams.\nOutput file does not contain any stream") });
  assert.equal(result.hasAudio, false);
});

test('a path outside the project is refused and unreadable output is an error', async () => {
  await assert.rejects(() => audioStatsForProjectFile({ folderPath: '/p', relativePath: '../x.mp4', ffmpegPath: 'ffmpeg', spawn: spawnWith('') }), /escapes the project folder/);
  await assert.rejects(() => audioStatsForProjectFile({ folderPath: '/p', relativePath: 'a.mp4', ffmpegPath: 'ffmpeg', spawn: spawnWith('nonsense') }), /did not report/);
});
