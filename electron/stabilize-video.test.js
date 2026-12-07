const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const { buildStabilizeCommand, stabilizeProjectVideo } = require('./stabilize-video');

let ffmpeg = null;
try { ffmpeg = require('ffmpeg-static'); } catch { /* skipped below */ }

test('buildStabilizeCommand: strength is kept between 1 and 10 and sets the search range; sound is copied', () => {
  const weak = buildStabilizeCommand({ source: 'in.mp4', output: 'out.mp4', strength: -4 });
  const strong = buildStabilizeCommand({ source: 'in.mp4', output: 'out.mp4', strength: 99 });
  assert.match(weak.join(' '), /deshake=rx=16:ry=16:/);
  assert.match(strong.join(' '), /deshake=rx=64:ry=64:/);
  for (let level = 1; level <= 10; level += 1) {
    const range = Number(/rx=(\d+)/.exec(buildStabilizeCommand({ source: 'a', output: 'b', strength: level }).join(' '))[1]);
    assert.equal(range % 16, 0, `strength ${level}: range ${range} is a multiple of 16`);
  }
  assert.equal(strong[strong.length - 1], 'out.mp4');
  assert.ok(strong.includes('-c:a') && strong.includes('copy'), 'sound is copied');
});

test('stabilizeProjectVideo refuses a file that is not a video', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'stab-'));
  fs.writeFileSync(path.join(dir, 'a.png'), 'x');
  await assert.rejects(() => stabilizeProjectVideo({ folderPath: dir, relativePath: 'a.png', ffmpegPath: 'ffmpeg' }), /Only video files/);
});

test('stabilizeProjectVideo makes a steadier copy with the real ffmpeg and leaves the original alone', { skip: !ffmpeg }, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'stab-real-'));
  const shaky = path.join(dir, 'shaky.mp4');
  // A test picture seen through a window that jumps around: 2 seconds of shake.
  execFileSync(ffmpeg, ['-y', '-loglevel', 'error', '-f', 'lavfi', '-i', 'testsrc2=size=480x320:rate=25:duration=2',
    '-vf', "crop=420:280:x='30+14*sin(n*1.7)+6*sin(n*0.6)':y='20+10*cos(n*1.3)',scale=420:280", '-pix_fmt', 'yuv420p', shaky]);
  const sizeBefore = fs.statSync(shaky).size;
  const result = await stabilizeProjectVideo({ folderPath: dir, relativePath: 'shaky.mp4', ffmpegPath: ffmpeg, strength: 6 });
  assert.equal(result.relativePath, 'shaky.stabilized.mp4');
  assert.ok(fs.existsSync(result.path) && fs.statSync(result.path).size > 1000);
  assert.equal(fs.statSync(shaky).size, sizeBefore, 'the original is untouched');
  assert.deepEqual(fs.readdirSync(dir).sort(), ['shaky.mp4', 'shaky.stabilized.mp4'], 'no temporary files are left');
  // How much the picture jumps from one frame to the next: the average brightness of the difference between neighbouring frames.
  const jitter = (file) => {
    const text = require('child_process').spawnSync(ffmpeg, ['-hide_banner', '-i', file, '-vf', 'tblend=all_mode=difference,signalstats,metadata=print:key=lavfi.signalstats.YAVG', '-f', 'null', process.platform === 'win32' ? 'NUL' : '/dev/null'], { encoding: 'utf8' }).stderr;
    const values = [...text.matchAll(/YAVG=([\d.]+)/g)].map((match) => Number(match[1])).slice(1);
    return values.reduce((sum, value) => sum + value, 0) / Math.max(1, values.length);
  };
  const before = jitter(shaky);
  const after = jitter(result.path);
  assert.ok(after < before, `the stabilised copy jumps less between frames (${after.toFixed(2)} against ${before.toFixed(2)})`);
});
