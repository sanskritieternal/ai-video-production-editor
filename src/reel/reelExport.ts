import { getCaptionStyle } from '../captionStyles/captionStyles.ts';
import { formatCaptions } from '../services/voiceTiming.ts';
import { buildMixCommand, type ReelMixPlan } from './reelMix.ts';
import { DATA_LOOKS } from './looks/dataLooks.ts';
import type { ReelLookId } from './reelTypes.ts';
import type { ReelVoiceTrack } from './reelVoice.ts';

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
  mix: ReelMixPlan;
  crf?: number;
};

export const buildExportArgs = (options: ReelExportOptions): string[] => {
  const { width, height, fps, totalSeconds } = options;
  const args = ['-y', '-v', 'error', '-nostdin', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${width}x${height}`, '-r', String(fps), '-i', 'pipe:0'];
  const sound = buildMixCommand(options.mix, { inputOffset: 1 });
  if (sound) for (const input of sound.inputs) args.push('-i', input);
  const video = `[0:v]${options.captionsFile ? `ass=${options.captionsFile},` : ''}format=yuv420p[vout]`;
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
export const buildReelCaptions = (track: ReelVoiceTrack, styleId: string | null, width: number, height: number): string | null => {
  if (!styleId || !track.words.length) return null;
  return formatCaptions(track.words, 'ass', { width, height, style: getCaptionStyle(styleId), title: 'Reel captions' });
};
