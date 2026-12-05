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

/**
 * A line cut at its wide gaps. Tesseract reads the page as one block, so the lines of two columns come out joined; cut apart (each piece keeps
 * the height of the line), the page reader can tell whether they are columns, and joins them again when they are not.
 */
const piecesOf = (line) => {
  const words = (line.words || []).filter((word) => word && word.bbox && String(word.text || '').trim());
  const gap = (line.bbox.y1 - line.bbox.y0) * WIDE_GAP;
  const groups = [];
  for (const word of words) {
    const group = groups[groups.length - 1];
    if (group && word.bbox.x0 - group[group.length - 1].bbox.x1 <= gap) group.push(word); else groups.push([word]);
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
  for (const block of (data && data.blocks) || []) {
    for (const paragraph of block.paragraphs || []) {
      for (const line of paragraph.lines || []) {
        if (!line.bbox) continue;
        for (const piece of piecesOf(line)) {
          const text = String(piece.text || '').replace(/\s+/g, ' ').trim();
          if (!text) continue;
          lines.push({ text, x0: piece.x0, y0: line.bbox.y0, x1: piece.x1, y1: line.bbox.y1, confidence: Math.round(Number(piece.confidence) || 0) });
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
  unpacked,
  _test: { setLibraries: (load, resolve) => { requireLibrary = load; resolveLibrary = resolve; tesseract = null; reader = null; readerKey = ''; } },
};
