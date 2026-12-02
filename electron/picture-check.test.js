const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const zlib = require('zlib');
const { spawnSync } = require('child_process');
const { createCanvas } = require('@napi-rs/canvas');
const { checkPicture, describePictureProblem } = require('./picture-check');

/**
 * The picture check (APP-231) stands between a user's file and a decoder that crashes the whole process on some bad files, so it is tested on real
 * pictures made by the canvas module: complete ones pass; every truncation is refused; known structural damage is refused; files with harmless extras
 * (a note chunk with a wrong check value, bytes after the end) still pass; and every variant of the header bytes that the check ACCEPTS is decoded in a
 * child process, which must not crash. (Damage inside the compressed picture data is not checked: see the tracker.)
 */

const drawing = () => {
  const canvas = createCanvas(64, 48);
  const context = canvas.getContext('2d');
  const gradient = context.createLinearGradient(0, 0, 64, 48);
  gradient.addColorStop(0, '#123456');
  gradient.addColorStop(1, '#ffcc33');
  context.fillStyle = gradient;
  context.fillRect(0, 0, 64, 48);
  context.fillStyle = '#ffffff';
  context.fillText('Hello', 8, 24);
  return canvas;
};
const canvas = drawing();
const PNG = canvas.toBuffer('image/png');
const JPEG = canvas.toBuffer('image/jpeg', 80);
const WEBP = canvas.toBuffer('image/webp');

test('complete pictures pass, with their size', () => {
  assert.deepEqual(checkPicture(PNG), { ok: true, kind: 'png', width: 64, height: 48 });
  assert.deepEqual(checkPicture(JPEG), { ok: true, kind: 'jpeg', width: 64, height: 48 });
  assert.deepEqual(checkPicture(WEBP), { ok: true, kind: 'webp', width: 64, height: 48 });
});

test('every truncation of a PNG, a JPEG and a WebP is refused, whatever its length', () => {
  for (const [kind, full] of Object.entries({ png: PNG, jpeg: JPEG, webp: WEBP })) {
    for (let length = 0; length < full.length; length += 1) {
      const result = checkPicture(full.subarray(0, length));
      assert.equal(result.ok, false, `${kind} cut at ${length} of ${full.length} bytes was accepted`);
      assert.ok(result.reason, `${kind} cut at ${length}: a reason is given`);
    }
  }
});

test('what is not a PNG, JPEG or WebP is refused with its own reason', () => {
  assert.equal(checkPicture(Buffer.alloc(0)).reason, 'it is empty');
  assert.equal(checkPicture(null).reason, 'it is empty');
  for (const [label, bytes] of Object.entries({
    'four bytes': Buffer.from([1, 2, 3, 4]),
    'text': Buffer.from('this is not a picture at all'),
    'an MP4 video start': Buffer.from('000000186674797069736f6d0000020069736f6d', 'hex'),
    'a GIF': Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64'),
    'a BMP': Buffer.concat([Buffer.from('BM'), Buffer.alloc(60)]),
  })) {
    const result = checkPicture(bytes);
    assert.equal(result.ok, false, label);
    assert.equal(result.reason, 'it is not a PNG, JPEG or WebP picture', label);
  }
  assert.equal(describePictureProblem('Depth guide', { reason: 'it is cut short' }), 'Depth guide could not be read (it is cut short). Use a complete PNG, JPEG or WebP picture.');
});

/** Inserts a chunk (type, data, check value) right after the IHDR chunk of a PNG. */
const withPngChunk = (type, data, crc) => {
  const header = 8 + 12 + 13; // signature, IHDR chunk
  const chunk = Buffer.alloc(12 + data.length);
  chunk.writeUInt32BE(data.length, 0);
  chunk.write(type, 4, 'latin1');
  data.copy(chunk, 8);
  chunk.writeUInt32BE(crc >>> 0, 8 + data.length);
  return Buffer.concat([PNG.subarray(0, header), chunk, PNG.subarray(header)]);
};

test('PNG: damage to any chunk is refused (a note chunk too); a correct text chunk and bytes after the end are not a problem', () => {
  const idat = (() => { let position = 8; while (PNG.toString('latin1', position + 4, position + 8) !== 'IDAT') position += 12 + PNG.readUInt32BE(position); return position; })();
  const damagedData = Buffer.from(PNG); damagedData[idat + 12] ^= 0xff;
  assert.equal(checkPicture(damagedData).reason, 'its picture data is damaged');
  const damagedHeader = Buffer.from(PNG); damagedHeader[16] ^= 0x01; // the width inside IHDR
  assert.equal(checkPicture(damagedHeader).reason, 'its picture data is damaged');
  const text = Buffer.from('Comment\0hello');
  const goodCrc = zlib.crc32(Buffer.concat([Buffer.from('tEXt'), text]));
  assert.equal(checkPicture(withPngChunk('tEXt', text, goodCrc)).ok, true, 'a text chunk with a correct check value');
  // A note chunk with a wrong check value is refused as well: damaged note chunks crashed the decoder (APP-232).
  assert.equal(checkPicture(withPngChunk('tEXt', text, 0xdeadbeef)).reason, 'its picture data is damaged', 'a note chunk with a wrong check value');
  assert.equal(checkPicture(Buffer.concat([PNG, Buffer.from('trailing bytes')])).ok, true, 'bytes after IEND');
  const noData = Buffer.concat([PNG.subarray(0, 8 + 12 + 13), PNG.subarray(PNG.length - 12)]); // signature, IHDR, IEND
  assert.equal(checkPicture(noData).reason, 'it holds no picture data');
});

/** The PNG with one chunk changed (its name or its data) and the check value of that chunk recomputed, so the file is well-formed at the chunk level. */
const pngChunk = (png, type) => { for (let position = 8; position + 12 <= png.length;) { const length = png.readUInt32BE(position); if (png.toString('latin1', position + 4, position + 8) === type) return { at: position, data: position + 8, length }; position += 12 + length; } return null; };
const craftedPng = (type, change) => {
  const copy = Buffer.from(PNG);
  const chunk = pngChunk(copy, type);
  assert.ok(chunk, `the test PNG has a ${type} chunk`);
  change(copy, chunk);
  copy.writeUInt32BE(zlib.crc32(copy.subarray(chunk.at + 4, chunk.data + chunk.length)), chunk.data + chunk.length);
  return copy;
};

// Checked one by one against @napi-rs/canvas 0.1.92 (2026-12-02): a width of 0x07000000, a bit depth of 3, a colour type of 5, colour type 2 with bit
// depth 4, an interlace method of 2 and a chunk name with a non-letter byte each CRASH the decoder; the sRGB and sBIT values, the repeated sRGB chunk, the
// unknown critical chunk and the height of 40000 decode (a canvas 64 x 40000), but are not valid PNG and are refused all the same.
test('PNG: a well-formed chunk with a value PNG does not allow is refused (some of these crash the decoder, see the comment above)', () => {
  assert.ok(pngChunk(PNG, 'sBIT') && pngChunk(PNG, 'sRGB'), 'the canvas module writes sBIT and sRGB chunks');
  const refused = (label, png, reason = 'its header is damaged') => assert.equal(checkPicture(png).reason, reason, label);
  refused('a width of 0x07000000', craftedPng('IHDR', (b, c) => { b[c.data] = 0x07; }), 'its size is too large');
  refused('a height above the limit', craftedPng('IHDR', (b, c) => { b.writeUInt32BE(40000, c.data + 4); }), 'its size is too large');
  refused('a bit depth of 3', craftedPng('IHDR', (b, c) => { b[c.data + 8] = 3; }));
  refused('a colour type of 5', craftedPng('IHDR', (b, c) => { b[c.data + 9] = 5; }));
  refused('colour type 2 with bit depth 4', craftedPng('IHDR', (b, c) => { b[c.data + 8] = 4; }));
  refused('an interlace method of 2', craftedPng('IHDR', (b, c) => { b[c.data + 12] = 2; }));
  refused('a chunk name with a non-letter byte', craftedPng('sBIT', (b, c) => { b[c.at + 4] = 0x01; }));
  refused('an sRGB rendering intent of 4', craftedPng('sRGB', (b, c) => { b[c.data] = 4; }));
  refused('an sBIT value of 0', craftedPng('sBIT', (b, c) => { b[c.data] = 0; }));
  refused('an sBIT value above the bit depth', craftedPng('sBIT', (b, c) => { b[c.data] = 9; }));
  // The same chunk twice.
  const srgb = pngChunk(PNG, 'sRGB');
  const twice = Buffer.concat([PNG.subarray(0, srgb.at + 13), PNG.subarray(srgb.at, srgb.at + 13), PNG.subarray(srgb.at + 13)]);
  refused('an sRGB chunk twice', twice);
  // A critical chunk this check does not know cannot be decoded.
  const unknown = Buffer.alloc(12); unknown.write('XYZW', 4, 'latin1'); unknown.writeUInt32BE(zlib.crc32(Buffer.from('XYZW')), 8);
  refused('an unknown critical chunk', Buffer.concat([PNG.subarray(0, srgb.at), unknown, PNG.subarray(srgb.at)]));
  // And the real values still pass.
  assert.equal(craftedPng('sRGB', (b, c) => { b[c.data] = 3; }).length, PNG.length);
  assert.equal(checkPicture(craftedPng('sRGB', (b, c) => { b[c.data] = 3; })).ok, true, 'an sRGB intent of 3 is valid');
  assert.equal(checkPicture(craftedPng('sBIT', (b, c) => { b[c.data] = 5; })).ok, true, 'an sBIT value of 5 for 8-bit samples is valid');
});

test('JPEG and WebP: a header that asks for an absurd size is refused', () => {
  const frame = segments(JPEG).find((s) => s.marker === 0xc0);
  const huge = Buffer.from(JPEG); huge.writeUInt16BE(60000, frame.start + 7); // width 60000
  assert.equal(checkPicture(huge).reason, 'its size is too large');
  const animatedCanvas = Buffer.from(WEBP); animatedCanvas.writeUIntLE(0xfffff0, 24, 3); // a canvas width of 16 million
  assert.equal(checkPicture(animatedCanvas).reason, 'its size is too large');
});

const segments = (jpeg) => { // [{ marker, start, end }] up to the scan
  const list = []; let position = 2;
  while (position + 4 < jpeg.length) { const marker = jpeg[position + 1]; const length = jpeg.readUInt16BE(position + 2); list.push({ marker, start: position, end: position + 2 + length }); position += 2 + length; if (marker === 0xda) break; }
  return list;
};

test('JPEG: bytes after the end are fine; a reserved marker, a bad table, a scan that does not fit its frame and a missing table are refused', () => {
  assert.equal(checkPicture(Buffer.concat([JPEG, Buffer.from('trailing data of some phone cameras')])).ok, true);
  const list = segments(JPEG);
  const at = (marker, nth = 0) => list.filter((s) => s.marker === marker)[nth];

  const reserved = Buffer.from(JPEG); reserved[3] = 0x2b; // the first segment's marker (0xE0, APP0) becomes a reserved one
  assert.equal(checkPicture(reserved).reason, 'its header is damaged');

  const huffman = at(0xc4); const tooMany = Buffer.from(JPEG); tooMany[huffman.start + 5] = 0xff; // 255 codes of the first length: more than the code space holds
  assert.equal(checkPicture(tooMany).reason, 'its header is damaged');

  const quant = at(0xdb); const badQuant = Buffer.from(JPEG); badQuant[quant.start + 4] = 0x1f; // precision 1 and table number 15
  assert.equal(checkPicture(badQuant).reason, 'its header is damaged');

  const scan = at(0xda); const wrongComponent = Buffer.from(JPEG); wrongComponent[scan.start + 5] = 0x63; // a component the frame does not have
  assert.equal(checkPicture(wrongComponent).reason, 'its header is damaged');

  const missingTable = Buffer.from(JPEG); missingTable[scan.start + 6] = 0x33; // Huffman table numbers 3 and 3, which the file does not define
  assert.equal(checkPicture(missingTable).reason, 'its header is damaged');

  const frame = at(0xc0); const arithmetic = Buffer.from(JPEG); arithmetic[frame.start + 1] = 0xc9; // an arithmetic-coding frame
  assert.equal(checkPicture(arithmetic).reason, 'this kind of JPEG is not supported');
  const twelveBit = Buffer.from(JPEG); twelveBit[frame.start + 4] = 12;
  assert.equal(checkPicture(twelveBit).reason, 'this kind of JPEG is not supported');
  const noSize = Buffer.from(JPEG); noSize.writeUInt16BE(0, frame.start + 5);
  assert.equal(checkPicture(noSize).reason, 'its size is zero');
});

test('WebP: a canvas that is not the size of the picture, an announced feature without its chunk, and a damaged first chunk are refused', () => {
  assert.equal(WEBP.toString('latin1', 12, 16), 'VP8X', 'this test needs the extended header');
  const wrongCanvas = Buffer.from(WEBP); wrongCanvas[24] = 0x20; // canvas width - 1
  assert.equal(checkPicture(wrongCanvas).reason, 'its header is damaged');
  const animated = Buffer.from(WEBP); animated[20] |= 0x02; // flags: animated, with no frames
  assert.equal(checkPicture(animated).reason, 'its header is damaged');
  assert.equal(WEBP[20] & 0x20, 0x20, 'the canvas module writes a colour profile and says so in the flags');
  const withoutProfile = Buffer.from(WEBP); withoutProfile[20] |= 0x08; // flags: metadata (EXIF) announced, with no such chunk
  assert.equal(checkPicture(withoutProfile).reason, 'its header is damaged');
  const firstChunk = Buffer.from(WEBP); firstChunk[12] = 0x03;
  assert.equal(checkPicture(firstChunk).reason, 'its header is damaged');
  assert.equal(checkPicture(Buffer.concat([WEBP, Buffer.from('trailing')])).ok, true, 'bytes after the RIFF end');
});

test('every damaged variant of the header bytes that the check accepts decodes without crashing (JPEG header, WebP header)', () => {
  const variants = [];
  const jpegHeader = segments(JPEG).at(-1).end; // everything before the picture data
  for (let position = 0; position < jpegHeader; position += 1) {
    for (const value of [0x00, 0x01, 0x2b, 0x7f, 0x80, 0xff]) {
      const copy = Buffer.from(JPEG); if (copy[position] === value) continue; copy[position] = value;
      if (checkPicture(copy).ok) variants.push(copy.toString('base64'));
    }
  }
  const jpegCount = variants.length;
  for (let position = 0; position < 30; position += 1) { // the RIFF header, the VP8X chunk and the next chunk's header
    for (const value of [0x00, 0x01, 0x2b, 0x7f, 0x80, 0xff]) {
      const copy = Buffer.from(WEBP); if (copy[position] === value) continue; copy[position] = value;
      if (checkPicture(copy).ok) variants.push(copy.toString('base64'));
    }
  }
  // Most header damage is refused, which is the point; what is accepted must be safe to decode.
  assert.ok(jpegCount > 100 && variants.length > jpegCount + 5, `enough variants are accepted to make this a test (${jpegCount} JPEG, ${variants.length - jpegCount} WebP)`);
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'picture-check-')), 'variants.json');
  fs.writeFileSync(file, JSON.stringify(variants));
  const script = `const c = require(${JSON.stringify(require.resolve('@napi-rs/canvas'))}); const list = JSON.parse(require('fs').readFileSync(${JSON.stringify(file)}, 'utf8')); for (const b of list) { const i = new c.Image(); i.src = Buffer.from(b, 'base64'); } console.log('decoded ' + list.length);`;
  const run = spawnSync(process.execPath, ['-e', script], { encoding: 'utf8', timeout: 120000 });
  fs.rmSync(path.dirname(file), { recursive: true, force: true });
  assert.equal(run.signal, null, `the decoder was killed (${run.signal})`);
  assert.equal(run.status, 0, `the decoder crashed on a variant the check accepted (exit status ${run.status})`);
  assert.match(run.stdout, /decoded \d+/);
});

// ---- APP-232: WebP files that crashed the decoder although the first version of the check accepted them ---------------------------------

const webpChunks = (webp) => { const list = []; for (let position = 12; position + 8 <= webp.length;) { const length = webp.readUInt32LE(position + 4); list.push({ type: webp.toString('latin1', position, position + 4), at: position, start: position + 8, length }); position += 8 + length + (length & 1); } return list; };
const LOSSLESS_WEBP = (() => { const lossless = createCanvas(40, 30); const context = lossless.getContext('2d'); context.fillStyle = '#336699'; context.fillRect(0, 0, 40, 30); context.fillStyle = '#ffffff'; context.fillRect(10, 8, 20, 10); return lossless.toBuffer('image/webp', 100); })();

test('the WebP files recorded in picture-check.fixtures.json (each crashed the decoder in every run) are all refused', () => {
  const fixture = require('./picture-check.fixtures.json');
  assert.equal(fixture.files.length, 5);
  for (const file of fixture.files) {
    const result = checkPicture(Buffer.from(file.base64, 'base64'));
    assert.equal(result.ok, false, `${file.change} was accepted`);
    assert.equal(result.reason, 'its header is damaged', file.change);
  }
});

test('WebP: the frame tag of a lossy picture, the version bits of a lossless one and the chunk lengths are checked', () => {
  const lossy = webpChunks(WEBP).find((chunk) => chunk.type === 'VP8 ');
  assert.ok(lossy, 'the test picture has a lossy chunk');
  const withTag = (change) => { const copy = Buffer.from(WEBP); const tag = copy[lossy.start] | (copy[lossy.start + 1] << 8) | (copy[lossy.start + 2] << 16); const next = change(tag); copy[lossy.start] = next & 0xff; copy[lossy.start + 1] = (next >> 8) & 0xff; copy[lossy.start + 2] = (next >> 16) & 0xff; return copy; };
  assert.equal(checkPicture(withTag((tag) => tag)).ok, true, 'the real tag passes');
  assert.equal(checkPicture(withTag((tag) => tag | 1)).reason, 'its header is damaged', 'not a key frame');
  assert.equal(checkPicture(withTag((tag) => (tag & ~0x0e) | (4 << 1))).reason, 'its header is damaged', 'version 4');
  assert.equal(checkPicture(withTag((tag) => tag & ~0x10)).reason, 'its header is damaged', 'a frame that is not shown');
  assert.equal(checkPicture(withTag((tag) => (tag & 0x1f) | ((lossy.length - 9) << 5))).reason, 'its header is damaged', 'a first partition that does not fit in the chunk');

  const lossless = webpChunks(LOSSLESS_WEBP).find((chunk) => chunk.type === 'VP8L');
  assert.ok(lossless && checkPicture(LOSSLESS_WEBP).ok, 'the lossless test picture passes');
  const version = Buffer.from(LOSSLESS_WEBP); version[lossless.start + 4] |= 0xe0; // the 3 version bits after the size and the alpha flag
  assert.equal(checkPicture(version).reason, 'its header is damaged', 'a lossless version that is not 0');

  // The chunks must add up to the declared size: a picture chunk that claims to be shorter than it is leaves stray bytes and a cut-short stream.
  const shorter = Buffer.from(LOSSLESS_WEBP); shorter.writeUInt32LE(lossless.length - 3, lossless.at + 4);
  assert.equal(checkPicture(shorter).reason, 'its header is damaged', 'a chunk length that is too small');
  const stray = Buffer.concat([LOSSLESS_WEBP, Buffer.from([1, 2, 3, 4])]); stray.writeUInt32LE(stray.readUInt32LE(4) + 4, 4);
  assert.equal(checkPicture(stray).reason, 'its header is damaged', 'bytes inside the RIFF that belong to no chunk');
});

test('every single-byte change of a tiny lossy and a tiny lossless WebP that the check accepts decodes without crashing', () => {
  const tiny = (lossless) => { const small = createCanvas(8, 8); const context = small.getContext('2d'); context.fillStyle = '#336699'; context.fillRect(0, 0, 8, 8); context.fillStyle = '#ffcc33'; context.fillRect(2, 2, 4, 4); return small.toBuffer('image/webp', lossless ? 100 : 70); };
  const jobs = [];
  let accepted = 0;
  for (const base of [tiny(false), tiny(true)]) {
    const pairs = [];
    for (let position = 8; position < base.length; position += 1) { // after the RIFF tag and size field... and the size field itself is covered by the size tests above
      for (let value = 0; value < 256; value += 1) {
        if (base[position] === value) continue;
        const copy = Buffer.from(base); copy[position] = value;
        if (checkPicture(copy).ok) pairs.push(position * 256 + value);
      }
    }
    accepted += pairs.length;
    jobs.push({ base: base.toString('base64'), pairs });
  }
  assert.ok(accepted > 100000, `a large number of damaged variants is accepted and must be safe (${accepted})`);
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'picture-check-')), 'jobs.json');
  fs.writeFileSync(file, JSON.stringify(jobs));
  const script = `const c = require(${JSON.stringify(require.resolve('@napi-rs/canvas'))}); const jobs = JSON.parse(require('fs').readFileSync(${JSON.stringify(file)}, 'utf8')); let n = 0; for (const job of jobs) { const base = Buffer.from(job.base, 'base64'); for (const pair of job.pairs) { const copy = Buffer.from(base); copy[Math.floor(pair / 256)] = pair % 256; const i = new c.Image(); i.src = copy; n += 1; } } console.log('decoded ' + n);`;
  const run = spawnSync(process.execPath, ['-e', script], { encoding: 'utf8', timeout: 300000 });
  fs.rmSync(path.dirname(file), { recursive: true, force: true });
  assert.equal(run.signal, null, `the decoder was killed (${run.signal})`);
  assert.equal(run.status, 0, `the decoder crashed on a variant the check accepted (exit status ${run.status})`);
  assert.equal(run.stdout.trim(), `decoded ${accepted}`);
});
