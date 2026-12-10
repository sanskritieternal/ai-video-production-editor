/**
 * Arguments of the agent painting and selection tools (photo_paint, photo_selection_*): points are
 * given as fractions of the picture (0..1) unless `units` is "pixels". Pure, so it is unit tested.
 */
import type { Point } from './selection.ts';
import type { ToolId } from './tools.ts';

export const MAX_AGENT_STROKES = 100;
export const MAX_AGENT_POINTS = 2000;
/** Above this many points a call paints at once instead of stroke by stroke on screen. */
export const MAX_ANIMATED_POINTS = 300;
export const AGENT_PAINT_TOOLS = ['brush', 'eraser', 'dodge', 'burn', 'clone-stamp'] as const;
/** The preview of photo_view is laid on white, so see-through areas do not read as black. */
export const VIEW_BACKGROUND = '#ffffff';

export type DocSize = { width: number; height: number };
export type AgentStroke = { points: Point[]; size: number; hardness: number; opacity: number; flow: number; color: string | null };

const finite = (value: unknown): number | null => {
  const n = typeof value === 'number' ? value : typeof value === 'string' && value.trim() ? Number(value) : NaN;
  return Number.isFinite(n) ? n : null;
};

export const parsePoint = (raw: unknown, doc: DocSize, pixels: boolean): Point | null => {
  if (!Array.isArray(raw) || raw.length < 2) return null;
  const x = finite(raw[0]);
  const y = finite(raw[1]);
  if (x === null || y === null) return null;
  return pixels ? { x, y } : { x: x * doc.width, y: y * doc.height };
};

export const parsePoints = (raw: unknown, doc: DocSize, pixels: boolean, minimum: number, name = 'points'): Point[] => {
  const list = Array.isArray(raw) ? raw : [];
  if (list.length > MAX_AGENT_POINTS) throw new Error(`${name} takes at most ${MAX_AGENT_POINTS} points.`);
  const points = list.map((entry) => parsePoint(entry, doc, pixels));
  if (points.some((p) => !p)) throw new Error(`${name} must be a list of [x, y] numbers.`);
  if (points.length < minimum) throw new Error(`${name} needs at least ${minimum} point${minimum === 1 ? '' : 's'} [[x, y], …].`);
  return points as Point[];
};

export const parseColour = (value: unknown): string | null => {
  if (value === undefined || value === null || value === '') return null;
  const text = String(value).trim().replace(/^#?/, '#');
  if (!/^#[0-9a-f]{6}$/i.test(text)) throw new Error(`color must look like #rrggbb, got ${String(value)}.`);
  return text.toLowerCase();
};

/** 0..1; values above 1 are read as percent. */
const unit = (value: unknown, fallback: number): number => {
  const n = finite(value);
  return n === null ? fallback : Math.max(0, Math.min(1, n > 1 ? n / 100 : n));
};

/** A brush diameter in document pixels: a fraction of the long side, or pixels when above 1. */
export const brushPixels = (value: unknown, doc: DocSize, pixels: boolean, fallbackShare: number): number => {
  const long = Math.max(doc.width, doc.height);
  const n = finite(value);
  if (n === null || n <= 0) return Math.max(4, Math.round(long * fallbackShare));
  return Math.max(1, Math.min(long, pixels || n > 1 ? n : n * long));
};

export const parsePaintTool = (value: unknown): ToolId => {
  if (value === undefined || value === '') return 'brush';
  if (!(AGENT_PAINT_TOOLS as readonly string[]).includes(String(value))) throw new Error(`tool must be one of ${AGENT_PAINT_TOOLS.join(', ')}.`);
  return value as ToolId;
};

/** The strokes of one call; each stroke may override size, hardness, opacity, flow and colour. */
export const parseStrokes = (args: Record<string, unknown>, doc: DocSize, tool: ToolId): AgentStroke[] => {
  const raw = Array.isArray(args.strokes) ? args.strokes as Array<Record<string, unknown>> : [];
  if (!raw.length) throw new Error('strokes is required: [{ points: [[x, y], …], size?, color?, opacity? }].');
  if (raw.length > MAX_AGENT_STROKES) throw new Error(`At most ${MAX_AGENT_STROKES} strokes per call.`);
  const pixels = args.units === 'pixels';
  const soft = tool === 'dodge' || tool === 'burn';
  let total = 0;
  const strokes = raw.map((stroke) => {
    const points = parsePoints(stroke?.points, doc, pixels, 1, 'strokes[].points');
    total += points.length;
    return {
      points,
      size: brushPixels(stroke.size ?? args.size, doc, pixels, 0.02),
      hardness: unit(stroke.hardness ?? args.hardness, 0.6),
      opacity: unit(stroke.opacity ?? args.opacity, 1),
      flow: unit(stroke.flow ?? args.flow, soft ? 0.25 : 1),
      color: parseColour(stroke.color ?? args.color),
    };
  });
  if (total > MAX_AGENT_POINTS) throw new Error(`At most ${MAX_AGENT_POINTS} points per call.`);
  return strokes;
};

/** Evenly spaced points from a to b (excluding a), so a stroke is drawn without gaps. */
export const strokeSteps = (a: Point, b: Point, size: number): Point[] => {
  const steps = Math.max(1, Math.min(32, Math.round(Math.hypot(b.x - a.x, b.y - a.y) / Math.max(3, size * 0.5))));
  return Array.from({ length: steps }, (_, i) => ({ x: a.x + ((b.x - a.x) * (i + 1)) / steps, y: a.y + ((b.y - a.y) * (i + 1)) / steps }));
};
