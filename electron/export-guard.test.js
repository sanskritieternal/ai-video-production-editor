const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const { estimateExportBytes, assertRoomForExport, verifyExport, parseFrameRate, parseDetectorOutput, findDeliveryFindings, inspectFinishedFile } = require('./export-guard');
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
    // verifyExport has nothing to say about this file ...
    assert.equal(progress.some((p) => p.stage === 'check' && p.warnings), false);
    // ... and the delivery check, run by the same export, names the one thing it finds: the blue picture never moves (plan 97 stage 1).
    const checks = progress.filter((p) => p.stage === 'check' && p.findings);
    assert.equal(checks.length, 1);
    assert.deepEqual(checks[0].findings.map((f) => f.code), ['frozen-frames']);
  } finally { remove(dir); }
});

// ---- Check delivery (plan 97, stage 1) ----

test('the frame rate is read from the video stream line of ffmpeg, not from another stream', () => {
  const text = '  Stream #0:0: Video: h264 (High), yuv420p, 320x240, 151 kb/s, 29.97 fps, 30 tbr\n  Stream #0:1: Audio: aac, 48000 Hz, 50 fps';
  assert.equal(parseFrameRate(text), 29.97);
  assert.equal(parseFrameRate('Stream #0:0: Audio: aac'), null);
});

test('detector text becomes intervals; an interval left open ends with the file', () => {
  const text = [
    'lavfi.freezedetect.freeze_start: 2', 'lavfi.freezedetect.freeze_duration: 2', 'lavfi.freezedetect.freeze_end: 4',
    'lavfi.freezedetect.freeze_start: 7.5',
    '[blackdetect @ 0x1] black_start:4 black_end:6 black_duration:2',
    'silence_start: 3', 'silence_end: 5.00002 | silence_duration: 2.00002',
    '  Integrated loudness:\n    I:         -22.0 LUFS\n', '  True peak:\n    Peak:      -1.5 dBFS',
  ].join('\n');
  const found = parseDetectorOutput(text, 9);
  assert.deepEqual(found.freezes, [{ start: 2, end: 4 }, { start: 7.5, end: 9 }]);
  assert.deepEqual(found.blacks, [{ start: 4, end: 6 }]);
  assert.deepEqual(found.silences, [{ start: 3, end: 5 }]);
  assert.equal(found.integratedLufs, -22);
  assert.equal(found.truePeakDb, -1.5);
});

test('findings: short stretches are left alone, a still picture inside black is reported once, the rest names time and evidence', () => {
  const detected = {
    freezes: [{ start: 2, end: 4 }, { start: 4, end: 6 }, { start: 8, end: 8.4 }],
    blacks: [{ start: 4, end: 6 }, { start: 9, end: 9.2 }],
    silences: [{ start: 3, end: 5 }, { start: 6, end: 6.5 }],
    integratedLufs: -30, truePeakDb: 0,
  };
  const findings = findDeliveryFindings({ detected, info: { hasAudio: true, fps: 25, durationSeconds: 10 }, expected: { fps: 30, loudnessLufs: -16 } });
  assert.deepEqual(findings.map((f) => f.code).sort(), ['audio-clipping', 'black-frames', 'frame-rate', 'frozen-frames', 'loudness', 'silence']);
  const frozen = findings.find((f) => f.code === 'frozen-frames');
  assert.equal(frozen.key, 'frozen-frames:2.00-4.00');
  assert.match(frozen.message, /0:02\.00 to 0:04\.00/);
  assert.match(frozen.evidence, /freezedetect/);
  assert.match(findings.find((f) => f.code === 'frame-rate').message, /25 fps.*30 fps/);
});

test('findings: an exact 29.97 file is not flagged for 29.97, a silent whole track is named, a file without sound gets no sound findings', () => {
  assert.deepEqual(findDeliveryFindings({ detected: { freezes: [], blacks: [], silences: [] }, info: { hasAudio: true, fps: 29.97 }, expected: { fps: 30000 / 1001 } }), []);
  const whole = findDeliveryFindings({ detected: { freezes: [], blacks: [], silences: [{ start: 0, end: 10 }] }, info: { hasAudio: true, durationSeconds: 10 } });
  assert.match(whole[0].message, /whole sound track is silent/);
  assert.deepEqual(findDeliveryFindings({ detected: { freezes: [], blacks: [], silences: [{ start: 0, end: 10 }], truePeakDb: 0 }, info: { hasAudio: false } }), []);
});

test('no loudness target means no loudness finding, a set target is compared', () => {
  const base = { detected: { freezes: [], blacks: [], silences: [], integratedLufs: -22, truePeakDb: -6 }, info: { hasAudio: true } };
  for (const none of [null, undefined, '']) assert.deepEqual(findDeliveryFindings({ ...base, expected: { loudnessLufs: none } }), [], String(none));
  assert.deepEqual(findDeliveryFindings({ ...base, expected: { loudnessLufs: -23 } }), []);
  assert.deepEqual(findDeliveryFindings({ ...base, expected: { loudnessLufs: -14 } }).map((f) => f.code), ['loudness']);
});

test('a real file with a known frozen, black and silent stretch is read back to the frame (plan 97 stage 1 gate)', async () => {
  const dir = folder();
  try {
    const file = path.join(dir, 'fixture.mp4');
    const src = 's=320x240:r=30';
    execFileSync(ffmpegBinaryPath, ['-v', 'error', '-y',
      '-f', 'lavfi', '-i', `testsrc2=${src}:d=2`,
      '-f', 'lavfi', '-i', `testsrc2=${src}:d=1,trim=end_frame=1,loop=loop=59:size=1:start=0,setpts=N/(30*TB)`,
      '-f', 'lavfi', '-i', `color=c=black:${src}:d=2,noise=alls=2:allf=t`,
      '-f', 'lavfi', '-i', `testsrc2=${src}:d=2,hue=h=90`,
      '-f', 'lavfi', '-i', 'sine=f=440:r=48000:d=3', '-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo:d=2', '-f', 'lavfi', '-i', 'sine=f=440:r=48000:d=3',
      '-filter_complex', '[0:v][1:v][2:v][3:v]concat=n=4:v=1:a=0[v];[4:a][5:a][6:a]concat=n=3:v=0:a=1[a]',
      '-map', '[v]', '-map', '[a]', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-t', '8', file]);
    const result = await inspectFinishedFile({ ffmpegPath: ffmpegBinaryPath, outputPath: file, expected: { fps: 25 } });
    assert.deepEqual(result.skipped, []);
    const byCode = Object.fromEntries(result.findings.map((f) => [f.code, f]));
    const near = (a, b) => Math.abs(a - b) <= 1 / 30 + 1e-6;
    assert.ok(near(byCode['frozen-frames'].start, 2) && near(byCode['frozen-frames'].end, 4), JSON.stringify(byCode['frozen-frames']));
    assert.ok(near(byCode['black-frames'].start, 4) && near(byCode['black-frames'].end, 6), JSON.stringify(byCode['black-frames']));
    assert.ok(near(byCode.silence.start, 3) && near(byCode.silence.end, 5), JSON.stringify(byCode.silence));
    assert.equal(result.findings.filter((f) => f.code === 'frozen-frames').length, 1, 'black is not reported a second time as frozen');
    assert.match(byCode['frame-rate'].message, /30 fps.*25 fps/);
    // The same file at its true rate has no frame-rate finding.
    const again = await inspectFinishedFile({ ffmpegPath: ffmpegBinaryPath, outputPath: file, expected: { fps: 30 } });
    assert.equal(again.findings.some((f) => f.code === 'frame-rate'), false);
  } finally { remove(dir); }
});

test('a real loud file is reported as clipping and, with a target, as the wrong loudness; a quiet file is neither (plan 97 follow-up)', async () => {
  const dir = folder();
  try {
    const make = (name, volume) => {
      const file = path.join(dir, name);
      execFileSync(ffmpegBinaryPath, ['-v', 'error', '-y',
        '-f', 'lavfi', '-i', 'testsrc2=s=160x120:r=25:d=4',
        '-f', 'lavfi', '-i', `sine=f=440:r=48000:d=4,volume=${volume}`,
        '-map', '0:v', '-map', '1:a', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-t', '4', file]);
      return file;
    };
    const loud = await inspectFinishedFile({ ffmpegPath: ffmpegBinaryPath, outputPath: make('loud.mp4', 8), expected: { fps: 25, loudnessLufs: -23 } });
    assert.ok(loud.findings.some((f) => f.code === 'audio-clipping'), JSON.stringify(loud.findings.map((f) => f.code)));
    assert.ok(loud.findings.some((f) => f.code === 'loudness'), 'a clipped tone is far above -23 LUFS');
    const quiet = await inspectFinishedFile({ ffmpegPath: ffmpegBinaryPath, outputPath: make('quiet.mp4', 0.05), expected: { fps: 25 } });
    assert.equal(quiet.findings.some((f) => f.code === 'audio-clipping'), false);
    assert.equal(quiet.findings.some((f) => f.code === 'loudness'), false, 'no target set, so no loudness finding');
  } finally { remove(dir); }
});

test('a check that is cancelled stops, and a pass that cannot run is named, not thrown', async () => {
  const quiet = { durationSeconds: 5, hasVideo: true, hasAudio: true, fps: 30 };
  const failing = await inspectFinishedFile({ ffmpegPath: 'x', outputPath: 'y', probe: async () => quiet, run: async () => ({ ok: false, text: '' }) });
  assert.equal(failing.skipped.length, 2);
  assert.deepEqual(failing.findings, []);
  const controller = new AbortController();
  const aborted = Object.assign(new Error('aborted'), { name: 'AbortError' });
  await assert.rejects(inspectFinishedFile({ ffmpegPath: 'x', outputPath: 'y', signal: controller.signal, probe: async () => quiet, run: async () => { throw aborted; } }), /aborted/);
});
