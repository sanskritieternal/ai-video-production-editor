// The original sound under a dub: where a dub is placed, the sound of the original clip is lowered (or muted), the way a
// voice-over is mixed. Nothing is separated or sent anywhere, so music and effects are lowered together with the original
// voice: separating them (Demucs) is a separate, paid step the Sound page has. The volume is set with keyframes on the original
// clip, which the preview and the export already follow; keyframes made here have ids starting "dub-duck-" so that placing
// the dub again replaces them and never touches keyframes the user made.
// Pure code, so it runs under node's test runner.
import type { Keyframe, TimelineClip } from '../types.ts';

export const DUCK = {
  /** What the original plays at under a dub line (a fraction of its own volume). */
  level: 0.15,
  /** Seconds the sound takes to go down before a line starts, and to come back after it ends. */
  attack: 0.15,
  release: 0.35,
} as const;

export const DUCK_ID_PREFIX = 'dub-duck-';
export type OriginalSoundMode = 'keep' | 'lower' | 'mute';
export const ORIGINAL_SOUND_LABELS: Record<OriginalSoundMode, string> = {
  keep: 'Keep the original sound',
  lower: 'Lower it under the dub',
  mute: 'Mute it',
};

export type Window = { start: number; end: number };

/** Lines that are close together share one dip, so the sound does not rise and fall between them. */
export const mergeWindows = (windows: Window[], gap: number = DUCK.attack + DUCK.release): Window[] => {
  const sorted = windows.filter((window) => Number.isFinite(window.start) && Number.isFinite(window.end) && window.end > window.start).sort((a, b) => a.start - b.start);
  const merged: Window[] = [];
  for (const window of sorted) {
    const last = merged[merged.length - 1];
    if (last && window.start - last.end < gap) last.end = Math.max(last.end, window.end);
    else merged.push({ ...window });
  }
  return merged;
};

const round = (value: number) => Math.round(value * 1000) / 1000;

/**
 * The volume keyframes of the original clip: down before each dub line (or run of close lines), up after it. Times are the
 * keyframe times the player uses: seconds since the clip's start, times its speed. `windows` are Timeline seconds.
 */
export const duckKeyframes = (
  windows: Window[],
  clip: Pick<TimelineClip, 'start' | 'end' | 'speed'>,
  options: { level?: number; base?: number } = {},
): Keyframe[] => {
  const level = Math.max(0, Math.min(1, options.level ?? DUCK.level));
  const base = Math.max(0, Math.min(1, options.base ?? 1));
  const speed = clip.speed && clip.speed > 0 ? clip.speed : 1;
  const length = Math.max(0, clip.end - clip.start);
  const out: Keyframe[] = [];
  const add = (time: number, value: number) => {
    const at = round(Math.max(0, Math.min(length, time)) * speed);
    const last = out[out.length - 1];
    if (last && Math.abs(last.time - at) < 1e-3) { out[out.length - 1] = { ...last, value }; return; }
    out.push({ id: `${DUCK_ID_PREFIX}${out.length + 1}`, time: at, value: round(value), property: 'volume', easing: 'linear' });
  };
  for (const window of mergeWindows(windows.map((entry) => ({ start: entry.start - clip.start, end: entry.end - clip.start })))) {
    if (window.end <= 0 || window.start >= length) continue;
    add(window.start - DUCK.attack, base);
    add(window.start, base * level);
    add(window.end, base * level);
    // A line that runs to the end of the clip has nothing to come back to.
    if (window.end < length) add(window.end + DUCK.release, base);
  }
  return out;
};

export type OriginalSoundResult = { clip: TimelineClip; note: string };

/**
 * The original clip with its sound set for a dub: "lower" puts the dips in, "mute" sets its volume to 0, "keep" takes the dips
 * out again. The clip's own volume keyframes (not made here) are never replaced: the clip is left as it is and the note says so.
 */
export const applyOriginalSound = (clip: TimelineClip, mode: OriginalSoundMode, windows: Window[]): OriginalSoundResult => {
  const own = (clip.keyframes || []).filter((frame) => frame.property === 'volume' && !frame.id.startsWith(DUCK_ID_PREFIX));
  const others = (clip.keyframes || []).filter((frame) => !(frame.property === 'volume' && frame.id.startsWith(DUCK_ID_PREFIX)));
  if (mode === 'keep') {
    const had = others.length !== (clip.keyframes || []).length;
    return { clip: { ...clip, keyframes: others.length ? others : undefined }, note: had ? 'The dips in the original sound were taken out.' : '' };
  }
  if (mode === 'mute') return { clip: { ...clip, volume: 0, keyframes: others.length ? others : undefined }, note: 'The original sound is muted.' };
  if (own.length) return { clip, note: 'The original clip has its own volume keyframes, so its sound was left as it is.' };
  const base = clip.volume && clip.volume > 0 ? clip.volume : 1;
  const frames = duckKeyframes(windows, clip, { base });
  return { clip: { ...clip, volume: base, keyframes: [...others, ...frames] }, note: frames.length ? `The original sound drops to ${Math.round(DUCK.level * 100)}% under the dub.` : 'No dub line falls inside the original clip.' };
};

const MODE_KEY = 'voice_studio_dub_original_v1';
/** What the user chose for the original sound under a dub (default: lower it). */
export const loadOriginalSoundMode = (): OriginalSoundMode => {
  try {
    const value = window.localStorage.getItem(MODE_KEY);
    return value === 'keep' || value === 'mute' || value === 'lower' ? value : 'lower';
  } catch { return 'lower'; }
};
export const saveOriginalSoundMode = (mode: OriginalSoundMode) => {
  try { window.localStorage.setItem(MODE_KEY, mode); } catch { /* storage blocked */ }
};

export const FADE_ID_PREFIX = 'music-fade-';

/** Volume keyframes that fade a clip up from silence at its start and down to silence at its end (seconds of the clip). Empty when no fade is asked. */
export const fadeKeyframes = (clip: Pick<TimelineClip, 'start' | 'end' | 'speed'>, options: { base: number; fadeIn?: number; fadeOut?: number }): Keyframe[] => {
  const speed = clip.speed && clip.speed > 0 ? clip.speed : 1;
  const length = Math.max(0, clip.end - clip.start);
  const base = Math.max(0, Math.min(1, options.base));
  const fadeIn = Math.max(0, Math.min(options.fadeIn ?? 0, length / 2));
  const fadeOut = Math.max(0, Math.min(options.fadeOut ?? 0, length / 2));
  const out: Keyframe[] = [];
  const add = (time: number, value: number) => out.push({ id: `${FADE_ID_PREFIX}${out.length + 1}`, time: round(time * speed), value: round(value), property: 'volume', easing: 'linear' });
  if (fadeIn > 0) { add(0, 0); add(fadeIn, base); }
  if (fadeOut > 0) { add(length - fadeOut, base); add(length, 0); }
  return out;
};

/** Puts two lists of volume keyframes into one list in time order. Where a fade and a dip meet at the same time, the lower value wins. */
export const mergeVolumeKeyframes = (first: Keyframe[], second: Keyframe[]): Keyframe[] => {
  const all = [...first, ...second].sort((a, b) => a.time - b.time);
  const out: Keyframe[] = [];
  for (const frame of all) {
    const last = out[out.length - 1];
    if (last && Math.abs(last.time - frame.time) < 1e-3) { if (frame.value < last.value) out[out.length - 1] = { ...frame, id: last.id }; continue; }
    out.push(frame);
  }
  return out.map((frame, index) => ({ ...frame, id: `${frame.id.replace(/-\d+$/, '')}-${index + 1}` }));
};
