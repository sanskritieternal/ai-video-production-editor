const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const { EventEmitter } = require('node:events');
const { Readable } = require('node:stream');
const os = require('node:os');
const path = require('node:path');
const core = require('./local-voice-core');
const { createModelStore, ALLOWED_DOWNLOAD_HOSTS } = require('./local-models');
const { createLocalOcr, _test } = require('./local-ocr');
const worker = require('./local-ocr-worker');

const FILES = { 'eng.traineddata': Buffer.from('english language data'), 'hin.traineddata': Buffer.from('hindi language data!'), 'guj.traineddata': Buffer.from('gujarati language data') };
const sha = (buffer) => crypto.createHash('sha256').update(buffer).digest('hex');
const PACK = {
  ...core.OCR,
  needBytes: 1000,
  bytes: Object.values(FILES).reduce((sum, file) => sum + file.length, 0),
  items: core.OCR.items.map((item) => ({ ...item, bytes: FILES[item.name].length, sha256: sha(FILES[item.name]) })),
};
// A page picture only has to start like a PNG for the engine to pass it on.
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, ...new Array(200).fill(7)]);

const tempDir = () => fs.mkdtempSync(path.join(os.tmpdir(), 'ocr-test-'));
const fakeGet = (url, _options, callback) => {
  const request = new EventEmitter();
  setImmediate(() => {
    const name = decodeURIComponent(String(url).split('/').pop());
    const response = Readable.from([FILES[name]], { objectMode: false });
    response.statusCode = 200;
    response.headers = {};
    callback(response);
  });
  return request;
};
const fakeWorker = (log, reply) => () => {
  const child = new EventEmitter();
  child.kill = () => { log.killed = (log.killed || 0) + 1; setImmediate(() => child.emit('exit', 0)); };
  child.postMessage = (message) => { log.requests.push(message); setImmediate(() => child.emit('message', { id: message.id, ...reply(message) })); };
  return child;
};
const reply = () => ({ ok: true, lines: [{ text: 'Chapter 1', x0: 200, y0: 258, x1: 472, y1: 312, confidence: 96 }], confidence: 95 });
const make = async (replier) => {
  const userData = tempDir();
  const log = { requests: [] };
  const store = createModelStore({ userDataPath: userData, get: fakeGet, freeBytes: async () => 10 ** 12, platform: 'linux', existsSync: () => false });
  const ocr = createLocalOcr({ store, forkWorker: fakeWorker(log, replier || reply), workerFile: 'w.js', pack: PACK });
  return { ocr, store, userData, log, cleanup: () => fs.rmSync(userData, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }) };
};
const installed = async (made) => {
  await made.store.setFolder({ dir: path.join(made.userData, 'models') });
  const result = await made.ocr.startInstall();
  assert.equal(result.ok, true, `the install failed: ${result.error}`);
};

test('the language pack is three files pinned to a commit, on hosts the installer accepts, with checksums and sizes', () => {
  const pack = core.OCR;
  assert.deepEqual(pack.files, ['eng.traineddata', 'hin.traineddata', 'guj.traineddata']);
  assert.equal(core.OCR_LANGUAGES, 'eng+hin+guj');
  assert.equal(pack.items.length, 3);
  for (const item of pack.items) {
    assert.equal(item.kind, 'file');
    assert.match(item.sha256, /^[0-9a-f]{64}$/);
    assert.match(item.url, /^https:\/\/raw\.githubusercontent\.com\/tesseract-ocr\/tessdata_fast\/[0-9a-f]{40}\/(eng|hin|guj)\.traineddata$/, 'pinned to a commit, not to a branch that can move');
    assert.ok(ALLOWED_DOWNLOAD_HOSTS.some((rule) => rule.test(new URL(item.url).hostname)));
  }
  assert.equal(pack.items.reduce((sum, item) => sum + item.bytes, 0), pack.bytes);
  assert.equal(pack.bytes, 6654233);
  assert.ok(pack.needBytes > pack.bytes);
  assert.match(pack.licence, /Apache-2\.0/);
});

test('a page picture is checked before the worker is asked', () => {
  const { checkRecognizeRequest, LIMITS } = _test;
  assert.equal(checkRecognizeRequest(null).ok, false);
  assert.match(checkRecognizeRequest({}).error, /no page picture/);
  assert.match(checkRecognizeRequest({ png: new Uint8Array(10) }).error, /no page picture/);
  assert.match(checkRecognizeRequest({ png: Buffer.from('x'.repeat(300)).toString() }).error, /no page picture/, 'a string is not a picture');
  assert.match(checkRecognizeRequest({ png: new Uint8Array(300) }).error, /not a PNG/);
  assert.match(checkRecognizeRequest({ png: new Uint8Array(LIMITS.maxBytes + 1) }).error, /larger than 40 MB/);
  const good = checkRecognizeRequest({ png: PNG });
  assert.deepEqual([good.ok, good.languages], [true, 'eng+hin+guj'], 'no languages asked: all three');
  assert.equal(checkRecognizeRequest({ png: PNG, languages: 'HIN+eng' }).languages, 'hin+eng');
  assert.equal(checkRecognizeRequest({ png: PNG, languages: 'eng' }).languages, 'eng');
  for (const bad of ['fra', 'eng+eng', 'eng+hin+guj+fra', 'eng;rm', '+', 'eng+']) assert.match(checkRecognizeRequest({ png: PNG, languages: bad }).error, /Languages are written like/, bad);
});

test('status says whether the languages are installed, and reading before the install asks for it', async () => {
  const made = await make();
  try {
    const status = await made.ocr.status();
    assert.equal(status.installed, false);
    assert.equal(status.languages, 'eng+hin+guj');
    assert.equal(status.pack.bytes, PACK.bytes);
    assert.equal(status.pack.items.length, 3);
    const refused = await made.ocr.recognize({ png: PNG });
    assert.equal(refused.needsInstall, true);
    assert.equal(made.log.requests.length, 0, 'the worker was not started');
  } finally { made.cleanup(); }
});

test('installing puts the three files in the models folder, and then a page is read with them', async () => {
  const made = await make();
  try {
    await installed(made);
    const status = await made.ocr.status();
    assert.equal(status.installed, true);
    assert.deepEqual(fs.readdirSync(path.join(made.userData, 'models', PACK.id)).sort(), ['.installed.json', 'eng.traineddata', 'guj.traineddata', 'hin.traineddata']);
    const result = await made.ocr.recognize({ png: PNG });
    assert.deepEqual([result.ok, result.confidence, result.lines.length], [true, 95, 1]);
    assert.equal(made.log.requests[0].type, 'ocr');
    assert.ok(made.log.requests[0].modelDir.endsWith(PACK.id));
    assert.equal(made.log.requests[0].languages, 'eng+hin+guj');
    assert.equal(made.log.requests[0].png.length, PNG.length);
    made.ocr.stopWorker();
    assert.equal(made.log.killed, 1);
  } finally { made.cleanup(); }
});

test('a file that does not match its checksum installs nothing', async () => {
  const userData = tempDir();
  try {
    const bad = { ...PACK, items: PACK.items.map((item, index) => (index === 1 ? { ...item, sha256: 'a'.repeat(64) } : item)) };
    const store = createModelStore({ userDataPath: userData, get: fakeGet, freeBytes: async () => 10 ** 12, platform: 'linux', existsSync: () => false });
    await store.setFolder({ dir: path.join(userData, 'models') });
    const result = await createLocalOcr({ store, forkWorker: fakeWorker({ requests: [] }, reply), workerFile: 'w.js', pack: bad }).startInstall();
    assert.equal(result.ok, false);
    assert.equal(fs.existsSync(path.join(userData, 'models', PACK.id, '.installed.json')), false);
  } finally { fs.rmSync(userData, { recursive: true, force: true }); }
});

test('a worker failure reaches the caller as a sentence, and reading while installing is refused', async () => {
  const made = await make(() => ({ ok: false, error: "Cannot find module 'tesseract.js'" }));
  try {
    await installed(made);
    const failed = await made.ocr.recognize({ png: PNG });
    assert.equal(failed.ok, false);
    assert.match(failed.error, /Local model failed|library is missing/);
  } finally { made.cleanup(); }
  const second = await make();
  try {
    await second.store.setFolder({ dir: path.join(second.userData, 'models') });
    const running = second.ocr.startInstall();
    await new Promise((resolve) => setImmediate(resolve));
    const refused = await second.ocr.recognize({ png: PNG });
    assert.match(refused.error, /still being installed/);
    const done = await running;
    assert.equal(done.ok, true, `the install failed: ${done.error}`);
  } finally { second.cleanup(); }
});

// ---- the worker: Tesseract with the language files of the models folder -----------------------------------------------------------------------------

const fakeTesseract = (log, data) => ({
  createWorker: async (languages, oem, options) => {
    log.push(['create', languages, oem, options]);
    return {
      recognize: async (image, rec, output) => { log.push(['recognize', Buffer.isBuffer(image), output]); return { data }; },
      terminate: async () => { log.push(['terminate', languages]); },
    };
  },
});

test('the worker reads a page with the languages asked, from the models folder, with nothing cached and nothing fetched, and gives the lines as plain numbers', async () => {
  const log = [];
  const data = {
    confidence: 93.4,
    blocks: [{ paragraphs: [{ lines: [
      { text: '  Chapter   1 \n', bbox: { x0: 200, y0: 258, x1: 472, y1: 312 }, confidence: 95.6 },
      { text: '   ', bbox: { x0: 1, y0: 2, x1: 3, y1: 4 }, confidence: 90 },
      { text: 'no box', confidence: 90 },
      { text: 'आज सुबह', bbox: { x0: 200, y0: 387, x1: 900, y1: 430 }, confidence: 'x' },
    ] }, { lines: [] }] }, { paragraphs: [] }, {}],
  };
  const root = path.join(os.tmpdir(), 'tess-fake', 'node_modules');
  worker._test.setLibraries(() => fakeTesseract(log, data), (name) => path.join(root, name, ...(name === 'tesseract.js' ? ['src'] : []), 'index.js'));
  try {
    const modelDir = path.join(os.tmpdir(), 'models', 'ocr');
    const one = await worker.handle({ id: 7, type: 'ocr', modelDir, languages: 'eng+hin+guj', png: PNG });
    assert.deepEqual(one, { id: 7, ok: true, confidence: 93, lines: [
      { text: 'Chapter 1', x0: 200, y0: 258, x1: 472, y1: 312, confidence: 96 },
      { text: 'आज सुबह', x0: 200, y0: 387, x1: 900, y1: 430, confidence: 0 },
    ] });
    const created = log.find((entry) => entry[0] === 'create');
    assert.deepEqual([created[1], created[2]], ['eng+hin+guj', 1]);
    assert.equal(created[3].langPath, modelDir, 'the language files are read from the models folder');
    assert.equal(created[3].gzip, false);
    assert.equal(created[3].cacheMethod, 'none', 'nothing is kept in a cache, and nothing is fetched');
    assert.equal(created[3].workerPath, path.join(root, 'tesseract.js', 'src', 'worker-script', 'node', 'index.js'));
    assert.equal(created[3].corePath, path.join(root, 'tesseract.js-core'));
    assert.deepEqual(log.find((entry) => entry[0] === 'recognize'), ['recognize', true, { blocks: true }]);
    // the same languages again: the reader is kept
    await worker.handle({ id: 8, type: 'ocr', modelDir, languages: 'eng+hin+guj', png: PNG });
    assert.equal(log.filter((entry) => entry[0] === 'create').length, 1);
    // other languages: the old reader is let go before the new one is made
    await worker.handle({ id: 9, type: 'ocr', modelDir, languages: 'eng', png: PNG });
    assert.deepEqual(log.filter((entry) => entry[0] === 'create' || entry[0] === 'terminate').map((entry) => entry.slice(0, 2)), [['create', 'eng+hin+guj'], ['terminate', 'eng+hin+guj'], ['create', 'eng']]);
    // an error comes back as a sentence, not a throw
    worker._test.setLibraries(() => { throw new Error("Cannot find module 'tesseract.js'"); }, (name) => name);
    const failed = await worker.handle({ id: 10, type: 'ocr', modelDir, languages: 'eng', png: PNG });
    assert.deepEqual([failed.id, failed.ok], [10, false]);
    assert.match(failed.error, /Cannot find module 'tesseract.js'/);
    assert.equal((await worker.handle({ id: 11, type: 'nope' })).ok, false);
  } finally {
    worker._test.setLibraries((name) => require(name), (name) => require.resolve(name)); // eslint-disable-line global-require, import/no-dynamic-require
  }
});

test('in the installed app the worker script and the core are the real files beside the archive', () => {
  const inside = path.join('C:', 'Program Files', 'App', 'resources', 'app.asar', 'node_modules', 'tesseract.js', 'src', 'index.js');
  const outside = path.join('C:', 'Program Files', 'App', 'resources', 'app.asar.unpacked', 'node_modules', 'tesseract.js', 'src', 'index.js');
  assert.equal(worker.unpacked(inside), outside);
  assert.equal(worker.unpacked(outside), outside, 'a path that is already unpacked is left alone');
  const plain = path.join('F:', 'app', 'node_modules', 'tesseract.js', 'src', 'index.js');
  assert.equal(worker.unpacked(plain), plain, 'a source tree is left alone');
});

test('the manifest has Tesseract, unpacks it with the packages it loads, and builds its worker', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'package.json'), 'utf8'));
  assert.match(manifest.dependencies['tesseract.js'], /^7\.\d+\.\d+$/, 'an exact version, like the other offline engines');
  const pattern = manifest.build.asarUnpack.find((entry) => entry.includes('tesseract.js'));
  assert.ok(pattern, 'the worker script and the WebAssembly core are unpacked');
  for (const name of ['tesseract.js', 'tesseract.js-core', 'bmp-js', 'idb-keyval', 'is-url', 'opencollective-postinstall', 'regenerator-runtime', 'tr46', 'wasm-feature-detect', 'webidl-conversions', 'whatwg-url', 'zlibjs']) {
    assert.ok(pattern.includes(name), `${name} is unpacked too (a worker thread cannot read it from the archive)`);
  }
  assert.match(fs.readFileSync(path.join(__dirname, '..', 'scripts', 'build-main.js'), 'utf8'), /'electron\/local-ocr-worker\.js'/);
});

// ---- APP-552: the gutter between two columns of a scan ----------------------------------------------------------------------------

/** A line of words as Tesseract gives it: `texts` laid out left to right, each `width` wide, `space` apart, from `x`, `height` tall. */
const lineOf = (y, x, texts, { height = 24, width = 40, space = 8 } = {}) => {
  const words = texts.map((text, i) => ({ text, bbox: { x0: x + i * (width + space), y0: y, x1: x + i * (width + space) + width, y1: y + height } }));
  const last = words[words.length - 1];
  return { text: texts.join(' '), bbox: { x0: x, y0: y, x1: last ? last.bbox.x1 : x, y1: y + height }, words };
};
/** Two columns of 12 lines, 6 words each (column width 6 x 48 - 8 = 280), 14 apart: a gutter of 0.58 line heights, narrower than the 1.2 at which a line is cut. */
const twoColumns = ({ rule = false } = {}) => Array.from({ length: 12 }, (_, i) => {
  const y = 100 + i * 30;
  const left = lineOf(y, 20, ['a', 'b', 'c', 'd', 'e', 'f']);
  const right = lineOf(y, 20 + 280 + 14, ['g', 'h', 'i', 'j', 'k', 'l']);
  const words = [...left.words, ...(rule ? [{ text: '|', bbox: { x0: 20 + 280 + 5, y0: y, x1: 20 + 280 + 8, y1: y + 24 } }] : []), ...right.words];
  return { text: words.map((w) => w.text).join(' '), bbox: { x0: 20, y0: y, x1: right.bbox.x1, y1: y + 24 }, words };
});
const block = (lines) => ({ blocks: [{ paragraphs: [{ lines }] }] });

test('APP-552: the gutter of a page of two columns is found, and the lines are cut there although the gap is narrow', () => {
  const lines = twoColumns();
  const gutter = worker.findColumnGutter(lines);
  assert.ok(gutter > 300 && gutter < 315, `the gutter is at ${gutter}`);
  const pieces = worker.linesOf(block(lines));
  assert.equal(pieces.length, 24, 'every line is two pieces, one for each column');
  assert.ok(pieces.every((piece) => piece.x1 - piece.x0 < 300), 'no piece runs across the page');
  assert.deepEqual(pieces.slice(0, 2).map((piece) => piece.text), ['a b c d e f', 'g h i j k l']);
});

test('APP-552: the ruled line some books print between columns, read as a "|", is not part of either column and does not hide the gutter', () => {
  const lines = twoColumns({ rule: true });
  assert.notEqual(worker.findColumnGutter(lines), null);
  const pieces = worker.linesOf(block(lines));
  assert.equal(pieces.length, 24);
  assert.ok(pieces.every((piece) => !piece.text.includes('|')), 'the rule is left out');
});

test('APP-552: a page of one column, a page with too few lines, and verse with its pause in different places have no gutter and their lines are as before', () => {
  const prose = Array.from({ length: 14 }, (_, i) => lineOf(100 + i * 30, 20, ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k', 'l']));
  assert.equal(worker.findColumnGutter(prose), null);
  assert.equal(worker.linesOf(block(prose)).length, 14);
  assert.equal(worker.findColumnGutter(twoColumns().slice(0, 5)), null, 'too few lines to believe');
  const verse = Array.from({ length: 12 }, (_, i) => { // a wider gap (0.7 line heights) after the 3rd to 8th word, at a different place on each line
    const at = 3 + (i % 6);
    const words = Array.from({ length: 12 }, (_, k) => ({ text: String.fromCharCode(97 + k), bbox: { x0: 20 + k * 48 + (k >= at ? 17 : 0), y0: 100 + i * 30, x1: 20 + k * 48 + (k >= at ? 17 : 0) + 40, y1: 124 + i * 30 } }));
    return { text: words.map((w) => w.text).join(' '), bbox: { x0: 20, y0: 100 + i * 30, x1: words[11].bbox.x1, y1: 124 + i * 30 }, words };
  });
  assert.equal(worker.findColumnGutter(verse), null);
  assert.equal(worker.linesOf(block(verse)).length, 12);
});

test('APP-552: a title across both columns stays one line, and a column that ends early does not stop the others being cut', () => {
  const lines = twoColumns();
  lines.unshift({ ...lineOf(60, 20, ['T', 'I', 'T', 'L', 'E', 'X', 'Y', 'Z', 'A', 'B', 'C', 'D'], { width: 46, space: 4 }) });
  lines[lines.length - 1] = lineOf(100 + 11 * 30, 20, ['a', 'b', 'c', 'd', 'e', 'f']);
  const pieces = worker.linesOf(block(lines));
  assert.equal(pieces[0].text.startsWith('T I T L E'), true);
  assert.ok(pieces[0].x1 - pieces[0].x0 > 500, 'the title is whole');
  assert.equal(pieces.length, 1 + 11 * 2 + 1);
});

// ---- a rename the virus scanner holds for a moment (APP-572) ---------------------------------------------------------------------------

const { renameWithRetry } = require('./local-models');

const refusing = (code, times) => { const calls = []; return { calls, rename: async (from, to) => { calls.push([from, to]); if (calls.length <= times) throw Object.assign(new Error(code), { code }); } }; };

test('a rename Windows refuses for a moment is tried again; a refusal that stays and other errors are passed on', async () => {
  const held = refusing('EPERM', 2);
  await renameWithRetry('a', 'b', held.rename, [1, 1, 1]);
  assert.equal(held.calls.length, 3);
  const stuck = refusing('EBUSY', 99);
  await assert.rejects(() => renameWithRetry('a', 'b', stuck.rename, [1, 1]), /EBUSY/);
  assert.equal(stuck.calls.length, 3);
  const gone = refusing('ENOENT', 99);
  await assert.rejects(() => renameWithRetry('a', 'b', gone.rename, [1, 1]), /ENOENT/);
  assert.equal(gone.calls.length, 1);
});
