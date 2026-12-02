/**
 * The pictures and word cards of a reel, checked and made ready for the render (plan 33, phase 2).
 *
 *   buildStage({ visuals, track, animation, decode? }) -> Promise<StageVisual[]>
 *
 * `visuals` come from the page: { id, kind: 'picture' | 'word', label, line, word, bytes? }. They are checked here, because the page is not trusted
 * with the decoder: a known kind, a line the reel has, bounded text, a picture of a bounded size that is a COMPLETE PNG, JPEG or WebP
 * (electron/picture-decode.js refuses a cut-short file before the canvas module sees it: APP-231, APP-232). The times come from
 * src/reel/visuals.ts (placeVisuals), the same code the preview uses, so the video shows each visual where the preview showed it.
 * Pure of Electron, so it runs under node's test runner.
 */

const { decodeImage } = require('./picture-decode');
const { placeVisuals } = require('../src/reel/visuals.ts');

const MAX_VISUALS = 40;
const MAX_PICTURE_BYTES = 12 * 1024 * 1024;
const MAX_TOTAL_PICTURE_BYTES = 120 * 1024 * 1024;
const ANIMATIONS = ['synced', 'classic'];

const toBuffer = (bytes) => {
  if (Buffer.isBuffer(bytes)) return bytes;
  if (bytes instanceof Uint8Array) return Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes && bytes.type === 'Buffer' && Array.isArray(bytes.data)) return Buffer.from(bytes.data);
  return null;
};

/** 'synced' or 'classic'; anything else (or nothing, from an older page) is Classic. */
const animationOf = (value) => (ANIMATIONS.includes(value) ? value : 'classic');

/** The visuals of a request, checked. Throws a plain sentence for the first problem. */
const checkVisuals = (raw, lineCount) => {
  if (raw === undefined || raw === null) return [];
  if (!Array.isArray(raw)) throw new Error('The pictures of the reel could not be read.');
  if (raw.length > MAX_VISUALS) throw new Error(`A reel can have at most ${MAX_VISUALS} pictures and word cards.`);
  let total = 0;
  const seen = new Set();
  return raw.map((item, i) => {
    const kind = item && item.kind;
    if (kind !== 'picture' && kind !== 'word') throw new Error(`Picture ${i + 1} is not a picture or a word card.`);
    const line = Number(item.line);
    if (!Number.isInteger(line) || line < 0 || line >= lineCount) throw new Error(`Picture ${i + 1} is cued to a line the reel does not have.`);
    const label = String(item.label ?? '').slice(0, 120);
    const word = String(item.word ?? '').slice(0, 80);
    const id = String(item.id ?? `visual-${i}`).slice(0, 80);
    if (seen.has(id)) throw new Error(`Picture ${i + 1} is listed twice.`);
    seen.add(id);
    if (kind === 'word') {
      if (!label.trim()) throw new Error(`Word card ${i + 1} has no word.`);
      return { id, kind, label, line, word };
    }
    const bytes = toBuffer(item.bytes);
    if (!bytes || !bytes.length) throw new Error(`The picture “${label || i + 1}” is empty.`);
    if (bytes.length > MAX_PICTURE_BYTES) throw new Error(`The picture “${label || i + 1}” is too big (over ${MAX_PICTURE_BYTES / 1024 / 1024} MB).`);
    total += bytes.length;
    if (total > MAX_TOTAL_PICTURE_BYTES) throw new Error('The pictures of the reel are too big together.');
    return { id, kind, label, line, word, bytes };
  });
};

const buildStage = async ({ visuals, track, animation, decode = decodeImage }) => {
  const checked = checkVisuals(visuals, track && Array.isArray(track.lines) ? track.lines.length : 0);
  if (!checked.length) return [];
  const placed = placeVisuals(checked.map(({ id, kind, label, line, word }) => ({ id, kind, label, line, word })), track, animationOf(animation));
  const bytesOf = new Map(checked.map((item) => [item.id, item.bytes]));
  const stage = [];
  for (const item of placed) {
    const { visual } = item;
    if (visual.kind === 'word') { stage.push({ kind: 'word', text: visual.label, start: item.start, end: item.end }); continue; }
    const name = visual.label || 'picture';
    const image = await decode(bytesOf.get(visual.id), {
      structure: (reason) => new Error(`The picture “${name}” cannot be used: ${reason}.`),
      unreadable: () => new Error(`The picture “${name}” could not be read.`),
    });
    stage.push({ kind: 'picture', image, start: item.start, end: item.end });
  }
  return stage;
};

module.exports = { buildStage, checkVisuals, animationOf, MAX_VISUALS, MAX_PICTURE_BYTES };
