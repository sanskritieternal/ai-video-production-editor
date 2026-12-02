/**
 * Which moments of a video the tools look at, and what a run will cost. Pure.
 *
 * Frames sit at even intervals: the video is cut into `count` equal parts and the middle of each part is read, so the
 * first and the last frame are never a fade from or to black. The count has a hard cap (LIMITS.maxFrames), so a long
 * video costs the same as a short one.
 */
import { LIMITS } from './guards.ts';

export const clampFrameCount = (value: unknown): number => {
  const n = typeof value === 'number' && Number.isFinite(value) ? Math.round(value) : LIMITS.defaultFrames;
  return Math.min(LIMITS.maxFrames, Math.max(1, n));
};

/** Times in seconds, rounded to milliseconds, strictly inside [0, duration). Empty when the duration is not usable. */
export const planFrameTimes = (duration: number, count: number): number[] => {
  if (!Number.isFinite(duration) || duration <= 0) return [];
  const n = clampFrameCount(count);
  const times: number[] = [];
  for (let i = 0; i < n; i += 1) {
    const time = ((i + 0.5) * duration) / n;
    times.push(Math.round(Math.min(time, Math.max(0, duration - 0.05)) * 1000) / 1000);
  }
  return times;
};

/** A run of the master prompt: one caption request per frame and one request that merges them. */
export const planMasterRun = (duration: number, count: number) => {
  const times = planFrameTimes(duration, count);
  return { times, frames: times.length, requests: times.length + 1, pictures: times.length + Math.min(3, times.length) };
};

/** A run of the breakdown: the shots the model reads (capped), sent a few to a request. */
export const planBreakdownRun = (shotCount: number, useModel: boolean) => {
  const analysed = useModel ? Math.min(Math.max(0, shotCount), LIMITS.maxShotsAnalysed) : 0;
  const requests = Math.ceil(analysed / LIMITS.shotsPerRequest);
  return { analysed, requests, pictures: analysed, capped: useModel && shotCount > LIMITS.maxShotsAnalysed };
};

/** "1:05" for a time in seconds. */
export const formatClock = (seconds: number): string => {
  const total = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
};

/** "1:05.4": one decimal, for cut points. */
export const formatTimecode = (seconds: number): string => {
  const value = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const tenths = Math.round(value * 10);
  const whole = Math.floor(tenths / 10);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}.${tenths % 10}`;
};
