const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const { prepareVideoProxy, ffmpegBinaryPath } = require('./ffmpeg-handler');

const hasFfmpeg = Boolean(ffmpegBinaryPath) && fs.existsSync(ffmpegBinaryPath);

test('reuseOnly finds the proxy that was made before, under any file name, and makes nothing when there is none (APP-893)', { skip: !hasFfmpeg }, async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'proxy-reuse-'));
    try {
        const source = path.join(dir, 'plate.mov');
        execFileSync(ffmpegBinaryPath, ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'color=c=blue:s=64x64:d=0.4:r=10', '-c:v', 'prores_ks', '-profile:v', '2', source]);
        const cacheRoot = path.join(dir, 'cache');

        // The cache folder does not exist yet: nothing found, nothing made.
        const none = await prepareVideoProxy({ sourcePath: source, cacheRoot, fileName: 'plate.mov', reuseOnly: true });
        assert.equal(none.proxyPath, null);
        assert.deepEqual(fs.readdirSync(cacheRoot), []);

        const made = await prepareVideoProxy({ sourcePath: source, cacheRoot, fileName: 'plate.mov' });
        const found = await prepareVideoProxy({ sourcePath: source, cacheRoot, fileName: 'a-different-name.mov', reuseOnly: true });
        assert.equal(found.proxyPath, made.proxyPath);
        assert.equal(fs.readdirSync(cacheRoot).length, 1);

        // The project's own copy of the video (another path, same size) finds the proxy that was made for the file it was copied from.
        const copy = path.join(dir, 'project-copy.mov');
        fs.copyFileSync(source, copy);
        const viaOrigin = await prepareVideoProxy({ sourcePath: copy, cacheRoot, fileName: 'plate.mov', reuseOnly: true, alsoFrom: [source] });
        assert.equal(viaOrigin.proxyPath, made.proxyPath);
        const noOrigin = await prepareVideoProxy({ sourcePath: copy, cacheRoot, fileName: 'plate.mov', reuseOnly: true });
        assert.equal(noOrigin.proxyPath, null);
        fs.appendFileSync(copy, Buffer.alloc(16));
        const otherSize = await prepareVideoProxy({ sourcePath: copy, cacheRoot, fileName: 'plate.mov', reuseOnly: true, alsoFrom: [source] });
        assert.equal(otherSize.proxyPath, null, 'a file of another size is another video');
        fs.rmSync(copy);

        // A changed source (another size and date) is a different file: its proxy is not this one.
        fs.appendFileSync(source, Buffer.alloc(16));
        const changed = await prepareVideoProxy({ sourcePath: source, cacheRoot, fileName: 'plate.mov', reuseOnly: true });
        assert.equal(changed.proxyPath, null);
    } finally {
        fs.rmSync(dir, { recursive: true, force: true });
    }
});
