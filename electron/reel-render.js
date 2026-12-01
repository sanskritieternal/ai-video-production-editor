/**
 * Reel export: a voiced reel (timed lines, voice clips, optional music, optional captions) to an mp4 file.
 *
 *   renderReel({ track, look, rtl, music?, captionStyleId?, outPath, width?, height?, fps?, onProgress?, signal? })
 *     -> Promise<{ path, frames, seconds, captions }>
 *
 * `track` is a ReelVoiceTrack (src/reel/reelVoice.ts). `outPath` and every file url in the track and `music` must be absolute paths.
 * The frames come from src/reel/looks (the same drawing code the preview uses); ffmpeg does the rest (src/reel/reelExport.ts).
 */

const path = require('path');
const { renderStudioVideo, CAPTION_FONTS_NAME } = require('./studio-render');
const { drawReelFrame } = require('../src/reel/looks/drawReelFrame.ts');
const { REEL_FORMAT, buildExportArgs, buildReelCaptions } = require('../src/reel/reelExport.ts');
const { planReelMix } = require('../src/reel/reelMix.ts');
const { presenterBoxFor } = require('../src/reel/presenter.ts');
const { captionFontsDir } = require('./caption-fonts');
const { captionLineMeasurer } = require('./caption-measure');

const renderReel = async ({ track, look, rtl = false, brand, music, captionStyleId = null, outPath, width = REEL_FORMAT.width, height = REEL_FORMAT.height, fps = REEL_FORMAT.fps, fonts, presenter, onProgress, signal, ffmpegPath }) => {
  if (!track || !Array.isArray(track.lines) || !track.lines.length) throw new Error('The reel has no lines to draw.');
  if (!outPath || !path.isAbsolute(outPath)) throw new Error('The reel needs an absolute output path.');
  // The bundled fonts sit next to the subtitle file in the render's work folder, so Urdu and Arabic lines may use them when they are installed.
  const installedFonts = captionFontsDir();
  const captionsText = buildReelCaptions(track, captionStyleId, width, height, Boolean(installedFonts), captionLineMeasurer());
  const captionsFile = captionsText ? 'captions.ass' : undefined;
  const fontsFrom = captionsText ? installedFonts : null;
  const mix = planReelMix(track, music);
  if (presenter && !path.isAbsolute(presenter.file || '')) throw new Error('The presenter video needs an absolute path.');
  const presenterOption = presenter ? { file: presenter.file, box: presenterBoxFor(width, height, presenter.size || 'medium', presenter.corner || 'bottom-right', presenter.shape || 'circle') } : undefined;
  const ffmpegArgs = buildExportArgs({ outPath, width, height, fps, totalSeconds: track.totalSeconds, captionsFile, mix, presenter: presenterOption, fontsDir: fontsFrom ? CAPTION_FONTS_NAME : null });
  const result = await renderStudioVideo({
    width, height, fps, totalSeconds: track.totalSeconds, ffmpegArgs, onProgress, signal, ffmpegPath,
    captions: captionsText ? { name: captionsFile, text: captionsText, fontsFrom: fontsFrom || undefined } : undefined,
    drawFrame: (ctx, _index, t) => drawReelFrame(ctx, { width, height, look, lines: track.lines, t, rtl, brand, fonts }),
  });
  return { ...result, seconds: track.totalSeconds, captions: !!captionsText, presenter: !!presenter };
};

module.exports = { renderReel };
