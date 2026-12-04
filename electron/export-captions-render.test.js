// Burn captions in Export, end to end: a synthetic timeline with subtitle clips goes through renderTimeline() with a real ffmpeg binary,
// and the pixels of the exported video are looked at.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync, spawnSync } = require('child_process');
const ffmpegStatic = require('ffmpeg-static');

const hasFfmpeg = Boolean(ffmpegStatic) && fs.existsSync(ffmpegStatic);
const { skipUnlessFilters } = require('./test-support/ffmpeg-capabilities');
const noDrawtext = skipUnlessFilters(ffmpegStatic, 'drawtext');
const { renderTimeline } = require('./ffmpeg-handler');
const { normalizeDeliveryOptions } = require('./export-settings');

const W = 640;
const H = 360;
const run = (args) => execFileSync(ffmpegStatic, ['-hide_banner', '-loglevel', 'error', '-y', ...args]);
const durationOf = (file) => {
  const info = spawnSync(ffmpegStatic, ['-hide_banner', '-i', file], { encoding: 'utf8' }).stderr;
  const m = info.match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/);
  return m ? Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) : NaN;
};

const fixtures = [];
test.after(() => { if (!process.env.KEEP_FIXTURES) for (const dir of fixtures) fs.rmSync(dir, { recursive: true, force: true }); });

const subtitle = (id, start, text, words) => ({
  id, mediaId: 'tx', trackId: 'tt', start, end: start + words[words.length - 1][2], duration: words[words.length - 1][2], speed: 1, effect: null,
  textConfig: { content: text, font: 'Arial', size: 40, color: '#F8FAFC', position: 'bottom-center' },
  subtitleSegment: { groupId: 'g', sourceClipId: 'c1', segmentIndex: 0, startOffset: words[0][1], endOffset: words[words.length - 1][2], words: words.map(([t, s, e]) => ({ text: t, start: s, end: e })) },
});

/** A flat dark 4 s picture with subtitle clips on top, so the only colour on screen is what the captions draw. */
const makeProject = (subtitles) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'avpe-captions-'));
  fixtures.push(dir);
  fs.mkdirSync(path.join(dir, 'media'));
  run(['-f', 'lavfi', '-i', `color=c=0x202020:s=${W}x${H}:r=25:d=4`, '-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo', '-shortest', '-t', '4', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', path.join(dir, 'media', 'clip.mp4')]);
  run(['-f', 'lavfi', '-i', 'color=c=0x202020:s=64x64:d=1', '-frames:v', '1', path.join(dir, 'media', 'logo.png')]);
  const project = {
    mediaItems: [{ id: 'v1', name: 'Clip', type: 'video', url: '', path: 'media/clip.mp4' }, { id: 'tx', name: 'Titles', type: 'image', url: '', path: 'media/logo.png' }],
    timelineTracks: [{ id: 'tv', type: 'video', name: 'V1' }, { id: 'tt', type: 'video', name: 'Subtitles' }],
    timelineClips: [{ id: 'c1', mediaId: 'v1', trackId: 'tv', start: 0, end: 4, duration: 4, speed: 1, sourceIn: 0, sourceOut: 4, effect: null }, ...subtitles],
  };
  return { dir, project };
};

const settings = (delivery, name) => ({ width: W, height: H, fps: 25, bitrateKbps: 3000, gpuAcceleration: 'off', videoCodec: 'h264', container: 'mp4', bitDepth: 8, colorProfile: 'rec709', filename: name, delivery: { outputKind: 'video', audio: { enabled: false }, scaleMode: 'fit', ...delivery } });

const frame = (file, t) => spawnSync(ffmpegStatic, ['-v', 'error', '-ss', String(t), '-i', file, '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: 20 * 1024 * 1024 }).stdout;
const count = (raw, test) => { let n = 0; for (let i = 0; i + 2 < raw.length; i += 3) if (test(raw[i], raw[i + 1], raw[i + 2])) n += 1; return n; };
const centroid = (raw, test) => { let sx = 0; let n = 0; for (let i = 0; i + 2 < raw.length; i += 3) if (test(raw[i], raw[i + 1], raw[i + 2])) { sx += (i / 3) % W; n += 1; } return n ? sx / n : null; };
const yellow = (r, g, b) => r > 220 && g > 190 && b < 110;
const white = (r, g, b) => r > 230 && g > 230 && b > 230;
const green = (r, g, b) => g > 200 && r < 80 && b < 80;
const red = (r, g, b) => r > 200 && g < 80 && b < 80;

const LATIN = subtitle('s1', 1, 'Morning habits make the day easier', [['Morning', 0, 0.5], ['habits', 0.5, 1], ['make', 1, 1.5], ['the', 1.5, 2], ['day', 2, 2.5], ['easier', 2.5, 3]]);

test('the delivery option is read safely: a known look and clean changes, nothing else', () => {
  const o = normalizeDeliveryOptions({ captions: { styleId: 'plain-yellow', overrides: { primary: '#ff0000', size: 99, position: 'sideways', evil: 'x', wordsPerLine: 3.4 } } });
  assert.equal(o.captions.styleId, 'plain-yellow');
  assert.deepEqual(o.captions.overrides, { primary: '#FF0000', size: 14, wordsPerLine: 3 });
  assert.equal(normalizeDeliveryOptions({ captions: { styleId: 'no-such-look' } }).captions.styleId, null);
  assert.equal(normalizeDeliveryOptions({ captions: { styleId: '../../x' } }).captions.styleId, null);
  assert.equal(normalizeDeliveryOptions({}).captions.styleId, null);
  assert.equal(normalizeDeliveryOptions({ outputKind: 'audio', captions: { styleId: 'plain-yellow' } }).captions.styleId, null, 'video output only');
});

test('a chosen look is burned in over the picture, and the plain text line is not drawn as well', { skip: !hasFfmpeg ? true : noDrawtext, timeout: 180000 }, async () => {
  const plain = makeProject([LATIN]);
  const looked = makeProject([LATIN]);
  const a = await renderTimeline(plain.dir, plain.project, settings({}, 'plain.mp4'));
  const b = await renderTimeline(looked.dir, looked.project, settings({ captions: { styleId: 'plain-yellow' } }, 'look.mp4'));
  const t = 1.6;
  assert.ok(count(frame(a, t), white) > 40, 'the plain text line is white');
  assert.equal(count(frame(a, t), yellow), 0);
  assert.ok(count(frame(b, t), yellow) > 40, 'the look is yellow');
  assert.ok(count(frame(b, t), white) < count(frame(a, t), white) * 0.2, 'the plain line is gone, not drawn on top');
  assert.equal(count(frame(b, 0.3), yellow), 0, 'nothing before the subtitle starts');
  assert.ok(Math.abs(durationOf(b) - 4) < 0.15);
});

test('Urdu reads right to left in the exported video: the first word, swept first, is at the right', { skip: !hasFfmpeg, timeout: 240000 }, async () => {
  const words = [['صبح', 0, 0.5], ['کی', 0.5, 1], ['عادتیں', 1, 1.5], ['دن', 1.5, 2]];
  const overrides = { primary: '#FF0000', highlight: '#00FF00', outline: '#000000' };
  for (const [name, text, wordList] of [['urdu', 'صبح کی عادتیں دن', words], ['latin', 'Morning habits make day', [['Morning', 0, 0.5], ['habits', 0.5, 1], ['make', 1, 1.5], ['day', 1.5, 2]]]]) {
    const { dir, project } = makeProject([subtitle('s1', 1, text, wordList)]);
    const out = await renderTimeline(dir, project, settings({ captions: { styleId: 'karaoke-rose', overrides } }, `${name}.mp4`));
    const raw = frame(out, 1.9); // the first word and part of the second are swept
    const swept = centroid(raw, green);
    const ahead = centroid(raw, red);
    assert.ok(swept !== null && ahead !== null, `${name}: both colours on screen`);
    if (name === 'latin') assert.ok(swept < ahead, `latin: swept words at the left (${swept} vs ${ahead})`);
    else assert.ok(swept > ahead, `urdu: swept words at the right (${swept} vs ${ahead})`);
  }
});

test('a part of the timeline is exported: the captions stay on their words', { skip: !hasFfmpeg, timeout: 180000 }, async () => {
  const { dir, project } = makeProject([LATIN]); // on screen 1.0 s to 4.0 s of the timeline
  const out = await renderTimeline(dir, project, settings({ range: { start: 2, end: 3.5 }, captions: { styleId: 'plain-yellow' } }, 'range.mp4'));
  assert.ok(Math.abs(durationOf(out) - 1.5) < 0.15, `length ${durationOf(out)}`);
  assert.ok(count(frame(out, 0.4), yellow) > 40, 'the caption is on at 2.4 s of the timeline');
  assert.ok(count(frame(out, 1.2), yellow) > 40, 'and at 3.2 s');
  // A caption that has not started yet is not shown early: this one starts at 3.0 s of the timeline = 1.0 s of the export.
  const late = makeProject([subtitle('s2', 3, 'Later words here', [['Later', 0, 0.4], ['words', 0.4, 0.8], ['here', 0.8, 1]])]);
  const out2 = await renderTimeline(late.dir, late.project, settings({ range: { start: 2, end: 3.9 }, captions: { styleId: 'plain-yellow' } }, 'late.mp4'));
  assert.equal(count(frame(out2, 0.5), yellow), 0, 'nothing at 2.5 s');
  // Present, not absent: how many yellow pixels a short line draws depends on the font the computer has (33 with the fallback face), so the bar is low; absent is 0.
  assert.ok(count(frame(out2, 1.3), yellow) > 15, 'on at 3.3 s');
});

test('a profile folder with an apostrophe in its name does not break the export', { skip: !hasFfmpeg, timeout: 180000 }, async () => {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'avpe-apos-'));
  const apos = path.join(base, "O'Brien's temp");
  fs.mkdirSync(apos);
  const { dir, project } = makeProject([LATIN]);
  const previous = { TEMP: process.env.TEMP, TMP: process.env.TMP, TMPDIR: process.env.TMPDIR };
  process.env.TEMP = apos; process.env.TMP = apos; process.env.TMPDIR = apos;
  try {
    const out = await renderTimeline(dir, project, settings({ captions: { styleId: 'plain-yellow' } }, 'apos.mp4'));
    assert.ok(count(frame(out, 1.6), yellow) > 40);
    assert.deepEqual(fs.readdirSync(apos).filter((name) => name.startsWith('export-captions-')), [], 'the work folder is removed afterwards');
  } finally {
    for (const [key, value] of Object.entries(previous)) { if (value === undefined) delete process.env[key]; else process.env[key] = value; }
    fs.rmSync(base, { recursive: true, force: true });
  }
});

test('plain text overlays export with an apostrophe in the temp folder (APP-210)', { skip: !hasFfmpeg ? true : noDrawtext, timeout: 180000 }, async () => {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'avpe-apos2-'));
  const apos = path.join(base, "O'Brien's temp");
  fs.mkdirSync(apos);
  const { dir, project } = makeProject([LATIN]);
  const previous = { TEMP: process.env.TEMP, TMP: process.env.TMP, TMPDIR: process.env.TMPDIR };
  process.env.TEMP = apos; process.env.TMP = apos; process.env.TMPDIR = apos;
  try {
    const out = await renderTimeline(dir, project, settings({}, 'apos-plain.mp4'));
    assert.ok(count(frame(out, 1.6), white) > 40, 'the plain white text line is drawn');
    assert.deepEqual(fs.readdirSync(apos).filter((name) => name.startsWith('export-')), [], 'the work folder is removed afterwards');
  } finally {
    for (const [key, value] of Object.entries(previous)) { if (value === undefined) delete process.env[key]; else process.env[key] = value; }
    fs.rmSync(base, { recursive: true, force: true });
  }
});

test('with no subtitle clips, or no look, the export is the plain one', { skip: !hasFfmpeg, timeout: 180000 }, async () => {
  const { dir, project } = makeProject([]);
  const out = await renderTimeline(dir, project, settings({ captions: { styleId: 'plain-yellow' } }, 'none.mp4'));
  assert.equal(count(frame(out, 1.6), yellow), 0);
  assert.ok(Math.abs(durationOf(out) - 4) < 0.15);
});
