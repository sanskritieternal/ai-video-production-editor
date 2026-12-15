const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const { isOldProxyName, removeOldProxyFiles } = require('./proxy-remake');

test('old proxy names: name-<key>.mp4 without the k12 tag; WebM and other files are not proxies to remake (APP-917)', () => {
    assert.equal(isOldProxyName('clip-0123456789ab.mp4'), true);
    assert.equal(isOldProxyName('clip-k12-0123456789ab.mp4'), false);
    assert.equal(isOldProxyName('title-0123456789ab-alpha.webm'), false);
    assert.equal(isOldProxyName('notes.txt'), false);
    assert.equal(isOldProxyName('clip_id1.mp4'), false);
});

test('removing old proxies: only old proxy files in the cache folder, never one that is listed as in use (APP-917)', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'proxy-remake-'));
    try {
        const cacheRoot = path.join(dir, 'cache');
        const elsewhere = path.join(dir, 'elsewhere');
        fs.mkdirSync(cacheRoot);
        fs.mkdirSync(elsewhere);
        const write = (folder, name) => { const file = path.join(folder, name); fs.writeFileSync(file, 'x'); return file; };
        const oldFile = write(cacheRoot, 'a-0123456789ab.mp4');
        const inUse = write(cacheRoot, 'b-0123456789ab.mp4');
        const fresh = write(cacheRoot, 'a-k12-0123456789ab.mp4');
        const original = write(cacheRoot, 'movie.mov');
        const outside = write(elsewhere, 'c-0123456789ab.mp4');

        const result = await removeOldProxyFiles({ cacheRoot, paths: [oldFile, inUse, fresh, original, outside, path.join(cacheRoot, 'missing-0123456789ab.mp4')], keepPaths: [inUse] });
        assert.deepEqual(result.removed, [oldFile]);
        assert.equal(fs.existsSync(oldFile), false);
        for (const file of [inUse, fresh, original, outside]) assert.equal(fs.existsSync(file), true, file);
        assert.ok(result.kept.includes(inUse) && result.kept.includes(outside) && result.kept.includes(fresh));
    } finally {
        fs.rmSync(dir, { recursive: true, force: true });
    }
});
