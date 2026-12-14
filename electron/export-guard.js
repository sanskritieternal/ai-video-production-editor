// Checks around an export: is there room for the file before the render starts (E-010), and is the finished file what was
// asked for (E-011).
const fs = require('fs/promises');
const { execFile } = require('child_process');
const { localOnlyInputs } = require('./ffmpeg-protocols');

const MB = 1024 * 1024;
// Rough bits per pixel per frame of the ProRes profiles; ProRes ignores the bitrate setting.
const PRORES_BITS = { proxy: 0.8, lt: 1.8, standard: 2.6, hq: 3.6, 4444: 5.4 };
// Rough bytes per pixel of one still picture.
const IMAGE_BYTES = { png: 2, jpg: 0.5, jpeg: 0.5, tiff: 3.5, exr: 7, dpx: 4.5 };

/** A generous estimate of what the render writes, in bytes. Better to ask for a little room too much than to fail at 90 %. */
const estimateExportBytes = ({ outputKind, codec, proresProfile, bitrateKbps, audioKbps, imageFormat, width, height, fps, seconds }) => {
  const duration = Math.max(0, Number(seconds) || 0);
  const pixels = Math.max(1, (Number(width) || 1920) * (Number(height) || 1080));
  const frames = Math.max(1, Math.ceil(duration * (Number(fps) || 30)));
  const audio = (Number(audioKbps) || 0) * 125 * duration;
  if (outputKind === 'audio') return Math.ceil(Math.max(audio, 1536 * 125 * duration));
  const picture = pixels * (IMAGE_BYTES[String(imageFormat).toLowerCase()] ?? 4);
  if (outputKind === 'still') return Math.ceil(picture);
  if (outputKind === 'sequence') return Math.ceil(picture * frames);
  const video = codec === 'prores'
    ? (pixels * frames * (PRORES_BITS[proresProfile] ?? PRORES_BITS.hq)) / 8
    : (Number(bitrateKbps) || 12000) * 125 * duration;
  return Math.ceil(video + audio);
};

const readable = (bytes) => (bytes >= 1024 * MB ? `${(bytes / (1024 * MB)).toFixed(1)} GB` : `${Math.ceil(bytes / MB)} MB`);

/** Throws when the drive cannot take the estimate plus a margin. A drive that cannot be asked does not block the export. */
const assertRoomForExport = (space, estimate, directory) => {
  if (!space?.ok || !Number.isFinite(space.freeBytes)) return;
  const needed = Math.ceil(estimate * 1.2 + 100 * MB);
  if (space.freeBytes < needed) {
    throw new Error(`Not enough free space for this export: about ${readable(needed)} is needed and ${readable(space.freeBytes)} is free on the drive of ${directory}. Free some space or choose another folder.`);
  }
};

/** The frame rate of the first video stream in the text `ffmpeg -i` prints ("29.97 fps"); null when it is not there. */
const parseFrameRate = (text) => {
  const line = /Stream #\d+:\d+[^\n]*: Video:[^\n]*/.exec(text);
  const rate = line ? /(\d+(?:\.\d+)?)\s*fps/.exec(line[0]) : null;
  return rate ? Number(rate[1]) : null;
};

const probeFile = (ffmpegPath, file) => new Promise((resolve) => {
  execFile(ffmpegPath, localOnlyInputs(['-hide_banner', '-i', file]), { windowsHide: true }, (_error, stdout, stderr) => {
    const text = `${stdout || ''}\n${stderr || ''}`;
    const time = /Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/.exec(text);
    resolve({
      durationSeconds: time ? Number(time[1]) * 3600 + Number(time[2]) * 60 + Number(time[3]) : null,
      hasVideo: /Stream #\d+:\d+[^\n]*: Video:/.test(text),
      hasAudio: /Stream #\d+:\d+[^\n]*: Audio:/.test(text),
      fps: parseFrameRate(text),
    });
  });
});

/**
 * Looks at what was written. Throws when there is no usable file; returns warnings for a file that plays but is not what
 * was asked for (shorter or longer than the range, no sound although the timeline has sound).
 */
const verifyExport = async ({ ffmpegPath, outputPath, outputKind, expectedSeconds, expectAudio, probe = probeFile }) => {
  let stat;
  try { stat = await fs.stat(outputPath); } catch { throw new Error(`The export finished but no file was written: ${outputPath}`); }
  if (outputKind === 'sequence') {
    if ((await fs.readdir(outputPath)).length === 0) throw new Error(`The export finished but no pictures were written: ${outputPath}`);
    return [];
  }
  if (!stat.size) throw new Error(`The export wrote an empty file: ${outputPath}`);
  if (outputKind === 'still') return [];
  const info = await probe(ffmpegPath, outputPath);
  if (outputKind === 'video' && !info.hasVideo) throw new Error(`The exported file has no picture: ${outputPath}`);
  if (outputKind === 'audio' && !info.hasAudio) throw new Error(`The exported file has no sound: ${outputPath}`);
  const warnings = [];
  if (outputKind === 'video' && expectAudio && !info.hasAudio) warnings.push('The exported file has no sound, although the timeline has sound.');
  const expected = Number(expectedSeconds) || 0;
  if (expected > 0) {
    if (!(info.durationSeconds > 0)) warnings.push('The length of the exported file could not be read.');
    else if (Math.abs(info.durationSeconds - expected) > Math.max(0.5, expected * 0.02)) {
      warnings.push(`The exported file is ${info.durationSeconds.toFixed(1)} s long; ${expected.toFixed(1)} s was expected.`);
    }
  }
  return warnings;
};

// ---------------------------------------------------------------------------------------------------------------------------------
// Check delivery (plan 97, stage 1): what is wrong inside the finished file. Deterministic, local, free: ffmpeg's own detectors, read
// as text. A finding says what, where (seconds) and the evidence, and has a stable key so a person can mark it as intended later.

const DETECTOR_DEFAULTS = { freezeSeconds: 1, blackSeconds: 0.5, silenceSeconds: 1, silenceDb: -50, peakDb: -0.1, loudnessToleranceLu: 2, fpsTolerance: 0.02 };

const num = (text) => Number.parseFloat(text);
const round3 = (value) => Math.round(value * 1000) / 1000;

/** Intervals out of the lines of a detector: [{start, end}]. An interval left open at the end of the file ends with the file. */
const intervalsFrom = (text, startPattern, endPattern, fileSeconds) => {
  const events = [];
  for (const match of text.matchAll(startPattern)) events.push({ at: Number(match.index), kind: 'start', time: num(match[1]) });
  for (const match of text.matchAll(endPattern)) events.push({ at: Number(match.index), kind: 'end', time: num(match[1]) });
  events.sort((a, b) => a.at - b.at);
  const out = [];
  let open = null;
  for (const event of events) {
    if (event.kind === 'start') open = event.time;
    else if (open !== null) { out.push({ start: round3(open), end: round3(event.time) }); open = null; }
  }
  if (open !== null && Number.isFinite(fileSeconds) && fileSeconds > open) out.push({ start: round3(open), end: round3(fileSeconds) });
  return out;
};

/** Reads the text ffmpeg prints with freezedetect, blackdetect, silencedetect and ebur128 on. */
const parseDetectorOutput = (text, fileSeconds) => {
  const black = [];
  for (const match of text.matchAll(/black_start:\s*([\d.]+)\s+black_end:\s*([\d.]+)/g)) black.push({ start: round3(num(match[1])), end: round3(num(match[2])) });
  const loudness = /Integrated loudness:\s*\n\s*I:\s*(-?[\d.]+|-inf)\s*LUFS/.exec(text);
  const peak = /True peak:\s*\n\s*Peak:\s*(-?[\d.]+|-inf)\s*dBFS/.exec(text);
  return {
    freezes: intervalsFrom(text, /lavfi\.freezedetect\.freeze_start:\s*([\d.]+)/g, /lavfi\.freezedetect\.freeze_end:\s*([\d.]+)/g, fileSeconds),
    blacks: black,
    silences: intervalsFrom(text, /silence_start:\s*([\d.]+)/g, /silence_end:\s*([\d.]+)/g, fileSeconds),
    integratedLufs: loudness && Number.isFinite(num(loudness[1])) ? num(loudness[1]) : null,
    truePeakDb: peak && Number.isFinite(num(peak[1])) ? num(peak[1]) : null,
  };
};

const clock = (seconds) => {
  const whole = Math.max(0, seconds);
  const minutes = Math.floor(whole / 60);
  return `${minutes}:${(whole - minutes * 60).toFixed(2).padStart(5, '0')}`;
};
const range = (a, b) => `${clock(a)} to ${clock(b)}`;
const covers = (outer, inner) => inner.start >= outer.start - 0.05 && inner.end <= outer.end + 0.05;

/**
 * Turns what the detectors found into findings: { code, severity, start, end, key, message, evidence }. `severity` is 'warning' or
 * 'info'. A still picture inside a black stretch is reported once, as black. `expected` may carry { fps, loudnessLufs }.
 */
const findDeliveryFindings = ({ detected, info = {}, expected = {}, thresholds = {} }) => {
  const t = { ...DETECTOR_DEFAULTS, ...thresholds };
  const findings = [];
  const add = (code, severity, start, end, message, evidence) => findings.push({
    code, severity, start: start ?? null, end: end ?? null, message, evidence,
    key: `${code}:${start === null || start === undefined ? '' : start.toFixed(2)}-${end === null || end === undefined ? '' : end.toFixed(2)}`,
  });
  const expectedFps = Number(expected.fps);
  if (expectedFps > 0 && Number(info.fps) > 0 && Math.abs(info.fps - expectedFps) > t.fpsTolerance) {
    add('frame-rate', 'warning', null, null, `The file runs at ${info.fps} fps; the project is set to ${expectedFps} fps.`, `ffmpeg reads ${info.fps} fps on the video stream.`);
  }
  for (const black of detected.blacks || []) {
    if (black.end - black.start < t.blackSeconds) continue;
    add('black-frames', 'warning', black.start, black.end, `The picture is black from ${range(black.start, black.end)}.`, `blackdetect: ${(black.end - black.start).toFixed(2)} s below the black level.`);
  }
  for (const freeze of detected.freezes || []) {
    if (freeze.end - freeze.start < t.freezeSeconds) continue;
    if ((detected.blacks || []).some((black) => covers(black, freeze))) continue;
    add('frozen-frames', 'warning', freeze.start, freeze.end, `The picture does not move from ${range(freeze.start, freeze.end)}.`, `freezedetect: ${(freeze.end - freeze.start).toFixed(2)} s with no change between frames.`);
  }
  if (info.hasAudio) {
    for (const silence of detected.silences || []) {
      if (silence.end - silence.start < t.silenceSeconds) continue;
      const whole = Number.isFinite(info.durationSeconds) && silence.start <= 0.05 && silence.end >= info.durationSeconds - 0.1;
      add('silence', 'warning', silence.start, silence.end, whole ? 'The whole sound track is silent.' : `The sound is silent from ${range(silence.start, silence.end)}.`, `silencedetect: below ${t.silenceDb} dB for ${(silence.end - silence.start).toFixed(2)} s.`);
    }
    if (detected.truePeakDb !== null && detected.truePeakDb !== undefined && detected.truePeakDb >= t.peakDb) {
      add('audio-clipping', 'warning', null, null, `The sound peaks at ${detected.truePeakDb.toFixed(1)} dB and may clip.`, `ebur128 true peak ${detected.truePeakDb.toFixed(1)} dBFS.`);
    }
    // No target set (null, undefined, empty) means no loudness check; Number(null) is 0 and must not become a target of 0 LUFS.
    const wanted = expected.loudnessLufs;
    const target = wanted === null || wanted === undefined || wanted === '' ? NaN : Number(wanted);
    if (Number.isFinite(target) && detected.integratedLufs !== null && detected.integratedLufs !== undefined && Math.abs(detected.integratedLufs - target) > t.loudnessToleranceLu) {
      add('loudness', 'warning', null, null, `The loudness is ${detected.integratedLufs.toFixed(1)} LUFS; the target is ${target} LUFS.`, `ebur128 integrated loudness ${detected.integratedLufs.toFixed(1)} LUFS.`);
    }
  }
  return findings;
};

const runFfmpeg = (ffmpegPath, args, signal) => new Promise((resolve, reject) => {
  execFile(ffmpegPath, localOnlyInputs(args), { windowsHide: true, maxBuffer: 64 * MB, signal }, (error, stdout, stderr) => {
    const text = `${stdout || ''}\n${stderr || ''}`;
    if (error && (error.name === 'AbortError' || error.code === 'ABORT_ERR')) reject(error);
    else resolve({ ok: !error, text });
  });
});

/** The filter names in the text of `ffmpeg -filters` (" T.. freezedetect  V->V  Detect frozen video input."). Same format on Windows, macOS and Linux builds. */
const parseFilterNames = (text) => {
  const names = new Set();
  for (const match of String(text || '').matchAll(/^\s*[T.][S.][C.]\s+(\S+)\s+\S+->\S+/gm)) names.add(match[1]);
  return names;
};

/** The filters this ffmpeg binary has; null when the list cannot be read (the passes then run and fail on their own if a filter is missing). */
const listFilters = (ffmpegPath) => new Promise((resolve) => {
  execFile(ffmpegPath, ['-hide_banner', '-filters'], { windowsHide: true, maxBuffer: 8 * MB }, (error, stdout) => {
    const names = error ? new Set() : parseFilterNames(stdout);
    resolve(names.size ? names : null);
  });
});

/** The plain note for a check that cannot run because this copy of ffmpeg lacks its filter. */
const missingNote = (what, filter) => `The check for ${what} was skipped: this copy of FFmpeg has no ${filter} filter.`;

/**
 * Reads the finished file with ffmpeg's detectors and returns { findings, skipped, info }. Other platforms use their own ffmpeg binary,
 * so each detector is used only when that binary lists its filter; a check that cannot run is named in `skipped` (a plain note) and
 * never fails the export. Pass an AbortSignal to cancel.
 */
const inspectFinishedFile = async ({ ffmpegPath, outputPath, expected = {}, thresholds = {}, signal, run = runFfmpeg, probe = probeFile, filters = listFilters }) => {
  const t = { ...DETECTOR_DEFAULTS, ...thresholds };
  const info = await probe(ffmpegPath, outputPath);
  const available = await filters(ffmpegPath);
  const has = (name) => !available || available.has(name);
  const skipped = [];
  const detected = { freezes: [], blacks: [], silences: [], integratedLufs: null, truePeakDb: null };
  const seconds = info.durationSeconds ?? NaN;
  if (info.hasVideo) {
    const chain = [];
    if (has('freezedetect')) chain.push(`freezedetect=n=-60dB:d=${t.freezeSeconds}`); else skipped.push(missingNote('frozen pictures', 'freezedetect'));
    if (has('blackdetect')) chain.push(`blackdetect=d=${t.blackSeconds}:pix_th=0.1`); else skipped.push(missingNote('black pictures', 'blackdetect'));
    if (chain.length) {
      const pass = await run(ffmpegPath, ['-hide_banner', '-nostats', '-i', outputPath, '-an', '-vf', chain.join(','), '-f', 'null', '-'], signal);
      if (pass.ok) {
        const parsed = parseDetectorOutput(pass.text, seconds);
        Object.assign(detected, { freezes: parsed.freezes, blacks: parsed.blacks });
      } else skipped.push('The picture could not be checked for frozen or black frames.');
    }
  }
  if (info.hasAudio) {
    const chain = [];
    if (has('silencedetect')) chain.push(`silencedetect=n=${t.silenceDb}dB:d=${t.silenceSeconds}`); else skipped.push(missingNote('silence', 'silencedetect'));
    if (has('ebur128')) chain.push('ebur128=peak=true:framelog=quiet'); else skipped.push(missingNote('loudness and peaks', 'ebur128'));
    if (chain.length) {
      const pass = await run(ffmpegPath, ['-hide_banner', '-nostats', '-i', outputPath, '-vn', '-af', chain.join(','), '-f', 'null', '-'], signal);
      if (pass.ok) {
        const parsed = parseDetectorOutput(pass.text, seconds);
        Object.assign(detected, { silences: parsed.silences, integratedLufs: parsed.integratedLufs, truePeakDb: parsed.truePeakDb });
      } else skipped.push('The sound could not be checked for silence or loudness.');
    }
  }
  return { findings: findDeliveryFindings({ detected, info, expected, thresholds }), skipped, info };
};

module.exports = { estimateExportBytes, assertRoomForExport, verifyExport, probeFile, parseFrameRate, parseDetectorOutput, findDeliveryFindings, inspectFinishedFile, parseFilterNames, listFilters, DETECTOR_DEFAULTS };
