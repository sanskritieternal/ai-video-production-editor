import { DUCK, duckKeyframes } from '../services/voiceDuck.ts';
import type { ReelVoiceTrack } from './reelVoice.ts';
import { speechWindows } from './reelVoice.ts';

/**
 * The sound of a reel: the voice clips at their places, and an optional music bed that is lowered under the voice.
 * This file only plans (and writes the ffmpeg filter for the plan); the export runs it. Pure code.
 */

export type ReelMusic = { url: string; /** 0..1, the level of the bed where the voice is silent. */ level?: number };

export type ReelMixPlan = {
  totalSeconds: number;
  voice: Array<{ url: string; offset: number; duration: number }>;
  music?: { url: string; level: number; fadeIn: number; fadeOut: number; duck: Array<{ time: number; value: number }> };
};

export const MUSIC_DEFAULTS = { level: 0.32, fadeIn: 0.8, fadeOut: 1.5 } as const;

export const planReelMix = (track: ReelVoiceTrack, music?: ReelMusic | null): ReelMixPlan => {
  const plan: ReelMixPlan = {
    totalSeconds: track.totalSeconds,
    voice: track.clips.filter((clip) => clip.url).map((clip) => ({ url: clip.url, offset: clip.offset, duration: clip.duration })),
  };
  if (music?.url) {
    const level = Math.min(1, Math.max(0, music.level ?? MUSIC_DEFAULTS.level));
    // The keyframes are relative to the bed's own level (1 = full bed, DUCK.level of that under the voice).
    const keys = duckKeyframes(speechWindows(track), { start: 0, end: track.totalSeconds, speed: 1 }, { level: DUCK.level });
    plan.music = {
      url: music.url,
      level,
      fadeIn: MUSIC_DEFAULTS.fadeIn,
      fadeOut: Math.min(MUSIC_DEFAULTS.fadeOut, track.totalSeconds / 3),
      duck: [{ time: 0, value: 1 }, ...keys.map((key) => ({ time: key.time, value: key.value }))].sort((a, b) => a.time - b.time),
    };
  }
  return plan;
};

const sec = (value: number) => (Math.round(value * 1000) / 1000).toString();

/** A piecewise-linear volume curve as an ffmpeg expression of t, holding the first and last values outside the points. */
export const volumeExpression = (points: Array<{ time: number; value: number }>): string => {
  const sorted = points.slice().sort((a, b) => a.time - b.time);
  if (!sorted.length) return '1';
  const parts: string[] = [];
  for (let i = 0; i + 1 < sorted.length; i += 1) {
    const a = sorted[i];
    const b = sorted[i + 1];
    if (b.time <= a.time) continue;
    parts.push(`between(t,${sec(a.time)},${sec(b.time)})*(${sec(a.value)}+(${sec(b.value - a.value)})*(t-${sec(a.time)})/${sec(b.time - a.time)})`);
  }
  const first = sorted[0];
  const last = sorted[sorted.length - 1];
  parts.push(`lt(t,${sec(first.time)})*${sec(first.value)}`);
  parts.push(`gt(t,${sec(last.time)})*${sec(last.value)}`);
  return parts.join('+');
};

export type MixCommand = {
  /** Input files, in the order the filter refers to them (0 is the first voice clip). */
  inputs: string[];
  filterComplex: string;
  map: string;
};

/**
 * The ffmpeg graph for a plan: every voice clip delayed to its place, the music looped, trimmed to the reel, faded and lowered under the voice,
 * everything summed without ffmpeg's automatic level change (amix normalize=0) and kept from clipping.
 * Returns null when the plan has no sound at all. `inputOffset` is how many other inputs (the picture) come before the sound inputs.
 */
export const buildMixCommand = (plan: ReelMixPlan, options: { inputOffset?: number } = {}): MixCommand | null => {
  const base = options.inputOffset ?? 0;
  const inputs: string[] = [];
  const filters: string[] = [];
  const labels: string[] = [];
  plan.voice.forEach((clip, i) => {
    inputs.push(clip.url);
    const ms = Math.max(0, Math.round(clip.offset * 1000));
    filters.push(`[${base + i}:a]aresample=48000,aformat=channel_layouts=stereo,adelay=${ms}|${ms}[v${i}]`);
    labels.push(`[v${i}]`);
  });
  if (plan.music) {
    const index = base + inputs.length;
    inputs.push(plan.music.url);
    const total = sec(plan.totalSeconds);
    const fadeOutAt = sec(Math.max(0, plan.totalSeconds - plan.music.fadeOut));
    filters.push(
      `[${index}:a]aresample=48000,aformat=channel_layouts=stereo,aloop=loop=-1:size=2147483647,atrim=0:${total},asetpts=N/SR/TB,`
      + `volume=${sec(plan.music.level)},afade=t=in:st=0:d=${sec(plan.music.fadeIn)},afade=t=out:st=${fadeOutAt}:d=${sec(plan.music.fadeOut)},`
      + `volume='${volumeExpression(plan.music.duck)}':eval=frame[m]`,
    );
    labels.push('[m]');
  }
  if (!labels.length) return null;
  filters.push(`${labels.join('')}amix=inputs=${labels.length}:normalize=0:duration=longest,atrim=0:${sec(plan.totalSeconds)},alimiter=limit=0.95[aout]`);
  return { inputs, filterComplex: filters.join(';'), map: '[aout]' };
};
