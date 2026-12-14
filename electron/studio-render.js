/**
 * Studio render: draws canvas frames and pipes them to ffmpeg. Shared by the Studio tools (Reel Maker now; promo templates and
 * explainers later, plans 36 and 37), so it knows nothing about reels: the caller passes a `drawFrame(ctx, frameIndex, time)`.
 *
 *   renderStudioVideo({ width, height, fps, totalSeconds, drawFrame, ffmpegArgs, captions?, onProgress?, signal? })
 *     -> Promise<{ path, frames }>
 *
 * `ffmpegArgs` is the whole argument list (see src/reel/reelExport.ts buildExportArgs) with the picture on stdin as raw RGBA.
 * `captions` is { name, text } written next to ffmpeg's working folder so the ass filter can refer to it by a plain relative name.
 * No Electron dependency, so it runs under node's test runner.
 */

const { spawn } = require('child_process');
const { captionFontEnv } = require('./caption-fonts');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { localOnlyInputs } = require('./ffmpeg-protocols');

const resolveFfmpegPath = () => {
  try {
    const ffmpegStatic = require('ffmpeg-static');
    return ffmpegStatic ? ffmpegStatic.replace('app.asar', 'app.asar.unpacked') : 'ffmpeg';
  } catch {
    return 'ffmpeg';
  }
};

const loadCanvas = () => {
  try {
    return require('@napi-rs/canvas');
  } catch (error) {
    throw new Error(`The canvas module could not be loaded: ${error instanceof Error ? error.message : String(error)}`);
  }
};

/** The folder name the caption fonts get inside a render's working folder; the ass filter refers to it by this name. */
const CAPTION_FONTS_NAME = 'fonts';

const abortError = () => { const error = new Error('The render was cancelled.'); error.name = 'AbortError'; return error; };

const renderStudioVideo = async ({ width, height, fps, totalSeconds, drawFrame, ffmpegArgs, captions, onProgress, signal, ffmpegPath }) => {
  if (!(width > 0 && height > 0 && fps > 0 && totalSeconds > 0)) throw new Error('The render needs a size, a frame rate and a length.');
  if (typeof drawFrame !== 'function') throw new Error('The render needs a drawFrame function.');
  if (signal?.aborted) throw abortError();
  const { createCanvas } = loadCanvas();
  const outIndex = ffmpegArgs.length - 1;
  const outPath = ffmpegArgs[outIndex];
  const workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'studio-render-'));
  if (captions) fs.writeFileSync(path.join(workDir, captions.name), captions.text, 'utf8');
  // The caption fonts are copied beside the subtitle file and used by the short name `fonts`: no absolute path ever appears in the ffmpeg
  // filter, so a profile folder with an apostrophe (O'Brien), a drive colon or a comma cannot break it. About 2.4 MB, a moment per render.
  if (captions && captions.fontsFrom) fs.cpSync(captions.fontsFrom, path.join(workDir, CAPTION_FONTS_NAME), { recursive: true });

  const frames = Math.max(1, Math.round(totalSeconds * fps));
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext('2d');
  const proc = spawn(ffmpegPath || resolveFfmpegPath(), localOnlyInputs(ffmpegArgs), { cwd: workDir, env: captions && captions.fontsFrom ? captionFontEnv(workDir) : process.env, stdio: ['pipe', 'ignore', 'pipe'] });
  let stderr = '';
  proc.stderr.on('data', (chunk) => { stderr = (stderr + chunk.toString()).slice(-4000); });
  const finished = new Promise((resolve, reject) => {
    proc.on('error', reject);
    proc.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`ffmpeg stopped with code ${code}: ${stderr.trim().split('\n').slice(-6).join(' | ')}`))));
  });
  finished.catch(() => {});
  const closed = new Promise((resolve) => proc.on('close', resolve));
  // A closed pipe (ffmpeg died early) must not crash the process; the close handler reports why.
  proc.stdin.on('error', () => {});
  const onAbort = () => { try { proc.kill('SIGKILL'); } catch { /* already gone */ } };
  signal?.addEventListener('abort', onAbort, { once: true });

  try {
    for (let i = 0; i < frames; i += 1) {
      if (signal?.aborted) throw abortError();
      drawFrame(ctx, i, i / fps);
      const rgba = ctx.getImageData(0, 0, width, height).data;
      const chunk = Buffer.from(rgba.buffer, rgba.byteOffset, rgba.byteLength);
      // Wait for the pipe to drain, but not forever: if ffmpeg has stopped, `closed` settles and the loop ends through `finished`.
      if (!proc.stdin.write(chunk)) await Promise.race([new Promise((resolve) => proc.stdin.once('drain', resolve)), closed]);
      if (proc.exitCode !== null) { await finished; break; }
      if (onProgress && (i % 5 === 0 || i === frames - 1)) onProgress((i + 1) / frames);
    }
    proc.stdin.end();
    await finished;
  } catch (error) {
    onAbort();
    // Windows will not delete a file ffmpeg still holds open: wait for the process to end (at most 5 s) before removing the partial file.
    await Promise.race([closed, new Promise((resolve) => setTimeout(resolve, 5000))]);
    try { fs.unlinkSync(outPath); } catch { /* nothing written */ }
    if (signal?.aborted) throw abortError();
    throw error;
  } finally {
    signal?.removeEventListener('abort', onAbort);
    try { fs.rmSync(workDir, { recursive: true, force: true }); } catch { /* temp folder in use: left for the system */ }
  }
  return { path: outPath, frames };
};

module.exports = { renderStudioVideo, resolveFfmpegPath, CAPTION_FONTS_NAME };
