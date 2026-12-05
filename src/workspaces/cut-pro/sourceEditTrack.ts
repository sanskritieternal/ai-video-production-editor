/**
 * Which track a source insert / overwrite goes to (APP-414).
 *
 * A *named* track (a gap that is being filled, a drop) is binding. The *active*
 * track is only a preference: importing audio or separating stems makes an audio
 * track the active one, and that must not stop a video edit while Video 1 is free.
 */
import { pickTargetTrack, type CutTrack } from './editOps.ts';

const article = (type: 'video' | 'audio') => (type === 'audio' ? 'an audio' : 'a video');

export function resolveSourceEditTrack<T extends CutTrack>(
    tracks: T[],
    trackType: 'video' | 'audio',
    wanted: { trackId?: string | null; activeTrackId?: string | null },
): { track: T | null; message: string } {
    const found = (track: T) => ({ track, message: '' });
    const refused = (message: string) => ({ track: null, message });

    if (wanted.trackId) {
        const named = tracks.find((entry) => entry.id === wanted.trackId);
        if (!named) return refused('The target track no longer exists.');
        if (named.type !== trackType) return refused(`The target track is ${article(named.type)} track; this media needs ${article(trackType)} track.`);
        if (named.isLocked) return refused('The target track is locked.');
        return found(named);
    }

    const picked = pickTargetTrack(tracks, trackType, wanted.activeTrackId ?? null) as T | null;
    if (picked) return found(picked);
    const sameType = tracks.filter((entry) => entry.type === trackType).length;
    return refused(`No unlocked ${trackType} track available: ${sameType ? `every ${trackType} track is locked (${sameType})` : `the sequence has no ${trackType} track`}.`);
}
