// The process that reads page pictures for the offline OCR (3.2.123). It runs apart from the app's main process, so a slow page cannot block the window and a
// crash takes down only this process; the app starts it when a page is wanted and stops it when it has been idle for a while. Tesseract (tesseract.js, WebAssembly)
// is a package of its own that sits next to the app, unpacked from the archive: its worker script and its core are real files.
//   { id, type: 'ping' }                                         ->  { id, ok: true, engine: 'tesseract.js' } or { id, ok: false, error }
//   { id, type: 'ocr', modelDir, languages, png }                ->  { id, ok: true, lines: [{ text, x0, y0, x1, y1, confidence }], confidence } or { id, ok: false, error }
// The answers come when the page is read, not at once (unlike the other workers of this app).
const path = require('node:path');

/** How a library is found; the tests put a stand-in here. */
let requireLibrary = (name) => require(name); // eslint-disable-line global-require, import/no-dynamic-require
let resolveLibrary = (name) => require.resolve(name); // eslint-disable-line global-require, import/no-dynamic-require
let tesseract = null;
let reader = null;
let readerKey = '';

const loadTesseract = () => {
  if (!tesseract) tesseract = requireLibrary('tesseract.js');
  return tesseract;
};

/** In the installed app a package's files are inside app.asar; a worker thread and a WebAssembly file need the real ones, unpacked beside it. */
const unpacked = (file) => String(file).replace(`app.asar${path.sep}`, `app.asar.unpacked${path.sep}`);

/** A reader for these languages: Tesseract with the language files of the models folder, nothing kept in a cache, nothing fetched. */
const readerFor = async (modelDir, languages) => {
  const key = `${modelDir}|${languages}`;
  if (reader && readerKey === key) return reader;
  if (reader) { const old = reader; reader = null; readerKey = ''; await old.terminate().catch(() => undefined); }
  const { createWorker } = loadTesseract();
  const main = unpacked(resolveLibrary('tesseract.js'));
  const core = unpacked(resolveLibrary('tesseract.js-core'));
  reader = await createWorker(languages, 1, {
    langPath: modelDir, gzip: false, cacheMethod: 'none',
    workerPath: path.join(path.dirname(main), 'worker-script', 'node', 'index.js'),
    corePath: path.dirname(core),
    logger: () => undefined,
  });
  readerKey = key;
  return reader;
};

/** Words further apart than this share of the line's height are not a word space: the line may run across two columns. */
const WIDE_GAP = 1.2;

/** A gap this share of the line's height or wider, that many lines of a page have in the same place, is the gutter between two columns (APP-552). */
const GUTTER_GAP = 0.45;
/** The gutter is looked for in the middle part of the text, and needs at least this many lines, this share of them with the gap, and few words across it. */
const GUTTER_MIN_LINES = 8;
const GUTTER_MIN_SHARE = 0.35;
const GUTTER_MAX_CROSSING = 0.4;

/** A mark that is not a word: no letter or digit in it and narrow, such as the "|" Tesseract reads for the ruled line some books print between two columns. */
const isRuleMark = (word, height) => !/[\p{L}\p{N}]/u.test(String(word.text || '')) && word.bbox.x1 - word.bbox.x0 <= height * 0.6;

const sortedWords = (line) => {
  const height = line.bbox ? line.bbox.y1 - line.bbox.y0 : 0;
  return (line.words || []).filter((word) => word && word.bbox && String(word.text || '').trim() && !isRuleMark(word, height)).sort((a, b) => a.bbox.x0 - b.bbox.x0);
};

/**
 * Where the gutter of a page of two columns is (the x in pixels), or null when the page has none. Tesseract reads the page as one block, and a gutter
 * narrower than the gap at which a line is cut (1.2 line heights) joins the lines of two columns into one line across the page. A real gutter is a
 * gap of at least 0.45 line heights that the same x falls into in a third or more of the lines, with few words across it; ragged word spaces
 * and the pause in the middle of a line of verse fall in different places and do not add up.
 */
const findColumnGutter = (lines) => {
  const rows = (lines || []).map((line) => ({ words: sortedWords(line), height: line.bbox ? line.bbox.y1 - line.bbox.y0 : 0 })).filter((row) => row.words.length >= 2 && row.height > 0);
  if (rows.length < GUTTER_MIN_LINES) return null;
  const left = Math.min(...rows.map((row) => row.words[0].bbox.x0));
  const right = Math.max(...rows.map((row) => row.words[row.words.length - 1].bbox.x1));
  const from = Math.ceil(left + (right - left) * 0.3);
  const to = Math.floor(left + (right - left) * 0.7);
  if (to <= from) return null;
  const gaps = new Int32Array(to - from + 1);
  const across = new Int32Array(to - from + 1);
  for (const row of rows) {
    const mark = new Uint8Array(to - from + 1);
    for (let i = 1; i < row.words.length; i += 1) {
      const a = row.words[i - 1].bbox.x1;
      const b = row.words[i].bbox.x0;
      if (b - a >= GUTTER_GAP * row.height) for (let x = Math.max(from, Math.ceil(a)); x <= Math.min(to, Math.floor(b)); x += 1) mark[x - from] = 1;
    }
    for (let x = 0; x < mark.length; x += 1) gaps[x] += mark[x];
    for (const word of row.words) for (let x = Math.max(from, Math.ceil(word.bbox.x0)); x <= Math.min(to, Math.floor(word.bbox.x1)); x += 1) across[x - from] += 1;
  }
  let best = 0;
  for (let x = 1; x < gaps.length; x += 1) if (gaps[x] > gaps[best]) best = x;
  const peak = gaps[best];
  if (peak < Math.max(4, rows.length * GUTTER_MIN_SHARE)) return null;
  // The middle of the band of x that nearly all of those lines share.
  let first = best;
  let last = best;
  while (first > 0 && gaps[first - 1] >= peak * 0.8) first -= 1;
  while (last < gaps.length - 1 && gaps[last + 1] >= peak * 0.8) last += 1;
  const middle = Math.round((first + last) / 2);
  if (across[middle] > peak * GUTTER_MAX_CROSSING) return null;
  return from + middle;
};

/**
 * A line cut at its wide gaps. Tesseract reads the page as one block, so the lines of two columns come out joined; cut apart (each piece keeps
 * the height of the line), the page reader can tell whether they are columns, and joins them again when they are not.
 */
const piecesOf = (line, gutter = null) => {
  const height = line.bbox.y1 - line.bbox.y0;
  // The ruled line between two columns is read as a mark inside the gutter; it is not part of either column.
  const words = (line.words || []).filter((word) => word && word.bbox && String(word.text || '').trim()
    && !(gutter !== null && isRuleMark(word, height) && Math.abs((word.bbox.x0 + word.bbox.x1) / 2 - gutter) <= height * 0.8));
  const gap = height * WIDE_GAP;
  const groups = [];
  for (const word of words) {
    const group = groups[groups.length - 1];
    const last = group && group[group.length - 1];
    // Cut at a wide gap, and at the gap of the page's gutter even when it is narrower.
    const atGutter = gutter !== null && last && last.bbox.x1 <= gutter && word.bbox.x0 >= gutter && word.bbox.x0 - last.bbox.x1 >= GUTTER_GAP * height;
    if (group && !atGutter && word.bbox.x0 - last.bbox.x1 <= gap) group.push(word); else groups.push([word]);
  }
  if (groups.length < 2) return [{ text: line.text, x0: line.bbox.x0, x1: line.bbox.x1, confidence: line.confidence }];
  return groups.map((group) => ({
    text: group.map((word) => word.text).join(' '), x0: group[0].bbox.x0, x1: group[group.length - 1].bbox.x1,
    confidence: group.reduce((sum, word) => sum + (Number(word.confidence) || 0), 0) / group.length,
  }));
};

/** The lines of a result (blocks, paragraphs, lines), in reading order, as plain numbers and text; a line with a wide gap comes as its pieces. */
const linesOf = (data) => {
  const lines = [];
  const all = [];
  for (const block of (data && data.blocks) || []) for (const paragraph of block.paragraphs || []) for (const line of paragraph.lines || []) if (line.bbox) all.push(line);
  const gutter = findColumnGutter(all);
  for (const block of (data && data.blocks) || []) {
    for (const paragraph of block.paragraphs || []) {
      for (const line of paragraph.lines || []) {
        if (!line.bbox) continue;
        for (const piece of piecesOf(line, gutter)) {
          const text = String(piece.text || '').replace(/\s+/g, ' ').trim();
          if (!text) continue;
          const out = { text, x0: piece.x0, y0: line.bbox.y0, x1: piece.x1, y1: line.bbox.y1, confidence: Math.round(Number(piece.confidence) || 0) };
          // The size of the line's letters as Tesseract measures it: steadier than the box, which is lower on a line with no tails or tall letters (APP-141).
          const letter = Number(line.rowAttributes && line.rowAttributes.rowHeight);
          if (letter > 0) out.letter = Math.round(letter * 10) / 10;
          lines.push(out);
        }
      }
    }
  }
  return lines;
};

const handle = async (message) => {
  const { id, type } = message || {};
  try {
    if (type === 'ping') {
      loadTesseract();
      return { id, ok: true, engine: 'tesseract.js' };
    }
    if (type === 'ocr') {
      const worker = await readerFor(String(message.modelDir), String(message.languages));
      const { data } = await worker.recognize(Buffer.from(message.png), {}, { blocks: true });
      return { id, ok: true, lines: linesOf(data), confidence: Math.round(Number(data && data.confidence) || 0) };
    }
    return { id, ok: false, error: `Unknown request "${String(type)}".` };
  } catch (error) {
    return { id, ok: false, error: error instanceof Error ? error.message : String(error) };
  }
};

if (process.parentPort) {
  process.parentPort.on('message', (event) => {
    handle(event.data).then((reply) => process.parentPort.postMessage(reply));
  });
}

module.exports = {
  handle,
  linesOf,
  findColumnGutter,
  unpacked,
  _test: { setLibraries: (load, resolve) => { requireLibrary = load; resolveLibrary = resolve; tesseract = null; reader = null; readerKey = ''; } },
};
