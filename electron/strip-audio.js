// Removes the audio track from a clip without re-encoding the picture (ffmpeg -an, stream copy).
// Used for clips that should be silent: a video model may add speech or ambience on its own.

const fs = require('fs');
const os = require('os');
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

/** Whether ffmpeg lists an audio track in the file ("ffmpeg -i" with no output prints the streams and exits with an error). */
const hasAudioTrack = (spawn, binary, file) => new Promise((resolve, reject) => {
  let stderr = '';
  const child = spawn(binary, localOnlyInputs(['-hide_banner', '-i', file]), { windowsHide: true });
  child.stderr?.on('data', (chunk) => { if (stderr.length < 200000) stderr += String(chunk); });
  child.on('error', reject);
  child.on('close', () => {
    if (!/Stream #\d+:\d+/.test(stderr)) reject(new Error('The clip could not be read.'));
    else resolve(/Stream #\d+:\d+[^\n]*: Audio:/.test(stderr));
  });
});

/** A clip this large is not taken through memory; it can still be cleared from its saved file. */
const MAX_CLIP_BYTES = 300 * 1024 * 1024;

/**
 * The sound taken out of a clip that is still in memory (just filmed, not yet a file in the project). `data` is base64.
 * A clip with no audio track comes back as `hadAudio: false` with no data, so it is stored exactly as the model made it.
 */
const stripAudioFromData = async ({ data, mimeType, ffmpegPath, spawn = nodeSpawn, fsApi = fs.promises, tempRoot = os.tmpdir() }) => {
  const bytes = Buffer.from(String(data || ''), 'base64');
  if (!bytes.length) throw new Error('The clip is empty.');
  if (bytes.length > MAX_CLIP_BYTES) throw new Error('The clip is too large to clear here.');
  const extension = /webm/i.test(String(mimeType)) ? '.webm' : /quicktime/i.test(String(mimeType)) ? '.mov' : '.mp4';
  const dir = await fsApi.mkdtemp(path.join(tempRoot, 'silent-clip-'));
  try {
    const source = path.join(dir, `in${extension}`);
    const target = path.join(dir, `out${extension}`);
    await fsApi.writeFile(source, bytes);
    if (!(await hasAudioTrack(spawn, ffmpegPath, source))) return { ok: true, hadAudio: false };
    await run(spawn, ffmpegPath, ['-y', '-loglevel', 'error', '-i', source, '-map', '0:v', '-c', 'copy', '-an', target]);
    return { ok: true, hadAudio: true, data: (await fsApi.readFile(target)).toString('base64') };
  } finally {
    await fsApi.rm(dir, { recursive: true, force: true }).catch(() => undefined);
  }
};

module.exports = { stripAudioFromProjectFile, stripAudioFromData, VIDEO_EXTENSIONS };
