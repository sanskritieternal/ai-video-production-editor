const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { readScriptFile, registerScriptFileIpc, _test } = require('./script-file');

const tempDir = () => fs.mkdtempSync(path.join(os.tmpdir(), 'sf-test-'));

test('a script file is read as bytes, with its name', async () => {
  const dir = tempDir();
  try {
    const file = path.join(dir, 'Story One.EPUB');
    fs.writeFileSync(file, Buffer.from([80, 75, 3, 4, 1, 2, 3]));
    const result = await readScriptFile({ path: `  ${file}  ` });
    assert.equal(result.ok, true);
    assert.equal(result.name, 'Story One.EPUB');
    assert.equal(result.size, 7);
    assert.deepEqual(Array.from(result.bytes), [80, 75, 3, 4, 1, 2, 3]);
    assert.ok(result.bytes instanceof Uint8Array);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('only the script formats, only a full path, only a regular file and only up to the size limit', async () => {
  const dir = tempDir();
  try {
    for (const bad of [undefined, null, 5, '', '   ', 'x'.repeat(700), `${dir}\u0000.txt`]) assert.equal((await readScriptFile({ path: bad })).ok, false);
    assert.equal((await readScriptFile(null)).ok, false);
    assert.match((await readScriptFile({ path: 'relative/story.txt' })).error, /full path/);
    const other = path.join(dir, 'secrets.json');
    fs.writeFileSync(other, '{}');
    assert.match((await readScriptFile({ path: other })).error, /Only .docx, .pdf, .epub, .txt, .md, .fountain/);
    const folder = path.join(dir, 'folder.txt');
    fs.mkdirSync(folder);
    assert.match((await readScriptFile({ path: folder })).error, /not a file/);
    assert.match((await readScriptFile({ path: path.join(dir, 'missing.txt') })).error, /no file at that path/);
    const big = path.join(dir, 'big.pdf');
    fs.writeFileSync(big, 'x');
    const fake = { stat: async () => ({ isFile: () => true, size: _test.MAX_BYTES + 1 }), readFile: async () => { throw new Error('must not be read'); } };
    assert.match((await readScriptFile({ path: big }, { fs: fake })).error, /at most 40 MB/);
    const denied = { stat: async () => { const error = new Error('no'); error.code = 'EACCES'; throw error; } };
    assert.match((await readScriptFile({ path: big }, { fs: denied })).error, /not allowed/);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('the IPC channel is registered', async () => {
  const handlers = {};
  registerScriptFileIpc({ handle: (channel, handler) => { handlers[channel] = handler; } });
  assert.deepEqual(Object.keys(handlers), ['scriptFile:read']);
  assert.equal((await handlers['scriptFile:read']({}, undefined)).ok, false);
});
