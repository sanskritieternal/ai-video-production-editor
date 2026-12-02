import { applyCaptionPlacement, getCaptionStyle } from '../captionStyles/captionStyles.ts';
import type { CaptionPosition } from '../captionStyles/captionStyleTypes.ts';
import { formatCaptions } from '../services/voiceTiming.ts';
import { buildMixCommand, type ReelMixPlan } from './reelMix.ts';
import { DATA_LOOKS } from './looks/dataLooks.ts';
import type { ReelLookId } from './reelTypes.ts';
import type { ReelVoiceTrack } from './reelVoice.ts';
import type { PresenterBox } from './presenter.ts';
import { assFilter } from '../captionStyles/assFilter.ts';
import type { StyledAssOptions } from '../captionStyles/captionStylesAss.ts';

/**
 * What the reel export asks ffmpeg to do. Pure code: the frame loop and the process live in electron/studio-render.js.
 * The picture arrives as raw RGBA frames on stdin; the sound is the mix plan; captions are burned in with the ass filter.
 */

export const REEL_FORMAT = { width: 1080, height: 1920, fps: 30 } as const;

/** The caption look each reel look starts with (plan 35 looks). The user can change it or turn captions off. */
export const DEFAULT_CAPTION_STYLE = {
  'paper-notes': 'dark-box',
  'bold-type': 'clean-white',
  ...Object.fromEntries(DATA_LOOKS.map((look) => [look.id, look.captionStyle])),
} as Record<ReelLookId, string>;

export type ReelExportOptions = {
  outPath: string;
  width: number;
  height: number;
  fps: number;
  totalSeconds: number;
  /** File name of the .ass file, relative to ffmpeg's working folder (so no drive letter needs escaping). */
  captionsFile?: string;
  /** The folder of bundled caption fonts (electron/caption-fonts.js), so the looks' fonts are found on any computer. */
  fontsDir?: string | null;
  mix: ReelMixPlan;
  crf?: number;
  /** A presenter video laid over the picture, as a circle or rounded square. Its own sound is not used. */
  presenter?: { file: string; box: PresenterBox };
};

/**
 * The filter that cuts the presenter video to a square of the box's size (cropped toward the top, where a face is), rounds its corners
 * with a one-pixel soft edge, and returns it as `[pres]`. A circle is a rounded square whose radius is half the side.
 */
export const presenterFilter = (inputIndex: number, box: PresenterBox): string => {
  const { width: side, cornerRadius: r } = box;
  const half = side / 2;
  const distance = `hypot(max(abs(X-${half})-${half - r},0),max(abs(Y-${half})-${half - r},0))`;
  return `[${inputIndex}:v]scale=${side}:${side}:force_original_aspect_ratio=increase,crop=${side}:${side}:(in_w-${side})/2:(in_h-${side})*0.15,`
    + `format=yuva420p,geq=lum='lum(X,Y)':cb='cb(X,Y)':cr='cr(X,Y)':a='255*clip(${r}-${distance}+0.5,0,1)'[pres]`;
};

export const buildExportArgs = (options: ReelExportOptions): string[] => {
  const { width, height, fps, totalSeconds } = options;
  const args = ['-y', '-v', 'error', '-nostdin', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${width}x${height}`, '-r', String(fps), '-i', 'pipe:0'];
  const sound = buildMixCommand(options.mix, { inputOffset: 1 });
  if (sound) for (const input of sound.inputs) args.push('-i', input);
  const presenterIndex = 1 + (sound ? sound.inputs.length : 0);
  if (options.presenter) args.push('-i', options.presenter.file);
  // The presenter goes over the picture and under the captions; when its video ends the picture shows alone.
  const base = options.presenter ? `${presenterFilter(presenterIndex, options.presenter.box)};[0:v][pres]overlay=${options.presenter.box.x}:${options.presenter.box.y}:eof_action=pass:format=auto,` : '[0:v]';
  const video = `${base}${options.captionsFile ? `${assFilter(options.captionsFile, options.fontsDir)},` : ''}format=yuv420p[vout]`;
  args.push('-filter_complex', sound ? `${video};${sound.filterComplex}` : video, '-map', '[vout]');
  if (sound) args.push('-map', sound.map, '-c:a', 'aac', '-b:a', '192k', '-ar', '48000');
  else args.push('-an');
  args.push(
    '-c:v', 'libx264', '-preset', 'medium', '-crf', String(options.crf ?? 20), '-pix_fmt', 'yuv420p', '-r', String(fps),
    '-t', String(Math.round(totalSeconds * 1000) / 1000), '-movflags', '+faststart', options.outPath,
  );
  return args;
};

/** The ASS file for the reel's captions, timed by the voice's word times. null when captions are off. */
export const buildReelCaptions = (track: ReelVoiceTrack, styleId: string | null, width: number, height: number, bundledFonts = false, measureLine?: StyledAssOptions['measureLine'], placement?: { position: CaptionPosition; offset?: number } | null): string | null => {
  if (!styleId || !track.words.length) return null;
  return formatCaptions(track.words, 'ass', { width, height, style: applyCaptionPlacement(getCaptionStyle(styleId), placement), title: 'Reel captions', bundledFonts, measureLine });
};
