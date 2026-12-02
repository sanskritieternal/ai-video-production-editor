const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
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

test('PNG: damage to a critical chunk is refused; a wrong check value on a note chunk, and bytes after the end, are not a problem', () => {
  const idat = (() => { let position = 8; while (PNG.toString('latin1', position + 4, position + 8) !== 'IDAT') position += 12 + PNG.readUInt32BE(position); return position; })();
  const damagedData = Buffer.from(PNG); damagedData[idat + 12] ^= 0xff;
  assert.equal(checkPicture(damagedData).reason, 'its picture data is damaged');
  const damagedHeader = Buffer.from(PNG); damagedHeader[16] ^= 0x01; // the width inside IHDR
  assert.equal(checkPicture(damagedHeader).reason, 'its picture data is damaged');
  assert.equal(checkPicture(withPngChunk('tEXt', Buffer.from('Comment\0hello'), 0xdeadbeef)).ok, true, 'a note chunk with a wrong check value');
  assert.equal(checkPicture(Buffer.concat([PNG, Buffer.from('trailing bytes')])).ok, true, 'bytes after IEND');
  const noData = Buffer.concat([PNG.subarray(0, 8 + 12 + 13), PNG.subarray(PNG.length - 12)]); // signature, IHDR, IEND
  assert.equal(checkPicture(noData).reason, 'it holds no picture data');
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
