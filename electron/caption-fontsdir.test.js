const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { assFilter, quoteFilterValue } = require('../src/captionStyles/assFilter.ts');
const { buildExportArgs } = require('../src/reel/reelExport.ts');
const { CAPTION_STYLES } = require('../src/captionStyles/captionStyles.ts');
const { formatCaptions } = require('../src/services/voiceTiming.ts');
const { captionFontsDir } = require('./caption-fonts');
const { renderStudioVideo, resolveFfmpegPath, CAPTION_FONTS_NAME } = require('./studio-render');

const FFMPEG = resolveFfmpegPath();

test('the ass filter is written the way ffmpeg reads it: a plain file name stays plain, a path is quoted, a drive colon is escaped', () => {
  assert.equal(assFilter('captions.ass'), 'ass=captions.ass');
  assert.equal(assFilter('captions.ass', null), 'ass=captions.ass');
  assert.equal(assFilter('captions.ass', 'C:\\app\\resources\\fonts\\captions'), "ass=captions.ass:fontsdir='C\\:/app/resources/fonts/captions'");
  assert.equal(assFilter('captions.ass', CAPTION_FONTS_NAME), "ass=captions.ass:fontsdir='fonts'");
  assert.equal(assFilter('C:/tmp/a b.ass', '/fonts'), "ass='C\\:/tmp/a b.ass':fontsdir='/fonts'");
  assert.equal(quoteFilterValue('D:\\Eternal fonts'), "'D\\:/Eternal fonts'");
});

test('the reel export hands the fonts folder to the ass filter only when there are captions and a folder', () => {
  const base = { outPath: 'C:/o.mp4', width: 270, height: 480, fps: 10, totalSeconds: 3, mix: { totalSeconds: 3, voice: [] } };
  const graph = (args) => args[args.indexOf('-filter_complex') + 1];
  assert.match(graph(buildExportArgs({ ...base, captionsFile: 'captions.ass', fontsDir: 'fonts' })), /ass=captions\.ass:fontsdir='fonts',format=yuv420p/);
  assert.match(graph(buildExportArgs({ ...base, captionsFile: 'captions.ass' })), /\[0:v\]ass=captions\.ass,format=yuv420p/);
  assert.doesNotMatch(graph(buildExportArgs({ ...base, fontsDir: 'fonts' })), /ass=/);
});

/**
 * Through the real render function: a Bebas Neue line (narrow capitals; the font is NOT installed on this computer) is drawn from the bundled
 * folder, and drawn the same whatever the temp folder is called. Without the fonts a substitute face is used, about twice as wide.
 */
const widthOfCaptionLine = async (tmp, { withFonts }) => {
  const previous = { TEMP: process.env.TEMP, TMP: process.env.TMP, TMPDIR: process.env.TMPDIR };
  process.env.TEMP = tmp; process.env.TMP = tmp; process.env.TMPDIR = tmp;
  try {
    const style = { ...CAPTION_STYLES.find((s) => s.id === 'clean-white'), font: 'Bebas Neue', size: 12, position: 'middle', animation: 'none', highlightMode: 'none', wordsPerLine: 8 };
    const words = 'MORNING HABITS MAKE THE DAY EASIER'.split(' ').map((text, i) => ({ text, start: i * 0.2, end: (i + 1) * 0.2 - 0.02 }));
    const ass = formatCaptions(words, 'ass', { width: 480, height: 120, style, title: 't' });
    const out = path.join(tmp, 'line.mp4');
    const fontsFrom = withFonts ? captionFontsDir({ resourcesPath: '' }) : undefined;
    const ffmpegArgs = ['-y', '-v', 'error', '-nostdin', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', '480x120', '-r', '10', '-i', 'pipe:0', '-vf', `${assFilter('captions.ass', withFonts ? CAPTION_FONTS_NAME : null)},format=yuv420p`, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-t', '1.5', out];
    await renderStudioVideo({
      width: 480, height: 120, fps: 10, totalSeconds: 1.5, ffmpegArgs, ffmpegPath: FFMPEG,
      captions: { name: 'captions.ass', text: ass, fontsFrom },
      drawFrame: (ctx) => { ctx.fillStyle = '#2b3445'; ctx.fillRect(0, 0, 480, 120); },
    });
    const raw = spawnSync(FFMPEG, ['-v', 'error', '-ss', '1.0', '-i', out, '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: 10 * 1024 * 1024 }).stdout;
    let min = 480; let max = -1; let lit = 0;
    for (let y = 0; y < 120; y += 1) for (let x = 0; x < 480; x += 1) {
      const i = (y * 480 + x) * 3;
      if (raw[i] > 200 && raw[i + 1] > 200 && raw[i + 2] > 200) { lit += 1; if (x < min) min = x; if (x > max) max = x; }
    }
    return { width: max - min, lit };
  } finally {
    for (const [key, value] of Object.entries(previous)) { if (value === undefined) delete process.env[key]; else process.env[key] = value; }
  }
};

test('the render uses the bundled fonts wherever the temp folder is: an ordinary name, spaces, an apostrophe (O\'Brien), a comma and a percent sign', async () => {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'caption-fontsdir-'));
  const plain = path.join(base, 'plain'); fs.mkdirSync(plain);
  const without = await widthOfCaptionLine(plain, { withFonts: false });
  assert.ok(without.lit > 100, 'the substitute face is drawn');
  for (const name of ['plain', 'with space', "O'Brien's files", 'a,b;c', '100%', 'C:colon']) {
    if (name === 'C:colon') continue; // a colon cannot be in a Windows folder name
    const dir = path.join(base, name);
    fs.mkdirSync(dir, { recursive: true });
    const result = await widthOfCaptionLine(dir, { withFonts: true });
    assert.ok(result.lit > 100, `${name}: text is drawn`);
    assert.ok(result.width < without.width * 0.8, `${name}: Bebas Neue is narrower than the substitute (${result.width} vs ${without.width})`);
  }
  fs.rmSync(base, { recursive: true, force: true });
});
