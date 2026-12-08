// Steadies a shaky video clip with ffmpeg's deshake filter and writes a NEW file next to it, so the original is never changed
// (audit E-034, L-17). The picture is re-encoded; the sound is copied as it is.
// vidstab (two passes) was tried first: in the ffmpeg build the app ships, vidstabtransform hangs for about 90 seconds and then fails,
// so the single-pass deshake filter is used. It is less smooth on big camera moves but works on every build.

const fs = require('fs');
const path = require('path');
const { spawn: nodeSpawn } = require('child_process');
const { resolveProjectPath } = require('./projectPaths');
const { localOnlyInputs } = require('./ffmpeg-protocols');

const VIDEO_EXTENSIONS = new Set(['.mp4', '.mov', '.m4v', '.webm', '.mkv']);
const clamp = (value, low, high) => Math.min(high, Math.max(low, value));

const run = (spawn, binary, args) => new Promise((resolve, reject) => {
  let stderr = '';
  const child = spawn(binary, localOnlyInputs(args), { windowsHide: true });
  child.stderr?.on('data', (chunk) => { stderr += String(chunk); if (stderr.length > 4000) stderr = stderr.slice(-4000); });
  child.on('error', reject);
  child.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`ffmpeg exited with ${code}: ${stderr.trim().split('\n').slice(-2).join(' ')}`))));
});

/** The ffmpeg command for a strength from 1 (light) to 10 (strong): the search range grows with it. deshake takes 0 to 64 pixels and only works on this build when the range is a multiple of 16. Pure, so it can be tested without ffmpeg. */
const buildStabilizeCommand = ({ source, output, strength = 5 }) => {
  const level = clamp(Math.round(Number(strength) || 5), 1, 10);
  const range = Math.min(64, Math.max(16, Math.round((level * 6.4) / 16) * 16));
  return ['-y', '-loglevel', 'error', '-i', source, '-vf', `deshake=rx=${range}:ry=${range}:edge=mirror`,
    '-map', '0:v:0', '-map', '0:a?', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-pix_fmt', 'yuv420p', '-c:a', 'copy', '-movflags', '+faststart', output];
};

/**
 * `relativePath` is a video inside the project folder (resolved safely). The result is `<name>.stabilized.mp4` beside it, so running it
 * again on the same clip replaces only the earlier stabilised copy.
 */
const stabilizeProjectVideo = async ({ folderPath, relativePath, ffmpegPath, strength = 5, spawn = nodeSpawn, fsApi = fs.promises }) => {
  const source = resolveProjectPath(folderPath, relativePath);
  const extension = path.extname(source).toLowerCase();
  if (!VIDEO_EXTENSIONS.has(extension)) throw new Error('Only video files can be stabilised.');
  await fsApi.access(source);
  const dir = path.dirname(source);
  const base = path.basename(source, path.extname(source)).replace(/\.stabilized$/i, '');
  const output = path.join(dir, `${base}.stabilized.mp4`);
  const temp = path.join(dir, `${base}.stabilized-tmp.mp4`);
  try {
    await run(spawn, ffmpegPath, buildStabilizeCommand({ source, output: temp, strength }));
    await fsApi.rename(temp, output);
  } catch (error) {
    await fsApi.unlink(temp).catch(() => undefined);
    throw error;
  }
  return { ok: true, path: output, relativePath: path.relative(path.resolve(folderPath), output).split(path.sep).join('/') };
};

module.exports = { stabilizeProjectVideo, buildStabilizeCommand, VIDEO_EXTENSIONS };
