/**
 * Mirrors the preflight checks of the FFmpeg renderer (electron/ffmpeg-handler.js buildRenderPlan)
 * so the Export page can warn before a job fails. Pure.
 */
import type { MediaItem, TimelineClip, TimelineTrack } from '../../types';

export type PreflightIssue = { clipId: string; message: string };

export const ffmpegPreflight = (clips: TimelineClip[], media: MediaItem[], tracks: TimelineTrack[]): PreflightIssue[] => {
    const byId = new Map(media.map((item) => [item.id, item]));
    const trackById = new Map(tracks.map((track) => [track.id, track]));
    const issues: PreflightIssue[] = [];
    for (const clip of clips) {
        const track = trackById.get(clip.trackId);
        if (track?.isMuted) continue;
        const item = byId.get(clip.mediaId);
        const name = item?.name || clip.id;
        const add = (message: string) => issues.push({ clipId: clip.id, message: `${name}: ${message}` });
        // Text clips are drawn by the export (drawtext), so they need no source file.
        if (clip.textConfig) continue;
        if (!item) { add('Media missing.'); continue; }
        if (item.type === 'audio') continue;
        // Blend modes are rendered by the export (blend filter on a neutral layer); only an unknown mode cannot be.
        const KNOWN_BLEND = ['normal', 'screen', 'overlay', 'multiply', 'darken', 'lighten', 'color-dodge', 'soft-light', 'difference'];
        if (clip.blendMode && !KNOWN_BLEND.includes(clip.blendMode)) add(`Blend mode "${clip.blendMode}" is not known to the FFmpeg export.`);
        // A custom clip LUT needs a usable 3D table to be written as a .cube file.
        if (clip.filters?.lut === 'custom' && Number(clip.filters?.lutIntensity) > 0) {
            const lut = clip.filters?.customLut;
            if (!lut || lut.is3d === false || !lut.data || (lut.data as ArrayLike<number>).length < Number(lut.size) ** 3 * 3) add('This custom LUT is not a usable 3D LUT, so the FFmpeg export cannot render it.');
        }
    }
    return issues;
};

/** Every transition the editor offers is drawn by the export (the white fades, zoom, glitch, flash and burn since 3.2.142, APP-197). */
const DRAWN_TRANSITIONS = /^(cross ?fade|fade to black|fade to white|dip to white|zoom in|swipe left|glitch cut|whip pan( left| right)?|push (up|down)|lightning flash|film burn|none|cut|hard cut)$/i;

/**
 * Things the export does differently from the Timeline, which are not failures: a transition kind the export does
 * not know (for example one from an older or newer project) is exported as a Cross Fade of the same length. Shown as
 * notes, and never blocks an export.
 */
export const ffmpegNotes = (clips: TimelineClip[], media: MediaItem[], tracks: TimelineTrack[]): string[] => {
    const byId = new Map(media.map((item) => [item.id, item]));
    const muted = new Set(tracks.filter((track) => track.isMuted).map((track) => track.id));
    const notes: string[] = [];
    for (const clip of clips) {
        if (muted.has(clip.trackId) || clip.textConfig) continue;
        const kind = String(clip.transitionOut?.type || '').trim();
        if (!kind || !(Number(clip.transitionOut?.duration) > 0) || DRAWN_TRANSITIONS.test(kind)) continue;
        notes.push(`${byId.get(clip.mediaId)?.name || clip.id}: the "${kind}" transition is exported as a Cross Fade of the same length.`);
    }
    return notes;
};
