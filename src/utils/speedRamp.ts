// Speed ramp arithmetic for the renderer (preview and inspector). The export uses electron/speed-ramp.js; the two
// must agree (speedRamp.test.ts compares them). See that file for the maths.

export type SpeedRampEase = 'linear' | 'ease-in' | 'ease-out';
export type SpeedRamp = { from: number; to: number; ease: SpeedRampEase };

export const MIN_RAMP_SPEED = 0.1;
export const MAX_RAMP_SPEED = 8;
const SEGMENTS = 24;
export const SPEED_RAMP_EASES: Array<{ id: SpeedRampEase; label: string }> = [
  { id: 'linear', label: 'Even' },
  { id: 'ease-in', label: 'Late (changes most near the end)' },
  { id: 'ease-out', label: 'Early (changes most near the start)' },
];

const clampSpeed = (value: unknown, fallback: number) => {
  const n = Number(value);
  return Math.min(MAX_RAMP_SPEED, Math.max(MIN_RAMP_SPEED, Number.isFinite(n) && n > 0 ? n : fallback));
};

/** A ramp with safe numbers, or null when `raw` is not one. */
export const normalizeSpeedRamp = (raw: unknown): SpeedRamp | null => {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Partial<SpeedRamp>;
  const ease: SpeedRampEase = r.ease === 'ease-in' || r.ease === 'ease-out' ? r.ease : 'linear';
  return { from: clampSpeed(r.from, 1), to: clampSpeed(r.to, 1), ease };
};

const easeOf = (ease: SpeedRampEase, u: number) => (ease === 'ease-in' ? u * u : ease === 'ease-out' ? 1 - (1 - u) * (1 - u) : u);
const speedAtU = (ramp: SpeedRamp, u: number) => ramp.from + (ramp.to - ramp.from) * easeOf(ramp.ease, Math.min(1, Math.max(0, u)));

const integrate = (ramp: SpeedRamp, a: number, b: number) => {
  const steps = 8;
  const h = (b - a) / steps;
  let sum = 1 / speedAtU(ramp, a) + 1 / speedAtU(ramp, b);
  for (let i = 1; i < steps; i += 1) sum += (i % 2 ? 4 : 2) / speedAtU(ramp, a + i * h);
  return (sum * h) / 3;
};

/** Source seconds into the clip and the output seconds they take, at 25 even steps of the source. */
export const speedRampTable = (ramp: SpeedRamp, sourceSeconds: number): Array<{ x: number; t: number }> => {
  const L = Math.max(0.001, Number(sourceSeconds) || 0);
  const table = [{ x: 0, t: 0 }];
  for (let i = 1; i <= SEGMENTS; i += 1) {
    table.push({ x: (L * i) / SEGMENTS, t: table[i - 1].t + L * integrate(ramp, (i - 1) / SEGMENTS, i / SEGMENTS) });
  }
  return table;
};

/** Seconds the whole source plays in. */
export const speedRampDuration = (ramp: SpeedRamp, sourceSeconds: number): number => speedRampTable(ramp, sourceSeconds)[SEGMENTS].t;

/** The same clip at one steady speed: source seconds divided by the output seconds. Used where one number is needed (keyframes). */
export const speedRampAverage = (ramp: SpeedRamp, sourceSeconds: number): number => Math.max(0.001, sourceSeconds) / speedRampDuration(ramp, sourceSeconds);

/** Where the playhead sits in the source, and how fast it is moving, `outputSeconds` after the clip starts. */
export const speedRampAt = (ramp: SpeedRamp, sourceSeconds: number, outputSeconds: number): { sourceOffset: number; speed: number } => {
  const table = speedRampTable(ramp, sourceSeconds);
  const tau = Math.max(0, Number(outputSeconds) || 0);
  if (tau >= table[SEGMENTS].t) return { sourceOffset: table[SEGMENTS].x, speed: ramp.to };
  let i = 0;
  while (i < SEGMENTS - 1 && tau > table[i + 1].t) i += 1;
  const a = table[i];
  const b = table[i + 1];
  const slope = (b.x - a.x) / (b.t - a.t);
  return { sourceOffset: a.x + (tau - a.t) * slope, speed: slope };
};
