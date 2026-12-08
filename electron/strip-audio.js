// Removes the audio track from a clip without re-encoding the picture (ffmpeg -an, stream copy).
// Used for clips that should be silent: a video model may add speech or ambience on its own.

const fs = require('fs');
const path = require('path');
const { spawn: nodeSpawn } = require('child_process');
const { resolveProjectPath } = require('./projectPaths');
const { localOnlyInputs } = require('./ffmpeg-protocols');

const VIDEO_EXTENSIONS = new Set(['.mp4', '.mov', '.m4v', '.webm', '.mkv']);

const run = (spawn, binary, args) => new Promise((resolve, reject) => {
  let stderr = '';
  const child = spawn(binary, localOnlyInputs(args), { windowsHide: true });
  child.stderr?.on('data', (chunk) => { stderr += String(chunk); if (stderr.length > 4000) stderr = stderr.slice(-4000); });
  child.on('error', reject);
  child.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`ffmpeg exited with ${code}: ${stderr.trim().split('\n').slice(-2).join(' ')}`))));
});

/**
 * `relativePath` is inside the project folder (resolved safely). The original is kept as
 * `<name>.with-audio<ext>` so nothing is lost, and the clip keeps its own file name.
 */
const stripAudioFromProjectFile = async ({ folderPath, relativePath, ffmpegPath, spawn = nodeSpawn, fsApi = fs.promises }) => {
  const source = resolveProjectPath(folderPath, relativePath);
  const extension = path.extname(source).toLowerCase();
  if (!VIDEO_EXTENSIONS.has(extension)) throw new Error('Only video files can have their audio removed.');
  await fsApi.access(source);
  const dir = path.dirname(source);
  const base = path.basename(source, path.extname(source));
  const temp = path.join(dir, `${base}.silent-tmp${extension}`);
  const backup = path.join(dir, `${base}.with-audio${extension}`);
  try {
    await run(spawn, ffmpegPath, ['-y', '-loglevel', 'error', '-i', source, '-map', '0:v', '-c', 'copy', '-an', temp]);
    const exists = await fsApi.access(backup).then(() => true, () => false);
    // Keep the very first original; a second strip must not replace it with an already silent file.
    if (!exists) await fsApi.rename(source, backup);
    else await fsApi.unlink(source);
    await fsApi.rename(temp, source);
  } catch (error) {
    await fsApi.unlink(temp).catch(() => undefined);
    throw error;
  }
  return { ok: true, path: source, backup };
};

module.exports = { stripAudioFromProjectFile, VIDEO_EXTENSIONS };
