const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { duplicateProjectFolder, copyName, safeFolderName } = require('./project-duplicate');

const makeProject = (root, folder, data) => {
  const dir = path.join(root, folder);
  fs.mkdirSync(path.join(dir, 'assets'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'project.json'), JSON.stringify(data), 'utf8');
  fs.writeFileSync(path.join(dir, 'assets', 'shot-1.png'), 'picture');
  return dir;
};
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'dup-test-'));

test('copyName adds one "copy" and counts up', () => {
  assert.equal(copyName('My Film'), 'My Film copy');
  assert.equal(copyName('My Film', 2), 'My Film copy 2');
  assert.equal(copyName('My Film copy'), 'My Film copy');
  assert.equal(copyName('My Film copy 2', 3), 'My Film copy 3');
  assert.equal(copyName(''), 'Untitled project copy');
});

test('safeFolderName drops characters Windows refuses', () => {
  assert.equal(safeFolderName('A: B/C?'), 'A B C');
  assert.equal(safeFolderName('Film. '), 'Film');
});

test('the copy has its own name, the same files, no cloud link, and the original is untouched', async () => {
  const root = tmp();
  try {
    const original = makeProject(root, 'My Film', { name: 'My Film', storyBible: { title: 'My Film' }, sync: { provider: 'drive', remoteFileId: 'abc' }, shots: [1, 2] });
    fs.writeFileSync(path.join(original, 'project.json.tmp'), 'half');
    const result = await duplicateProjectFolder(original);
    assert.equal(result.name, 'My Film copy');
    assert.equal(result.path, path.join(root, 'My Film copy'));
    const copy = JSON.parse(fs.readFileSync(path.join(result.path, 'project.json'), 'utf8'));
    assert.equal(copy.name, 'My Film copy');
    assert.equal(copy.storyBible.title, 'My Film copy');
    assert.equal('sync' in copy, false);
    assert.deepEqual(copy.shots, [1, 2]);
    assert.equal(fs.readFileSync(path.join(result.path, 'assets', 'shot-1.png'), 'utf8'), 'picture');
    assert.equal(fs.existsSync(path.join(result.path, 'project.json.tmp')), false);
    const untouched = JSON.parse(fs.readFileSync(path.join(original, 'project.json'), 'utf8'));
    assert.equal(untouched.name, 'My Film');
    assert.equal(untouched.sync.remoteFileId, 'abc');
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test('a second copy gets a free name and never overwrites the first', async () => {
  const root = tmp();
  try {
    const original = makeProject(root, 'Film', { name: 'Film' });
    const first = await duplicateProjectFolder(original);
    fs.writeFileSync(path.join(first.path, 'marker.txt'), 'keep me');
    const second = await duplicateProjectFolder(original);
    const third = await duplicateProjectFolder(first.path);
    assert.equal(path.basename(second.path), 'Film copy 2');
    assert.equal(second.name, 'Film copy 2');
    assert.equal(path.basename(third.path), 'Film copy 3');
    assert.equal(fs.readFileSync(path.join(first.path, 'marker.txt'), 'utf8'), 'keep me');
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test('a folder without project.json is refused and nothing is created', async () => {
  const root = tmp();
  try {
    const dir = path.join(root, 'Not a project');
    fs.mkdirSync(dir);
    await assert.rejects(() => duplicateProjectFolder(dir), /does not look like a project/);
    assert.deepEqual(fs.readdirSync(root), ['Not a project']);
    await assert.rejects(() => duplicateProjectFolder(''), /required/);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test('a failure while renaming the copy removes the half-made copy only', async () => {
  const root = tmp();
  try {
    const original = makeProject(root, 'Film', { name: 'Film' });
    await assert.rejects(() => duplicateProjectFolder(original, {
      writeProject: async () => { throw new Error('disk full'); },
    }), /disk full/);
    assert.deepEqual(fs.readdirSync(root), ['Film']);
    assert.equal(fs.existsSync(path.join(original, 'project.json')), true);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});
