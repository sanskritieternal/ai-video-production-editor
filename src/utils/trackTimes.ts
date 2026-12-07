// When the point tracker looks at the picture: where the follower clip (title, sticker) is over the source video clip (audit L-17).

export const TRACK_FPS = 10;
export const MAX_TRACK_FRAMES = 240;

type Span = { start: number; end: number; duration: number; sourceIn?: number; speed?: number };

/**
 * Times in seconds from the start of the follower (`local`, also the keyframe times) and the matching times in the source video (`sourceTime`).
 * Only moments where the source clip is under the follower are used.
 */
export const trackTimes = (follower: Pick<Span, 'start' | 'duration'>, source: Pick<Span, 'start' | 'end' | 'sourceIn' | 'speed'>): { local: number[]; sourceTime: number[] } => {
  const local: number[] = [];
  const sourceTime: number[] = [];
  for (let i = 0; i / TRACK_FPS <= follower.duration + 1e-6; i += 1) {
    if (local.length >= MAX_TRACK_FRAMES) break;
    const t = i / TRACK_FPS;
    const timeline = follower.start + t;
    if (timeline < source.start || timeline >= source.end) continue;
    local.push(Math.round(t * 1000) / 1000);
    sourceTime.push(Math.round(((source.sourceIn ?? 0) + (timeline - source.start) * (source.speed || 1)) * 1000) / 1000);
  }
  return { local, sourceTime };
};

/** The video clip a follower should track: the first other video clip that is under the follower's first moment, or null. */
export const pickSourceClip = <C extends { id: string; start: number; end: number; mediaId?: string }>(
  follower: { id: string; start: number },
  clips: C[],
  isVideo: (clip: C) => boolean,
): C | null => clips.find((clip) => clip.id !== follower.id && isVideo(clip) && follower.start >= clip.start && follower.start < clip.end) ?? null;
