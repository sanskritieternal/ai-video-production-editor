// APP-197: the export draws Fade to White, Dip to White, Zoom In, Glitch Cut, Lightning Flash and Film Burn.
// First the plan (holds, fades, zoom, shake, overlays), then real ffmpeg exports of a blue clip into a red clip.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const ffmpegStatic = require('ffmpeg-static');
const extras = require('./export-extras');

const near = (actual, expected, label, tolerance = 1e-6) => assert.ok(Math.abs(actual - expected) < tolerance, `${label}: ${actual} vs ${expected}`);
const entry = (id, start, end, type, duration = 1) => ({ start, end, visibleDuration: end - start, clip: { id, trackId: 'tv', transitionOut: type ? { type, duration } : undefined } });
const planOf = (type, duration = 1) => extras.planTransitions([entry('a', 0, 2, type, duration), entry('b', 2, 4)]);
const NAMES = ['Fade to White', 'Dip to White', 'Zoom In', 'Glitch Cut', 'Lightning Flash', 'Film Burn'];

test('all six are drawn now, each under its own id', () => {
  for (const name of NAMES) {
    assert.equal(extras.transitionIsDrawn(name), true, name);
    assert.equal(extras.transitionKind(name), name.toLowerCase().replace(/ /g, '-'), name);
  }
  assert.equal(extras.transitionIsDrawn('Mystery Wipe'), false);
  assert.equal(extras.transitionKind('Mystery Wipe'), 'crossfade');
});

test('Fade to White: both pictures fade across the whole transition and a white veil rises to 0.7', () => {
  const [a, b] = planOf('Fade to White');
  near(a.holdAfter, 0.5, 'holdAfter'); near(b.holdBefore, 0.5, 'holdBefore');
  near(a.fadeOut, 1, 'fadeOut'); near(a.fadeOutLead, 1, 'fadeOut lead');
  near(b.fadeIn, 1, 'fadeIn'); near(b.fadeInAt, 0, 'fadeIn at');
  assert.deepEqual([a.overlayOut.kind, a.overlayOut.expr], ['white', '0.7*sin(PI*P)']);
  near(a.overlayOut.t0, 1.5, 'overlay starts'); near(a.overlayOut.d, 1, 'overlay length');
});

test('Dip to White: the old picture is gone at the cut, the new one starts there, white peaks at 0.8 in the middle', () => {
  const [a, b] = planOf('Dip to White');
  near(a.holdAfter, 0, 'holdAfter'); near(b.holdBefore, 0, 'holdBefore');
  near(a.fadeOut, 0.5, 'fadeOut'); near(a.fadeOutLead, 0.5, 'fadeOut lead');
  near(b.fadeIn, 0.5, 'fadeIn'); near(b.fadeInAt, 0, 'fadeIn at');
  assert.match(a.overlayOut.expr, /^0\.8\*/);
});

test('Zoom In: the old picture stays whole and zooms to 1.12, the new one fades in from 1.08', () => {
  const [a, b] = planOf('Zoom In', 0.8);
  near(a.fadeOut, 0, 'no fade out'); near(b.fadeIn, 0.8, 'fadeIn');
  assert.equal(a.overlayOut, null);
  const out = extras.buildZoomFactor(a, { visibleDuration: a.visibleDuration + a.holdAfter });
  assert.match(out, /1\+\(1\.12-1\)\*clip\(\(t-/);
  const inn = extras.buildZoomFactor(b, { visibleDuration: b.visibleDuration + b.holdBefore });
  assert.match(inn, /1\.08\+\(1-1\.08\)\*clip\(\(t-0\)\/0\.8/);
  assert.equal(extras.buildZoomFactor({ effectIn: null, effectOut: null }, { visibleDuration: 2 }), '');
});

test('Glitch Cut shakes the old picture down and the new one up, only while it runs', () => {
  const [a, b] = planOf('Glitch Cut', 0.55);
  assert.match(extras.buildMotionOffsets(a, { start: 0, end: 2.275 }).x, /between\(t,1\.725,2\.275\)\*0\.01771\*\(1-clip/);
  assert.match(extras.buildMotionOffsets(b, { start: 1.725, end: 4 }).x, /between\(t,1\.725,2\.275\)\*0\.01354\*clip\(/);
  assert.equal(extras.buildMotionOffsets(planOf('Cross Fade')[0], { start: 0, end: 2.5 }).x, '');
});

test('Lightning Flash: the old picture is cut at 58 percent, the new one starts at 34 percent; Film Burn: it starts at 18 percent', () => {
  const [a, b] = planOf('Lightning Flash', 0.5);
  near(a.holdAfter, 0.04, 'holdAfter'); near(b.holdBefore, 0.08, 'holdBefore');
  near(a.fadeOut, 0.5 / 1.3, 'fadeOut', 1e-9); near(a.fadeOutLead, 0.29, 'fadeOut lead');
  near(b.fadeIn, 0.33, 'fadeIn'); near(b.fadeInAt, 0, 'fadeIn at');
  const [c, d] = planOf('Film Burn', 0.8);
  near(d.holdBefore, 0.8 * 0.32, 'burn holdBefore'); near(d.fadeIn, 0.8 * 0.82, 'burn fadeIn');
  assert.equal(c.overlayOut.kind, 'burn');
});

test('the flash and burn layers are source filters with an opacity curve and a place on the timeline', () => {
  const [a] = planOf('Lightning Flash', 0.5);
  const white = extras.buildOverlayFilter(a.overlayOut, { width: 320, height: 180, fps: 25 });
  assert.match(white, /^color=c=white:s=320x180:r=25:d=0\.5,format=gbrap,geq=r=255:g=255:b=255:a='255\*clip\(0\.95\*sin\(PI\*\(T\/0\.5\)\),0,1\)',format=rgba,setpts=PTS-STARTPTS\+1\.75\/TB$/);
  const [burn] = planOf('Film Burn', 0.8);
  assert.match(extras.buildOverlayFilter(burn.overlayOut, { width: 320, height: 180, fps: 25 }), /^color=c=black:s=320x180:r=25:d=0\.8,format=gbrap,geq=r='st\(0,\(X\*320\+Y\*180\)\/134800\);.*:a='st\(0.*\*clip\(0\.85\*sin\(PI\*\(T\/0\.8\)\),0,1\)',format=rgba,setpts=PTS-STARTPTS\+1\.6\/TB$/);
  assert.deepEqual(extras.buildTransitionOverlays(planOf('Cross Fade')), []);
});

// ---- real exports
const hasFfmpeg = Boolean(ffmpegStatic) && fs.existsSync(ffmpegStatic);
const W = 320;
const H = 180;
const run = (args) => execFileSync(ffmpegStatic, ['-hide_banner', '-loglevel', 'error', '-y', ...args]);
const durationOf = (file) => {
  let info = '';
  try { execFileSync(ffmpegStatic, ['-hide_banner', '-i', file], { stdio: 'pipe' }); } catch (error) { info = String(error.stderr || ''); }
  const match = info.match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/);
  return match ? Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3]) : NaN;
};
const pixelAt = (file, seconds, x, y) => {
  const raw = execFileSync(ffmpegStatic, ['-hide_banner', '-loglevel', 'error', '-ss', String(seconds), '-i', file, '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: 1 << 24 });
  const at = (y * W + x) * 3;
  return { r: raw[at], g: raw[at + 1], b: raw[at + 2] };
};
const fixtures = [];
test.after(() => { for (const dir of fixtures) fs.rmSync(dir, { recursive: true, force: true }); });
const { renderTimeline } = hasFfmpeg ? require('./ffmpeg-handler') : {};
const makeProject = (transitionType, duration) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'avpe-fx-'));
  fixtures.push(dir);
  fs.mkdirSync(path.join(dir, 'media'));
  for (const color of ['blue', 'red']) run(['-f', 'lavfi', '-i', `color=c=${color}:s=${W}x${H}:r=25:d=2`, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', path.join(dir, 'media', `${color}.mp4`)]);
  return {
    dir,
    project: {
      mediaItems: [{ id: 'mb', name: 'Blue', type: 'video', url: '', path: 'media/blue.mp4' }, { id: 'mr', name: 'Red', type: 'video', url: '', path: 'media/red.mp4' }],
      timelineTracks: [{ id: 'tv', type: 'video', name: 'V1' }],
      timelineClips: [
        { id: 'a', mediaId: 'mb', trackId: 'tv', start: 0, end: 2, duration: 2, speed: 1, sourceIn: 0, sourceOut: 2, effect: null, transitionOut: { type: transitionType, duration } },
        { id: 'b', mediaId: 'mr', trackId: 'tv', start: 2, end: 4, duration: 2, speed: 1, sourceIn: 0, sourceOut: 2, effect: null },
      ],
    },
  };
};
const settings = { width: W, height: H, fps: 25, bitrateKbps: 1500, gpuAcceleration: 'off', videoCodec: 'h264', container: 'mp4', bitDepth: 8, colorProfile: 'rec709' };

// What the middle of the transition (second 2.0, or the stated second) must look like, from the preview's own numbers.
const CASES = [
  { type: 'Fade to White', duration: 1, at: 2, check: (p) => p.r > 130 && p.b > 130 && p.g > 60, note: 'both pictures half visible under a white veil' },
  { type: 'Dip to White', duration: 1, at: 2, check: (p) => p.r > 170 && p.g > 170 && p.b > 170, note: 'nearly white at the cut' },
  { type: 'Zoom In', duration: 0.8, at: 2, check: (p) => p.r > 90 && p.b > 90 && p.g < 40, note: 'the old picture whole, the new one half in' },
  { type: 'Glitch Cut', duration: 0.55, at: 2, check: (p) => p.r > 90 && p.b > 90, note: 'both pictures half visible' },
  { type: 'Lightning Flash', duration: 0.5, at: 2, check: (p) => p.r > 200 && p.g > 200 && p.b > 200, note: 'white flash at the middle' },
  { type: 'Film Burn', duration: 0.8, at: 2, check: (p) => p.g > 25 && p.r > 120 && p.r > p.b + 50, note: 'warm burn colours the frame' },
];

for (const item of CASES) {
  test(`export: ${item.type} keeps the film length and looks right in the middle (${item.note})`, { skip: !hasFfmpeg, timeout: 180000 }, async () => {
    const { dir, project } = makeProject(item.type, item.duration);
    const out = await renderTimeline(dir, project, { ...settings, filename: `${item.type.replace(/ /g, '-')}.mp4` });
    assert.ok(Math.abs(durationOf(out) - 4) < 0.15, `duration ${durationOf(out)}`);
    const before = pixelAt(out, 1.2, 160, 90);
    const after = pixelAt(out, 3.2, 160, 90);
    assert.ok(before.b > 150 && before.r < 90, `before: ${JSON.stringify(before)}`);
    assert.ok(after.r > 150 && after.b < 90, `after: ${JSON.stringify(after)}`);
    const middle = pixelAt(out, item.at, 160, 90);
    assert.ok(item.check(middle), `middle: ${JSON.stringify(middle)}`);
  });
}

// APP-200: the white veil of Fade to White rises to 0.7 and falls back to 0, so the picture does not jump when the transition ends.
test('export: Fade to White has no jump at the end (the veil is nearly gone just before the new picture is alone)', { skip: !hasFfmpeg, timeout: 180000 }, async () => {
  const { dir, project } = makeProject('Fade to White', 1);
  const out = await renderTimeline(dir, project, { ...settings, filename: 'Fade-to-White-end.mp4' });
  const justBefore = pixelAt(out, 2.44, 160, 90);
  const justAfter = pixelAt(out, 2.56, 160, 90);
  for (const channel of ['r', 'g', 'b']) assert.ok(Math.abs(justBefore[channel] - justAfter[channel]) < 60, `${channel}: ${JSON.stringify({ justBefore, justAfter })}`);
});
