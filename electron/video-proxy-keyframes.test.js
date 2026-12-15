const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync, spawnSync } = require('node:child_process');

const { prepareVideoProxy, buildProxyH264Args, PROXY_KEYFRAME_INTERVAL, ffmpegBinaryPath } = require('./ffmpeg-handler');

const hasFfmpeg = Boolean(ffmpegBinaryPath) && fs.existsSync(ffmpegBinaryPath);

test('the proxy encode asks for a key frame every 12 frames, regularly (APP-903)', () => {
    const args = buildProxyH264Args({ sourcePath: 'in.mov', proxyPath: 'out.mp4' });
    const after = (flag) => args[args.indexOf(flag) + 1];
    assert.equal(PROXY_KEYFRAME_INTERVAL, 12);
    assert.equal(after('-g'), '12');
    assert.equal(after('-keyint_min'), '12');
    assert.equal(after('-sc_threshold'), '0');
    assert.equal(after('-c:v'), 'libx264');
    assert.equal(args[args.length - 1], 'out.mp4');
    assert.equal(after('-vf'), 'scale=min(1280\\,iw):-2');
});

/** Frame numbers (0-based) of the key frames of a 25 fps file, read with the bundled ffmpeg's showinfo (no ffprobe is bundled). */
const keyFrameNumbers = (file, fps = 25) => {
    const run = spawnSync(ffmpegBinaryPath, ['-hide_banner', '-i', file, '-vf', "select='eq(pict_type,I)',showinfo", '-an', '-f', 'null', '-'], { encoding: 'utf8' });
    const numbers = [];
    const cr = String.fromCharCode(13);
    const lf = String.fromCharCode(10);
    for (const line of String(run.stderr).split(lf).join(cr).split(cr)) {
        const match = /Parsed_showinfo.*pts_time: *([0-9.]+) .*iskey:1/.exec(line);
        if (match) numbers.push(Math.round(Number(match[1]) * fps));
    }
    return numbers;
};

test('a new proxy has a key frame at least every 12 frames; an earlier proxy is found and not remade (APP-903)', { skip: !hasFfmpeg }, async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'proxy-keyframes-'));
    try {
        const source = path.join(dir, 'clip.mp4');
        // 3 s at 25 fps with a long key-frame interval, like a camera file.
        execFileSync(ffmpegBinaryPath, ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc=s=640x360:d=3:r=25', '-c:v', 'libx264', '-g', '250', '-pix_fmt', 'yuv420p', source]);
        assert.deepEqual(keyFrameNumbers(source), [0], 'the source has one key frame');

        const cacheRoot = path.join(dir, 'cache');
        const made = await prepareVideoProxy({ sourcePath: source, cacheRoot, fileName: 'clip.mp4' });
        assert.match(path.basename(made.proxyPath), /^clip-k12-[0-9a-f]{12}\.mp4$/);
        const keys = keyFrameNumbers(made.proxyPath);
        assert.ok(keys.length >= 6, `expected a key frame about every 12 frames, got ${keys.join(',')}`);
        for (let index = 1; index < keys.length; index += 1) assert.ok(keys[index] - keys[index - 1] <= 12, `gap ${keys[index - 1]} to ${keys[index]}`);
        assert.equal(keys[0], 0);
        assert.ok(75 - keys[keys.length - 1] <= 12);

        // The lookup finds it from any file name, and Make proxies again makes nothing new.
        const found = await prepareVideoProxy({ sourcePath: source, cacheRoot, fileName: 'other.mp4', reuseOnly: true });
        assert.equal(found.proxyPath, made.proxyPath);
        const again = await prepareVideoProxy({ sourcePath: source, cacheRoot, fileName: 'other-name.mp4' });
        assert.equal(again.proxyPath, made.proxyPath);

        // A proxy made before this change (old name, long interval) still counts and is left as it is.
        fs.renameSync(made.proxyPath, path.join(cacheRoot, `old-${path.basename(made.proxyPath).split('-k12-')[1]}`));
        const old = await prepareVideoProxy({ sourcePath: source, cacheRoot, fileName: 'clip.mp4', reuseOnly: true });
        assert.match(path.basename(old.proxyPath), /^old-[0-9a-f]{12}\.mp4$/);
        const kept = await prepareVideoProxy({ sourcePath: source, cacheRoot, fileName: 'clip.mp4' });
        assert.equal(kept.proxyPath, old.proxyPath);
        assert.equal(fs.readdirSync(cacheRoot).length, 1, 'no second proxy was made');
    } finally {
        fs.rmSync(dir, { recursive: true, force: true });
    }
});

test('remake: an old proxy is replaced by a k12 proxy, the old file is listed and left for the editor to remove (APP-917)', { skip: !hasFfmpeg }, async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'proxy-remake-ff-'));
    try {
        const source = path.join(dir, 'clip.mp4');
        execFileSync(ffmpegBinaryPath, ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc=s=320x180:d=2:r=25', '-c:v', 'libx264', '-g', '250', '-pix_fmt', 'yuv420p', source]);
        const cacheRoot = path.join(dir, 'cache');
        const first = await prepareVideoProxy({ sourcePath: source, cacheRoot, fileName: 'clip.mp4' });
        const key = path.basename(first.proxyPath).split('-k12-')[1];
        const oldFile = path.join(cacheRoot, `old-${key}`);
        fs.renameSync(first.proxyPath, oldFile);

        // Nothing to remake when remake is not asked for; the old one is used.
        const plain = await prepareVideoProxy({ sourcePath: source, cacheRoot, fileName: 'clip.mp4' });
        assert.equal(plain.proxyPath, oldFile);

        const remade = await prepareVideoProxy({ sourcePath: source, cacheRoot, fileName: 'clip.mp4', remake: true });
        assert.match(path.basename(remade.proxyPath), /^clip-k12-[0-9a-f]{12}\.mp4$/);
        assert.deepEqual(remade.replaced, [oldFile]);
        assert.ok(fs.existsSync(oldFile), 'the old file is not deleted here');

        // A second remake finds the new proxy and makes nothing.
        const again = await prepareVideoProxy({ sourcePath: source, cacheRoot, fileName: 'clip.mp4', remake: true });
        assert.equal(again.proxyPath, remade.proxyPath);
        assert.equal(fs.readdirSync(cacheRoot).length, 2);
    } finally {
        fs.rmSync(dir, { recursive: true, force: true });
    }
});
