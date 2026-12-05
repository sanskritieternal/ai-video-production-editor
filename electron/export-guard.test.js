const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const { estimateExportBytes, assertRoomForExport, verifyExport } = require('./export-guard');
const { renderTimeline, ffmpegBinaryPath } = require('./ffmpeg-handler');

const MB = 1024 * 1024;
const folder = () => fs.mkdtempSync(path.join(os.tmpdir(), 'export-guard-'));
const remove = (dir) => fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });

test('the size estimate grows with length, and ProRes and picture sequences ask for far more than H.264', () => {
  const base = { outputKind: 'video', codec: 'h264', bitrateKbps: 8000, audioKbps: 320, width: 1920, height: 1080, fps: 30, seconds: 60 };
  const h264 = estimateExportBytes(base);
  assert.ok(h264 > 55 * MB && h264 < 70 * MB, String(h264));
  assert.ok(estimateExportBytes({ ...base, codec: 'prores', proresProfile: 'hq' }) > h264 * 10);
  assert.ok(estimateExportBytes({ ...base, outputKind: 'sequence', imageFormat: 'png' }) > h264 * 50);
  assert.ok(estimateExportBytes({ ...base, seconds: 120 }) > h264 * 1.9);
});

test('a full drive stops the export before it starts, an unknown drive does not (E-010)', () => {
  assert.throws(() => assertRoomForExport({ ok: true, freeBytes: 50 * MB }, 500 * MB, 'D:/out'), /Not enough free space.*700 MB.*50 MB.*D:\/out/);
  assert.doesNotThrow(() => assertRoomForExport({ ok: true, freeBytes: 900 * MB }, 500 * MB, 'D:/out'));
  assert.doesNotThrow(() => assertRoomForExport({ ok: false }, 500 * MB, 'D:/out'));
});

test('the finished file is read back: missing, empty and silent files are noticed (E-011)', async () => {
  const dir = folder();
  try {
    const file = path.join(dir, 'a.mp4');
    const check = (extra) => verifyExport({ ffmpegPath: ffmpegBinaryPath, outputPath: file, outputKind: 'video', expectedSeconds: 2, expectAudio: false, ...extra });
    await assert.rejects(check(), /no file was written/);
    fs.writeFileSync(file, '');
    await assert.rejects(check(), /empty file/);
    execFileSync(ffmpegBinaryPath, ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'color=c=red:s=64x64:d=2:r=25', '-pix_fmt', 'yuv420p', file]);
    assert.deepEqual(await check(), []);
    assert.match((await check({ expectAudio: true })).join(' '), /no sound/);
    assert.match((await check({ expectedSeconds: 10 })).join(' '), /2\.0 s long; 10\.0 s was expected/);
  } finally { remove(dir); }
});

test('the delivery render with audio on, as the agent review draft asks for it, keeps the sound (E-004)', async () => {
  const dir = folder();
  try {
    fs.mkdirSync(path.join(dir, 'media'));
    const source = path.join(dir, 'media', 'tone.mp4');
    execFileSync(ffmpegBinaryPath, ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'color=c=blue:s=128x72:d=2:r=24', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=2', '-pix_fmt', 'yuv420p', '-shortest', source]);
    const progress = [];
    const output = await renderTimeline(dir, {
      timelineTracks: [{ id: 'v1', type: 'video' }],
      timelineClips: [{ id: 'c1', trackId: 'v1', mediaId: 'm1', start: 0, end: 2 }],
      mediaItems: [{ id: 'm1', type: 'video', path: 'media/tone.mp4' }],
    }, { filename: 'draft.mp4', width: 128, height: 72, fps: 24, bitrateKbps: 800, gpuAcceleration: 'off', delivery: { outputKind: 'video', audio: { enabled: true } } }, (p) => progress.push(p));
    assert.deepEqual(await verifyExport({ ffmpegPath: ffmpegBinaryPath, outputPath: output, outputKind: 'video', expectedSeconds: 2, expectAudio: true }), []);
    assert.equal(progress.some((p) => p.stage === 'check'), false);
  } finally { remove(dir); }
});
