const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const ffmpegStatic = require('ffmpeg-static');
const { outputMatrix, videoConversion, imageConversion } = require('./color-matrix');
const { renderTimeline } = require('./ffmpeg-handler');

const hasFfmpeg = Boolean(ffmpegStatic) && fs.existsSync(ffmpegStatic);

test('the output formula comes from the tag, else from the size; wide gamut is left alone', () => {
    assert.equal(outputMatrix(null, 640, 360), 'bt601');
    assert.equal(outputMatrix(null, 1920, 1080), 'bt709');
    assert.equal(outputMatrix({ colorspace: 'bt709' }, 640, 360), 'bt709');
    assert.equal(outputMatrix({ colorspace: 'smpte170m' }, 1920, 1080), 'bt601');
    assert.equal(outputMatrix({ colorspace: 'bt2020nc' }, 1920, 1080), null);
});

test('only a clip that would be read differently is converted', () => {
    assert.equal(videoConversion({ width: 1280, height: 720 }, 'bt709'), '');
    assert.equal(videoConversion({ width: 640, height: 360, colorspace: 'bt709' }, 'bt709'), '');
    assert.match(videoConversion({ width: 640, height: 360 }, 'bt709'), /in_color_matrix=bt601.*out_color_matrix=bt709/);
    assert.match(videoConversion({ width: 1920, height: 1080, colorspace: 'bt709' }, 'bt601'), /in_color_matrix=bt709.*out_color_matrix=bt601/);
    assert.match(videoConversion({ width: 640, height: 360, bitDepth: 10 }, 'bt709'), /yuva444p10le/);
    assert.equal(videoConversion({ width: 640, height: 360, colorspace: 'bt2020nc' }, 'bt709'), '');
    assert.equal(videoConversion(null, 'bt709'), '');
    assert.equal(imageConversion('bt601'), '');
    assert.match(imageConversion('bt709'), /out_color_matrix=bt709/);
});

const run = (args) => execFileSync(ffmpegStatic, ['-hide_banner', '-loglevel', 'error', '-y', ...args]);
/** The pixel in the middle of a frame, read as an HD player reads it. */
const hdPixel = (file, at, x = 'iw/2', y = 'ih/2') => [...execFileSync(ffmpegStatic, ['-hide_banner', '-loglevel', 'error', '-ss', String(at), '-i', file, '-frames:v', '1',
    '-vf', `scale=in_color_matrix=bt709:in_range=tv,format=rgb24,crop=2:2:${x}:${y}`, '-f', 'rawvideo', '-'])].slice(0, 3);
const near = (actual, expected, label) => assert.ok(actual.every((value, i) => Math.abs(value - expected[i]) <= 4), `${label}: ${actual} is not ${expected}`);

test('a standard-definition clip and a picture keep their colours in an HD export, through a crossfade and under a logo (APP-724)', { skip: !hasFfmpeg, timeout: 180000 }, async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'avpe-colour-'));
    try {
        fs.mkdirSync(path.join(dir, 'media'));
        const media = (name) => path.join(dir, 'media', name);
        run(['-f', 'lavfi', '-i', 'color=c=0xff0000:s=640x360:r=25:d=2,format=rgb24', '-vf', 'scale=out_color_matrix=bt601:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-qp', '0', media('red.mp4')]);
        run(['-f', 'lavfi', '-i', 'color=c=0x00c800:s=640x360:d=1,format=rgb24', '-frames:v', '1', media('green.png')]);
        run(['-f', 'lavfi', '-i', 'color=c=0x0000ff:s=64x64:d=1,format=rgb24', '-frames:v', '1', media('logo.png')]);
        const project = {
            mediaItems: [
                { id: 'v', name: 'Red', type: 'video', url: '', path: 'media/red.mp4' },
                { id: 'i', name: 'Green', type: 'image', url: '', path: 'media/green.png' },
            ],
            timelineTracks: [{ id: 'tv', type: 'video', name: 'V1' }],
            timelineClips: [
                { id: 'c1', mediaId: 'v', trackId: 'tv', start: 0, end: 2, duration: 2, speed: 1, sourceIn: 0, sourceOut: 2, effect: null },
                { id: 'c2', mediaId: 'i', trackId: 'tv', start: 2, end: 4, duration: 2, speed: 1, sourceIn: 0, sourceOut: 2, effect: null, transitionIn: { type: 'crossfade', duration: 0.5 } },
            ],
        };
        const out = await renderTimeline(dir, project, {
            width: 1280, height: 720, fps: 25, bitrateKbps: 12000, gpuAcceleration: 'off', videoCodec: 'h264', container: 'mp4', bitDepth: 8, colorProfile: 'rec709', filename: 'out.mp4',
            delivery: { outputKind: 'video', audio: { enabled: false }, overlays: { image: { enabled: true, path: media('logo.png'), position: 'top-right', scalePercent: 10 } } },
        }, () => {});
        near(hdPixel(out, 0.5), [255, 0, 0], 'standard-definition video');
        near(hdPixel(out, 3.5), [0, 200, 0], 'still picture');
        near(hdPixel(out, 0.5, 'iw*0.9', 'ih*0.08'), [0, 0, 255], 'logo');
    } finally {
        fs.rmSync(dir, { recursive: true, force: true });
    }
});
