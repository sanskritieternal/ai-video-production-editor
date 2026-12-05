// The HQ FFmpeg export must draw what the preview draws for chroma key, a custom clip LUT and opacity keyframes (audit E-001).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync, spawnSync } = require('child_process');
const ffmpegStatic = require('ffmpeg-static');
const { renderTimeline } = require('./ffmpeg-handler');

const hasFfmpeg = Boolean(ffmpegStatic) && fs.existsSync(ffmpegStatic);
const run = (args) => execFileSync(ffmpegStatic, ['-hide_banner', '-loglevel', 'error', '-y', ...args]);
const W = 320; const H = 180;

const solid = (dir, name, colour, seconds = 2) => run(['-f', 'lavfi', '-i', `color=c=${colour}:s=${W}x${H}:r=25:d=${seconds}`, '-pix_fmt', 'yuv420p', '-c:v', 'libx264', path.join(dir, 'media', `${name}.mp4`)]);
const project = (clips) => ({
  mediaItems: [{ id: 'blue', name: 'blue', type: 'video', url: '', path: 'media/blue.mp4' }, { id: 'green', name: 'green', type: 'video', url: '', path: 'media/green.mp4' }, { id: 'red', name: 'red', type: 'video', url: '', path: 'media/red.mp4' }],
  timelineTracks: [{ id: 'v1', type: 'video', name: 'V1' }, { id: 'v2', type: 'video', name: 'V2' }],
  timelineClips: clips,
});
const clip = (id, mediaId, trackId, extra = {}) => ({ id, mediaId, trackId, start: 0, end: 2, duration: 2, speed: 1, sourceIn: 0, sourceOut: 2, effect: null, ...extra });
const settings = (name) => ({ width: W, height: H, fps: 25, bitrateKbps: 2000, gpuAcceleration: 'off', videoCodec: 'h264', container: 'mp4', bitDepth: 8, colorProfile: 'rec709', filename: name, delivery: { outputKind: 'video', audio: { enabled: false }, scaleMode: 'fit' } });
const centre = (file, t) => {
  const raw = spawnSync(ffmpegStatic, ['-v', 'error', '-ss', String(t), '-i', file, '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: 20 * 1024 * 1024 }).stdout;
  const at = ((H / 2) * W + W / 2) * 3;
  return [raw[at], raw[at + 1], raw[at + 2]];
};
const fixture = () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'avpe-parity-'));
  fs.mkdirSync(path.join(dir, 'media'));
  solid(dir, 'blue', 'blue'); solid(dir, 'green', '0x00ff00'); solid(dir, 'red', 'red');
  return dir;
};
const near = (a, b, tol = 40) => a.every((v, i) => Math.abs(v - b[i]) <= tol);

test('chroma key: a keyed-out colour shows the track below', { skip: !hasFfmpeg, timeout: 120000 }, async () => {
  const dir = fixture();
  try {
    const keyed = await renderTimeline(dir, project([clip('b', 'blue', 'v1'), clip('g', 'green', 'v2', { chromaKey: { color: '#00ff00', tolerance: 0.3 } })]), settings('keyed.mp4'));
    assert.ok(near(centre(keyed, 0.5), [0, 0, 255]), `keyed clip lets blue through: ${centre(keyed, 0.5)}`);
    const unkeyed = await renderTimeline(dir, project([clip('b', 'blue', 'v1'), clip('g', 'green', 'v2')]), settings('unkeyed.mp4'));
    assert.ok(near(centre(unkeyed, 0.5), [0, 255, 0]), 'without the key the green clip covers the blue');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('opacity keyframes fade the top clip over time (0 at the start, 1 at the end)', { skip: !hasFfmpeg, timeout: 120000 }, async () => {
  const dir = fixture();
  try {
    const keyframes = [{ id: 'k1', property: 'opacity', time: 0, value: 0, easing: 'linear' }, { id: 'k2', property: 'opacity', time: 2, value: 1, easing: 'linear' }];
    const out = await renderTimeline(dir, project([clip('b', 'blue', 'v1'), clip('r', 'red', 'v2', { keyframes })]), settings('fade.mp4'));
    const early = centre(out, 0.1); const late = centre(out, 1.9);
    assert.ok(early[2] > 180 && early[0] < 70, `at the start the blue below shows: ${early}`);
    assert.ok(late[0] > 180 && late[2] < 70, `at the end the red top clip is almost solid: ${late}`);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('an opacity of 0 on a clip is transparent (it used to read as 1)', { skip: !hasFfmpeg, timeout: 120000 }, async () => {
  const dir = fixture();
  try {
    const out = await renderTimeline(dir, project([clip('b', 'blue', 'v1'), clip('r', 'red', 'v2', { transform: { scale: 1, opacity: 0, position: { x: 50, y: 50 } } })]), settings('zero.mp4'));
    assert.ok(near(centre(out, 0.5), [0, 0, 255]), `blue shows through a zero-opacity clip: ${centre(out, 0.5)}`);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('a custom clip LUT is applied: an inverting 3D LUT turns red into cyan; at intensity 0 it changes nothing', { skip: !hasFfmpeg, timeout: 120000 }, async () => {
  const dir = fixture();
  try {
    const size = 2; const data = new Float32Array(size * size * size * 3);
    let i = 0;
    for (let b = 0; b < size; b += 1) for (let g = 0; g < size; g += 1) for (let r = 0; r < size; r += 1) { data[i++] = 1 - r; data[i++] = 1 - g; data[i++] = 1 - b; }
    const lut = { title: 'invert', size, domainMin: [0, 0, 0], domainMax: [1, 1, 1], data, is3d: true };
    const withLut = (intensity) => project([clip('r', 'red', 'v1', { filters: { lut: 'custom', customLut: lut, lutIntensity: intensity } })]);
    const full = await renderTimeline(dir, withLut(100), settings('lut100.mp4'));
    assert.ok(near(centre(full, 0.5), [0, 255, 255], 70), `red inverted: ${centre(full, 0.5)}`);
    const none = await renderTimeline(dir, project([clip('r', 'red', 'v1')]), settings('plain.mp4'));
    assert.ok(near(centre(none, 0.5), [255, 0, 0], 60), 'plain red');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('a custom LUT with no usable 3D table is reported by the preflight instead of being silently skipped', { skip: !hasFfmpeg }, () => {
  const { buildRenderPlan } = require('./ffmpeg-handler');
  const dir = fixture();
  try {
    const bad = project([clip('r', 'red', 'v1', { filters: { lut: 'custom', customLut: { size: 2, is3d: false, data: [] }, lutIntensity: 100 } })]);
    assert.throws(() => buildRenderPlan({ folderPath: dir, project: bad }), /not a usable 3D LUT/);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('blend modes: screen lightens, multiply darkens, normal covers (audit E-001)', { skip: !hasFfmpeg, timeout: 180000 }, async () => {
  const dir = fixture();
  try {
    const screen = await renderTimeline(dir, project([clip('b', 'blue', 'v1'), clip('g', 'green', 'v2', { blendMode: 'screen' })]), settings('screen.mp4'));
    // blue (0,0,255) screened with green (0,255,0) is cyan (0,255,255)
    assert.ok(near(centre(screen, 0.5), [0, 255, 255], 50), `screen gives cyan: ${centre(screen, 0.5)}`);
    const multiply = await renderTimeline(dir, project([clip('b', 'blue', 'v1'), clip('g', 'green', 'v2', { blendMode: 'multiply' })]), settings('multiply.mp4'));
    // blue x green is black
    assert.ok(near(centre(multiply, 0.5), [0, 0, 0], 50), `multiply gives black: ${centre(multiply, 0.5)}`);
    const normal = await renderTimeline(dir, project([clip('b', 'blue', 'v1'), clip('g', 'green', 'v2')]), settings('normal.mp4'));
    assert.ok(near(centre(normal, 0.5), [0, 255, 0], 50), `normal shows the top clip: ${centre(normal, 0.5)}`);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('bloom and halation: a glow spreads light onto the dark pixels beside a bright patch (audit E-002)', { skip: !hasFfmpeg, timeout: 180000 }, async () => {
  const { buildGlowFilters } = require('./ffmpeg-handler');
  assert.equal(buildGlowFilters('bloom', 0, 1280), null);
  assert.match(buildGlowFilters('halation', 50, 1280).chain, /gblur=sigma=.*saturation=1\.4/);
  const dir = fixture();
  try {
    run(['-f', 'lavfi', '-i', `color=c=black:s=${W}x${H}:r=25:d=2,drawbox=x=110:y=60:w=100:h=60:color=white:t=fill`, '-pix_fmt', 'yuv420p', '-c:v', 'libx264', path.join(dir, 'media', 'patch.mp4')]);
    const patchProject = (filters) => ({ ...project([clip('p', 'patch', 'v1', filters ? { filters } : {})]), mediaItems: [{ id: 'patch', name: 'patch', type: 'video', url: '', path: 'media/patch.mp4' }] });
    const beside = (file) => {
      const raw = spawnSync(ffmpegStatic, ['-v', 'error', '-ss', '0.5', '-i', file, '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: 20 * 1024 * 1024 }).stdout;
      const at = (90 * W + 100) * 3; // just left of the patch
      return raw[at];
    };
    const plain = await renderTimeline(dir, patchProject(null), settings('plain.mp4'));
    const glowing = await renderTimeline(dir, patchProject({ bloom: 100 }), settings('glow.mp4'));
    assert.ok(beside(glowing) > beside(plain) + 5, `the glow lights the pixels beside the patch: ${beside(plain)} -> ${beside(glowing)}`);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('loudness target: an export with -23 LUFS measures near -23 LUFS (audit E-006)', { skip: !hasFfmpeg, timeout: 180000 }, async () => {
  const dir = fixture();
  try {
    run(['-f', 'lavfi', '-i', `color=c=gray:s=${W}x${H}:r=25:d=6`, '-f', 'lavfi', '-i', 'sine=frequency=440:duration=6,volume=6', '-shortest', '-pix_fmt', 'yuv420p', '-c:v', 'libx264', '-c:a', 'aac', path.join(dir, 'media', 'tone.mp4')]);
    const proj = { ...project([clip('t', 'tone', 'v1', { end: 6, duration: 6, sourceOut: 6 })]), mediaItems: [{ id: 'tone', name: 'tone', type: 'video', url: '', path: 'media/tone.mp4' }] };
    const lufs = (file) => {
      const out = spawnSync(ffmpegStatic, ['-hide_banner', '-nostats', '-i', file, '-af', 'ebur128=framelog=quiet', '-f', 'null', '-'], { encoding: 'utf8' }).stderr;
      const m = /I:\s+(-?[\d.]+) LUFS/.exec(out.slice(out.lastIndexOf('Summary')));
      return m ? Number(m[1]) : null;
    };
    const withAudio = (name, loudnessLufs) => ({ ...settings(name), delivery: { outputKind: 'video', audio: { enabled: true, limiter: false, loudnessLufs }, scaleMode: 'fit' } });
    const loud = await renderTimeline(dir, proj, withAudio('loud.mp4', null));
    const target = await renderTimeline(dir, proj, withAudio('target.mp4', -23));
    assert.ok(lufs(loud) > -15, `the untouched mix is loud: ${lufs(loud)}`);
    assert.ok(Math.abs(lufs(target) - -23) < 2.5, `the target mix is near -23 LUFS: ${lufs(target)}`);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('a 29.97 export is written at 30000/1001 frames per second (audit E-014)', { skip: !hasFfmpeg, timeout: 180000 }, async () => {
  const dir = fixture();
  try {
    const out = await renderTimeline(dir, project([clip('b', 'blue', 'v1')]), { ...settings('ntsc.mp4'), fps: 29.97 });
    const info = spawnSync(ffmpegStatic, ['-hide_banner', '-i', out, '-map', '0:v:0', '-c', 'copy', '-f', 'null', '-'], { encoding: 'utf8' }).stderr;
    const time = /time=(\d+):(\d+):([\d.]+)/.exec(info.slice(info.lastIndexOf('time=')));
    const seconds = time ? Number(time[1]) * 3600 + Number(time[2]) * 60 + Number(time[3]) : NaN;
    assert.ok(Math.abs(seconds - 2) < 0.15, `the 2 s clip is about 2 s long: ${seconds}`);
    const probe = spawnSync(ffmpegStatic, ['-hide_banner', '-i', out], { encoding: 'utf8' }).stderr;
    assert.match(probe, /29\.97 fps/);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
