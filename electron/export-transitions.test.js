// Real ffmpeg export of two synthetic clips (blue, then red) through each directional transition. Checks the
// length of the film and, in the middle of the slide, which colour sits where.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const ffmpegStatic = require('ffmpeg-static');

const hasFfmpeg = Boolean(ffmpegStatic) && fs.existsSync(ffmpegStatic);
const { renderTimeline } = require('./ffmpeg-handler');

const W = 320;
const H = 180;
const run = (args) => execFileSync(ffmpegStatic, ['-hide_banner', '-loglevel', 'error', '-y', ...args]);
const durationOf = (file) => {
    let info = '';
    try { execFileSync(ffmpegStatic, ['-hide_banner', '-i', file], { stdio: 'pipe' }); } catch (error) { info = String(error.stderr || ''); }
    const match = info.match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/);
    return match ? Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3]) : NaN;
};
/** The colour of one pixel of the frame at `seconds`. */
const pixelAt = (file, seconds, x, y) => {
    const raw = execFileSync(ffmpegStatic, ['-hide_banner', '-loglevel', 'error', '-ss', String(seconds), '-i', file, '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: 1 << 24 });
    const at = (y * W + x) * 3;
    return { r: raw[at], g: raw[at + 1], b: raw[at + 2] };
};
const isRed = (p) => p.r > 150 && p.b < 90;
const isBlue = (p) => p.b > 150 && p.r < 90;

const fixtures = [];
test.after(() => { for (const dir of fixtures) fs.rmSync(dir, { recursive: true, force: true }); });

const makeProject = (transitionType, duration) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'avpe-trans-'));
    fixtures.push(dir);
    fs.mkdirSync(path.join(dir, 'media'));
    for (const color of ['blue', 'red']) {
        run(['-f', 'lavfi', '-i', `color=c=${color}:s=${W}x${H}:r=25:d=2`, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', path.join(dir, 'media', `${color}.mp4`)]);
    }
    return {
        dir,
        project: {
            mediaItems: [
                { id: 'mb', name: 'Blue', type: 'video', url: '', path: 'media/blue.mp4' },
                { id: 'mr', name: 'Red', type: 'video', url: '', path: 'media/red.mp4' },
            ],
            timelineTracks: [{ id: 'tv', type: 'video', name: 'V1' }],
            timelineClips: [
                { id: 'a', mediaId: 'mb', trackId: 'tv', start: 0, end: 2, duration: 2, speed: 1, sourceIn: 0, sourceOut: 2, effect: null, transitionOut: { type: transitionType, duration } },
                { id: 'b', mediaId: 'mr', trackId: 'tv', start: 2, end: 4, duration: 2, speed: 1, sourceIn: 0, sourceOut: 2, effect: null },
            ],
        },
    };
};
const settings = { width: W, height: H, fps: 25, bitrateKbps: 1500, gpuAcceleration: 'off', videoCodec: 'h264', container: 'mp4', bitDepth: 8, colorProfile: 'rec709' };

// At the middle of the slide (second 2.0) the two pictures each cover half the frame. Probe points sit well inside each half.
const CASES = [
    { type: 'Whip Pan Left', blue: [280, 90], red: [40, 90] },
    { type: 'Whip Pan Right', blue: [40, 90], red: [280, 90] },
    { type: 'Push Up', blue: [160, 30], red: [160, 150] },
    { type: 'Push Down', blue: [160, 150], red: [160, 30] },
    { type: 'Swipe Left', blue: [40, 90], red: [280, 90] },
    { type: 'Whip Pan', blue: [40, 90], red: [280, 90] },
];

for (const item of CASES) {
    test(`export: ${item.type} slides the pictures across and keeps the film length`, { skip: !hasFfmpeg, timeout: 120000 }, async () => {
        const { dir, project } = makeProject(item.type, 1);
        const out = await renderTimeline(dir, project, { ...settings, filename: `${item.type.replace(/ /g, '-')}.mp4` });
        assert.ok(Math.abs(durationOf(out) - 4) < 0.15, `duration ${durationOf(out)}`);
        assert.ok(isBlue(pixelAt(out, 1, 160, 90)), 'before the transition the frame is blue');
        assert.ok(isRed(pixelAt(out, 3, 160, 90)), 'after the transition the frame is red');
        assert.ok(isBlue(pixelAt(out, 2, ...item.blue)), 'blue still covers its half in the middle of the slide');
        assert.ok(isRed(pixelAt(out, 2, ...item.red)), 'red covers the other half in the middle of the slide');
    });
}
