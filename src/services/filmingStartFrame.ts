/**
 * Plan 52, P0-4: a video model that films from a start frame must never be called without one. Before this, a shot with no
 * frame was skipped without a word (a batch said "The provider gave no reason"), and a frame that could not be read went
 * out as an empty picture, so the clip was made from the words alone. Every Filming path (one shot, the batch, the
 * continuity re-film, the agent tools) goes through handleGenerateShotVideo, which asks this before any video request.
 */
export type StartFrameCheck = {
  /** The chosen model films from a start frame (not a text-only model). */
  needsStartFrame: boolean;
  /** A start frame was found: the shot's own frame, or (before the chain is resolved) a clip before it to chain from. */
  hasStartFrame: boolean;
  /** A references-only Burst Frame films from its reference pictures instead. */
  filmsFromReferences?: boolean;
};

/** The message to show, or null when the shot can be filmed. */
export const missingStartFrameMessage = (shotLabel: string, check: StartFrameCheck): string | null => {
  if (!check.needsStartFrame || check.hasStartFrame || check.filmsFromReferences) return null;
  return `Shot ${shotLabel} has no frame to start from, so it was not filmed and nothing was sent. Make its storyboard frame first, or pick a model that films from words only.`;
};

/** The same check once the frame has been read: an unreadable or empty picture counts as no frame. */
export const unreadableStartFrameMessage = (shotLabel: string, check: Omit<StartFrameCheck, 'hasStartFrame'> & { payload?: { base64?: string } | null }): string | null => {
  if (!check.needsStartFrame || check.filmsFromReferences || check.payload?.base64?.trim()) return null;
  return `Shot ${shotLabel}: its start frame could not be read, so it was not filmed and nothing was sent. Make the storyboard frame again and film it once more.`;
};
