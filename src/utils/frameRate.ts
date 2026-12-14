/**
 * The frame-rate model of a project: the real rates (23.976, 29.97, 59.94 are 24, 30 and 60 divided by 1.001), the timecode base they are
 * counted in, and drop-frame timecode (29.97 and 59.94 skip frame numbers, not frames, so the clock stays in step with the wall clock).
 */
export type FrameRate = {
  id: string;
  label: string;
  /** Exact frames per second. */
  fps: number;
  /** The whole number timecode counts to (24 for 23.976). */
  nominal: number;
  /** Drop-frame timecode applies (29.97 and 59.94 only). */
  canDropFrame: boolean;
};

const rate = (id: string, label: string, fps: number, nominal: number, canDropFrame = false): FrameRate => ({ id, label, fps, nominal, canDropFrame });

export const FRAME_RATES: FrameRate[] = [
  rate('23.976', '23.976 fps (film for video)', 24000 / 1001, 24),
  rate('24', '24 fps (cinema)', 24, 24),
  rate('25', '25 fps (PAL, Europe)', 25, 25),
  rate('29.97', '29.97 fps (NTSC)', 30000 / 1001, 30, true),
  rate('30', '30 fps', 30, 30),
  rate('48', '48 fps', 48, 48),
  rate('50', '50 fps', 50, 50),
  rate('59.94', '59.94 fps (NTSC high rate)', 60000 / 1001, 60, true),
  rate('60', '60 fps', 60, 60),
];

export const DEFAULT_FRAME_RATE_ID = '24';

export const getFrameRate = (id: unknown): FrameRate => {
  const key = typeof id === 'number' ? String(id) : typeof id === 'string' ? id : '';
  return FRAME_RATES.find((entry) => entry.id === key) ?? FRAME_RATES.find((entry) => entry.id === DEFAULT_FRAME_RATE_ID)!;
};

/** The closest known rate for a measured fps (a probe says 29.97003 or 23.976). */
export const nearestFrameRate = (fps: number): FrameRate => {
  if (!Number.isFinite(fps) || fps <= 0) return getFrameRate(DEFAULT_FRAME_RATE_ID);
  return FRAME_RATES.reduce((best, entry) => (Math.abs(entry.fps - fps) < Math.abs(best.fps - fps) ? entry : best), FRAME_RATES[0]);
};

export const frameDurationSeconds = (frameRate: FrameRate): number => 1 / frameRate.fps;

/** The time of the nearest frame boundary at or before `seconds` (edits land on frames, not between them). */
export const snapToFrame = (seconds: number, frameRate: FrameRate): number => Math.round(Math.max(0, seconds) * frameRate.fps) / frameRate.fps;

/**
 * The time to give a paused video element so it shows the frame at `seconds`. A time exactly on a frame boundary can land a hair before it
 * (the clip's own timestamps and the browser's rounding disagree) and show the frame before; so a time on a boundary is moved to the middle
 * of its frame. Any other time (a trim that is not on a frame) is returned as it is. For a paused seek only; playback and export keep the exact time.
 */
export const frameSeekTime = (seconds: number, fps: number): number => {
  if (!Number.isFinite(seconds) || !Number.isFinite(fps) || fps <= 0) return seconds;
  const position = seconds * fps;
  const frame = Math.round(position);
  return Math.abs(position - frame) < 0.01 ? (frame + 0.5) / fps : seconds;
};

const pad = (value: number) => String(Math.max(0, Math.floor(value))).padStart(2, '0');

/** Frame numbers skipped each minute in drop-frame: 2 at 29.97, 4 at 59.94. */
const dropFrames = (frameRate: FrameRate) => (frameRate.nominal === 60 ? 4 : 2);

/** Frame count to HH:MM:SS:FF, or HH:MM:SS;FF in drop-frame. */
export const framesToTimecode = (frames: number, frameRate: FrameRate, dropFrame = false): string => {
  let total = Math.max(0, Math.round(frames));
  const nominal = frameRate.nominal;
  const drop = dropFrame && frameRate.canDropFrame;
  if (drop) {
    const d = dropFrames(frameRate);
    const framesPer10Min = Math.round(frameRate.fps * 600);
    const framesPerMin = nominal * 60 - d;
    const tenMinutes = Math.floor(total / framesPer10Min);
    const rest = total % framesPer10Min;
    total += d * 9 * tenMinutes + (rest > d ? d * Math.floor((rest - d) / framesPerMin) : 0);
  }
  const ff = total % nominal;
  const totalSeconds = Math.floor(total / nominal);
  return `${pad(totalSeconds / 3600)}:${pad((totalSeconds / 60) % 60)}:${pad(totalSeconds % 60)}${drop ? ';' : ':'}${pad(ff)}`;
};

/** HH:MM:SS:FF (or ;FF) to a frame count, undoing the dropped numbers in drop-frame. */
export const timecodeToFrames = (timecode: string, frameRate: FrameRate): number | null => {
  const match = /^(\d+):(\d{1,2}):(\d{1,2})([:;])(\d{1,3})$/.exec(timecode.trim());
  if (!match) return null;
  const [hh, mm, ss, ff] = [match[1], match[2], match[3], match[5]].map(Number);
  const nominal = frameRate.nominal;
  if (ff >= nominal || mm > 59 || ss > 59) return null;
  let frames = (hh * 3600 + mm * 60 + ss) * nominal + ff;
  if (match[4] === ';' && frameRate.canDropFrame) {
    const d = dropFrames(frameRate);
    const totalMinutes = hh * 60 + mm;
    frames -= d * (totalMinutes - Math.floor(totalMinutes / 10));
  }
  return frames;
};

export const secondsToTimecode = (seconds: number, frameRate: FrameRate, dropFrame = false): string => framesToTimecode(Math.round(Math.max(0, seconds) * frameRate.fps), frameRate, dropFrame);

export const timecodeToSeconds = (timecode: string, frameRate: FrameRate): number | null => {
  const frames = timecodeToFrames(timecode, frameRate);
  return frames === null ? null : frames / frameRate.fps;
};

/** The fraction used by Final Cut XML and OTIO for one frame, for example 1001/30000s. */
export const frameDurationFraction = (frameRate: FrameRate): string => {
  const ntsc = Math.abs(frameRate.fps * 1.001 - frameRate.nominal) < 1e-9;
  return ntsc ? `1001/${frameRate.nominal * 1000}s` : `1/${frameRate.nominal}s`;
};

/** A frame rate and whether its timecode drops frame numbers: the pair a project saves as timelineFrameRate and timelineDropFrame. */
export type TimecodeBase = { rate: FrameRate; dropFrame: boolean };

/** The base a project's saved settings describe (an unknown id is 24 fps; drop-frame only counts where the rate allows it). */
export const timecodeBaseFromSettings = (id: unknown, dropFrame: unknown): TimecodeBase => {
  const rate = getFrameRate(id);
  return { rate, dropFrame: dropFrame === true && rate.canDropFrame };
};

/** A measured or typed whole frames-per-second value as a base: a known rate (29.97, 23.976 ...) is used exactly, any other rate is counted at its rounded whole number. */
export const timecodeBaseFromFps = (fps: number): TimecodeBase => {
  const known = nearestFrameRate(fps);
  if (Number.isFinite(fps) && fps > 0 && Math.abs(known.fps - fps) < 0.01) return { rate: known, dropFrame: false };
  const whole = Number.isFinite(fps) && fps >= 1 ? Math.round(fps) : 24;
  return { rate: { id: `custom-${whole}`, label: `${whole} fps`, fps: whole, nominal: whole, canDropFrame: false }, dropFrame: false };
};
