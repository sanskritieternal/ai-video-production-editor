import { estimateWordTimings, normalizeWord, type Cue, type TimedWord } from '../services/voiceTiming.ts';
import { renderStyledAss, type StyledAssOptions } from './captionStylesAss.ts';
import type { CaptionStyle } from './captionStyleTypes.ts';

/**
 * Captions for the Export page: the project's subtitle clips (timeline clips that carry `subtitleSegment` words) turned into the cues of
 * a caption look, so the exported video can have the look burned in instead of the plain text line the export draws today.
 * Pure code: the export in the main process only has to write the ASS text this builds and add the ass filter.
 *
 * Times: a subtitle clip's words are in the time of the clip they were transcribed from, and the clip sits on the timeline at
 * `clip.start`, which is `groupBaseStart + startOffset`. So a word's place on the timeline is `clip.start - startOffset + word.start`,
 * and it stays right when the user drags the clip.
 */

export type SubtitleClipLike = {
  id?: string;
  start: number;
  end: number;
  textConfig?: { content?: string };
  subtitleSegment?: { startOffset?: number; words?: Array<{ text: string; start: number; end: number }> };
};

export type CaptionRange = { start: number; end: number };

type Group = { cue: Cue; words: TimedWord[] };

const oneLine = (text: unknown): string => String(text ?? '').replace(/\s+/g, ' ').trim();
const MIN = 0.05;

/** A subtitle clip has its words and some text; titles and chapter cards (text clips without words) are not captions. */
export const isSubtitleClip = (clip: SubtitleClipLike): boolean => Boolean(clip.subtitleSegment) && oneLine(clip.textConfig?.content).length > 0;

const sameWords = (a: string[], b: string[]): boolean => a.length === b.length && a.every((word, i) => normalizeWord(word) === normalizeWord(b[i]));

/**
 * One group per subtitle clip, in timeline order. With a range (a part of the timeline is exported) clips are cut to it and shifted so the
 * range starts at 0. When the user edited a clip's text so it no longer matches its words, the edited words are spread evenly over the clip
 * (the highlight is then approximate, never wrong text).
 */
export const exportCaptionGroups = (clips: SubtitleClipLike[], range?: CaptionRange | null): Group[] => {
  const shift = range ? range.start : 0;
  const groups: Group[] = [];
  for (const clip of clips.filter(isSubtitleClip).slice().sort((a, b) => a.start - b.start)) {
    const from = range ? Math.max(clip.start, range.start) : clip.start;
    const to = range ? Math.min(clip.end, range.end) : clip.end;
    if (!(to - from > MIN * 0.4)) continue;
    const text = oneLine(clip.textConfig?.content);
    const tokens = text.split(' ');
    const segment = clip.subtitleSegment!;
    const given = (segment.words ?? []).filter((word) => oneLine(word.text));
    const offset = segment.startOffset ?? given[0]?.start ?? 0;

    let words: TimedWord[];
    if (given.length && sameWords(given.map((word) => oneLine(word.text)), tokens)) {
      words = given.map((word, i) => ({ text: tokens[i], start: clip.start - offset + word.start, end: clip.start - offset + word.end }));
    } else {
      const spread = estimateWordTimings(text, Math.max(MIN, clip.end - clip.start));
      words = (spread.length ? spread : tokens.map((token, i) => ({ text: token, start: (i * (clip.end - clip.start)) / tokens.length, end: ((i + 1) * (clip.end - clip.start)) / tokens.length })))
        .map((word) => ({ text: word.text, start: clip.start + word.start, end: clip.start + word.end }));
    }

    const inside = words
      .filter((word) => word.end > from && word.start < to)
      .map((word) => {
        const start = Math.max(word.start, from);
        const end = Math.max(start + MIN, Math.min(word.end, to));
        return { text: word.text, start: Math.round((start - shift) * 1000) / 1000, end: Math.round((end - shift) * 1000) / 1000 };
      });
    if (!inside.length) continue;
    groups.push({ cue: { start: Math.round((from - shift) * 1000) / 1000, end: Math.round((to - shift) * 1000) / 1000, text: inside.map((word) => word.text).join(' ') }, words: inside });
  }
  // Two cues must not be on screen at once (they would be drawn on top of each other): a cue ends where the next one starts.
  for (let i = 0; i + 1 < groups.length; i += 1) {
    const next = groups[i + 1].cue.start;
    if (next < groups[i].cue.end) groups[i].cue.end = Math.max(groups[i].cue.start + MIN, next);
  }
  return groups;
};

/** The ASS text for the project's subtitle clips in a caption look, or null when there is nothing to burn in. */
export const buildExportAss = (clips: SubtitleClipLike[], style: CaptionStyle, options: StyledAssOptions & { range?: CaptionRange | null } = {}): string | null => {
  const groups = exportCaptionGroups(clips, options.range);
  if (!groups.length) return null;
  return renderStyledAss(groups, { width: options.width, height: options.height, title: options.title ?? 'Export captions', speakerLabels: false, bundledFonts: options.bundledFonts ?? options.arabicFonts, measureLine: options.measureLine }, style);
};

/** How many subtitle clips the export would burn in, for the page's note ("3 of the subtitle clips are outside the exported range"). */
export const countSubtitleClips = (clips: SubtitleClipLike[], range?: CaptionRange | null): { total: number; inRange: number } => {
  const subtitles = clips.filter(isSubtitleClip);
  return { total: subtitles.length, inRange: range ? subtitles.filter((clip) => clip.end > range.start && clip.start < range.end).length : subtitles.length };
};
