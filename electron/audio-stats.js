// Loudness figures for a clip's audio track, from ffmpeg's volumedetect. Used to flag clips that
// clip (peak at 0 dB), that are silent, or that carry sound where none was planned.

const { spawn: nodeSpawn } = require('child_process');
const { resolveProjectPath } = require('./projectPaths');
const { localOnlyInputs } = require('./ffmpeg-protocols');

const parseVolumeDetect = (stderr) => {
  const mean = /mean_volume:\s*(-?[\d.]+|-inf)\s*dB/.exec(stderr);
  const max = /max_volume:\s*(-?[\d.]+|-inf)\s*dB/.exec(stderr);
  const num = (match) => (match ? (match[1] === '-inf' ? -91 : Number(match[1])) : null);
  return { meanDb: num(mean), maxDb: num(max), hasAudio: !/Stream map '0:a' matches no streams|does not contain any stream|Output file does not contain/.test(stderr) && Boolean(mean || max) };
};

const audioStatsForProjectFile = ({ folderPath, relativePath, ffmpegPath, spawn = nodeSpawn }) => new Promise((resolve, reject) => {
  let source;
  try { source = resolveProjectPath(folderPath, relativePath); } catch (error) { reject(error); return; }
  let stderr = '';
  const child = spawn(ffmpegPath, localOnlyInputs(['-hide_banner', '-nostats', '-i', source, '-vn', '-af', 'volumedetect', '-f', 'null', '-']), { windowsHide: true });
  child.stderr?.on('data', (chunk) => { stderr += String(chunk); if (stderr.length > 20000) stderr = stderr.slice(-20000); });
  child.on('error', reject);
  child.on('close', () => {
    const noAudioTrack = /Stream map|matches no streams|does not contain any stream/i.test(stderr) && !/mean_volume/.test(stderr);
    if (noAudioTrack) { resolve({ ok: true, hasAudio: false, meanDb: null, maxDb: null }); return; }
    const parsed = parseVolumeDetect(stderr);
    if (parsed.meanDb === null && parsed.maxDb === null) { reject(new Error('ffmpeg did not report any volume figures.')); return; }
    resolve({ ok: true, hasAudio: true, meanDb: parsed.meanDb, maxDb: parsed.maxDb });
  });
});

module.exports = { audioStatsForProjectFile, parseVolumeDetect };
