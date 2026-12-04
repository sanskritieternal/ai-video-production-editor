/**
 * CMX 3600 edit decision list: the cuts of the timeline as plain text that every editing and grading tool reads (Resolve, Premiere,
 * Avid, Baselight). It carries source and record timecodes and the clip names, not effects, transitions or titles.
 *
 * One list holds one video track and one audio track (the format has no layers), so this writes the first video track that has
 * clips and the first audio track, and says what was left out. Timecode is non-drop-frame at the given frame rate, with the
 * record side starting at 01:00:00:00 (the usual convention).
 */
import type { MediaItem, TimelineClip, TimelineTrack } from '../types';
import { nearestFrameRate, secondsToTimecode as frameRateTimecode } from './frameRate.ts';

export type EdlInput = {
  title?: string;
  fps: number;
  /** Drop-frame timecode (29.97 and 59.94 only). */
  dropFrame?: boolean;
  mediaItems: MediaItem[];
  timelineClips: TimelineClip[];
  timelineTracks: TimelineTrack[];
};

export type EdlResult = { text: string; events: number; skipped: string[] };

const pad = (n: number, width = 2) => String(Math.max(0, Math.floor(n))).padStart(width, '0');

/**
 * Timecode `HH:MM:SS:FF` (`HH:MM:SS;FF` in drop-frame) for a time in seconds. A known rate (23.976, 29.97, 59.94 included) is counted at its real
 * frame rate; any other rate is rounded to a whole number as before.
 */
export const secondsToTimecode = (seconds: number, fps: number, offsetSeconds = 0, dropFrame = false): string => {
  const total = Math.max(0, Math.max(0, seconds) + offsetSeconds);
  const known = nearestFrameRate(fps);
  if (Math.abs(known.fps - fps) < 0.01) return frameRateTimecode(total, known, dropFrame);
  const rate = Math.max(1, Math.round(fps));
  const frames = Math.round(total * rate);
  const frameInSecond = frames % rate;
  const wholeSeconds = Math.floor(frames / rate);
  return `${pad(Math.floor(wholeSeconds / 3600))}:${pad(Math.floor(wholeSeconds / 60) % 60)}:${pad(wholeSeconds % 60)}:${pad(frameInSecond)}`;
};

/** A reel name the format allows: up to 8 letters and digits. */
const reelName = (name: string, index: number): string => {
  const cleaned = String(name || '').replace(/\.[^.]+$/, '').replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 8);
  return cleaned || `AX${pad(index, 3)}`.slice(0, 8);
};

const comment = (text: string) => String(text || '').replace(/[\r\n]+/g, ' ').trim();

export const buildEdl = (input: EdlInput): EdlResult => {
  const { fps, mediaItems, timelineClips, timelineTracks } = input;
  const drop = Boolean(input.dropFrame);
  const mediaById = new Map(mediaItems.map((item) => [item.id, item]));
  const trackById = new Map(timelineTracks.map((track) => [track.id, track]));
  const skipped: string[] = [];

  const usable = timelineClips.filter((clip) => clip.disabled !== true && !clip.textConfig && mediaById.has(clip.mediaId) && !trackById.get(clip.trackId)?.isMuted);
  const trackOrder = (type: 'video' | 'audio') => timelineTracks.filter((track) => track.type === type).map((track) => track.id);
  const firstWithClips = (type: 'video' | 'audio') => trackOrder(type).find((id) => usable.some((clip) => clip.trackId === id && (mediaById.get(clip.mediaId)?.type === 'audio') === (type === 'audio')));
  const videoTrack = firstWithClips('video');
  const audioTrack = firstWithClips('audio');

  const lines: string[] = [`TITLE: ${comment(input.title || 'Sequence')}`, (input.dropFrame && nearestFrameRate(fps).canDropFrame && Math.abs(nearestFrameRate(fps).fps - fps) < 0.01) ? 'FCM: DROP FRAME' : 'FCM: NON-DROP FRAME', ''];
  let event = 0;
  const writeTrack = (trackId: string | undefined, kind: 'V' | 'A') => {
    if (!trackId) return;
    const clips = usable.filter((clip) => clip.trackId === trackId).sort((a, b) => a.start - b.start || a.id.localeCompare(b.id));
    clips.forEach((clip, index) => {
      const media = mediaById.get(clip.mediaId) as MediaItem;
      const speed = Number(clip.speed) > 0 ? Number(clip.speed) : 1;
      const recordLength = Math.max(0, clip.end - clip.start);
      const sourceIn = Math.max(0, Number(clip.sourceIn) || 0);
      const sourceLength = recordLength * speed;
      event += 1;
      const reel = reelName(media.name, event);
      lines.push(
        `${pad(event, 3)}  ${reel.padEnd(8)} ${kind.padEnd(5)} C        `
        + `${secondsToTimecode(sourceIn, fps, 0, drop)} ${secondsToTimecode(sourceIn + sourceLength, fps, 0, drop)} `
        + `${secondsToTimecode(clip.start, fps, 3600, drop)} ${secondsToTimecode(clip.end, fps, 3600, drop)}`,
      );
      if (Math.abs(speed - 1) > 0.0001) lines.push(`M2   ${reel.padEnd(8)} ${(fps * speed).toFixed(1).padStart(5, '0')}                ${secondsToTimecode(sourceIn, fps, 0, drop)}`);
      lines.push(`* FROM CLIP NAME: ${comment(media.name)}`);
      lines.push('');
      void index;
    });
  };
  writeTrack(videoTrack, 'V');
  writeTrack(audioTrack, 'A');

  const extraVideo = trackOrder('video').filter((id) => id !== videoTrack && usable.some((clip) => clip.trackId === id));
  const extraAudio = trackOrder('audio').filter((id) => id !== audioTrack && usable.some((clip) => clip.trackId === id));
  if (extraVideo.length) skipped.push(`${extraVideo.length} more video track${extraVideo.length === 1 ? '' : 's'} (an EDL holds one; export each separately or use OpenTimelineIO)`);
  if (extraAudio.length) skipped.push(`${extraAudio.length} more audio track${extraAudio.length === 1 ? '' : 's'}`);
  if (timelineClips.some((clip) => clip.textConfig && clip.disabled !== true)) skipped.push('titles and subtitles (use the SRT or VTT export)');
  if (timelineClips.some((clip) => clip.transitionOut)) skipped.push('transitions (written as cuts)');
  return { text: `${lines.join('\n').replace(/\n+$/, '')}\n`, events: event, skipped };
};
