const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const hw = require('./hardware-encoders.js');
const handler = require('./ffmpeg-handler');

const compiled = new Set(['h264_nvenc', 'hevc_nvenc', 'h264_amf', 'hevc_amf', 'h264_qsv', 'hevc_qsv', 'libx264', 'libx265']);
const worksOnly = (...names) => async (name) => names.includes(name);

test('automatic takes the first hardware encoder that works, NVIDIA then AMD then Intel', async () => {
    assert.equal((await hw.chooseHardwareEncoder({ codec: 'h264', preference: 'auto', compiled, works: worksOnly('h264_qsv', 'h264_amf') })).name, 'h264_amf');
    assert.equal((await hw.chooseHardwareEncoder({ codec: 'h264', preference: 'auto', compiled, works: worksOnly('h264_qsv') })).name, 'h264_qsv');
    assert.equal((await hw.chooseHardwareEncoder({ codec: 'hevc', preference: 'auto', compiled, works: worksOnly('hevc_nvenc', 'hevc_qsv') })).name, 'hevc_nvenc');
    const none = await hw.chooseHardwareEncoder({ codec: 'h264', preference: 'auto', compiled, works: worksOnly() });
    assert.equal(none.name, null);
});

test('an encoder ffmpeg lists but the PC cannot run is not chosen, and the reason is given when you asked for it', async () => {
    const asked = await hw.chooseHardwareEncoder({ codec: 'h264', preference: 'amf', compiled, works: worksOnly('h264_qsv') });
    assert.equal(asked.name, null);
    assert.match(asked.reason, /AMD H\.264 is not available on this PC/);
    const notBuilt = await hw.chooseHardwareEncoder({ codec: 'hevc', preference: 'qsv', compiled: new Set(['libx265']), works: worksOnly('hevc_qsv') });
    assert.equal(notBuilt.name, null);
    const picked = await hw.chooseHardwareEncoder({ codec: 'hevc', preference: 'qsv', compiled, works: worksOnly('hevc_qsv') });
    assert.deepEqual([picked.name, picked.family, picked.label], ['hevc_qsv', 'qsv', 'Intel Quick Sync HEVC']);
    const excluded = await hw.chooseHardwareEncoder({ codec: 'hevc', preference: 'auto', compiled, works: worksOnly('hevc_amf'), exclude: ['amf'] });
    assert.equal(excluded.name, null);
});

test('one try per encoder: the answer is kept', async () => {
    hw.clearProbeCache();
    let calls = 0;
    const run = async () => { calls += 1; return true; };
    assert.equal(await hw.probeEncoder('ff', 'h264_qsv', run), true);
    assert.equal(await hw.probeEncoder('ff', 'h264_qsv', run), true);
    assert.equal(calls, 1);
    assert.equal(await hw.probeEncoder('ff', 'h264_amf', async () => { throw new Error('boom'); }), false);
    hw.clearProbeCache();
});

const ffmpegPath = handler.ffmpegBinaryPath;

test('real ffmpeg: the probe says yes for the CPU encoder and no for an encoder that does not exist', async () => {
    hw.clearProbeCache();
    assert.equal(await hw.probeEncoder(ffmpegPath, 'libx264'), true);
    assert.equal(await hw.probeEncoder(ffmpegPath, 'h264_does_not_exist'), false);
    hw.clearProbeCache();
});

test('real ffmpeg: Automatic and the explicit choices give an encoder that really encodes, or the CPU with a reason', async () => {
    hw.clearProbeCache();
    const outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'hwenc-'));
    try {
        for (const [codec, pref] of [['h264', 'auto'], ['h264', 'qsv'], ['h264', 'amf'], ['hevc', 'auto'], ['hevc', 'qsv']]) {
            const config = await handler.getEncoderPreference(pref, codec, 8);
            if (config.codec.startsWith('lib')) {
                if (pref === 'qsv' || pref === 'amf') assert.ok(config.fallbackReason, pref + ' asked for but unusable has a reason');
                continue;
            }
            assert.match(config.codec, /^(h264|hevc)_(nvenc|amf|qsv)$/);
            const options = handler.buildVideoEncodingOptions(config, { codec, bitDepth: 8, container: 'mp4' }, 4000, false).filter((o) => o !== '-y' && o !== '-an' && !String(o).startsWith('-movflags'));
            const file = path.join(outDir, codec + '-' + pref + '.mp4');
            const run = spawnSync(ffmpegPath, ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc2=s=1280x720:r=30:d=1', ...options.flatMap((o) => String(o).split(' ')), file], { encoding: 'utf8' });
            assert.equal(run.status, 0, config.codec + ': ' + run.stderr);
            assert.ok(fs.statSync(file).size > 1000, config.codec + ' wrote a file');
        }
    } finally {
        fs.rmSync(outDir, { recursive: true, force: true });
        hw.clearProbeCache();
    }
});

test('the CPU choice and Apple VideoToolbox are untouched: off gives x264/x265, 10-bit H.264 stays on the CPU', async () => {
    assert.equal((await handler.getEncoderPreference('off', 'h264', 8)).codec, 'libx264');
    assert.equal((await handler.getEncoderPreference('off', 'hevc', 8)).codec, 'libx265');
    assert.equal((await handler.getEncoderPreference('qsv', 'h264', 10)).codec, 'libx264');
    assert.equal((await handler.getEncoderPreference('qsv', 'hevc', 12)).codec, 'libx265');
});
