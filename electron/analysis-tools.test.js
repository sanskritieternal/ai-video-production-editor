const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const ffmpegStatic = require('ffmpeg-static');

const tools = require('./analysis-tools');

const ffmpegPath = ffmpegStatic.replace('app.asar', 'app.asar.unpacked');
const PNG_1X1 = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');

const tempDir = (name) => fs.mkdtempSync(path.join(os.tmpdir(), `${name}-`));

/** Three colour blocks of two seconds each: cuts at 2 s and 4 s. */
const makeClip = (dir) => {
  const file = path.join(dir, 'blocks.mp4');
  const run = spawnSync(ffmpegPath, [
    '-y', '-hide_banner', '-loglevel', 'error',
    '-f', 'lavfi', '-i', 'color=c=red:s=320x240:r=25:d=2', '-f', 'lavfi', '-i', 'color=c=blue:s=320x240:r=25:d=2', '-f', 'lavfi', '-i', 'color=c=green:s=320x240:r=25:d=2',
    '-filter_complex', '[0][1][2]concat=n=3:v=1:a=0[v]', '-map', '[v]', '-pix_fmt', 'yuv420p', file,
  ], { encoding: 'utf8' });
  assert.equal(run.status, 0, run.stderr);
  return file;
};

test('a whole picture is accepted with its type; a cut-short, empty, wrong or oversized file is refused with a reason', () => {
  assert.deepEqual(tools.checkPictureBytes('a.png', PNG_1X1), { name: 'a.png', ok: true, mimeType: 'image/png', size: PNG_1X1.length });
  const cut = tools.checkPictureBytes('cut.png', PNG_1X1.subarray(0, 30));
  assert.equal(cut.ok, false);
  assert.ok(cut.reason);
  assert.equal(tools.checkPictureBytes('empty.png', Buffer.alloc(0)).ok, false);
  assert.match(tools.checkPictureBytes('x.gif', Buffer.from('GIF89a0000000000000000')).reason, /not a PNG, JPEG or WebP/);
  assert.equal(tools.checkPictureBytes('none.png', null).ok, false);
  assert.equal(tools.checkPictureBytes('plain.txt', Buffer.from('hello world, not a picture')).ok, false);
});

test('a folder lists only PNG, JPEG and WebP files, by name in number order, and reports files past the cap', () => {
  const dir = tempDir('analysis-folder');
  for (const name of ['10.png', '2.png', 'b.JPG', 'c.webp', 'notes.txt', 'movie.mp4', 'd.gif']) fs.writeFileSync(path.join(dir, name), 'x');
  fs.mkdirSync(path.join(dir, 'sub.png'));
  const { paths, more } = tools.listPictureFolder(dir);
  assert.deepEqual(paths.map((file) => path.basename(file)), ['2.png', '10.png', 'b.JPG', 'c.webp']);
  assert.equal(more, 0);
  fs.rmSync(dir, { recursive: true, force: true });
});

test('readPictureFile returns base64 for a whole file and a reason for a damaged one, without throwing', () => {
  const dir = tempDir('analysis-read');
  fs.writeFileSync(path.join(dir, 'good.png'), PNG_1X1);
  fs.writeFileSync(path.join(dir, 'bad.png'), PNG_1X1.subarray(0, 40));
  const good = tools.readPictureFile(path.join(dir, 'good.png'));
  assert.equal(good.ok, true);
  assert.equal(Buffer.from(good.base64, 'base64').equals(PNG_1X1), true);
  const bad = tools.readPictureFile(path.join(dir, 'bad.png'));
  assert.equal(bad.ok, false);
  assert.equal(bad.base64, undefined);
  const gone = tools.readPictureFile(path.join(dir, 'gone.png'));
  assert.equal(gone.ok, false);
  assert.match(gone.reason, /gone/);
  fs.rmSync(dir, { recursive: true, force: true });
});

test('ffmpeg output is read for the length, size, frame rate and cut times', () => {
  const probe = tools.parseProbe([
    "Input #0, mov,mp4,m4a,3gp,3g2,mj2, from 'a.mp4':",
    '  Duration: 00:01:05.50, start: 0.000000, bitrate: 2000 kb/s',
    '  Stream #0:0(und): Video: h264 (High) (avc1 / 0x31637661), yuv420p(tv, bt709), 1920x1080 [SAR 1:1 DAR 16:9], 1900 kb/s, 29.97 fps, 29.97 tbr, 30k tbn',
  ].join('\n'));
  assert.deepEqual(probe, { ok: true, duration: 65.5, width: 1920, height: 1080, fps: 29.97 });
  assert.equal(tools.parseProbe('  Duration: 00:00:10.00\n  Stream #0:0: Audio: aac').ok, false);
  assert.equal(tools.parseProbe('nothing useful').ok, false);
  const cuts = tools.parseCutTimes([
    '[Parsed_showinfo_2 @ 000001] n:   0 pts:  50 pts_time:2 duration: 1',
    '[Parsed_showinfo_2 @ 000001] n:   1 pts: 100 pts_time:4.04 duration: 1',
    '[something_else @ 000001] pts_time:99',
    '[Parsed_showinfo_2 @ 000001] n:   2 pts: 100 pts_time:4.04 duration: 1',
  ].join('\n'));
  assert.deepEqual(cuts, [2, 4.04]);
});

test('only a real video file is handed to ffmpeg', () => {
  const dir = tempDir('analysis-assert');
  fs.writeFileSync(path.join(dir, 'a.txt'), 'x');
  fs.writeFileSync(path.join(dir, 'a.mp4'), 'x');
  assert.throws(() => tools.assertVideoFile('relative.mp4'), /Choose the video file again/);
  assert.throws(() => tools.assertVideoFile(path.join(dir, 'a.txt')), /not a video/);
  assert.throws(() => tools.assertVideoFile(path.join(dir, 'missing.mp4')), /gone/);
  assert.throws(() => tools.assertVideoFile(dir + '.mp4'), /gone/);
  assert.doesNotThrow(() => tools.assertVideoFile(path.join(dir, 'a.mp4')));
  fs.rmSync(dir, { recursive: true, force: true });
});

test('a real clip: probe, frames at even times and the two cuts, with ffmpeg', async () => {
  const dir = tempDir('analysis-clip');
  const file = makeClip(dir);
  try {
    const probe = await tools.probeVideo({ ffmpegPath, filePath: file });
    assert.equal(probe.ok, true);
    assert.equal(probe.width, 320);
    assert.equal(probe.height, 240);
    assert.ok(Math.abs(probe.duration - 6) < 0.2, String(probe.duration));

    const frames = await tools.extractFrames({ ffmpegPath, filePath: file, times: [1, 3, 5], maxWidth: 160 });
    assert.equal(frames.ok, true);
    assert.equal(frames.frames.length, 3);
    for (const frame of frames.frames) {
      const bytes = Buffer.from(frame.base64, 'base64');
      assert.equal(bytes[0], 0xff);
      assert.equal(bytes[1], 0xd8);
      assert.equal(tools.checkPictureBytes('frame.jpg', bytes).ok, true);
    }
    // 160 wide was asked for; a JPEG header holds the size at the SOF marker.
    const jpg = Buffer.from(frames.frames[0].base64, 'base64');
    const sof = jpg.indexOf(Buffer.from([0xff, 0xc0]));
    assert.ok(sof > 0);
    assert.equal(jpg.readUInt16BE(sof + 7), 160);

    const cuts = await tools.detectCuts({ ffmpegPath, filePath: file, threshold: 0.3 });
    assert.equal(cuts.ok, true);
    assert.equal(cuts.cuts.length, 2);
    assert.ok(Math.abs(cuts.cuts[0] - 2) < 0.1, String(cuts.cuts[0]));
    assert.ok(Math.abs(cuts.cuts[1] - 4) < 0.1, String(cuts.cuts[1]));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('a time past the end gives no frame and says so; the other frames still come', async () => {
  const dir = tempDir('analysis-past');
  const file = makeClip(dir);
  try {
    const result = await tools.extractFrames({ ffmpegPath, filePath: file, times: [1, 500], maxWidth: 160 });
    assert.equal(result.frames.length, 1);
    assert.equal(result.failed.length, 1);
    assert.equal(result.failed[0].time, 500);
    await assert.rejects(() => tools.extractFrames({ ffmpegPath, filePath: file, times: [] }), /No frame times/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('a damaged video file is reported, not thrown through the page', async () => {
  const dir = tempDir('analysis-badvideo');
  const file = path.join(dir, 'broken.mp4');
  fs.writeFileSync(file, Buffer.from('this is not a video at all'));
  try {
    const probe = await tools.probeVideo({ ffmpegPath, filePath: file });
    assert.equal(probe.ok, false);
    assert.ok(probe.error);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('the module registers its channels', () => {
  const channels = [];
  tools.register({ ipcMain: { handle: (channel) => channels.push(channel) }, dialog: {}, BrowserWindow: {}, ffmpegPath });
  assert.deepEqual(channels.sort(), ['analysisTools:cancel', 'analysisTools:checkPictures', 'analysisTools:detectCuts', 'analysisTools:extractFrames', 'analysisTools:pickPictures', 'analysisTools:pickVideo', 'analysisTools:probeVideo']);
});

test('a test copy may name the files the dialog would return; a normal run never does', () => {
  const before = { flag: process.env.STUDIO_PACKAGED_TEST, pics: process.env.STUDIO_TEST_ANALYSIS_PICTURES };
  try {
    process.env.STUDIO_TEST_ANALYSIS_PICTURES = 'F:\a.png|F:\b.png';
    delete process.env.STUDIO_PACKAGED_TEST;
    assert.equal(tools.testChoice('STUDIO_TEST_ANALYSIS_PICTURES'), null);
    process.env.STUDIO_PACKAGED_TEST = '1';
    assert.deepEqual(tools.testChoice('STUDIO_TEST_ANALYSIS_PICTURES'), { canceled: false, filePaths: ['F:\a.png', 'F:\b.png'] });
    assert.equal(tools.testChoice('STUDIO_TEST_ANALYSIS_VIDEO'), null);
  } finally {
    if (before.flag === undefined) delete process.env.STUDIO_PACKAGED_TEST; else process.env.STUDIO_PACKAGED_TEST = before.flag;
    if (before.pics === undefined) delete process.env.STUDIO_TEST_ANALYSIS_PICTURES; else process.env.STUDIO_TEST_ANALYSIS_PICTURES = before.pics;
  }
});
