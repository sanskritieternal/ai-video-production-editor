// How far a clip's end can move later without running into the next clip on its track (APP-198).
type ClipSpan = { id: string; trackId: string; start: number; end: number };

/**
 * The start time of the nearest clip after `clip` on the same track, or null when nothing follows.
 * A clip that starts at or after this clip's end counts as following; a clip that already overlaps it does not.
 */
export const nextClipStart = (clip: ClipSpan, clips: ReadonlyArray<ClipSpan>): number | null => {
  let next: number | null = null;
  for (const other of clips) {
    if (other.id === clip.id || other.trackId !== clip.trackId) continue;
    if (other.start < clip.end - 0.001) continue;
    if (next === null || other.start < next) next = other.start;
  }
  return next;
};

export type EndChange = { ok: true } | { ok: false; nextStart: number; room: number };

/** Whether `clip` may end at `newEnd`: always when it gets shorter or nothing follows; otherwise only up to the next clip's start (a little slack for rounding). */
export const checkClipEnd = (clip: ClipSpan, newEnd: number, clips: ReadonlyArray<ClipSpan>): EndChange => {
  if (newEnd <= clip.end + 0.001) return { ok: true };
  const next = nextClipStart(clip, clips);
  if (next === null || newEnd <= next + 0.001) return { ok: true };
  return { ok: false, nextStart: next, room: Math.max(0, next - clip.start) };
};
