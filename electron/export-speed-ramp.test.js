// Real ffmpeg export of a synthetic clip with a speed ramp. A 4 s source ramped from 1x to 0.25x must play in
// L * ln(s1/s0) / (s1 - s0) = 7.39 s, and the sound of a ramped clip is left out.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync, spawnSync } = require('child_process');
const ffmpegStatic = require('ffmpeg-static');

const hasFfmpeg = Boolean(ffmpegStatic) && fs.existsSync(ffmpegStatic);
const { renderTimeline } = require('./ffmpeg-handler');
const { speedRampDuration } = require('./speed-ramp');

const run = (args) => execFileSync(ffmpegStatic, ['-hide_banner', '-loglevel', 'error', '-y', ...args]);
const probe = (file) => {
    try { execFileSync(ffmpegStatic, ['-hide_banner', '-i', file], { stdio: 'pipe' }); return ''; } catch (error) { return String(error.stderr || ''); }
};
/** Loudest sample of the file's sound in dB (-Infinity for silence). */
const peakDb = (file) => {
    const result = spawnSync(ffmpegStatic, ['-hide_banner', '-i', file, '-af', 'volumedetect', '-vn', '-f', 'null', '-'], { encoding: 'utf8' });
    const match = String(result.stderr).match(/max_volume:\s*(-?[\d.]+|-inf) dB/);
    return match ? (match[1] === '-inf' ? -Infinity : Number(match[1])) : NaN;
};
const durationOf = (info) => {
    const match = info.match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/);
    return match ? Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3]) : NaN;
};

const fixtures = [];
test.after(() => { for (const dir of fixtures) fs.rmSync(dir, { recursive: true, force: true }); });

const makeProject = (ramp, clipSeconds) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'avpe-ramp-'));
    fixtures.push(dir);
    fs.mkdirSync(path.join(dir, 'media'));
    run(['-f', 'lavfi', '-i', 'testsrc=s=320x180:r=25:d=4', '-f', 'lavfi', '-i', 'sine=frequency=440:sample_rate=48000:d=4',
        '-shortest', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', path.join(dir, 'media', 'clip.mp4')]);
    return {
        dir,
        project: {
            mediaItems: [{ id: 'v1', name: 'Clip', type: 'video', url: '', path: 'media/clip.mp4' }],
            timelineTracks: [{ id: 'tv', type: 'video', name: 'V1' }],
            timelineClips: [{ id: 'c1', mediaId: 'v1', trackId: 'tv', start: 0, end: clipSeconds, duration: 4, speed: 1, sourceIn: 0, sourceOut: 4, effect: null, speedRamp: ramp }],
        },
    };
};
const settings = { width: 320, height: 180, fps: 25, bitrateKbps: 1500, gpuAcceleration: 'off', videoCodec: 'h264', container: 'mp4', bitDepth: 8, colorProfile: 'rec709' };
const delivery = { outputKind: 'video', scaleMode: 'fit', bitrateMode: 'cbr', audio: { enabled: true, codec: 'aac', sampleRate: 48000, channels: 2, bitrateKbps: 128 } };

for (const [ease, from, to] of [['linear', 1, 0.25], ['linear', 0.5, 2], ['ease-in', 1, 0.25], ['ease-out', 1, 0.25]]) {
    test(`export: ${ease} ramp ${from}x to ${to}x plays the source in the ramp's time`, { skip: !hasFfmpeg, timeout: 120000 }, async () => {
        const ramp = { from, to, ease };
        const expected = speedRampDuration(ramp, 4);
        const { dir, project } = makeProject(ramp, expected);
        const out = await renderTimeline(dir, project, { ...settings, filename: `ramp-${ease}-${from}-${to}.mp4`, delivery });
        const info = probe(out);
        const duration = durationOf(info);
        assert.ok(Math.abs(duration - expected) < 0.15, `duration ${duration} vs expected ${expected}`);
        assert.ok(peakDb(out) < -60, `the sound of a ramped clip is muted (peak ${peakDb(out)} dB)`);
        if (ease === 'linear' && from === 1) assert.ok(Math.abs(expected - 4 * Math.log(0.25) / (0.25 - 1)) < 1e-3);
    });
}

test('export: the same clip without a ramp keeps its sound and plays at one speed', { skip: !hasFfmpeg, timeout: 120000 }, async () => {
    const { dir, project } = makeProject(undefined, 4);
    const out = await renderTimeline(dir, project, { ...settings, filename: 'plain.mp4', delivery });
    const info = probe(out);
    assert.match(info, /Audio: aac/);
    assert.ok(peakDb(out) > -20, `an unramped clip keeps its sound (peak ${peakDb(out)} dB)`);
    assert.ok(Math.abs(durationOf(info) - 4) < 0.15);
});
