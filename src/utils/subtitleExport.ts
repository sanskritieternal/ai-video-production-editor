/** SRT and WebVTT subtitle files from the titles and subtitle clips on the timeline. */
import type { TimelineClip } from '../types';

export type SubtitleCue = { start: number; end: number; text: string };

/** The timed text of the timeline: every title or subtitle clip with words in it, in time order. Disabled clips are left out. */
export const cuesFromTimeline = (clips: TimelineClip[]): SubtitleCue[] =>
  clips
    .filter((clip) => clip.disabled !== true && clip.textConfig && String(clip.textConfig.content ?? '').trim() && clip.end > clip.start)
    .map((clip) => ({ start: clip.start, end: clip.end, text: String(clip.textConfig!.content).replace(/\r\n?/g, '\n').trim() }))
    .sort((a, b) => a.start - b.start || a.end - b.end);

const two = (n: number) => String(n).padStart(2, '0');
const stamp = (seconds: number, separator: ',' | '.'): string => {
  const ms = Math.max(0, Math.round(seconds * 1000));
  return `${two(Math.floor(ms / 3600000))}:${two(Math.floor(ms / 60000) % 60)}:${two(Math.floor(ms / 1000) % 60)}${separator}${String(ms % 1000).padStart(3, '0')}`;
};

/** A blank line ends a cue in both formats, so one inside the text would split it; and "-->" must not appear in the text. */
const safe = (text: string) => text.replace(/\n{2,}/g, '\n').replace(/-->/g, '→');

export const buildSrt = (cues: SubtitleCue[]): string =>
  cues.map((cue, index) => `${index + 1}\n${stamp(cue.start, ',')} --> ${stamp(cue.end, ',')}\n${safe(cue.text)}\n`).join('\n');

export const buildVtt = (cues: SubtitleCue[]): string =>
  `WEBVTT\n\n${cues.map((cue) => `${stamp(cue.start, '.')} --> ${stamp(cue.end, '.')}\n${safe(cue.text)}\n`).join('\n')}`;
