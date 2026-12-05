/**
 * Final Cut Pro 7 XML ("xmeml" version 4): the interchange file Adobe Premiere Pro imports (File > Import) and that DaVinci Resolve,
 * Avid and others also read. FCPXML (the newer Final Cut dialect) is not read by Premiere.
 *
 * It carries one `<track>` per timeline track with the cuts, source in/out points, names, the media path and the sequence frame rate
 * (23.976, 29.97 and 59.94 are marked NTSC). Speed changes, effects, transitions, titles and transforms are not written; the clips
 * come through as plain cuts at normal speed.
 */
import type { MediaItem, TimelineClip, TimelineTrack } from '../types';
import { createTrackActivityResolver, escapeXml, resolveXmlMediaSource } from './fcpxmlExport.ts';
import { nearestFrameRate, timecodeToFrames, type FrameRate } from './frameRate.ts';

export type XmemlInput = {
  projectName?: string;
  fps?: number;
  dropFrame?: boolean;
  width?: number;
  height?: number;
  mediaItems: MediaItem[];
  timelineClips: TimelineClip[];
  timelineTracks?: TimelineTrack[];
};

const rateXml = (rate: FrameRate) => `<rate><timebase>${rate.nominal}</timebase><ntsc>${Math.abs(rate.fps * 1.001 - rate.nominal) < 1e-6 ? 'TRUE' : 'FALSE'}</ntsc></rate>`;

/** A media path as Premiere wants it: file://localhost/ followed by the encoded path. */
const toPathUrl = (source: string): string => {
  if (/^https?:/i.test(source)) return source;
  const path = source.replace(/^file:\/\/(localhost)?/i, '');
  const withSlash = path.startsWith('/') ? path : `/${path}`;
  return `file://localhost${withSlash.split('/').map((part, index) => (index === 0 ? part : encodeURIComponent(decodeURIComponentSafe(part)))).join('/')}`;
};
const decodeURIComponentSafe = (value: string) => { try { return decodeURIComponent(value); } catch { return value; } };

export const buildXmeml = (input: XmemlInput): string => {
  const rate = nearestFrameRate(Number(input.fps) > 0 ? Number(input.fps) : 30);
  const frame = (seconds: number) => Math.max(0, Math.round(seconds * rate.fps));
  const width = Math.max(16, Math.round(Number(input.width) || 1920));
  const height = Math.max(16, Math.round(Number(input.height) || 1080));
  const mediaById = new Map(input.mediaItems.map((item) => [item.id, item]));
  const activity = createTrackActivityResolver(input.timelineTracks);
  const tracks = (input.timelineTracks || []).slice();

  type Entry = { clip: TimelineClip; media: MediaItem; start: number; end: number; inPoint: number; outPoint: number };
  const entriesFor = (trackId: string): Entry[] => input.timelineClips
    .filter((clip) => clip.trackId === trackId && clip.disabled !== true && !clip.textConfig)
    .map((clip) => ({ clip, media: mediaById.get(clip.mediaId) }))
    .filter((pair): pair is { clip: TimelineClip; media: MediaItem } => Boolean(pair.media) && activity.isActive(pair.clip.trackId, pair.media!.type))
    .map(({ clip, media }) => {
      const start = frame(Number(clip.start) || 0);
      const end = Math.max(start + 1, frame(Number(clip.end) || 0));
      const inPoint = frame(Math.max(0, Number(clip.sourceIn) || 0));
      return { clip, media, start, end, inPoint, outPoint: inPoint + (end - start) };
    })
    .sort((a, b) => a.start - b.start || a.clip.id.localeCompare(b.clip.id));

  const fileIds = new Map<string, string>();
  const writtenFiles = new Set<string>();
  const fileXml = (media: MediaItem): string => {
    const id = fileIds.get(media.id) ?? `file-${fileIds.size + 1}`;
    fileIds.set(media.id, id);
    if (writtenFiles.has(id)) return `<file id="${id}"/>`;
    writtenFiles.add(id);
    const durationFrames = frame(Math.max(Number(media.duration) || 0, 1 / rate.fps));
    const isAudio = media.type === 'audio';
    const isImage = media.type === 'image';
    return `<file id="${id}"><name>${escapeXml(media.name || media.id)}</name><pathurl>${escapeXml(toPathUrl(resolveXmlMediaSource(media)))}</pathurl>${rateXml(rate)}<duration>${durationFrames}</duration><media>`
      + `${isAudio ? '' : `<video><samplecharacteristics>${rateXml(rate)}<width>${width}</width><height>${height}</height></samplecharacteristics></video>`}`
      + `${isImage ? '' : '<audio><samplecharacteristics><depth>16</depth><samplerate>48000</samplerate></samplecharacteristics><channelcount>2</channelcount></audio>'}`
      + '</media></file>';
  };

  let clipCounter = 0;
  const clipItem = (entry: Entry, kind: 'video' | 'audio', audioTrackIndex?: number) => {
    clipCounter += 1;
    return `<clipitem id="clipitem-${clipCounter}"><name>${escapeXml(entry.media.name || entry.clip.id)}</name><enabled>TRUE</enabled>`
      + `<duration>${frame(Math.max(Number(entry.media.duration) || 0, (entry.end - entry.start) / rate.fps))}</duration>${rateXml(rate)}`
      + `<start>${entry.start}</start><end>${entry.end}</end><in>${entry.inPoint}</in><out>${entry.outPoint}</out>`
      + `${fileXml(entry.media)}`
      + `${kind === 'audio' ? `<sourcetrack><mediatype>audio</mediatype><trackindex>${audioTrackIndex ?? 1}</trackindex></sourcetrack>` : ''}`
      + '</clipitem>';
  };

  let total = 0;
  const videoTracks: string[] = [];
  const audioTracks: string[] = [];
  let audioIndex = 0;
  for (const track of tracks) {
    const entries = entriesFor(track.id);
    if (entries.length === 0) continue;
    entries.forEach((entry) => { total = Math.max(total, entry.end); });
    if (track.type === 'audio') {
      audioIndex += 1;
      audioTracks.push(`<track>${entries.filter((entry) => entry.media.type === 'audio').map((entry) => clipItem(entry, 'audio', audioIndex)).join('')}</track>`);
    } else {
      const video = entries.filter((entry) => entry.media.type !== 'audio');
      if (video.length) videoTracks.push(`<track>${video.map((entry) => clipItem(entry, 'video')).join('')}</track>`);
    }
  }
  if (videoTracks.length === 0 && audioTracks.length === 0) throw new Error('No exportable clips found for XML export.');

  const dropFrame = Boolean(input.dropFrame) && rate.canDropFrame;
  // The sequence starts at 01:00:00:00 (01:00:00;00 in drop-frame, which is 107,892 frames at 29.97 and not 108,000).
  const startString = `01:00:00${dropFrame ? ';' : ':'}00`;
  const startFrame = timecodeToFrames(startString, rate) ?? Math.round(3600 * rate.nominal);
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE xmeml>
<xmeml version="4">
<sequence id="sequence-1"><name>${escapeXml(input.projectName || 'Timeline')}</name><duration>${total}</duration>${rateXml(rate)}`
    + `<timecode>${rateXml(rate)}<string>${startString}</string><frame>${startFrame}</frame><displayformat>${dropFrame ? 'DF' : 'NDF'}</displayformat></timecode>`
    + `<media><video><format><samplecharacteristics>${rateXml(rate)}<width>${width}</width><height>${height}</height><pixelaspectratio>square</pixelaspectratio><anamorphic>FALSE</anamorphic><fielddominance>none</fielddominance></samplecharacteristics></format>${videoTracks.join('')}</video>`
    + `<audio><numOutputChannels>2</numOutputChannels>${audioTracks.join('')}</audio></media></sequence>
</xmeml>
`;
};
