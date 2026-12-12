/**
 * Ready-made shapes for building a set from code or from an agent (APP-718): rooms with doors
 * and windows, stairs, simple furniture and arrays of copies. Each builder returns plain parts
 * (box and plane primitives) that the commands add to the scene and group, so a room or a chair
 * moves as one object. Pure functions.
 *
 * Inputs use the Blender convention (X right, Y into the scene, Z up, metres, yaw in degrees
 * about Z, counter-clockwise from above). Outputs are three.js values (Y up) like the scene.
 */
import * as THREE from 'three';
import type { SetDesignAsset, SetDesignTransform } from '../types';
import { fromBlenderLocation } from './coords.ts';

const DEG = Math.PI / 180;
const r4 = (value: number) => { const r = Math.round(value * 10000) / 10000; return Object.is(r, -0) ? 0 : r; };
const finite = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);

export type Part = {
  name: string;
  primitive: 'box' | 'plane';
  position: SetDesignTransform;
  rotation: SetDesignTransform;
  scale: SetDesignTransform;
  material?: SetDesignAsset['material'];
};

export type Shape = { name: string; parts: Part[] };

const pos = (x: number, y: number, z: number): SetDesignTransform => fromBlenderLocation({ x, y, z });

/** A box given by its Blender-space centre and size (x, y, z), no turn. */
const box = (name: string, cx: number, cy: number, cz: number, sx: number, sy: number, sz: number, color?: string): Part => ({
  name,
  primitive: 'box',
  position: pos(cx, cy, cz),
  rotation: { x: 0, y: 0, z: 0 },
  // three scale: x stays, y (up) is Blender z, z (depth) is Blender y.
  scale: { x: r4(sx), y: r4(sz), z: r4(sy) },
  ...(color ? { material: { color } } : {}),
});

/** Turn finished parts about the vertical axis and move them to `origin` (Blender coordinates). */
const place = (parts: Part[], origin: { x: number; y: number; z: number }, yawDeg: number): Part[] => {
  const turn = new THREE.Matrix4().makeRotationY(yawDeg * DEG);
  const o = fromBlenderLocation(origin);
  return parts.map((part) => {
    const v = new THREE.Vector3(part.position.x, part.position.y, part.position.z).applyMatrix4(turn);
    return {
      ...part,
      position: { x: r4(v.x + o.x), y: r4(v.y + o.y), z: r4(v.z + o.z) },
      rotation: { x: part.rotation.x, y: r4(part.rotation.y + yawDeg), z: part.rotation.z },
    };
  });
};

// ---------------------------------------------------------------------------
// Rooms

export type WallSide = 'north' | 'south' | 'east' | 'west';
export const WALL_SIDES: WallSide[] = ['north', 'south', 'east', 'west'];

export type Opening = {
  wall: WallSide;
  kind: 'door' | 'window';
  /** Distance of the opening's centre from the middle of the wall, metres (positive = towards +X on north/south walls, +Y on east/west walls). */
  offset?: number;
  width?: number;
  height?: number;
  /** Height of the lower edge above the floor. Doors 0. */
  sill?: number;
};

export type RoomOptions = {
  width: number;
  depth: number;
  height?: number;
  wallThickness?: number;
  /** Centre of the floor, Blender coordinates. */
  origin?: { x: number; y: number; z: number };
  openings?: Opening[];
  ceiling?: boolean;
  floorColor?: string;
  wallColor?: string;
  name?: string;
};

const DOOR = { width: 0.9, height: 2.1, sill: 0 };
const WINDOW = { width: 1.2, height: 1.2, sill: 0.9 };

type Cut = { from: number; to: number; sill: number; top: number; kind: Opening['kind'] };

/** Pieces of one wall (along u from -len/2 to len/2) around its openings. */
const wallPieces = (len: number, height: number, cuts: Cut[]) => {
  const pieces: Array<{ from: number; to: number; bottom: number; top: number; label: string }> = [];
  let cursor = -len / 2;
  for (const cut of [...cuts].sort((a, b) => a.from - b.from)) {
    if (cut.from - cursor > 0.001) pieces.push({ from: cursor, to: cut.from, bottom: 0, top: height, label: 'Wall' });
    if (cut.sill > 0.001) pieces.push({ from: cut.from, to: cut.to, bottom: 0, top: cut.sill, label: 'Sill' });
    if (height - cut.top > 0.001) pieces.push({ from: cut.from, to: cut.to, bottom: cut.top, top: height, label: 'Lintel' });
    cursor = cut.to;
  }
  if (len / 2 - cursor > 0.001) pieces.push({ from: cursor, to: len / 2, bottom: 0, top: height, label: 'Wall' });
  return pieces;
};

export const buildRoom = (options: RoomOptions): Shape => {
  const { width, depth } = options;
  if (!finite(width) || !finite(depth) || width < 0.5 || depth < 0.5 || width > 200 || depth > 200) throw new Error('A room needs width and depth between 0.5 and 200 metres.');
  const height = finite(options.height) ? options.height : 2.6;
  const t = finite(options.wallThickness) ? options.wallThickness : 0.12;
  if (height < 0.5 || height > 50) throw new Error('Room height must be between 0.5 and 50 metres.');
  if (t < 0.01 || t > 2) throw new Error('Wall thickness must be between 0.01 and 2 metres.');
  const wallColor = options.wallColor || '#d8d4cc';
  const parts: Part[] = [{
    name: 'Floor',
    primitive: 'plane',
    position: pos(0, 0, 0.001),
    rotation: { x: 0, y: 0, z: 0 },
    scale: { x: r4(width / 2), y: 1, z: r4(depth / 2) },
    material: { color: options.floorColor || '#8a7a68' },
  }];
  const byWall: Record<WallSide, Cut[]> = { north: [], south: [], east: [], west: [] };
  for (const opening of options.openings || []) {
    if (!WALL_SIDES.includes(opening.wall)) throw new Error(`Opening wall must be ${WALL_SIDES.join(', ')}.`);
    const base = opening.kind === 'door' ? DOOR : WINDOW;
    const len = opening.wall === 'north' || opening.wall === 'south' ? width : depth;
    const w = finite(opening.width) ? opening.width : base.width;
    const h = finite(opening.height) ? opening.height : base.height;
    const sill = opening.kind === 'door' ? 0 : finite(opening.sill) ? opening.sill : base.sill;
    const offset = finite(opening.offset) ? opening.offset : 0;
    if (w <= 0.05 || h <= 0.05) throw new Error('An opening needs a width and height above 5 cm.');
    if (sill < 0 || sill + h > height + 0.0001) throw new Error(`A ${opening.kind} on the ${opening.wall} wall is taller than the room (${height} m).`);
    const from = offset - w / 2;
    const to = offset + w / 2;
    if (from < -len / 2 + 0.0001 || to > len / 2 - 0.0001) throw new Error(`A ${opening.kind} on the ${opening.wall} wall does not fit: the wall is ${len} m long.`);
    if (byWall[opening.wall].some((cut) => from < cut.to - 0.0001 && to > cut.from + 0.0001)) throw new Error(`Two openings overlap on the ${opening.wall} wall.`);
    byWall[opening.wall].push({ from, to, sill, top: sill + h, kind: opening.kind });
  }
  for (const side of WALL_SIDES) {
    const alongX = side === 'north' || side === 'south';
    const len = alongX ? width : depth;
    // Walls stand just outside the floor so the inside measures width x depth.
    const fixed = (side === 'north' || side === 'east' ? 1 : -1) * ((alongX ? depth : width) / 2 + t / 2);
    const label = side[0].toUpperCase() + side.slice(1);
    const cuts = byWall[side];
    let n = 0;
    for (const piece of wallPieces(len, height, cuts)) {
      n += 1;
      const mid = (piece.from + piece.to) / 2;
      const size = piece.to - piece.from;
      const rise = piece.top - piece.bottom;
      parts.push(alongX
        ? box(`${label} ${piece.label} ${n}`, mid, fixed, piece.bottom + rise / 2, size, t, rise, wallColor)
        : box(`${label} ${piece.label} ${n}`, fixed, mid, piece.bottom + rise / 2, t, size, rise, wallColor));
    }
    for (const cut of cuts.filter((c) => c.kind === 'window')) {
      // A thin glass pane in each window.
      const mid = (cut.from + cut.to) / 2;
      const w = cut.to - cut.from;
      const h = cut.top - cut.sill;
      const pane = alongX ? box(`${label} Glass`, mid, fixed, cut.sill + h / 2, w, 0.02, h) : box(`${label} Glass`, fixed, mid, cut.sill + h / 2, 0.02, w, h);
      pane.material = { color: '#a9c9e0', opacity: 0.25, transparent: true, roughness: 0.1 };
      parts.push(pane);
    }
  }
  if (options.ceiling) parts.push(box('Ceiling', 0, 0, height + t / 2, width + 2 * t, depth + 2 * t, t, '#e8e6e0'));
  return { name: options.name || 'Room', parts: place(parts, options.origin || { x: 0, y: 0, z: 0 }, 0) };
};

// ---------------------------------------------------------------------------
// Stairs

export type StairsOptions = {
  steps: number;
  /** Height of one step. */
  rise?: number;
  /** Depth of one step. */
  run?: number;
  width?: number;
  origin?: { x: number; y: number; z: number };
  /** Direction the stairs climb, degrees about Z: 0 climbs towards +Y. */
  yaw?: number;
  color?: string;
  name?: string;
};

export const buildStairs = (options: StairsOptions): Shape => {
  const steps = Math.round(options.steps);
  if (!finite(options.steps) || steps < 1 || steps > 100) throw new Error('Stairs need between 1 and 100 steps.');
  const rise = finite(options.rise) ? options.rise : 0.18;
  const run = finite(options.run) ? options.run : 0.28;
  const width = finite(options.width) ? options.width : 1;
  if (rise <= 0.01 || run <= 0.01 || width <= 0.05) throw new Error('rise, run and width must be positive.');
  const parts: Part[] = [];
  for (let i = 0; i < steps; i += 1) {
    const h = (i + 1) * rise;
    parts.push(box(`Step ${i + 1}`, 0, i * run + run / 2, h / 2, width, run, h, options.color || '#b9b4aa'));
  }
  return { name: options.name || 'Stairs', parts: place(parts, options.origin || { x: 0, y: 0, z: 0 }, options.yaw || 0) };
};

// ---------------------------------------------------------------------------
// Furniture

export const FURNITURE_TYPES = ['table', 'chair', 'bed', 'shelf', 'sofa', 'desk'] as const;
export type FurnitureType = (typeof FURNITURE_TYPES)[number];

export type FurnitureOptions = {
  type: FurnitureType;
  /** Width (X), depth (Y) and height (Z) override the defaults of the type. */
  width?: number;
  depth?: number;
  height?: number;
  origin?: { x: number; y: number; z: number };
  yaw?: number;
  color?: string;
  name?: string;
};

const DEFAULTS: Record<FurnitureType, { width: number; depth: number; height: number; color: string }> = {
  table: { width: 1.6, depth: 0.9, height: 0.75, color: '#8b6b4a' },
  desk: { width: 1.4, depth: 0.7, height: 0.74, color: '#a07c58' },
  chair: { width: 0.45, depth: 0.45, height: 0.9, color: '#7a5c3e' },
  bed: { width: 1.6, depth: 2.0, height: 0.6, color: '#c9c4bb' },
  shelf: { width: 0.9, depth: 0.3, height: 1.8, color: '#8b6b4a' },
  sofa: { width: 2.0, depth: 0.9, height: 0.85, color: '#5f6b7a' },
};

/** Four legs at the corners of a w x d rectangle, `inset` in from the edge. */
const legs = (w: number, d: number, h: number, thick: number, inset: number, color: string): Part[] => {
  const out: Part[] = [];
  let n = 0;
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
    n += 1;
    out.push(box(`Leg ${n}`, sx * (w / 2 - inset - thick / 2), sy * (d / 2 - inset - thick / 2), h / 2, thick, thick, h, color));
  }
  return out;
};

export const buildFurniture = (options: FurnitureOptions): Shape => {
  if (!FURNITURE_TYPES.includes(options.type)) throw new Error(`type must be ${FURNITURE_TYPES.join(', ')}.`);
  const d = DEFAULTS[options.type];
  const w = finite(options.width) ? options.width : d.width;
  const dp = finite(options.depth) ? options.depth : d.depth;
  const h = finite(options.height) ? options.height : d.height;
  if (w < 0.1 || dp < 0.1 || h < 0.1 || w > 20 || dp > 20 || h > 10) throw new Error('Furniture size must be between 0.1 and 20 metres.');
  const color = options.color || d.color;
  let parts: Part[] = [];
  switch (options.type) {
    case 'table':
    case 'desk': {
      const top = Math.min(0.05, h / 5);
      parts = [box('Top', 0, 0, h - top / 2, w, dp, top, color), ...legs(w, dp, h - top, 0.06, 0.04, color)];
      break;
    }
    case 'chair': {
      const seatH = h * 0.5;
      const seat = 0.04;
      parts = [
        box('Seat', 0, 0, seatH - seat / 2, w, dp, seat, color),
        ...legs(w, dp, seatH - seat, 0.04, 0, color),
        // The back stands on the -Y edge, so the chair faces +Y at yaw 0.
        box('Back', 0, -dp / 2 + 0.02, seatH + (h - seatH) / 2, w, 0.04, h - seatH, color),
      ];
      break;
    }
    case 'bed': {
      const frameH = h * 0.4;
      parts = [
        box('Frame', 0, 0, frameH / 2, w, dp, frameH, '#6e5a46'),
        box('Mattress', 0, 0.02, frameH + 0.1, w - 0.08, dp - 0.1, 0.2, color),
        box('Headboard', 0, -dp / 2 + 0.03, h / 2 + 0.1, w, 0.06, h - 0.1, '#6e5a46'),
        box('Pillow', 0, -dp / 2 + 0.3, frameH + 0.25, Math.min(0.6, w / 2.2), 0.35, 0.12, '#f0eee8'),
      ];
      break;
    }
    case 'shelf': {
      const side = 0.03;
      const levels = Math.max(2, Math.round(h / 0.4));
      parts = [
        box('Side L', -w / 2 + side / 2, 0, h / 2, side, dp, h, color),
        box('Side R', w / 2 - side / 2, 0, h / 2, side, dp, h, color),
        box('Back', 0, -dp / 2 + 0.005, h / 2, w - 2 * side, 0.01, h, color),
      ];
      for (let i = 0; i <= levels; i += 1) parts.push(box(`Board ${i + 1}`, 0, 0, side / 2 + (i * (h - side)) / levels, w - 2 * side, dp, side, color));
      break;
    }
    case 'sofa': {
      const seatH = h * 0.5;
      const arm = 0.18;
      parts = [
        box('Base', 0, 0.05, seatH / 2, w, dp - 0.1, seatH, color),
        box('Back', 0, -dp / 2 + 0.1, seatH + (h - seatH) / 2, w, 0.2, h - seatH, color),
        box('Arm L', -w / 2 + arm / 2, 0.05, (seatH + 0.2) / 2 + 0.05, arm, dp - 0.1, seatH + 0.1, color),
        box('Arm R', w / 2 - arm / 2, 0.05, (seatH + 0.2) / 2 + 0.05, arm, dp - 0.1, seatH + 0.1, color),
      ];
      break;
    }
  }
  const label = options.type[0].toUpperCase() + options.type.slice(1);
  return { name: options.name || label, parts: place(parts, options.origin || { x: 0, y: 0, z: 0 }, options.yaw || 0) };
};

// ---------------------------------------------------------------------------
// Arrays

export type ArrayOptions = {
  count: number;
  /** Straight array: offset between two copies, Blender coordinates. */
  offset?: { x: number; y: number; z: number };
  /** Circular array: copies are spread over `angle` degrees about this point (Blender), turning to face along. */
  around?: { x: number; y: number; z: number };
  /** Total angle of a circular array, default 360. */
  angle?: number;
};

type Placement = { position: SetDesignTransform; rotation: SetDesignTransform };

/**
 * Transforms of the copies of an array (not the original). A straight array adds `offset` per copy;
 * a circular array turns each copy about the vertical axis through `around`.
 */
export const arrayPlacements = (source: Placement, options: ArrayOptions): Placement[] => {
  const count = Math.round(options.count);
  if (!finite(options.count) || count < 2 || count > 500) throw new Error('count must be between 2 and 500 (it includes the original).');
  const out: Placement[] = [];
  if (options.around) {
    const centre = fromBlenderLocation(options.around);
    const total = finite(options.angle) ? options.angle : 360;
    // A full circle puts the last copy back on the first one, so spread over count steps; a partial arc over count - 1.
    const step = Math.abs(total) >= 360 ? total / count : total / (count - 1);
    for (let i = 1; i < count; i += 1) {
      const a = step * i;
      const turn = new THREE.Matrix4().makeRotationY(a * DEG);
      const v = new THREE.Vector3(source.position.x - centre.x, source.position.y - centre.y, source.position.z - centre.z).applyMatrix4(turn);
      out.push({
        position: { x: r4(centre.x + v.x), y: r4(centre.y + v.y), z: r4(centre.z + v.z) },
        rotation: { x: source.rotation.x, y: r4(source.rotation.y + a), z: source.rotation.z },
      });
    }
    return out;
  }
  if (!options.offset) throw new Error('Pass offset (a straight array) or around (a circular array).');
  const step = fromBlenderLocation(options.offset);
  if (step.x === 0 && step.y === 0 && step.z === 0) throw new Error('offset must not be zero.');
  for (let i = 1; i < count; i += 1) {
    out.push({
      position: { x: r4(source.position.x + step.x * i), y: r4(source.position.y + step.y * i), z: r4(source.position.z + step.z * i) },
      rotation: { ...source.rotation },
    });
  }
  return out;
};
