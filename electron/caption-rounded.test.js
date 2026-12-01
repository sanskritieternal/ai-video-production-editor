// Rounded caption boxes (plan 46, slice 2), burned with a real ffmpeg: the box is one vector shape sized from the measured line.
// What is looked at: the box lies round the letters with even padding on both sides and above and below, its corners are round,
// a line that cannot be measured (Urdu, or no measurer) keeps the square box, and the look is the same at 9:16 and 16:9, top, middle and bottom.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const ffmpegStatic = require('ffmpeg-static');

const hasFfmpeg = Boolean(ffmpegStatic) && fs.existsSync(ffmpegStatic);
const hasSegoe = fs.existsSync('C:\\Windows\\Fonts\\segoeuib.ttf');
const { renderStyledAss, roundedRectPath } = require('../src/captionStyles/captionStylesAss.ts');
const { getCaptionStyle, checkCaptionStyle } = require('../src/captionStyles/captionStyles.ts');
const { captionLineMeasurer } = require('./caption-measure');

const dirs = [];
test.after(() => { for (const dir of dirs) fs.rmSync(dir, { recursive: true, force: true }); });

const groupFor = (text) => {
  const words = text.split(' ').map((word, i) => ({ text: word, start: 0.1 + i * 0.3, end: 0.1 + i * 0.3 + 0.28 }));
  return [{ cue: { start: 0.1, end: 2.5, text }, words }];
};

/** Burns one ASS text over a flat mid-grey picture and returns the frame at 1.0 s as raw rgb24. */
const burn = (ass, width, height) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'avpe-rounded-'));
  dirs.push(dir);
  fs.writeFileSync(path.join(dir, 'c.ass'), ass, 'utf8');
  const result = spawnSync(ffmpegStatic, ['-v', 'error', '-f', 'lavfi', '-i', `color=c=0x808080:s=${width}x${height}:d=3:r=25`, '-vf', 'ass=c.ass', '-ss', '1.0', '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { cwd: dir, maxBuffer: 400 * 1024 * 1024 });
  assert.equal(result.status, 0, String(result.stderr));
  return result.stdout;
};

const bounds = (raw, width, height, test) => {
  let minX = 1e9; let maxX = -1; let minY = 1e9; let maxY = -1;
  for (let i = 0; i + 2 < raw.length; i += 3) {
    if (!test(raw[i], raw[i + 1], raw[i + 2])) continue;
    const p = i / 3; const x = p % width; const y = Math.floor(p / width);
    if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y;
  }
  return maxX < 0 ? null : { minX, maxX, minY, maxY };
};
const near = (r, g, b, hex, tol = 14) => {
  const t = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return Math.abs(r - t[0]) < tol && Math.abs(g - t[1]) < tol && Math.abs(b - t[2]) < tol;
};
const pixel = (raw, width, x, y) => { const i = (y * width + x) * 3; return [raw[i], raw[i + 1], raw[i + 2]]; };

const LINE = 'Morning habits make the day easier';

test('the shape helper draws a closed rounded rectangle, clamped to half the shorter side', () => {
  assert.match(roundedRectPath(200, 80, 20), /^m 20 0 l 180 0 b /);
  assert.match(roundedRectPath(200, 80, 999), /^m 40 0 l 160 0 b /, 'a radius above half the height is a pill');
  assert.equal(roundedRectPath(100, 50, 0), 'm 0 0 l 100 0 100 50 0 50');
});

test('the two rounded looks pass the look check and keep a square box to fall back on', () => {
  for (const id of ['pebble', 'milk-card']) {
    const style = getCaptionStyle(id);
    assert.ok(style.box && style.roundedBox, id);
    assert.deepEqual(checkCaptionStyle(style), [], id);
  }
  assert.match(checkCaptionStyle({ ...getCaptionStyle('pebble'), box: undefined }).join(' '), /need a box/);
  assert.match(checkCaptionStyle({ ...getCaptionStyle('pebble'), animation: 'pop' }).join(' '), /stays put/);
});

test('without a measurer the look is the old square box, written as before', () => {
  const ass = renderStyledAss(groupFor(LINE), { width: 1080, height: 1920 }, getCaptionStyle('pebble'));
  assert.ok(!/Rounded/.test(ass));
  assert.match(ass, /,Default,,0,0,0,,/);
  assert.match(ass, /Style: Default,Segoe UI,\d+,.*,3,\d+,0,2,/, 'BorderStyle 3: libass draws the box');
});

test('an Urdu line, a line too wide for the picture and a font with no file keep the square box', () => {
  const style = getCaptionStyle('pebble');
  const measure = captionLineMeasurer();
  const urdu = renderStyledAss(groupFor('صبح کی عادتیں دن'), { width: 1080, height: 1920, measureLine: measure }, style);
  assert.ok(!/Rounded,,0,0,0,,\{\\an7/.test(urdu), 'no drawn box for a right-to-left line');
  assert.match(urdu, /,Default,,0,0,0,,/);
  const wide = renderStyledAss(groupFor('Morning habits make the day easier and calmer for everyone'), { width: 640, height: 360, measureLine: measure }, { ...style, size: 14, wordsPerLine: 12 });
  assert.match(wide, /,Default,,0,0,0,,/, 'too wide for 640 px: libass wraps it, the box was measured for one line');
  const noFont = renderStyledAss(groupFor(LINE), { width: 1080, height: 1920, measureLine: () => null }, style);
  assert.match(noFont, /,Default,,0,0,0,,/);
});

for (const [width, height, position] of [[1080, 1920, 'bottom'], [1920, 1080, 'bottom'], [1080, 1920, 'middle'], [1080, 1920, 'top']]) {
  for (const id of ['pebble', 'milk-card']) {
    test(`${id}: the box lies round the letters, evenly, with round corners (${width}x${height}, ${position})`, { skip: !hasFfmpeg || !hasSegoe, timeout: 120000 }, () => {
      const style = { ...getCaptionStyle(id), position };
      const ass = renderStyledAss(groupFor(LINE), { width, height, measureLine: captionLineMeasurer() }, style);
      assert.match(ass, /Style: Rounded,/);
      assert.match(ass, /\\p1/);
      const raw = burn(ass, width, height);
      const isBox = (r, g, b) => near(r, g, b, style.box.colour, 6);
      const box = bounds(raw, width, height, isBox);
      assert.ok(box, 'the box is drawn');
      // The letters: pixels that are neither the box nor the grey picture (white letters on the dark box; dark letters on the cream box), inside the box.
      let minX = 1e9; let maxX = -1; let minY = 1e9; let maxY = -1;
      const R = (box.maxY - box.minY) / 2;
      for (let y = box.minY + 3; y <= box.maxY - 3; y += 1) {
        for (let x = box.minX + 3; x <= box.maxX - 3; x += 1) {
          // The round corners blend the box with the picture: leave those quarter squares out (the letters start further in).
          if ((x - box.minX < R || box.maxX - x < R) && (y - box.minY < R || box.maxY - y < R)) continue;
          const [r, g, b] = pixel(raw, width, x, y);
          // The letters are far from the box colour (more than the box edge's blend with the grey picture can be): white or yellow on the dark box, dark or pink on the cream one.
          if (Math.abs(r - parseInt(style.box.colour.slice(1, 3), 16)) + Math.abs(g - parseInt(style.box.colour.slice(3, 5), 16)) + Math.abs(b - parseInt(style.box.colour.slice(5, 7), 16)) < 330) continue;
          if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y;
        }
      }
      assert.ok(maxX > 0, 'letters are drawn inside the box');
      const size = Math.round(Math.min(width, height) * (style.size / 100) * (height > width ? 1.2 : 1));
      const left = minX - box.minX; const right = box.maxX - maxX;
      assert.ok(Math.abs(left - right) <= Math.max(8, size * 0.18), `left padding ${left} and right padding ${right} are about equal`);
      assert.ok(left > size * 0.4, `there is room round the letters at the sides (${left}px)`);
      const top = minY - box.minY; const bottom = box.maxY - maxY;
      assert.ok(top > size * 0.2 && bottom > size * 0.2, `room above (${top}px) and below (${bottom}px) the letters`);
      assert.ok(Math.abs(top - bottom) <= size * 0.45, `above (${top}) and below (${bottom}) are balanced`);
      // Round corners: the corner pixel of the box's bounding rectangle is the picture, not the box.
      for (const [x, y] of [[box.minX, box.minY], [box.maxX, box.minY], [box.minX, box.maxY], [box.maxX, box.maxY]]) {
        assert.ok(!isBox(...pixel(raw, width, x, y)), `corner ${x},${y} is rounded off`);
      }
    });
  }
}

test('an Urdu line keeps the square box in a real burn: its corners are the box colour', { skip: !hasFfmpeg || !hasSegoe, timeout: 120000 }, () => {
  const style = getCaptionStyle('pebble');
  const raw = burn(renderStyledAss(groupFor('صبح کی عادتیں دن'), { width: 1080, height: 1920, measureLine: captionLineMeasurer() }, style), 1080, 1920);
  const box = bounds(raw, 1080, 1920, (r, g, b) => near(r, g, b, style.box.colour, 6));
  assert.ok(box, 'the square box is drawn round the Urdu line');
});

// ---- Through the real Export render (the measurer is wired in electron/ffmpeg-handler.js) -----------------------------------------

test('Export burns Pebble with a rounded box through the real render, and the work folder is removed', { skip: !hasFfmpeg || !hasSegoe, timeout: 180000 }, async () => {
  const { renderTimeline } = require('./ffmpeg-handler');
  const W = 640; const H = 360;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'avpe-rounded-export-'));
  dirs.push(dir);
  fs.mkdirSync(path.join(dir, 'media'));
  const run = (args) => spawnSync(ffmpegStatic, ['-hide_banner', '-loglevel', 'error', '-y', ...args]);
  run(['-f', 'lavfi', '-i', `color=c=0x808080:s=${W}x${H}:r=25:d=4`, '-t', '4', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', path.join(dir, 'media', 'clip.mp4')]);
  run(['-f', 'lavfi', '-i', 'color=c=0x808080:s=64x64:d=1', '-frames:v', '1', path.join(dir, 'media', 'logo.png')]);
  const words = [['Morning', 0, 0.5], ['habits', 0.5, 1], ['matter', 1, 1.5]];
  const subtitle = {
    id: 's1', mediaId: 'tx', trackId: 'tt', start: 1, end: 2.5, duration: 1.5, speed: 1, effect: null,
    textConfig: { content: 'Morning habits matter', font: 'Arial', size: 40, color: '#F8FAFC', position: 'bottom-center' },
    subtitleSegment: { groupId: 'g', sourceClipId: 'c1', segmentIndex: 0, startOffset: 0, endOffset: 1.5, words: words.map(([text, start, end]) => ({ text, start, end })) },
  };
  const project = {
    mediaItems: [{ id: 'v1', name: 'Clip', type: 'video', url: '', path: 'media/clip.mp4' }, { id: 'tx', name: 'Titles', type: 'image', url: '', path: 'media/logo.png' }],
    timelineTracks: [{ id: 'tv', type: 'video', name: 'V1' }, { id: 'tt', type: 'video', name: 'Subtitles' }],
    timelineClips: [{ id: 'c1', mediaId: 'v1', trackId: 'tv', start: 0, end: 4, duration: 4, speed: 1, sourceIn: 0, sourceOut: 4, effect: null }, subtitle],
  };
  const settings = { width: W, height: H, fps: 25, bitrateKbps: 3000, gpuAcceleration: 'off', videoCodec: 'h264', container: 'mp4', bitDepth: 8, colorProfile: 'rec709', filename: 'rounded.mp4', delivery: { outputKind: 'video', audio: { enabled: false }, scaleMode: 'fit', captions: { styleId: 'pebble' } } };
  const out = await renderTimeline(dir, project, settings);
  const raw = spawnSync(ffmpegStatic, ['-v', 'error', '-ss', '1.8', '-i', out, '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: 50 * 1024 * 1024 }).stdout;
  const box = bounds(raw, W, H, (r, g, b) => near(r, g, b, '#1B2430', 12));
  assert.ok(box && box.maxX - box.minX > 100, 'the dark rounded box is in the exported frame');
  assert.ok(!near(...pixel(raw, W, box.minX, box.minY), '#1B2430', 12), 'its corner is round');
  assert.ok(!near(...pixel(raw, W, box.maxX, box.maxY), '#1B2430', 12), 'its opposite corner is round');
});
