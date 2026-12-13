/**
 * Layout helpers for a set (APP-714): align objects, spread them out evenly, and rest an object on
 * the floor or on top of another object. Pure functions over world boxes (three.js space, metres,
 * Y up); the answers are moves in the same space. Axes are named the Blender way (x, y, z with Z
 * up), like every other agent tool: Blender y is three.js -z and Blender z is three.js y.
 */
import type { SetDesignTransform } from '../types';
import type { Box } from './sceneSpatial.ts';

export type LayoutAxis = 'x' | 'y' | 'z';
export const LAYOUT_AXES: LayoutAxis[] = ['x', 'y', 'z'];
export type AlignMode = 'min' | 'center' | 'max';
export const ALIGN_MODES: AlignMode[] = ['min', 'center', 'max'];

export type Move = { id: string; delta: SetDesignTransform };

const r4 = (value: number) => Math.round(value * 10000) / 10000 + 0;

/** The range a box covers on a Blender axis. */
export const intervalOf = (box: Box, axis: LayoutAxis): { lo: number; hi: number } => {
  if (axis === 'x') return { lo: box.min.x, hi: box.max.x };
  if (axis === 'z') return { lo: box.min.y, hi: box.max.y };
  return { lo: -box.max.z, hi: -box.min.z };
};

/** A move of `amount` along a Blender axis, written in three.js space. */
export const axisMove = (axis: LayoutAxis, amount: number): SetDesignTransform => {
  if (axis === 'x') return { x: r4(amount), y: 0, z: 0 };
  if (axis === 'z') return { x: 0, y: r4(amount), z: 0 };
  return { x: 0, y: 0, z: r4(-amount) };
};

const pick = (range: { lo: number; hi: number }, mode: AlignMode) => (mode === 'min' ? range.lo : mode === 'max' ? range.hi : (range.lo + range.hi) / 2);

/**
 * Line the boxes up on one axis. `target` is the value they go to on that axis, or null to use
 * the extreme of all of them (lowest for min, highest for max, middle of the whole spread for center).
 */
export const alignMoves = (boxes: Array<{ id: string; box: Box }>, axis: LayoutAxis, mode: AlignMode, target: number | null = null): Move[] => {
  if (boxes.length < 1) throw new Error('Nothing to align.');
  const ranges = boxes.map((entry) => intervalOf(entry.box, axis));
  let goal = target;
  if (goal === null) {
    goal = pick({ lo: Math.min(...ranges.map((r) => r.lo)), hi: Math.max(...ranges.map((r) => r.hi)) }, mode);
  }
  return boxes.map((entry, index) => ({ id: entry.id, delta: axisMove(axis, goal! - pick(ranges[index], mode)) }));
};

/**
 * Spread the boxes along one axis so the gaps between neighbours are equal. The two outermost
 * boxes stay where they are. Needs at least three boxes.
 */
export const distributeMoves = (boxes: Array<{ id: string; box: Box }>, axis: LayoutAxis): Move[] => {
  if (boxes.length < 3) throw new Error('Distribute needs at least three objects.');
  const sorted = boxes
    .map((entry) => ({ ...entry, range: intervalOf(entry.box, axis) }))
    .sort((a, b) => (a.range.lo + a.range.hi) - (b.range.lo + b.range.hi));
  const first = sorted[0].range;
  const last = sorted[sorted.length - 1].range;
  const widths = sorted.reduce((sum, entry) => sum + (entry.range.hi - entry.range.lo), 0);
  const gap = (last.hi - first.lo - widths) / (sorted.length - 1);
  let cursor = first.lo;
  return sorted.map((entry) => {
    const width = entry.range.hi - entry.range.lo;
    const delta = cursor - entry.range.lo;
    cursor += width + gap;
    return { id: entry.id, delta: axisMove(axis, delta) };
  });
};

/**
 * Move a box straight down or up so its lowest point rests on `surfaceY` (the floor is 0, or the
 * top of another object). With `centreOn` the box is also centred over that box on the ground plane.
 */
export const restMove = (box: Box, surfaceY: number, centreOn?: Box): SetDesignTransform => {
  const move = { x: 0, y: surfaceY - box.min.y, z: 0 };
  if (centreOn) {
    move.x = (centreOn.min.x + centreOn.max.x) / 2 - (box.min.x + box.max.x) / 2;
    move.z = (centreOn.min.z + centreOn.max.z) / 2 - (box.min.z + box.max.z) / 2;
  }
  return { x: r4(move.x), y: r4(move.y), z: r4(move.z) };
};
