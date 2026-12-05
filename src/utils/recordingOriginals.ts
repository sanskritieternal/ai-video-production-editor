/**
 * The real-time (browser) export records what the preview player shows. For a proxy-backed video that is the smaller
 * preview copy, so the recording plays the original instead wherever this machine can play it (APP-411).
 */
import type { MediaItem, TimelineClip } from '../types.ts';

export type RecordingMedia = {
  mediaItems: MediaItem[];
  timelineClips: TimelineClip[];
  /** True when at least one clip now plays its original. */
  swapped: boolean;
  /** Names of the files that can only be recorded from their preview copy. */
  previewOnly: string[];
};

export const mediaForRecording = async (
  mediaItems: MediaItem[],
  timelineClips: TimelineClip[],
  range: { start: number; end: number },
  canPlay: (url: string) => Promise<boolean>,
): Promise<RecordingMedia> => {
  const used = new Set(timelineClips.filter((clip) => clip.end > range.start && clip.start < range.end).map((clip) => clip.mediaId));
  const originals = new Map<string, MediaItem>();
  const previewOnly: string[] = [];
  for (const item of mediaItems) {
    if (!used.has(item.id) || !item.proxyPreview || !item.sourceUrl) continue;
    // A new id, because the player keeps one element per media id.
    if (await canPlay(item.sourceUrl).catch(() => false)) originals.set(item.id, { ...item, id: `${item.id}::original`, url: item.sourceUrl, proxyPreview: false });
    else previewOnly.push(item.name);
  }
  if (!originals.size) return { mediaItems, timelineClips, swapped: false, previewOnly };
  return {
    mediaItems: [...mediaItems, ...originals.values()],
    timelineClips: timelineClips.map((clip) => (originals.has(clip.mediaId) ? { ...clip, mediaId: originals.get(clip.mediaId).id } : clip)),
    swapped: true,
    previewOnly,
  };
};

export const previewOnlyWarning = (names: string[]): string =>
  `Recorded from the 1280 px preview copy, because the original cannot be played here: ${names.join(', ')}. Use the FFmpeg export for full quality.`;

/** Whether this machine can show a picture from the video within a few seconds. */
export const canPlayVideo = (url: string, timeoutMs = 10_000): Promise<boolean> => new Promise((resolve) => {
  const video = document.createElement('video');
  const done = (ok: boolean) => { clearTimeout(timer); video.removeAttribute('src'); video.load(); resolve(ok); };
  const timer = setTimeout(() => done(false), timeoutMs);
  video.preload = 'auto';
  video.muted = true;
  video.onloadeddata = () => done(video.videoWidth > 0);
  video.onerror = () => done(false);
  video.src = url;
});
