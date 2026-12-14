const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { encodePng, fontSelectLines, shortfallMessage, saveEvidence } = require('./caption-evidence');
const { resolveFfmpegPath } = require('./studio-render');

test('shortfallMessage names which class was short, the counts and the minimum', () => {
  assert.equal(shortfallMessage({ swept: 80, notYet: 90 }), '');
  assert.match(shortfallMessage({ swept: 8, notYet: 0 }), /highlight \(swept\) had 8 and remaining \(not yet swept\) had 0 matching pixels, more than 50/);
  const only = shortfallMessage({ swept: 500, notYet: 3 });
  assert.match(only, /remaining \(not yet swept\) had 3/);
  assert.doesNotMatch(only, /highlight/);
  assert.match(shortfallMessage({ swept: 50, notYet: 99 }), /highlight \(swept\) had 50/, 'the minimum is "more than 50", so 50 is short');
});

test('encodePng writes a valid PNG that decodes back to the same pixels', () => {
  const rgb = Buffer.from([255, 0, 0, 0, 255, 0, 0, 0, 255, 10, 20, 30]);
  const png = encodePng(rgb, 2, 2);
  assert.deepEqual([...png.subarray(0, 8)], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  let pos = 8; let idat = Buffer.alloc(0); let ihdr = null;
  while (pos < png.length) {
    const len = png.readUInt32BE(pos); const type = png.toString('ascii', pos + 4, pos + 8); const data = png.subarray(pos + 8, pos + 8 + len);
    if (type === 'IHDR') ihdr = data; if (type === 'IDAT') idat = Buffer.concat([idat, data]);
    pos += 12 + len;
  }
  assert.equal(ihdr.readUInt32BE(0), 2); assert.equal(ihdr.readUInt32BE(4), 2);
  const raw = zlib.inflateSync(idat);
  assert.equal(raw.length, (2 * 3 + 1) * 2);
  assert.deepEqual([...raw.subarray(1, 7)], [255, 0, 0, 0, 255, 0]);
  assert.deepEqual([...raw.subarray(8, 14)], [0, 0, 255, 10, 20, 30]);
  assert.throws(() => encodePng(Buffer.alloc(3), 2, 2), /fewer than/);
});

test('fontSelectLines keeps the libass font choice lines only', () => {
  const log = ['[Parsed_ass_0] Using font provider fontconfig', 'frame=1', '[Parsed_ass_0] fontselect: (Arial, 400, 0) -> C:\\Windows\\Fonts\\arial.ttf, 0, ArialMT', '[Parsed_ass_0] Glyph 0x6e5 not found, selecting one more font for (Arial, 400, 0)'].join('\n');
  assert.equal(fontSelectLines(log).length, 3);
  assert.deepEqual(fontSelectLines('nothing here'), []);
});

test('saveEvidence writes the frame, the ASS file and the facts into a temp folder', () => {
  const ffmpeg = resolveFfmpegPath();
  const dir = fs.mkdtempSync(path.join(require('os').tmpdir(), 'caption-evidence-test-'));
  fs.writeFileSync(path.join(dir, 'c.ass'), '[Script Info]\nScriptType: v4.00+\nPlayResX: 64\nPlayResY: 48\n\n[Events]\nFormat: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\n');
  const out = saveEvidence({ ffmpeg, dir, ass: 'ASSTEXT', rgb: Buffer.alloc(64 * 48 * 3, 40), width: 64, height: 48, at: 1, lang: 'urdu', look: 'karaoke-rose', counts: { swept: 8, notYet: 0 } });
  try {
    assert.ok(fs.existsSync(path.join(out, 'frame.png')));
    assert.equal(fs.readFileSync(path.join(out, 'c.ass'), 'utf8'), 'ASSTEXT');
    const info = JSON.parse(fs.readFileSync(path.join(out, 'evidence.json'), 'utf8'));
    assert.equal(info.language, 'urdu'); assert.equal(info.look, 'karaoke-rose'); assert.equal(info.timestampSeconds, 1);
    assert.deepEqual(info.counts, { swept: 8, notYet: 0 });
    assert.match(info.ffmpeg, /ffmpeg version/i);
    assert.ok(Array.isArray(info.fonts) && info.fonts.length >= 1);
  } finally { fs.rmSync(out, { recursive: true, force: true }); fs.rmSync(dir, { recursive: true, force: true }); }
});
