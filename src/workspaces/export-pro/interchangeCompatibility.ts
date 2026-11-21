import type { MediaItem, TimelineClip, TimelineTrack } from '../../types';
import type { InterchangeFormat } from './deliveryModel';

export type InterchangeCompatibility = {
    format: InterchangeFormat;
    targets: string[];
    verified: string;
    blockers: string[];
    warnings: string[];
};

type Project = { mediaItems: MediaItem[]; timelineClips: TimelineClip[]; timelineTracks: TimelineTrack[] };

const activeClips = ({ mediaItems, timelineClips, timelineTracks }: Project) => {
    const media = new Map(mediaItems.map((item) => [item.id, item]));
    const tracks = new Map(timelineTracks.map((track) => [track.id, track]));
    const soloVideo = timelineTracks.some((track) => track.type === 'video' && track.isSolo);
    const soloAudio = timelineTracks.some((track) => track.type === 'audio' && track.isSolo);
    return timelineClips.filter((clip) => {
        const item = media.get(clip.mediaId);
        const track = tracks.get(clip.trackId);
        if (!item || track?.isMuted) return false;
        if (item.type === 'audio') return !soloAudio || Boolean(track?.isSolo);
        return !soloVideo || Boolean(track?.isSolo);
    });
};

const unsupportedClipFeatures = (clips: TimelineClip[]) => {
    const features = new Set<string>();
    for (const clip of clips) {
        if (clip.transitionOut) features.add('transitions');
        if (clip.effect || (clip.effects?.length ?? 0) > 0 || (clip.fxStack?.length ?? 0) > 0) features.add('effects');
        if (Number(clip.speed || 1) !== 1) features.add('speed changes');
        if (clip.volume !== undefined && Number(clip.volume) !== 1) features.add('clip gain');
        if (clip.blendMode && clip.blendMode !== 'normal') features.add('blend modes');
        if (clip.textConfig || clip.subtitleSegment) features.add('titles or subtitles');
        const transform = clip.transform;
        if ((transform && (transform.scale !== 1 || transform.opacity !== 1 || transform.position.x !== 50 || transform.position.y !== 50 || Number(transform.rotation || 0) !== 0)) || clip.kenBurns) {
            features.add('transforms, opacity, or Ken Burns');
        }
    }
    return [...features];
};

const overlappingTracks = (clips: TimelineClip[]) => {
    const byTrack = new Map<string, TimelineClip[]>();
    for (const clip of clips) byTrack.set(clip.trackId, [...(byTrack.get(clip.trackId) || []), clip]);
    const result: string[] = [];
    for (const [trackId, entries] of byTrack) {
        const ordered = entries.slice().sort((a, b) => a.start - b.start || a.id.localeCompare(b.id));
        if (ordered.some((clip, index) => index > 0 && clip.start < ordered[index - 1].end)) result.push(trackId);
    }
    return result;
};

export function inspectInterchangeCompatibility(format: InterchangeFormat, project: Project): InterchangeCompatibility {
    const clips = activeClips(project);
    const blockers: string[] = [];
    const warnings: string[] = [];
    let targets: string[] = [];
    let verified = 'Generated structure is covered by automated tests; no target-application import was run on this machine.';

    if (format === 'fcpxml') {
        targets = ['Final Cut Pro 10.6+ (unverified)', 'DaVinci Resolve 18+ (unverified)'];
        const trackIds = new Set(clips.map((clip) => clip.trackId));
        if (trackIds.size > 1) blockers.push('FCPXML currently supports one active timeline track; export OTIO for a multi-track handoff.');
        if (overlappingTracks(clips).length) blockers.push('FCPXML currently does not preserve overlapping clips on the same track.');
        warnings.push('Adobe Premiere Pro is not a supported FCPXML target; Premiere expects a different XML interchange dialect.');
    } else if (format === 'otio') {
        targets = ['OpenTimelineIO 0.16+ readers', 'DaVinci Resolve OTIO importer (unverified)'];
        const overlaps = overlappingTracks(clips);
        if (overlaps.length) blockers.push(`OTIO cannot serialize overlaps on track${overlaps.length === 1 ? '' : 's'} ${overlaps.join(', ')} without changing timing.`);
    }

    if (format === 'fcpxml' || format === 'otio') {
        const unsupported = unsupportedClipFeatures(clips);
        if (unsupported.length) blockers.push(`This format does not preserve ${unsupported.join(', ')}. Bake or remove them before interchange export.`);
        warnings.push('Sequence markers are not included in this interchange version.');
    }

    if (!targets.length) {
        targets = ['Specialist VFX/colour tools; see the format label'];
        verified = 'Generated text is covered by automated structure tests; target-tool execution is outside NLE interchange verification.';
    }
    return { format, targets, verified, blockers, warnings };
}

export function assertInterchangeCompatible(format: InterchangeFormat, project: Project) {
    const report = inspectInterchangeCompatibility(format, project);
    if (report.blockers.length) throw new Error(`Interchange preflight failed: ${report.blockers.join(' ')}`);
    return report;
}
