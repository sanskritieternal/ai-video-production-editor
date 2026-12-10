/**
 * Put a speed ramp (start speed, end speed, shape) on one timeline clip, the way the Inspector does,
 * and set the clip length to match when there is room (cut_speed_ramp).
 */
import type { TimelineClip } from '../types.ts';
import { checkClipEnd } from './clipRoom.ts';
import { MAX_RAMP_SPEED, MIN_RAMP_SPEED, normalizeSpeedRamp, speedRampDuration, type SpeedRamp } from './speedRamp.ts';

export type SpeedRampRequest = { from?: unknown; to?: unknown; ease?: unknown; remove?: unknown; fit?: unknown };

export type SpeedRampResult = {
  clip: TimelineClip;
  ramp: SpeedRamp | null;
  sourceSeconds: number;
  /** Seconds the clip's picture takes with this ramp (without a ramp: the clip's own speed). */
  playsInSeconds: number;
  note?: string;
};

const speed = (value: unknown, name: string): number | undefined => {
  if (value === undefined || value === null || value === '') return undefined;
  const n = Number(value);
  if (!Number.isFinite(n) || n < MIN_RAMP_SPEED || n > MAX_RAMP_SPEED) throw new Error(`${name} must be between ${MIN_RAMP_SPEED} and ${MAX_RAMP_SPEED}.`);
  return n;
};

export const planSpeedRamp = (clip: TimelineClip, clips: ReadonlyArray<TimelineClip>, request: SpeedRampRequest): SpeedRampResult => {
  const sourceSeconds = Math.max(0.01, (clip.sourceOut ?? ((clip.sourceIn ?? 0) + clip.duration)) - (clip.sourceIn ?? 0));
  const previous = normalizeSpeedRamp(clip.speedRamp);
  let ramp: SpeedRamp | null = null;
  if (request.remove !== true) {
    const from = speed(request.from, 'from');
    const to = speed(request.to, 'to');
    if (request.ease !== undefined && !['linear', 'ease-in', 'ease-out'].includes(String(request.ease))) throw new Error('ease must be linear, ease-in or ease-out.');
    if (from === undefined && to === undefined && request.ease === undefined) throw new Error('Give from and to (speeds), ease, or remove: true.');
    ramp = normalizeSpeedRamp({
      from: from ?? previous?.from ?? 1,
      to: to ?? previous?.to ?? 1,
      ease: request.ease ?? previous?.ease ?? 'linear',
    });
  } else if (!previous) {
    throw new Error('This clip has no speed ramp.');
  }
  const playsInSeconds = ramp ? speedRampDuration(ramp, sourceSeconds) : sourceSeconds / (clip.speed > 0 ? clip.speed : 1);
  const next: TimelineClip = { ...clip, speedRamp: ramp ?? undefined };
  let note: string | undefined;
  if (request.fit !== false) {
    const end = clip.start + playsInSeconds;
    const room = checkClipEnd(clip, end, clips);
    if (room.ok === false) note = `Clip length not changed: the next clip on this track leaves ${room.room.toFixed(2)}s, and the picture takes ${playsInSeconds.toFixed(2)}s.`;
    else next.end = end;
  }
  return { clip: next, ramp, sourceSeconds, playsInSeconds, note };
};
