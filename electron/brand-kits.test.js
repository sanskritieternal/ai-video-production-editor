const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { sanitizeKits, readKits, writeKits, importAsset, pruneFiles, slotRules, isInside } = require('./brand-kits');

const scratch = () => fs.mkdtempSync(path.join(os.tmpdir(), 'brand-kits-test-'));
const makeFile = (file, bytes = 10) => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, Buffer.alloc(bytes, 1)); return file; };

test('a path is only accepted inside the brand-kits folder', () => {
  const root = path.join(os.tmpdir(), 'kits-root');
  assert.equal(isInside(root, path.join(root, 'kit-abc', 'logo.png')), true);
  assert.equal(isInside(root, path.join(root, '..', 'elsewhere', 'logo.png')), false);
  assert.equal(isInside(root, root), false);
  assert.equal(isInside(root, 'C:\\Windows\\system.ini'), false);
});

test('an imported logo is copied into the kit folder and replaces the earlier file of that corner', () => {
  const root = scratch();
  const source = makeFile(path.join(scratch(), 'My Logo.PNG'));
  const first = importAsset({ root, kitId: 'kit-abc', slot: 'logo-top-left', sourcePath: source, now: 1000 });
  assert.equal(path.dirname(first.path), path.join(root, 'kit-abc'));
  assert.equal(first.name, 'My Logo.PNG');
  assert.ok(first.url.startsWith('file:///'));
  assert.ok(fs.existsSync(first.path));
  const second = importAsset({ root, kitId: 'kit-abc', slot: 'logo-top-left', sourcePath: source, now: 2000 });
  assert.notEqual(second.path, first.path, 'a new name, so the editor does not show a cached image');
  assert.equal(fs.existsSync(first.path), false);
  assert.deepEqual(fs.readdirSync(path.join(root, 'kit-abc')).length, 1);
});

test('the wrong kind of file, an unknown slot and a bad kit id are refused', () => {
  const root = scratch();
  const video = makeFile(path.join(scratch(), 'intro.mp4'));
  const image = makeFile(path.join(scratch(), 'logo.png'));
  assert.throws(() => importAsset({ root, kitId: 'kit-abc', slot: 'logo-top-left', sourcePath: video }), /PNG, JPG or WEBP/);
  assert.throws(() => importAsset({ root, kitId: 'kit-abc', slot: 'intro', sourcePath: image }), /MP4, MOV, WEBM or M4V/);
  assert.throws(() => importAsset({ root, kitId: 'kit-abc', slot: 'logo-middle', sourcePath: image }), /Unknown slot/);
  assert.throws(() => importAsset({ root, kitId: '../escape', slot: 'logo-top-left', sourcePath: image }), /Unknown brand kit/);
  assert.equal(slotRules('outro').kind, 'video');
  assert.equal(slotRules('anything'), null);
});

test('kits are saved and read back; files outside the folder or missing are dropped', () => {
  const root = scratch();
  const source = makeFile(path.join(scratch(), 'logo.png'));
  const logo = importAsset({ root, kitId: 'kit-abc', slot: 'logo-top-right', sourcePath: source, now: 1 });
  const outside = makeFile(path.join(scratch(), 'outside.png'));
  const saved = writeKits(root, [
    { id: 'kit-abc', name: ' CA Daily English ', logos: [
      { ...logo, corner: 'top-right', sizePercent: 15, marginPx: 100, opacity: 0.9 },
      { path: outside, url: 'file:///x', name: 'outside.png', corner: 'top-left' },
      { path: path.join(root, 'kit-abc', 'gone.png'), url: 'file:///y', name: 'gone.png', corner: 'bottom-left' },
    ] },
    { id: 'bad id!', name: 'x', logos: [] },
  ]);
  assert.equal(saved.length, 1);
  assert.equal(saved[0].name, 'CA Daily English');
  assert.deepEqual(saved[0].logos.map((entry) => [entry.corner, entry.sizePercent, entry.marginPx, entry.opacity]), [['top-right', 15, 100, 0.9]]);
  assert.deepEqual(readKits(root), saved);
  assert.deepEqual(readKits(path.join(root, 'nothing-here')), []);
});

test('values outside their limits are pulled back in', () => {
  const root = scratch();
  const file = makeFile(path.join(root, 'kit-abc', 'logo-top-left.1.png'));
  const [kit] = sanitizeKits([{ id: 'kit-abc', name: 'K', logos: [{ path: file, corner: 'top-left', sizePercent: 900, marginPx: -5, opacity: 7 }] }], root);
  assert.deepEqual([kit.logos[0].sizePercent, kit.logos[0].marginPx, kit.logos[0].opacity], [60, 0, 1]);
});

test('files no kit refers to, and folders of deleted kits, are removed', () => {
  const root = scratch();
  const kept = makeFile(path.join(root, 'kit-abc', 'logo-top-left.1.png'));
  const orphan = makeFile(path.join(root, 'kit-abc', 'logo-top-right.1.png'));
  makeFile(path.join(root, 'kit-old', 'logo-top-left.1.png'));
  const kits = sanitizeKits([{ id: 'kit-abc', name: 'K', logos: [{ path: kept, corner: 'top-left' }] }], root);
  assert.equal(pruneFiles(root, kits), 2);
  assert.equal(fs.existsSync(kept), true);
  assert.equal(fs.existsSync(orphan), false);
  assert.equal(fs.existsSync(path.join(root, 'kit-old')), false);
});
