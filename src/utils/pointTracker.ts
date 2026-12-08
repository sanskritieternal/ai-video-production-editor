// Point tracker: follows one spot of a picture through a run of frames by template matching (audit E-034, D-017, L-17).
// Pure: takes grey frames and returns positions. Reading the frames from a video and using the track are done elsewhere.

export type GrayFrame = { width: number; height: number; data: Uint8Array | Uint8ClampedArray };

export type TrackedPoint = {
  /** Index of the frame in the list given. */
  index: number;
  x: number;
  y: number;
  /** 0 = the patch matches perfectly, 1 = nothing like it. */
  difference: number;
  /** True once the match got too poor to trust; every point after the first lost one is lost as well. */
  lost: boolean;
};

export type TrackOptions = {
  /** Half the size of the patch that is followed, in pixels of the frame (patch is 2*half+1 square). */
  half?: number;
  /** How far the point may move between two frames, in pixels of the frame. */
  search?: number;
  /** 0 keeps the first patch for ever (drifts less, fails when the object turns); 1 always uses the latest (follows change, drifts). */
  adapt?: number;
  /** Difference above which the match counts as lost. */
  lostAbove?: number;
};

const at = (frame: GrayFrame, x: number, y: number): number => {
  const cx = x < 0 ? 0 : x >= frame.width ? frame.width - 1 : x;
  const cy = y < 0 ? 0 : y >= frame.height ? frame.height - 1 : y;
  return frame.data[cy * frame.width + cx];
};

const cutPatch = (frame: GrayFrame, cx: number, cy: number, half: number): Float32Array => {
  const size = half * 2 + 1;
  const patch = new Float32Array(size * size);
  for (let dy = 0; dy < size; dy += 1) for (let dx = 0; dx < size; dx += 1) patch[dy * size + dx] = at(frame, cx - half + dx, cy - half + dy);
  return patch;
};

/** Mean absolute difference of a patch against the frame at a place, 0 to 1. */
const patchDifference = (patch: Float32Array, frame: GrayFrame, cx: number, cy: number, half: number): number => {
  const size = half * 2 + 1;
  let sum = 0;
  for (let dy = 0; dy < size; dy += 1) for (let dx = 0; dx < size; dx += 1) sum += Math.abs(patch[dy * size + dx] - at(frame, cx - half + dx, cy - half + dy));
  return sum / (size * size * 255);
};

/**
 * Follows the point `start` of frames[0] through the other frames. The result has one entry per frame; the first is the start itself.
 * Each step looks for the patch within `search` pixels of the last place and keeps the best match.
 */
export const trackPoint = (frames: GrayFrame[], start: { x: number; y: number }, options: TrackOptions = {}): TrackedPoint[] => {
  const { half = 8, search = 16, adapt = 0.3, lostAbove = 0.18 } = options;
  if (frames.length === 0) return [];
  let x = Math.round(start.x);
  let y = Math.round(start.y);
  let patch = cutPatch(frames[0], x, y, half);
  const out: TrackedPoint[] = [{ index: 0, x, y, difference: 0, lost: false }];
  let lost = false;
  for (let index = 1; index < frames.length; index += 1) {
    if (lost) { out.push({ index, x, y, difference: 1, lost: true }); continue; }
    const frame = frames[index];
    let bestX = x; let bestY = y; let best = Infinity;
    for (let dy = -search; dy <= search; dy += 1) {
      for (let dx = -search; dx <= search; dx += 1) {
        const difference = patchDifference(patch, frame, x + dx, y + dy, half);
        // A small push towards staying put breaks ties on flat areas.
        const score = difference + (Math.abs(dx) + Math.abs(dy)) * 1e-5;
        if (score < best) { best = score; bestX = x + dx; bestY = y + dy; }
      }
    }
    const difference = patchDifference(patch, frame, bestX, bestY, half);
    if (difference > lostAbove) { lost = true; out.push({ index, x, y, difference, lost: true }); continue; }
    x = bestX; y = bestY;
    if (adapt > 0) {
      const latest = cutPatch(frame, x, y, half);
      for (let i = 0; i < patch.length; i += 1) patch[i] = patch[i] * (1 - adapt) + latest[i] * adapt;
    }
    out.push({ index, x, y, difference, lost: false });
  }
  return out;
};
