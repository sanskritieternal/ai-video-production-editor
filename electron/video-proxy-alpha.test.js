const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync, spawnSync } = require('node:child_process');

const { prepareVideoProxy, ffmpegBinaryPath } = require('./ffmpeg-handler');

const hasFfmpeg = Boolean(ffmpegBinaryPath) && fs.existsSync(ffmpegBinaryPath);

const make = (dir, name, filter, codecArgs) => {
    const out = path.join(dir, name);
    execFileSync(ffmpegBinaryPath, ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', filter, ...codecArgs, out]);
    return out;
};

const describe = (file) => spawnSync(ffmpegBinaryPath, ['-hide_banner', '-i', file], { encoding: 'utf8' }).stderr;

test('a source with transparency gets a WebM proxy that keeps it; an opaque source stays MP4', { skip: !hasFfmpeg }, async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'proxy-alpha-'));
    try {
        const alpha = make(dir, 'title.mov', 'color=c=red@0.0:s=64x64:d=0.4:r=10,format=yuva444p10le', ['-c:v', 'prores_ks', '-profile:v', '4444', '-pix_fmt', 'yuva444p10le']);
        const opaque = make(dir, 'plate.mov', 'color=c=blue:s=64x64:d=0.4:r=10', ['-c:v', 'prores_ks', '-profile:v', '2']);
        const cacheRoot = path.join(dir, 'cache');

        const alphaProxy = await prepareVideoProxy({ sourcePath: alpha, cacheRoot, fileName: 'title.mov' });
        assert.match(alphaProxy.proxyPath, /-alpha\.webm$/);
        assert.match(describe(alphaProxy.proxyPath), /alpha_mode\s*:\s*1/i);

        const opaqueProxy = await prepareVideoProxy({ sourcePath: opaque, cacheRoot, fileName: 'plate.mov' });
        assert.match(opaqueProxy.proxyPath, /\.mp4$/);
    } finally {
        fs.rmSync(dir, { recursive: true, force: true });
    }
});
