/**
 * The sections of the timeline as the monitor and the render bar both see them (plan 89). One place, so the key the bar renders
 * under is the key the monitor looks up.
 */
import type { MediaItem, TimelineClip, TimelineTrack } from '../types';
import { buildRenderSegments, type RenderSegment } from './renderSegments';

export function buildSequenceSegments(clips: TimelineClip[], tracks: TimelineTrack[], media: MediaItem[], width: number, height: number, fps: number): RenderSegment[] {
    return buildRenderSegments({
        clips: clips as never,
        tracks: tracks as never,
        media: media as never,
        sequence: { width: Math.round(width), height: Math.round(height), fps },
    });
}
