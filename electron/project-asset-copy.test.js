const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { copyProjectAsset } = require('./project-asset-copy');
const { resolveSourcePath } = require('./ffmpeg-handler');
const { pathToFileURL } = require('url');

const folder = () => fs.mkdtempSync(path.join(os.tmpdir(), 'asset-copy-'));
const remove = (dir) => fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });

test('a media file is copied once, again when it changes, and a missing source is not fatal', async () => {
  const dir = folder();
  try {
    const source = path.join(dir, 'original.mov');
    const target = path.join(dir, 'project', 'media', 'videos', 'original.mov');
    fs.writeFileSync(source, 'FIRST');
    assert.equal(await copyProjectAsset(source, target), 'copied');
    assert.equal(fs.readFileSync(target, 'utf8'), 'FIRST');
    assert.equal(await copyProjectAsset(source, target), 'unchanged');
    assert.equal(await copyProjectAsset(target, target), 'same');
    fs.writeFileSync(source, 'SECOND, LONGER');
    assert.equal(await copyProjectAsset(source, target), 'copied');
    assert.equal(fs.readFileSync(target, 'utf8'), 'SECOND, LONGER');
    fs.rmSync(source);
    assert.equal(await copyProjectAsset(source, target), 'missing');
    assert.equal(fs.readFileSync(target, 'utf8'), 'SECOND, LONGER');
    assert.deepEqual(fs.readdirSync(path.dirname(target)), ['original.mov']);
  } finally { remove(dir); }
});

test('export reads the original of a proxy-backed item, never the proxy (APP-391)', () => {
  const dir = folder();
  try {
    const original = path.join(dir, 'shot.mov');
    const proxy = path.join(dir, 'shot-proxy.mp4');
    fs.writeFileSync(original, 'O');
    fs.writeFileSync(proxy, 'P');
    const item = { proxyPreview: true, url: pathToFileURL(proxy).toString(), sourceUrl: pathToFileURL(original).toString() };
    assert.equal(path.resolve(resolveSourcePath(dir, item)), original);
    fs.mkdirSync(path.join(dir, 'media', 'videos'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'media', 'videos', 'shot.mov'), 'O');
    assert.equal(path.resolve(resolveSourcePath(dir, { ...item, path: 'media/videos/shot.mov' })), path.join(dir, 'media', 'videos', 'shot.mov'));
    fs.rmSync(original);
    assert.equal(resolveSourcePath(dir, item), null, 'a missing original is offline, not a silent proxy export');
  } finally { remove(dir); }
});
