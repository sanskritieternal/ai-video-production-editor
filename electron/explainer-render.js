/**
 * Explainer export (APP-157): a scene plan, a style, the pictures and the voice to an MP4 file.
 *
 *   renderExplainer({ plan, styleId, aspect, speed?, pictures, audio?, outPath, fps?, onProgress?, signal?, ffmpegPath? }) -> Promise<{ path, frames, seconds, captions, sound }>
 *
 * `plan` is the planned scenes (src/explainer/scenePlan.ts) timed by the narration; `pictures` maps a picture key ("sceneIndex-pictureIndex") to the bytes of
 * the picture; `audio` is { track, music?, captionStyleId? } as for a promo (electron/promo-render.js). The frames are drawn by the same composer the page's
 * preview uses (src/explainer/compose.ts), with each picture drawn on stroke by stroke (src/explainer/drawOn.ts), and go through the shared renderer
 * (electron/studio-render.js). The voice, the mix and the captions are the Reel Maker's.
 */

const path = require('path');
const { renderStudioVideo, CAPTION_FONTS_NAME } = require('./studio-render');
const { createExplainerComposer, checkPlan, explainerSeconds, EXPLAINER_SIZES } = require('../src/explainer/compose.ts');
const { getExplainerStyle } = require('../src/explainer/styles.ts');
const { planReelMix } = require('../src/reel/reelMix.ts');
const { buildExportArgs, buildReelCaptions } = require('../src/reel/reelExport.ts');
const { captionFontsDir } = require('./caption-fonts');
const { decodeImage } = require('./picture-decode');
const { captionLineMeasurer } = require('./caption-measure');

const EXPLAINER_FPS = 30;
/** Pictures are drawn on from a copy at most this many pixels along the long edge: more only slows the mapping down. */
const WORKING_EDGE = 900;
const SPEEDS = ['slow', 'normal', 'fast'];
const ASPECTS = Object.keys(EXPLAINER_SIZES);

const loadCanvas = () => {
  try {
    return require('@napi-rs/canvas');
  } catch (error) {
    throw new Error(`The canvas module could not be loaded: ${error instanceof Error ? error.message : String(error)}`);
  }
};

/**
 * A picture's bytes as pixels at the working size, once the canvas module has decoded them (electron/picture-decode.js: a picture drawn before that is
 * blank); a file that is not a picture, or is cut short, is an error that names the picture.
 */
const decodeToPixels = async (key, bytes) => {
  const { createCanvas } = loadCanvas();
  const image = await decodeImage(bytes, {
    structure: (reason) => new Error(`The picture ${key} could not be read (${reason}). Use a complete PNG, JPEG or WebP file.`),
    unreadable: () => new Error(`The picture ${key} could not be read. Use a PNG, JPEG or WebP file.`),
  });
  const scale = Math.min(1, WORKING_EDGE / Math.max(image.width, image.height));
  const width = Math.max(1, Math.round(image.width * scale));
  const height = Math.max(1, Math.round(image.height * scale));
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext('2d');
  ctx.drawImage(image, 0, 0, width, height);
  return { width, height, data: ctx.getImageData(0, 0, width, height).data };
};

/** The checks a render needs before it starts, as one error with the reasons. Returns the shape the render uses. */
const checkExplainerRequest = ({ plan, aspect, speed, outPath }) => {
  const problems = checkPlan(plan);
  if (problems.length) throw new Error(`The plan cannot be drawn: ${problems.slice(0, 3).join('; ')}.`);
  if (!ASPECTS.includes(aspect)) throw new Error(`The shape must be one of ${ASPECTS.join(', ')}.`);
  if (speed !== undefined && !SPEEDS.includes(speed)) throw new Error(`The drawing speed must be one of ${SPEEDS.join(', ')}.`);
  if (!outPath || !path.isAbsolute(outPath)) throw new Error('The video needs an absolute output path.');
  return { aspect, speed: speed || 'normal' };
};

const silentTrack = (seconds) => ({ clips: [], words: [], lines: [], totalSeconds: seconds });

const renderExplainer = async ({ plan, styleId, aspect, speed, pictures = {}, audio, outPath, fps = EXPLAINER_FPS, onProgress, signal, ffmpegPath }) => {
  const checked = checkExplainerRequest({ plan, aspect, speed, outPath });
  const style = getExplainerStyle(styleId);
  const { width, height } = EXPLAINER_SIZES[checked.aspect];
  const { createCanvas } = loadCanvas();
  const pixels = {};
  for (const [key, bytes] of Object.entries(pictures)) {
    if (!bytes || !bytes.length) continue;
    pixels[key] = await decodeToPixels(key, bytes);
  }
  const composer = createExplainerComposer({ plan, style, aspect: checked.aspect, width, height, pictures: pixels, speed: checked.speed, makeCanvas: (w, h) => createCanvas(w, h) });

  // The video is as long as the narration needs (the last scene and a moment more), or as long as the voice when that is longer.
  const voice = audio && audio.track && Array.isArray(audio.track.clips) && audio.track.clips.length ? audio.track : null;
  const totalSeconds = Math.max(explainerSeconds(plan), voice ? Math.ceil(voice.totalSeconds * 1000) / 1000 : 0);
  const track = voice ? { ...voice, totalSeconds } : silentTrack(totalSeconds);
  const mix = planReelMix(track, audio && audio.music ? audio.music : null);
  const captionStyleId = audio && audio.captionStyleId && voice ? audio.captionStyleId : null;
  const installedFonts = captionStyleId ? captionFontsDir() : null;
  const captionsText = captionStyleId ? buildReelCaptions(track, captionStyleId, width, height, Boolean(installedFonts), captionLineMeasurer()) : null;
  const captionsFile = captionsText ? 'captions.ass' : undefined;
  const ffmpegArgs = buildExportArgs({ outPath, width, height, fps, totalSeconds, captionsFile, mix, fontsDir: captionsText && installedFonts ? CAPTION_FONTS_NAME : null });

  const result = await renderStudioVideo({
    width, height, fps, totalSeconds, ffmpegArgs, onProgress, signal, ffmpegPath,
    captions: captionsText ? { name: captionsFile, text: captionsText, fontsFrom: installedFonts || undefined } : undefined,
    drawFrame: (ctx, _index, t) => composer.drawFrame(ctx, t),
  });
  return { ...result, seconds: totalSeconds, captions: Boolean(captionsText), sound: Boolean(mix.voice.length || mix.music) };
};

module.exports = { renderExplainer, checkExplainerRequest, decodeToPixels, EXPLAINER_FPS };
