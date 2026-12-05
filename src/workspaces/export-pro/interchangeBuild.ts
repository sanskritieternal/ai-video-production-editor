/**
 * Builds the text of one interchange file (FCPXML, OTIO, Nuke, Natron, VFX
 * handoff manifest, OCIO manifest) from delivery settings and the timeline,
 * the same way the Export page's interchange job does, but returns the text
 * instead of downloading it (MCP: export_ai_interchange).
 */
import type { MediaItem, TimelineClip, TimelineTrack } from '../../types';
import type { ExportColorProfile, ExportContainer, ExportVideoCodec } from '../../utils/exportSettings';
import { buildFcpxmlFromTimeline } from '../../utils/fcpxmlExport';
import { buildOpenTimelineIOFromTimeline } from '../../utils/openTimelineIOExport';
import { buildEdl } from '../../utils/edlExport';
import { buildXmeml } from '../../utils/xmemlExport';
import { isActiveDropFrame } from '../../utils/timecode';
import { buildSrt, buildVtt, cuesFromTimeline } from '../../utils/subtitleExport';
import { buildOpenColorIOManifest, type OpenColorIOConfigId } from '../../utils/openColorIO';
import { buildVfxHandoffManifest } from '../../utils/vfxHandoffManifest';
import { buildNatronPythonScriptFromVfxHandoffManifest, buildNukeScriptFromVfxHandoffManifest } from '../../utils/vfxScriptExport';
import { constrainVideo, sanitizeStem, INTERCHANGE_FORMATS, type DeliverySettings, type InterchangeFormat } from './deliveryModel';
import { assertInterchangeCompatible, type InterchangeCompatibility } from './interchangeCompatibility';

export type InterchangeFile = { format: InterchangeFormat; fileName: string; mimeType: string; text: string; note: string; compatibility: InterchangeCompatibility };

export function buildInterchangeFile(
  format: InterchangeFormat,
  settings: DeliverySettings,
  project: { mediaItems: MediaItem[]; timelineClips: TimelineClip[]; timelineTracks: TimelineTrack[] },
): InterchangeFile {
  const meta = INTERCHANGE_FORMATS.find((entry) => entry.id === format);
  if (!meta) throw new Error(`Unknown interchange format ${format}.`);
  const { mediaItems: media, timelineClips: clips, timelineTracks: tracks } = project;
  const compatibility = assertInterchangeCompatible(format, project);
  const video = constrainVideo(settings.video);
  const projectName = sanitizeStem(settings.filename);
  const fileName = `${projectName}.${meta.ext}`;
  const base = {
    projectName,
    filename: `${projectName}.${video.codec === 'prores' ? 'mov' : video.container}`,
    fps: video.fps,
    width: video.width,
    height: video.height,
    colorProfile: video.colorProfile as ExportColorProfile,
    bitDepth: video.bitDepth,
    videoCodec: video.codec as ExportVideoCodec,
    container: (video.codec === 'prores' ? 'mov' : video.container) as ExportContainer,
    ocioConfigId: settings.interchange.ocioConfigId as OpenColorIOConfigId,
    ocioConfigPath: settings.interchange.ocioConfigPath,
  };
  if (format !== 'ocio-manifest' && clips.length === 0) throw new Error('The timeline is empty.');
  if ((format === 'srt' || format === 'vtt') && cuesFromTimeline(clips).length === 0) throw new Error('There are no titles or subtitles on the timeline to write.');
  const timeline = { projectName, fps: video.fps, dropFrame: isActiveDropFrame(), width: video.width, height: video.height, mediaItems: media, timelineClips: clips, timelineTracks: tracks };
  const vfx = () => buildVfxHandoffManifest({ ...base, handleFrames: settings.interchange.vfxHandleFrames, mediaItems: media, timelineClips: clips, timelineTracks: tracks });
  switch (format) {
    case 'otio':
      return { format, fileName, mimeType: 'application/vnd.opentimelineio+json', text: buildOpenTimelineIOFromTimeline(timeline), note: 'OpenTimelineIO editorial/VFX handoff; target import is not verified on this machine.', compatibility };
    case 'xmeml':
      return { format, fileName, mimeType: 'application/xml', text: buildXmeml(timeline), note: 'Final Cut Pro 7 XML (xmeml 4) for Adobe Premiere Pro (File > Import), DaVinci Resolve and Avid; target import is not verified on this machine. Clips are plain cuts.', compatibility };
    case 'edl': {
      const edl = buildEdl({ title: projectName, fps: video.fps, dropFrame: isActiveDropFrame(), mediaItems: media, timelineClips: clips, timelineTracks: tracks });
      if (edl.events === 0) throw new Error('There are no video or audio clips on the timeline for an EDL.');
      return { format, fileName, mimeType: 'text/plain', text: edl.text, note: `CMX 3600 cut list, ${edl.events} event${edl.events === 1 ? '' : 's'} at ${video.fps} fps, first video and first audio track.${edl.skipped.length ? ` Left out: ${edl.skipped.join('; ')}.` : ''}`, compatibility: { ...compatibility, warnings: [...compatibility.warnings, ...edl.skipped.map((item) => `Not in the EDL: ${item}.`)] } };
    }
    case 'srt':
      return { format, fileName, mimeType: 'application/x-subrip', text: buildSrt(cuesFromTimeline(clips)), note: 'SubRip subtitles from the titles and subtitle clips on the timeline.', compatibility };
    case 'vtt':
      return { format, fileName, mimeType: 'text/vtt', text: buildVtt(cuesFromTimeline(clips)), note: 'WebVTT subtitles from the titles and subtitle clips on the timeline.', compatibility };
    case 'nuke':
      return { format, fileName, mimeType: 'text/plain', text: buildNukeScriptFromVfxHandoffManifest(vfx()), note: 'Nuke script with Read nodes, handles and OCIO notes.', compatibility };
    case 'natron':
      return { format, fileName, mimeType: 'text/x-python', text: buildNatronPythonScriptFromVfxHandoffManifest(vfx()), note: 'Natron Python script with project settings and Read nodes.', compatibility };
    case 'vfx-manifest':
      return { format, fileName, mimeType: 'application/json', text: vfx(), note: 'VFX handoff manifest for specialist tools; target import is not verified.', compatibility };
    case 'ocio-manifest':
      return { format, fileName, mimeType: 'application/json', text: buildOpenColorIOManifest(base), note: 'OCIO / ACES colour manifest.', compatibility };
    case 'fcpxml':
    default:
      return { format, fileName, mimeType: 'application/xml', text: buildFcpxmlFromTimeline(timeline), note: 'FCPXML 1.10 for Final Cut Pro and DaVinci Resolve; target import is not verified on this machine. Not for Premiere Pro.', compatibility };
  }
}
