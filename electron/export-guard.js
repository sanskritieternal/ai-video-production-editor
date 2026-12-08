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

const probeFile = (ffmpegPath, file) => new Promise((resolve) => {
  execFile(ffmpegPath, localOnlyInputs(['-hide_banner', '-i', file]), { windowsHide: true }, (_error, stdout, stderr) => {
    const text = `${stdout || ''}\n${stderr || ''}`;
    const time = /Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/.exec(text);
    resolve({
      durationSeconds: time ? Number(time[1]) * 3600 + Number(time[2]) * 60 + Number(time[3]) : null,
      hasVideo: /Stream #\d+:\d+[^\n]*: Video:/.test(text),
      hasAudio: /Stream #\d+:\d+[^\n]*: Audio:/.test(text),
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

module.exports = { estimateExportBytes, assertRoomForExport, verifyExport, probeFile };
