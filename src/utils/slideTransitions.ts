// Directional transitions (whip pans and pushes): where each picture sits at a moment of the slide. Used by the
// preview player and the transition tiles. The export draws the same moves with ffmpeg (electron/export-extras.js);
// the names, directions and easing here must match that file.

export type SlideKind = { dx: number; dy: number; ease: 'whip' | 'smooth'; blur: boolean };

/**
 * `dx` / `dy`: the way the OUTGOING picture leaves, as a fraction of the canvas (+x right, +y down). The incoming
 * picture arrives from the opposite side. "Whip Pan Left" is the camera whipping left, so the picture streaks right.
 */
export const SLIDE_TRANSITIONS: Record<string, SlideKind> = {
  'Whip Pan Left': { dx: 1, dy: 0, ease: 'whip', blur: true },
  'Whip Pan Right': { dx: -1, dy: 0, ease: 'whip', blur: true },
  'Push Up': { dx: 0, dy: -1, ease: 'smooth', blur: false },
  'Push Down': { dx: 0, dy: 1, ease: 'smooth', blur: false },
  // The older Swipe Left and Whip Pan (APP-197): both pictures slide to the left, as the preview already drew them; the export now draws them too.
  'Swipe Left': { dx: -1, dy: 0, ease: 'smooth', blur: false },
  'Whip Pan': { dx: -1, dy: 0, ease: 'whip', blur: true },
};

export const isSlideTransition = (type: string | undefined | null): boolean => Boolean(type && SLIDE_TRANSITIONS[type]);

/** Eased progress 0..1. Whip: quintic in and out (a fast streak across the middle). Push: smoothstep. */
export const slideEase = (ease: SlideKind['ease'], progress: number): number => {
  const p = Math.min(1, Math.max(0, progress));
  if (ease === 'whip') return p < 0.5 ? 16 * p ** 5 : 1 - (2 - 2 * p) ** 5 / 2;
  return p * p * (3 - 2 * p);
};

export type SlideFrame = {
  /** Offset of each picture from its resting place, as a fraction of the canvas width (x) and height (y). */
  outgoing: { x: number; y: number };
  incoming: { x: number; y: number };
  /** 0..1: how much motion blur to draw (0 for pushes). Peaks in the middle of the slide. */
  blur: number;
};

/** The frame of a directional transition at `progress` (0..1), or null when `type` is not one. */
export const slideFrame = (type: string | undefined | null, progress: number): SlideFrame | null => {
  const kind = type ? SLIDE_TRANSITIONS[type] : undefined;
  if (!kind) return null;
  const e = slideEase(kind.ease, progress);
  return {
    outgoing: { x: kind.dx * e, y: kind.dy * e },
    incoming: { x: 0 - kind.dx * (1 - e), y: 0 - kind.dy * (1 - e) },
    blur: kind.blur ? Math.sin(Math.min(1, Math.max(0, progress)) * Math.PI) : 0,
  };
};
