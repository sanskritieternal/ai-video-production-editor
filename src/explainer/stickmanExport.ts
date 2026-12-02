// Explainer videos (APP-157, step 5): the ffmpeg command for a stickman video. One clip for each scene, each fitted to the video's size and held or cut to the
// scene's length, joined in order, with the voice and the captions of the Reel Maker on top. A scene with no clip shows the plain ground for its length.
import { buildMixCommand, type ReelMixPlan } from '../reel/reelMix.ts';
import { assFilter } from '../captionStyles/assFilter.ts';

export type StickmanScene = {
  /** The clip's file, or null when the scene has none (the ground shows). */
  file: string | null;
  /** How long the scene is on screen. */
  seconds: number;
};

export type StickmanExportOptions = {
  outPath: string;
  width: number;
  height: number;
  fps: number;
  totalSeconds: number;
  scenes: StickmanScene[];
  /** The ground colour as #RRGGBB: the bars round a clip of another shape, and a scene with no clip. */
  background: string;
  captionsFile?: string;
  fontsDir?: string | null;
  mix: ReelMixPlan;
  crf?: number;
};

const colour = (hex: string): string => (/^#[0-9a-fA-F]{6}$/.test(hex) ? `0x${hex.slice(1)}` : '0xFFFFFF');
const secs = (value: number): string => String(Math.round(Math.max(0.05, value) * 1000) / 1000);

export const buildStickmanArgs = (options: StickmanExportOptions): string[] => {
  const { width, height, fps, totalSeconds, scenes } = options;
  if (!scenes.length) throw new Error('A stickman video needs at least one scene.');
  const ground = colour(options.background);
  const args = ['-y', '-v', 'error', '-nostdin'];
  const filters: string[] = [];
  let inputs = 0;
  scenes.forEach((scene, i) => {
    if (scene.file) {
      args.push('-i', scene.file);
      // Fitted without stretching, centred on the ground; a clip shorter than its scene holds its last picture, a longer one is cut.
      filters.push(`[${inputs}:v]fps=${fps},scale=${width}:${height}:force_original_aspect_ratio=decrease,pad=${width}:${height}:(ow-iw)/2:(oh-ih)/2:color=${ground},setsar=1,format=yuv420p,`
        + `tpad=stop_mode=clone:stop_duration=${secs(scene.seconds)},trim=duration=${secs(scene.seconds)},setpts=PTS-STARTPTS[s${i}]`);
      inputs += 1;
    } else {
      filters.push(`color=c=${ground}:s=${width}x${height}:r=${fps}:d=${secs(scene.seconds)},format=yuv420p,setsar=1[s${i}]`);
    }
  });
  const sound = buildMixCommand(options.mix, { inputOffset: inputs });
  if (sound) for (const input of sound.inputs) args.push('-i', input);
  const joined = scenes.map((_scene, i) => `[s${i}]`).join('');
  filters.push(`${joined}concat=n=${scenes.length}:v=1:a=0[base]`);
  filters.push(`[base]${options.captionsFile ? `${assFilter(options.captionsFile, options.fontsDir)},` : ''}format=yuv420p[vout]`);
  if (sound) filters.push(sound.filterComplex);
  args.push('-filter_complex', filters.join(';'), '-map', '[vout]');
  if (sound) args.push('-map', sound.map, '-c:a', 'aac', '-b:a', '192k', '-ar', '48000');
  else args.push('-an');
  args.push('-c:v', 'libx264', '-preset', 'medium', '-crf', String(options.crf ?? 20), '-pix_fmt', 'yuv420p', '-r', String(fps), '-t', String(Math.round(totalSeconds * 1000) / 1000), '-movflags', '+faststart', options.outPath);
  return args;
};
