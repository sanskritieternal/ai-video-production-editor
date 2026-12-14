/**
 * Stickman export (APP-157, step 5): the clips of a video model, laid along the narration, to an MP4 file.
 *
 *   renderStickman({ plan, clipFiles, styleId?, aspect, audio?, outPath, fps?, onProgress?, signal?, ffmpegPath? }) -> Promise<{ path, seconds, captions, sound, scenes, missing }>
 *
 * `plan` is the planned scenes (src/explainer/scenePlan.ts) timed by the narration; `clipFiles` maps a scene's number to the path of its clip (a scene with no
 * clip shows the plain ground for its length); `audio` is { track, music?, captionStyleId? } as for a promo (electron/promo-render.js). ffmpeg does all of it:
 * each clip is fitted to the size and held or cut to its scene (src/explainer/stickmanExport.ts), the voice, the mix and the captions are the Reel Maker's.
 * No Electron dependency, so it runs under node's test runner.
 */

const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { resolveFfmpegPath, CAPTION_FONTS_NAME } = require('./studio-render');
const { checkPlan, explainerSeconds } = require('../src/explainer/compose.ts');
const { STICKMAN_SIZES, getStickmanStyle, sceneDurations, stickmanProblems } = require('../src/explainer/stickman.ts');
const { buildStickmanArgs } = require('../src/explainer/stickmanExport.ts');
const { planReelMix } = require('../src/reel/reelMix.ts');
const { buildReelCaptions } = require('../src/reel/reelExport.ts');
const { captionFontsDir, captionFontEnv } = require('./caption-fonts');
const { captionLineMeasurer } = require('./caption-measure');
const { localOnlyInputs } = require('./ffmpeg-protocols');

const STICKMAN_FPS = 30;
const ASPECTS = Object.keys(STICKMAN_SIZES);

const abortError = () => { const error = new Error('The render was cancelled.'); error.name = 'AbortError'; return error; };

/** The checks a render needs before it starts, as one error with the reasons. */
const checkStickmanRequest = ({ plan, aspect, outPath }) => {
  const problems = [...checkPlan(plan), ...(Array.isArray(plan) ? stickmanProblems(plan) : [])];
  if (problems.length) throw new Error(`The plan cannot be made: ${problems.slice(0, 3).join('; ')}`);
  if (!ASPECTS.includes(aspect)) throw new Error(`The shape must be one of ${ASPECTS.join(', ')}.`);
  if (!outPath || !path.isAbsolute(outPath)) throw new Error('The video needs an absolute output path.');
};

const runFfmpeg = ({ ffmpegPath, args, cwd, totalSeconds, onProgress, signal }) => new Promise((resolve, reject) => {
  if (signal && signal.aborted) { reject(abortError()); return; }
  const proc = spawn(ffmpegPath, localOnlyInputs(args), { cwd, env: captionFontEnv(cwd), stdio: ['ignore', 'pipe', 'pipe'] });
  let stderr = '';
  let buffer = '';
  proc.stderr.on('data', (chunk) => { stderr = (stderr + chunk.toString()).slice(-4000); });
  proc.stdout.on('data', (chunk) => {
    buffer += chunk.toString();
    const lines = buffer.split('\n');
    buffer = lines.pop() || '';
    for (const line of lines) {
      const match = /^out_time_(?:us|ms)=(\d+)/.exec(line.trim());
      if (match && onProgress) onProgress(Math.min(1, Number(match[1]) / 1e6 / totalSeconds));
    }
  });
  const onAbort = () => { try { proc.kill('SIGKILL'); } catch { /* already gone */ } };
  if (signal) signal.addEventListener('abort', onAbort, { once: true });
  proc.on('error', (error) => { if (signal) signal.removeEventListener('abort', onAbort); reject(error); });
  proc.on('close', (code) => {
    if (signal) signal.removeEventListener('abort', onAbort);
    if (signal && signal.aborted) reject(abortError());
    else if (code === 0) resolve();
    else reject(new Error(`ffmpeg stopped with code ${code}: ${stderr.trim().split('\n').slice(-6).join(' | ')}`));
  });
});

/** Reads the first moment of a clip, so a file that is not a video (or is cut short at its start) is named before a long render. */
const checkClip = async (ffmpegPath, file, scene) => {
  try {
    await runFfmpeg({ ffmpegPath, args: ['-v', 'error', '-nostdin', '-i', file, '-t', '0.2', '-f', 'null', '-'], cwd: os.tmpdir(), totalSeconds: 1 });
  } catch {
    throw new Error(`The clip for scene ${scene + 1} could not be read. Make that clip again.`);
  }
};

const renderStickman = async ({ plan, clipFiles = {}, styleId, aspect, audio, outPath, fps = STICKMAN_FPS, onProgress, signal, ffmpegPath }) => {
  checkStickmanRequest({ plan, aspect, outPath });
  if (signal && signal.aborted) throw abortError();
  const ffmpeg = ffmpegPath || resolveFfmpegPath();
  const style = getStickmanStyle(styleId);
  const { width, height } = STICKMAN_SIZES[aspect];

  const voice = audio && audio.track && Array.isArray(audio.track.clips) && audio.track.clips.length ? audio.track : null;
  const totalSeconds = Math.max(explainerSeconds(plan), voice ? Math.ceil(voice.totalSeconds * 1000) / 1000 : 0);
  const track = voice ? { ...voice, totalSeconds } : { clips: [], words: [], lines: [], totalSeconds };
  const mix = planReelMix(track, audio && audio.music ? audio.music : null);
  const durations = sceneDurations(plan, totalSeconds);
  const scenes = [];
  const missing = [];
  for (let i = 0; i < plan.length; i += 1) {
    const file = clipFiles[plan[i].index] || clipFiles[String(plan[i].index)] || null;
    if (file) { await checkClip(ffmpeg, file, i); scenes.push({ file, seconds: durations[i] }); } else { missing.push(i); scenes.push({ file: null, seconds: durations[i] }); }
  }

  const captionStyleId = audio && audio.captionStyleId && voice ? audio.captionStyleId : null;
  const installedFonts = captionStyleId ? captionFontsDir() : null;
  const captionsText = captionStyleId ? buildReelCaptions(track, captionStyleId, width, height, Boolean(installedFonts), captionLineMeasurer()) : null;
  const workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'stickman-render-'));
  try {
    if (captionsText) fs.writeFileSync(path.join(workDir, 'captions.ass'), captionsText, 'utf8');
    if (captionsText && installedFonts) fs.cpSync(installedFonts, path.join(workDir, CAPTION_FONTS_NAME), { recursive: true });
    const args = buildStickmanArgs({ outPath, width, height, fps, totalSeconds, scenes, background: style.background, captionsFile: captionsText ? 'captions.ass' : undefined, fontsDir: captionsText && installedFonts ? CAPTION_FONTS_NAME : null, mix });
    args.splice(4, 0, '-progress', 'pipe:1', '-nostats');
    try {
      await runFfmpeg({ ffmpegPath: ffmpeg, args, cwd: workDir, totalSeconds, onProgress, signal });
    } catch (error) {
      try { fs.unlinkSync(outPath); } catch { /* nothing written */ }
      throw error;
    }
  } finally {
    try { fs.rmSync(workDir, { recursive: true, force: true }); } catch { /* temp folder in use: left for the system */ }
  }
  return { path: outPath, seconds: totalSeconds, captions: Boolean(captionsText), sound: Boolean(mix.voice.length || mix.music), scenes: plan.length, missing };
};

module.exports = { renderStickman, checkStickmanRequest, STICKMAN_FPS };
