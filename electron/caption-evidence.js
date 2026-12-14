const fs = require('fs');
const os = require('os');
const path = require('path');
const zlib = require('zlib');
const { spawnSync } = require('child_process');

/**
 * Evidence for a caption render test that fails on its colour check (APP-806). A sweep test that finds too few highlight or remaining pixels has
 * nothing else to go on afterwards, so it keeps what it rendered: the frame as a PNG, the ASS file, the timestamp, language, look, the ffmpeg
 * version and the font libass resolved. The folder's path goes into the assertion message.
 */

const MIN_PIXELS = 50;

const crcTable = (() => {
  const table = new Int32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c;
  }
  return table;
})();
const crc32 = (buf) => {
  let c = -1;
  for (let i = 0; i < buf.length; i += 1) c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
};
const chunk = (type, data) => {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
};

/** A PNG (8-bit RGB) from raw rgb24 pixels. */
const encodePng = (rgb, width, height) => {
  if (rgb.length < width * height * 3) throw new Error(`encodePng: ${rgb.length} bytes is fewer than ${width}x${height} rgb24 pixels`);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0); ihdr.writeUInt32BE(height, 4); ihdr[8] = 8; ihdr[9] = 2;
  const rows = Buffer.alloc((width * 3 + 1) * height);
  for (let y = 0; y < height; y += 1) {
    const o = y * (width * 3 + 1);
    rows[o] = 0;
    Buffer.from(rgb.buffer, rgb.byteOffset + y * width * 3, width * 3).copy(rows, o + 1);
  }
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(rows)), chunk('IEND', Buffer.alloc(0))]);
};

/** First line of `ffmpeg -version`, or why it could not be read. */
const ffmpegVersion = (ffmpeg) => {
  const r = spawnSync(ffmpeg, ['-version'], { encoding: 'utf8' });
  return r.status === 0 ? String(r.stdout).split(/\r?\n/)[0] : `unknown (${r.error ? r.error.message : `exit ${r.status}`})`;
};

/** The font lines libass logs when it picks a face ("fontselect: (Name, 400, 0) -> path, index, psname"). */
const fontSelectLines = (log) => String(log).split(/\r?\n/).filter((line) => /fontselect|Using font provider|Glyph 0x[0-9a-f]+ not found/i.test(line));

/** Renders the same ASS once more at verbose level and returns the font lines. Never throws: the evidence must not hide the real failure. */
const resolveFonts = ({ ffmpeg, dir, size, at, filter = 'ass=c.ass', env }) => {
  try {
    const r = spawnSync(ffmpeg, ['-y', '-v', 'verbose', '-f', 'lavfi', '-i', `color=c=0x303030:s=${size[0]}x${size[1]}:d=${Math.ceil(at) + 2}:r=10`, '-vf', filter, '-ss', String(at), '-frames:v', '1', '-f', 'null', '-'], { cwd: dir, env, encoding: 'utf8', maxBuffer: 50 * 1024 * 1024 });
    const lines = fontSelectLines(`${r.stderr}\n${r.stdout}`);
    return lines.length ? lines : ['(no fontselect lines in the ffmpeg log)'];
  } catch (error) {
    return [`(could not read the font choice: ${error.message})`];
  }
};

/** Message for a colour check that found too few pixels: names the short class, the counts and the minimum. */
const shortfallMessage = ({ swept, notYet, min = MIN_PIXELS, labels = {} }) => {
  const sweptName = labels.swept ?? 'highlight (swept)';
  const notYetName = labels.notYet ?? 'remaining (not yet swept)';
  const short = [];
  if (!(swept > min)) short.push(`${sweptName} had ${swept}`);
  if (!(notYet > min)) short.push(`${notYetName} had ${notYet}`);
  return short.length ? `colour check failed: ${short.join(' and ')} matching pixels, more than ${min} expected for each` : '';
};

/**
 * Writes the evidence folder and returns its path.
 * info: { ffmpeg, dir (where c.ass was rendered), ass, rgb (the frame), width, height, at, lang, look, counts, filter, env }
 */
const saveEvidence = (info) => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'caption-evidence-'));
  const write = (name, data) => { try { fs.writeFileSync(path.join(out, name), data); } catch { /* keep going */ } };
  write('c.ass', info.ass);
  if (info.rgb) { try { write('frame.png', encodePng(info.rgb, info.width, info.height)); } catch (error) { write('frame-error.txt', String(error.message)); } }
  const fonts = resolveFonts({ ffmpeg: info.ffmpeg, dir: info.dir, size: [info.width, info.height], at: info.at, filter: info.filter, env: info.env });
  write('evidence.json', JSON.stringify({
    savedAt: new Date().toISOString(),
    timestampSeconds: info.at,
    language: info.lang,
    look: info.look,
    counts: info.counts,
    size: `${info.width}x${info.height}`,
    ffmpeg: ffmpegVersion(info.ffmpeg),
    ffmpegPath: info.ffmpeg,
    platform: `${process.platform} ${os.release()}`,
    node: process.version,
    fonts,
  }, null, 2));
  return out;
};

module.exports = { MIN_PIXELS, encodePng, ffmpegVersion, fontSelectLines, resolveFonts, shortfallMessage, saveEvidence };
