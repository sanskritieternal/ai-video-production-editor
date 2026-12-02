// Burn captions in Export with a look that has a Latin stand-in (APP-155): Yellow Pop draws its Latin line in the bundled Bebas Neue, not Impact.
// A synthetic timeline goes through renderTimeline() with a real ffmpeg binary, and the exported pixels are compared with two references made from
// the same subtitle clips by the same ffmpeg: one with the bundled fonts beside the file (the stand-in) and one without (Impact, as before).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync, spawnSync } = require('child_process');
const ffmpegStatic = require('ffmpeg-static');

const hasFfmpeg = Boolean(ffmpegStatic) && fs.existsSync(ffmpegStatic);
const { renderTimeline } = require('./ffmpeg-handler');
const { buildExportAss } = require('../src/captionStyles/exportCaptions.ts');
const { getCaptionStyle } = require('../src/captionStyles/captionStyles.ts');
const { captionFontsDir } = require('./caption-fonts');

const W = 640;
const H = 360;
const run = (args) => execFileSync(ffmpegStatic, ['-hide_banner', '-loglevel', 'error', '-y', ...args]);
const fixtures = [];
test.after(() => { for (const dir of fixtures) fs.rmSync(dir, { recursive: true, force: true }); });

const subtitle = (id, start, text, words) => ({
  id, mediaId: 'tx', trackId: 'tt', start, end: start + words[words.length - 1][2], duration: words[words.length - 1][2], speed: 1, effect: null,
  textConfig: { content: text, font: 'Arial', size: 40, color: '#F8FAFC', position: 'bottom-center' },
  subtitleSegment: { groupId: 'g', sourceClipId: 'c1', segmentIndex: 0, startOffset: words[0][1], endOffset: words[words.length - 1][2], words: words.map(([t, s, e]) => ({ text: t, start: s, end: e })) },
});
const CLIP = subtitle('s1', 1, 'Morning habits make the day easier', [['Morning', 0, 0.5], ['habits', 0.5, 1], ['make', 1, 1.5], ['the', 1.5, 2], ['day', 2, 2.5], ['easier', 2.5, 3]]);

const makeProject = () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'avpe-standin-'));
  fixtures.push(dir);
  fs.mkdirSync(path.join(dir, 'media'));
  run(['-f', 'lavfi', '-i', `color=c=0x202020:s=${W}x${H}:r=25:d=4`, '-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo', '-shortest', '-t', '4', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', path.join(dir, 'media', 'clip.mp4')]);
  run(['-f', 'lavfi', '-i', 'color=c=0x202020:s=64x64:d=1', '-frames:v', '1', path.join(dir, 'media', 'logo.png')]);
  const project = {
    mediaItems: [{ id: 'v1', name: 'Clip', type: 'video', url: '', path: 'media/clip.mp4' }, { id: 'tx', name: 'Titles', type: 'image', url: '', path: 'media/logo.png' }],
    timelineTracks: [{ id: 'tv', type: 'video', name: 'V1' }, { id: 'tt', type: 'video', name: 'Subtitles' }],
    timelineClips: [{ id: 'c1', mediaId: 'v1', trackId: 'tv', start: 0, end: 4, duration: 4, speed: 1, sourceIn: 0, sourceOut: 4, effect: null }, CLIP],
  };
  return { dir, project };
};
const settings = (delivery, name) => ({ width: W, height: H, fps: 25, bitrateKbps: 6000, gpuAcceleration: 'off', videoCodec: 'h264', container: 'mp4', bitDepth: 8, colorProfile: 'rec709', filename: name, delivery: { outputKind: 'video', audio: { enabled: false }, scaleMode: 'fit', ...delivery } });
const frameOf = (file, t) => spawnSync(ffmpegStatic, ['-v', 'error', '-ss', String(t), '-i', file, '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: 20 * 1024 * 1024 }).stdout;
const distance = (a, b) => { let sum = 0; for (let i = 0; i < a.length; i += 1) sum += Math.abs(a[i] - b[i]); return sum; };

/** The same subtitle clip burned by the same ffmpeg over a flat picture, with the bundled fonts beside the file or without them. */
const reference = (bundledFonts, t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'avpe-standin-ref-'));
  fixtures.push(dir);
  fs.cpSync(captionFontsDir({ resourcesPath: '' }), path.join(dir, 'fonts'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'c.ass'), buildExportAss([CLIP], getCaptionStyle('yellow-pop'), { width: W, height: H, title: 'Export captions', bundledFonts }), 'utf8');
  const r = spawnSync(ffmpegStatic, ['-v', 'error', '-f', 'lavfi', '-i', `color=c=0x202020:s=${W}x${H}:d=4:r=25`, '-vf', 'ass=c.ass:fontsdir=fonts', '-ss', String(t), '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { cwd: dir, maxBuffer: 20 * 1024 * 1024 });
  assert.equal(r.status, 0, String(r.stderr));
  return r.stdout;
};

test('Export draws Yellow Pop in the bundled Bebas Neue: the exported picture is far closer to the stand-in reference than to the Impact one', { skip: !hasFfmpeg, timeout: 240000 }, async () => {
  const { dir, project } = makeProject();
  const out = await renderTimeline(dir, project, settings({ captions: { styleId: 'yellow-pop' } }, 'standin.mp4'));
  const t = 1.6;
  const exported = frameOf(out, t);
  const withStandIn = reference(true, t);
  const withImpact = reference(false, t);
  assert.ok(distance(withStandIn, withImpact) > 20000, 'the two references differ, so the comparison can tell them apart');
  const toStandIn = distance(exported, withStandIn);
  const toImpact = distance(exported, withImpact);
  assert.ok(toStandIn * 4 < toImpact, `the export is ${toImpact / Math.max(1, toStandIn)} times closer to the Bebas Neue picture (${toStandIn} against ${toImpact})`);
});
