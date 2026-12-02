/**
 * Checks that some bytes are a COMPLETE, well-formed PNG, JPEG or WebP before they are handed to the canvas module's decoder (APP-231).
 *
 *   checkPicture(bytes)                      -> { ok: true, kind, width?, height? } | { ok: false, reason }
 *   describePictureProblem(label, check)     -> a sentence for the user
 *
 * Why: @napi-rs/canvas (0.1.92) never finishes loadImage for some files that are not pictures (a 4-byte file), and it crashes the whole process
 * (an access violation on Windows, a segmentation fault elsewhere) for a PNG, JPEG or WebP that is cut short, such as an interrupted download, and for
 * some whose header tables are damaged. In the app that is the main process, so one bad file closes the editor. The checks follow the structure of
 * each format; they are not a decode:
 *   PNG   the signature, a 13-byte IHDR first, every chunk inside the file, the check values of the critical chunks (IHDR, PLTE, IDAT, IEND),
 *         at least one IDAT, and an IEND. A wrong check value on a note chunk (text, time, colour profile) is ignored, as decoders do.
 *   JPEG  every header segment inside the file and consistent: quantisation tables of the right length, Huffman tables that are valid prefix codes,
 *         a baseline or progressive frame header with a size, and a scan header that fits the frame and uses tables that exist; then a scan, and
 *         the end marker after it. Damage inside the picture data itself is not checked (the decoder copes with it; a fuzz run never crashed there).
 *   WebP  the RIFF header, the declared size inside the file, every chunk inside it, a picture chunk with its signature, and a canvas size (VP8X)
 *         that equals the size of the picture inside.
 * Anything else (GIF, BMP, TIFF, AVIF, a video, text) is refused: the app's own pictures are PNG, JPEG and WebP. Pure of Electron, so it runs under
 * node's test runner.
 */

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    table[n] = c >>> 0;
  }
  return table;
})();

const crc32 = (buffer, start, end) => {
  let c = 0xffffffff;
  for (let i = start; i < end; i += 1) c = CRC_TABLE[(c ^ buffer[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};

const CUT = { ok: false, reason: 'it is cut short' };
const DAMAGED = { ok: false, reason: 'its picture data is damaged' };
const BAD_HEADER = { ok: false, reason: 'its header is damaged' };

const checkPng = (bytes) => {
  let position = 8;
  let width = 0;
  let height = 0;
  let sawHeader = false;
  let sawData = false;
  for (;;) {
    if (position + 12 > bytes.length) return CUT;
    const length = bytes.readUInt32BE(position);
    if (position + 12 + length > bytes.length) return CUT;
    const type = bytes.toString('latin1', position + 4, position + 8);
    // A capital first letter marks a critical chunk. Only those must carry a correct check value.
    if (type.charCodeAt(0) >= 65 && type.charCodeAt(0) <= 90) {
      if (crc32(bytes, position + 4, position + 8 + length) !== bytes.readUInt32BE(position + 8 + length)) return DAMAGED;
    }
    if (!sawHeader) {
      if (type !== 'IHDR' || length !== 13) return { ok: false, reason: 'it does not start like a PNG picture' };
      width = bytes.readUInt32BE(position + 8);
      height = bytes.readUInt32BE(position + 12);
      if (!(width > 0 && height > 0)) return { ok: false, reason: 'its size is zero' };
      sawHeader = true;
    } else if (type === 'IDAT') {
      sawData = true;
    } else if (type === 'IEND') {
      return sawData ? { ok: true, kind: 'png', width, height } : { ok: false, reason: 'it holds no picture data' };
    }
    position += 12 + length;
  }
};

/** A Huffman table is a valid prefix code when the code lengths never use more code space than exists. `counts` is the number of codes of length 1 to 16. */
const isPrefixCode = (counts) => {
  let space = 1;
  let total = 0;
  for (let length = 1; length <= 16; length += 1) {
    space = space * 2 - counts[length - 1];
    total += counts[length - 1];
    if (space < 0) return false;
  }
  return total > 0;
};

const checkJpeg = (bytes) => {
  let position = 2;
  let width = 0;
  let height = 0;
  let progressive = false;
  let frameComponents = null; // id -> quantisation table number
  const quantTables = new Set();
  const huffTables = new Set(); // 'dc0', 'ac1', ...
  while (position + 4 <= bytes.length) {
    if (bytes[position] !== 0xff) return DAMAGED;
    let marker = bytes[position + 1];
    while (marker === 0xff && position + 2 < bytes.length) { position += 1; marker = bytes[position + 1]; } // fill bytes
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) { position += 2; continue; }
    if (marker === 0xd9) return { ok: false, reason: 'it holds no picture data' };
    // Only the markers a header can hold: a frame header, the tables, a restart interval, the application and comment segments, the scan.
    // A reserved or damaged marker byte (such as 0x2B) is a damaged file.
    const isFrame = marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
    if (!(isFrame || marker === 0xc4 || marker === 0xda || marker === 0xdb || marker === 0xdd || marker === 0xfe || (marker >= 0xe0 && marker <= 0xef))) return BAD_HEADER;
    const length = bytes.readUInt16BE(position + 2);
    if (length < 2 || position + 2 + length > bytes.length) return CUT;
    if (marker === 0xdd && length !== 4) return BAD_HEADER;
    const body = position + 4; // the segment's own bytes start here
    const bodyEnd = position + 2 + length;

    if (marker === 0xdb) { // quantisation tables: a byte (precision, number) then 64 or 128 values, repeated
      let at = body;
      while (at < bodyEnd) {
        const precision = bytes[at] >> 4; const number = bytes[at] & 15;
        if (precision > 1 || number > 3) return BAD_HEADER;
        at += 1 + 64 * (precision + 1);
        if (at > bodyEnd) return BAD_HEADER;
        quantTables.add(number);
      }
    } else if (marker === 0xc4) { // Huffman tables: a byte (class, number), 16 code counts, then the symbols, repeated
      let at = body;
      while (at < bodyEnd) {
        const tableClass = bytes[at] >> 4; const number = bytes[at] & 15;
        if (tableClass > 1 || number > 3 || at + 17 > bodyEnd) return BAD_HEADER;
        const counts = [...bytes.subarray(at + 1, at + 17)];
        const symbols = counts.reduce((sum, n) => sum + n, 0);
        if (!isPrefixCode(counts) || symbols > 256 || at + 17 + symbols > bodyEnd) return BAD_HEADER;
        // A DC table's symbols are bit counts, 0 to 11 for 8-bit pictures.
        if (tableClass === 0 && [...bytes.subarray(at + 17, at + 17 + symbols)].some((symbol) => symbol > 11)) return BAD_HEADER;
        huffTables.add(`${tableClass === 0 ? 'dc' : 'ac'}${number}`);
        at += 17 + symbols;
      }
    } else if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) { // a frame header
      // Only baseline (0), extended sequential (1) and progressive (2) Huffman frames decode here: lossless, hierarchical and arithmetic coding do not.
      if (marker > 0xc2) return { ok: false, reason: 'this kind of JPEG is not supported' };
      if (frameComponents || length < 8) return BAD_HEADER;
      const precision = bytes[body];
      height = bytes.readUInt16BE(body + 1);
      width = bytes.readUInt16BE(body + 3);
      const count = bytes[body + 5];
      if (precision !== 8) return { ok: false, reason: 'this kind of JPEG is not supported' };
      if (!(width > 0 && height > 0)) return { ok: false, reason: 'its size is zero' };
      if (count < 1 || count > 4 || length !== 8 + 3 * count) return BAD_HEADER;
      frameComponents = new Map();
      for (let i = 0; i < count; i += 1) {
        const id = bytes[body + 6 + 3 * i]; const sampling = bytes[body + 7 + 3 * i]; const quant = bytes[body + 8 + 3 * i];
        const h = sampling >> 4; const v = sampling & 15;
        if (h < 1 || h > 4 || v < 1 || v > 4 || quant > 3 || frameComponents.has(id)) return BAD_HEADER;
        frameComponents.set(id, quant);
      }
      progressive = marker === 0xc2;
    } else if (marker === 0xda) { // the scan header, then the picture data
      if (!frameComponents) return BAD_HEADER;
      const count = bytes[body];
      if (count < 1 || count > frameComponents.size || length !== 6 + 2 * count) return BAD_HEADER;
      const spectralStart = bytes[body + 1 + 2 * count]; const spectralEnd = bytes[body + 2 + 2 * count]; const approximation = bytes[body + 3 + 2 * count];
      if (spectralStart > 63 || spectralEnd > 63 || spectralStart > spectralEnd || (approximation >> 4) > 13 || (approximation & 15) > 13) return BAD_HEADER;
      if (!progressive && (spectralStart !== 0 || spectralEnd !== 63)) return BAD_HEADER;
      if (spectralStart === 0 && spectralEnd !== 0 && progressive) return BAD_HEADER; // a progressive DC scan covers the DC value only
      const inScan = new Set();
      for (let i = 0; i < count; i += 1) {
        const id = bytes[body + 1 + 2 * i]; const tables = bytes[body + 2 + 2 * i];
        if (!frameComponents.has(id) || inScan.has(id) || (tables >> 4) > 3 || (tables & 15) > 3) return BAD_HEADER; // a component may appear once per scan
        inScan.add(id);
        if (!quantTables.has(frameComponents.get(id))) return BAD_HEADER;
        const needsDc = spectralStart === 0 && (approximation >> 4) === 0;
        const needsAc = spectralEnd > 0;
        if (needsDc && !huffTables.has(`dc${tables >> 4}`)) return BAD_HEADER;
        if (needsAc && !huffTables.has(`ac${tables & 15}`)) return BAD_HEADER;
      }
      // Entropy-coded data follows. A 0xFF inside it is always followed by 0x00 or a restart marker, so the first FF D9 is the end of the picture.
      return bytes.indexOf(Buffer.from([0xff, 0xd9]), bodyEnd) >= 0 ? { ok: true, kind: 'jpeg', width, height } : CUT;
    }
    position = bodyEnd;
  }
  return CUT;
};

/** The size of the picture inside a VP8 (lossy) or VP8L (lossless) chunk, or null when its own signature is wrong. */
const webpBitstreamSize = (bytes, type, start, length) => {
  if (type === 'VP8L') {
    if (length < 5 || bytes[start] !== 0x2f) return null;
    const bits = bytes.readUInt32LE(start + 1);
    return { width: (bits & 0x3fff) + 1, height: ((bits >>> 14) & 0x3fff) + 1 };
  }
  if (length < 10 || bytes[start + 3] !== 0x9d || bytes[start + 4] !== 0x01 || bytes[start + 5] !== 0x2a) return null;
  return { width: bytes.readUInt16LE(start + 6) & 0x3fff, height: bytes.readUInt16LE(start + 8) & 0x3fff };
};

const checkWebp = (bytes) => {
  if (bytes.length < 20) return CUT;
  const riffSize = bytes.readUInt32LE(4);
  const end = riffSize + 8;
  if (riffSize < 12) return BAD_HEADER;
  if (end > bytes.length) return CUT;
  // The first chunk is the picture itself (VP8 or VP8L) or the extended header (VP8X); anything else means the header is damaged.
  if (!['VP8 ', 'VP8L', 'VP8X'].includes(bytes.toString('latin1', 12, 16))) return BAD_HEADER;
  let position = 12;
  let canvas = null;
  let animated = false;
  let flags = 0;
  const present = new Set();
  let size = null;
  let sawPicture = false;
  while (position + 8 <= end) {
    const type = bytes.toString('latin1', position, position + 4);
    const length = bytes.readUInt32LE(position + 4);
    const start = position + 8;
    if (start + length > end) return CUT;
    present.add(type);
    if (type === 'VP8X') {
      if (length < 10) return BAD_HEADER;
      flags = bytes[start];
      if (flags & 0xc1) return BAD_HEADER; // the reserved bits must be zero (a file that sets them crashes the decoder)
      animated = Boolean(flags & 0x02);
      canvas = { width: bytes.readUIntLE(start + 4, 3) + 1, height: bytes.readUIntLE(start + 7, 3) + 1 };
    } else if (type === 'VP8 ' || type === 'VP8L') {
      sawPicture = true;
      if (!size) {
        size = webpBitstreamSize(bytes, type, start, length);
        if (!size || !(size.width > 0 && size.height > 0)) return BAD_HEADER;
      }
    } else if (type === 'ANMF') {
      sawPicture = true;
    }
    position = start + length + (length & 1);
  }
  if (!sawPicture) return { ok: false, reason: 'it holds no picture data' };
  // Every feature the extended header announces must have its chunk (a file that says "animated" with no frames crashes the decoder).
  if (flags & 0x02 && !(present.has('ANIM') && present.has('ANMF'))) return BAD_HEADER;
  if (flags & 0x20 && !present.has('ICCP')) return BAD_HEADER;
  if (flags & 0x10 && !(present.has('ALPH') || present.has('VP8L') || present.has('ANMF'))) return BAD_HEADER;
  if (flags & 0x08 && !present.has('EXIF')) return BAD_HEADER;
  if (flags & 0x04 && !present.has('XMP ')) return BAD_HEADER;
  // A still picture's canvas is the size of the picture inside it; a file where they differ crashes the decoder.
  if (canvas && size && !animated && (canvas.width !== size.width || canvas.height !== size.height)) return BAD_HEADER;
  return { ok: true, kind: 'webp', ...(size || {}) };
};

const checkPicture = (input) => {
  const bytes = Buffer.isBuffer(input) ? input : Buffer.from(input || []);
  if (!bytes.length) return { ok: false, reason: 'it is empty' };
  if (bytes.length >= 8 && bytes.subarray(0, 8).equals(PNG_SIGNATURE)) return checkPng(bytes);
  if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xd8) return checkJpeg(bytes);
  if (bytes.length >= 12 && bytes.toString('latin1', 0, 4) === 'RIFF' && bytes.toString('latin1', 8, 12) === 'WEBP') return checkWebp(bytes);
  return { ok: false, reason: 'it is not a PNG, JPEG or WebP picture' };
};

/** "The depth guide could not be read (it is cut short). Use a complete PNG, JPEG or WebP picture." */
const describePictureProblem = (label, check) => `${label} could not be read (${check.reason}). Use a complete PNG, JPEG or WebP picture.`;

module.exports = { checkPicture, describePictureProblem };
