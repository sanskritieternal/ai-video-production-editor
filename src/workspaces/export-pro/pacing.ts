/**
 * Pacing numbers of the timeline, counted from the clips (audit E-022): how long a shot lasts on average, how often the picture cuts,
 * where the picture goes black, how much of the film is spoken and where no sound clip plays. Nothing here is a guess or a model's
 * opinion: the same timeline always gives the same numbers, and each can be checked by hand. Pure code, so it runs under node's test runner.
 *
 * What counts as a shot: one picture clip (video or still) on a video track that is not muted, not disabled and not a text clip.
 * Clips stacked on several video tracks each count as a shot, so a project with many layers shows more shots than cuts; "cuts" counts
 * the distinct moments a picture clip starts after the first one.
 */
import type { MediaItem, TimelineClip, TimelineTrack } from '../../types';
import { isVoiceMedia } from './voiceClip.ts';

export type PacingNumbers = {
  shotCount: number;
  /** Seconds from the first picture clip's start to the last one's end. */
  spanSeconds: number;
  averageShotSeconds: number;
  medianShotSeconds: number;
  shortest: { seconds: number; name: string } | null;
  longest: { seconds: number; name: string } | null;
  /** Distinct moments the picture changes (a picture clip starts after the first one). */
  cuts: number;
  cutsPerMinute: number;
  shotsUnder2s: number;
  shotsOver8s: number;
  /** Stretches inside the picture where no picture clip plays, at least a tenth of a second. */
  blackGaps: { count: number; seconds: number };
  /** Share (0 to 1) of the picture's span in which a voice clip (one with word times or speech runs) plays. */
  speechShare: number;
  /** Seconds of the picture's span in which no clip on an audio track plays. */
  silentSeconds: number;
};

const MIN_GAP = 0.1;

type Interval = { start: number; end: number };

const union = (intervals: Interval[]): Interval[] => {
  const sorted = intervals.filter((i) => Number.isFinite(i.start) && Number.isFinite(i.end) && i.end > i.start).sort((a, b) => a.start - b.start);
  const out: Interval[] = [];
  for (const i of sorted) {
    const last = out[out.length - 1];
    if (last && i.start <= last.end) last.end = Math.max(last.end, i.end);
    else out.push({ start: i.start, end: i.end });
  }
  return out;
};

const overlapLength = (merged: Interval[], from: number, to: number) =>
  merged.reduce((sum, i) => sum + Math.max(0, Math.min(i.end, to) - Math.max(i.start, from)), 0);

const round = (value: number, places = 2) => Math.round(value * 10 ** places) / 10 ** places;

export const measurePacing = (clips: TimelineClip[], tracks: TimelineTrack[], media: MediaItem[]): PacingNumbers | null => {
  const trackById = new Map(tracks.map((track) => [track.id, track]));
  const mediaById = new Map(media.map((item) => [item.id, item]));
  const live = (clip: TimelineClip) => clip.disabled !== true && !trackById.get(clip.trackId)?.isMuted;
  const pictures = clips
    .filter((clip) => live(clip) && !clip.textConfig && trackById.get(clip.trackId)?.type === 'video')
    .filter((clip) => { const type = mediaById.get(clip.mediaId)?.type; return type === 'video' || type === 'image'; })
    .map((clip) => ({ clip, seconds: clip.end - clip.start, name: mediaById.get(clip.mediaId)?.name || clip.id }))
    .filter((shot) => Number.isFinite(shot.seconds) && shot.seconds > 0)
    .sort((a, b) => a.clip.start - b.clip.start);
  if (!pictures.length) return null;

  const first = pictures[0].clip.start;
  const last = Math.max(...pictures.map((shot) => shot.clip.end));
  const span = last - first;
  const lengths = pictures.map((shot) => shot.seconds).sort((a, b) => a - b);
  const middle = Math.floor(lengths.length / 2);
  const median = lengths.length % 2 ? lengths[middle] : (lengths[middle - 1] + lengths[middle]) / 2;
  const shortest = pictures.reduce((best, shot) => (shot.seconds < best.seconds ? shot : best), pictures[0]);
  const longest = pictures.reduce((best, shot) => (shot.seconds > best.seconds ? shot : best), pictures[0]);

  const starts = new Set(pictures.map((shot) => round(shot.clip.start, 3)));
  const cuts = Math.max(0, starts.size - 1);

  const covered = union(pictures.map((shot) => ({ start: shot.clip.start, end: shot.clip.end })));
  const gaps: number[] = [];
  for (let i = 1; i < covered.length; i += 1) {
    const gap = covered[i].start - covered[i - 1].end;
    if (gap >= MIN_GAP) gaps.push(gap);
  }

  const audioClips = clips.filter((clip) => live(clip) && !clip.textConfig && mediaById.get(clip.mediaId)?.type === 'audio' && trackById.get(clip.trackId)?.type === 'audio');
  // The same rule the music lowering uses (voiceClip.ts): word times, speech runs or a voice maker.
  const isVoice = (clip: TimelineClip) => isVoiceMedia(mediaById.get(clip.mediaId));
  const sound = union(audioClips.map((clip) => ({ start: clip.start, end: clip.end })));
  const voices = union(audioClips.filter(isVoice).map((clip) => ({ start: clip.start, end: clip.end })));

  return {
    shotCount: pictures.length,
    spanSeconds: round(span),
    averageShotSeconds: round(lengths.reduce((a, b) => a + b, 0) / lengths.length),
    medianShotSeconds: round(median),
    shortest: { seconds: round(shortest.seconds), name: shortest.name },
    longest: { seconds: round(longest.seconds), name: longest.name },
    cuts,
    cutsPerMinute: span > 0 ? round((cuts / span) * 60, 1) : 0,
    shotsUnder2s: lengths.filter((l) => l < 2).length,
    shotsOver8s: lengths.filter((l) => l > 8).length,
    blackGaps: { count: gaps.length, seconds: round(gaps.reduce((a, b) => a + b, 0)) },
    speechShare: span > 0 ? round(overlapLength(voices, first, last) / span, 3) : 0,
    silentSeconds: round(Math.max(0, span - overlapLength(sound, first, last))),
  };
};

const seconds = (value: number) => `${value.toFixed(value >= 10 ? 1 : 2).replace(/\.?0+$/, '')} s`;

/** The numbers as short lines for the Export page. */
export const pacingLines = (pacing: PacingNumbers): string[] => {
  const lines = [
    `${pacing.shotCount} ${pacing.shotCount === 1 ? 'shot' : 'shots'} in ${seconds(pacing.spanSeconds)} · average ${seconds(pacing.averageShotSeconds)} (middle ${seconds(pacing.medianShotSeconds)}) · ${pacing.cuts} ${pacing.cuts === 1 ? 'cut' : 'cuts'}, ${pacing.cutsPerMinute} per minute`,
  ];
  if (pacing.shortest && pacing.longest && pacing.shotCount > 1) {
    lines.push(`Shortest ${seconds(pacing.shortest.seconds)} (${pacing.shortest.name}) · longest ${seconds(pacing.longest.seconds)} (${pacing.longest.name})`);
  }
  if (pacing.shotsUnder2s || pacing.shotsOver8s) lines.push(`${pacing.shotsUnder2s} under 2 s · ${pacing.shotsOver8s} over 8 s`);
  if (pacing.blackGaps.count) lines.push(`${pacing.blackGaps.count} ${pacing.blackGaps.count === 1 ? 'stretch' : 'stretches'} with no picture (${seconds(pacing.blackGaps.seconds)} in all)`);
  lines.push(`Voices speak for ${Math.round(pacing.speechShare * 100)}% of the picture · ${seconds(pacing.silentSeconds)} with no sound clip`);
  return lines;
};
