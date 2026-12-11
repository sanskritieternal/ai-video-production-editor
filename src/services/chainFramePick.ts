// Which frame near the end of a clip should start the next one (plan 58). Pure scoring; chainFrameRead.ts reads the pixels.

export type GrayPicture = { width: number; height: number; data: Uint8Array | Uint8ClampedArray };
export type FrameScore = { brightness: number; sharpness: number };

export const CHAIN_FRAME_COUNT = 8;
export const CHAIN_FRAME_WINDOW_SECONDS = 1.5;

/** Times to look at: spread over the last second and a half, ending just before the very end. */
export const candidateTimes = (durationSeconds: number, count = CHAIN_FRAME_COUNT): number[] => {
  if (!Number.isFinite(durationSeconds) || durationSeconds <= 0) return [];
  const last = Math.max(0, durationSeconds - 0.05);
  const first = Math.max(0, durationSeconds - CHAIN_FRAME_WINDOW_SECONDS);
  if (count <= 1 || last <= first) return [last];
  return Array.from({ length: count }, (_, i) => first + ((last - first) * i) / (count - 1));
};

/** Brightness is the mean grey; sharpness is the variance of the Laplacian (low for motion blur and fades). */
export const scoreFrame = ({ width, height, data }: GrayPicture): FrameScore => {
  let total = 0;
  for (let i = 0; i < data.length; i += 1) total += data[i];
  const brightness = data.length ? total / data.length : 0;
  let sum = 0;
  let squares = 0;
  let count = 0;
  for (let y = 1; y < height - 1; y += 1) {
    for (let x = 1; x < width - 1; x += 1) {
      const i = y * width + x;
      const value = 4 * data[i] - data[i - 1] - data[i + 1] - data[i - width] - data[i + width];
      sum += value;
      squares += value * value;
      count += 1;
    }
  }
  const mean = count ? sum / count : 0;
  return { brightness, sharpness: count ? squares / count - mean * mean : 0 };
};

/**
 * The frames good enough to continue from, in time order: not faded to black or white, and not much blurrier than the
 * sharpest of the group. Empty when the end of the clip has nothing usable.
 */
export const usableFrames = (scores: FrameScore[]): number[] => {
  const brightest = Math.max(0, ...scores.map((s) => s.brightness));
  const lit = scores
    .map((score, index) => ({ score, index }))
    .filter(({ score }) => score.brightness >= Math.max(8, brightest * 0.4) && score.brightness <= 248 && score.sharpness >= 2);
  const sharpest = Math.max(0, ...lit.map(({ score }) => score.sharpness));
  return lit.filter(({ score }) => score.sharpness >= sharpest * 0.5).map(({ index }) => index);
};

/** The latest usable frame that is close to the sharpest one: near the end, so the next clip starts where this one stopped. */
export const bestFrame = (scores: FrameScore[]): number => {
  const usable = usableFrames(scores);
  const sharpest = Math.max(0, ...usable.map((i) => scores[i].sharpness));
  const good = usable.filter((i) => scores[i].sharpness >= sharpest * 0.75);
  return good.length ? good[good.length - 1] : -1;
};

export const CHAIN_CHOICE_PROMPT = (count: number) =>
  `These ${count} frames are the end of one video clip, in time order. The next clip will start from one of them. `
  + 'Choose the frame that is the best starting picture: sharp, faces whole with eyes open, no half-finished movement or glitches, and as late as possible. '
  + 'Reply with only the number of the frame, or 0 if none of them can be used.';

/** The model's reply as a position (0-based), -1 for "none", or null when the reply cannot be read. */
export const parseFrameChoice = (reply: string, count: number): number | null => {
  const match = String(reply || '').match(/\d+/);
  if (!match) return null;
  const value = Number(match[0]);
  return value >= 0 && value <= count ? value - 1 : null;
};
