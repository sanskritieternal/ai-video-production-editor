// A look drift hint (APP-150, part 4). The film look says the same colour, tone and edges for every shot, but a picture model drifts:
// one shot comes out warmer, flatter or darker than the rest. This file measures a few numbers from a picture's pixels and finds the
// shots that stand out from the others. It is a hint for the person, never a block, and it does not say which shot is "right":
// it compares the shots with the middle of the project's own shots. Pure functions on pixel data; the app samples the pictures.

export type FrameStats = {
  /** Mean brightness, 0 to 255. */
  luma: number;
  /** Spread of brightness (standard deviation), 0 to about 128: flat pictures are low, hard contrast is high. */
  contrast: number;
  /** Mean red minus mean blue, -255 to 255: positive is warm, negative is cool. */
  warmth: number;
  /** Mean colour saturation, 0 to 1. */
  saturation: number;
  /** Brightness of the four corners compared with the centre, 0 to about 2: well under 1 is a dark vignette. */
  corners: number;
};

/** Measures one picture from its RGBA pixels (4 numbers per pixel, row by row). */
export const frameStats = (rgba: ArrayLike<number>, width: number, height: number): FrameStats => {
  const pixels = Math.max(0, Math.floor(width) * Math.floor(height));
  if (pixels === 0 || rgba.length < pixels * 4) return { luma: 0, contrast: 0, warmth: 0, saturation: 0, corners: 1 };
  let sumL = 0; let sumLL = 0; let sumR = 0; let sumB = 0; let sumS = 0;
  let cornerSum = 0; let cornerN = 0; let centreSum = 0; let centreN = 0;
  const cw = Math.max(1, Math.round(width * 0.15)); const ch = Math.max(1, Math.round(height * 0.15));
  const x0 = Math.round(width * 0.25); const x1 = Math.round(width * 0.75); const y0 = Math.round(height * 0.25); const y1 = Math.round(height * 0.75);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const i = (y * width + x) * 4;
      const r = rgba[i]; const g = rgba[i + 1]; const b = rgba[i + 2];
      const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      sumL += l; sumLL += l * l; sumR += r; sumB += b;
      const max = Math.max(r, g, b); const min = Math.min(r, g, b);
      sumS += max === 0 ? 0 : (max - min) / max;
      const inCornerX = x < cw || x >= width - cw; const inCornerY = y < ch || y >= height - ch;
      if (inCornerX && inCornerY) { cornerSum += l; cornerN += 1; }
      if (x >= x0 && x < x1 && y >= y0 && y < y1) { centreSum += l; centreN += 1; }
    }
  }
  const luma = sumL / pixels;
  const variance = Math.max(0, sumLL / pixels - luma * luma);
  const centre = centreN ? centreSum / centreN : luma;
  const corner = cornerN ? cornerSum / cornerN : luma;
  return {
    luma,
    contrast: Math.sqrt(variance),
    warmth: (sumR - sumB) / pixels,
    saturation: sumS / pixels,
    corners: centre > 1 ? corner / centre : 1,
  };
};

export type DriftThresholds = { luma: number; contrast: number; warmth: number; saturation: number; corners: number };

/**
 * How far from the middle of the project's shots a picture may be before it is called out. Measured on real VEO Studio pictures
 * (2026-12-02): pictures of one scene under one look keep warmth within about 10 and saturation within about 0.04 of each other,
 * while a black-and-white look sits at saturation 0.06 against about 0.5 for colour. Brightness, contrast and corner brightness
 * change a lot from scene to scene (a night street against a bright room), so they are measured but NOT compared by default.
 */
export const DRIFT_THRESHOLDS: DriftThresholds = { luma: 70, contrast: 30, warmth: 35, saturation: 0.25, corners: 0.6 };

/** What the hint compares by default: the colour cast and the colour strength, the two things a film look sets for every scene alike. */
export const DEFAULT_DRIFT_METRICS = ['warmth', 'saturation'] as const;
export type DriftMetric = keyof FrameStats;

/** Fewer pictures than this cannot show which one stands out. */
export const MIN_SHOTS_FOR_DRIFT = 4;

const median = (values: number[]): number => {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
};

export type DriftFinding = { shot: number; reasons: string[] };
export type DriftReport = { checked: number; enough: boolean; findings: DriftFinding[]; middle?: FrameStats };

const describe = (metric: keyof FrameStats, value: number, middle: number): string => {
  const up = value > middle;
  switch (metric) {
    case 'luma': return up ? 'much brighter than the rest' : 'much darker than the rest';
    case 'contrast': return up ? 'much harder contrast than the rest' : 'much flatter than the rest';
    case 'warmth': return up ? 'much warmer than the rest' : 'much cooler than the rest';
    case 'saturation': return up ? 'much more colourful than the rest' : 'much less colourful than the rest';
    default: return up ? 'much lighter corners than the rest' : 'much darker corners than the rest';
  }
};

/** The shots whose picture stands out from the middle of the others, with the plain reasons. Needs at least four pictures. */
export const findLookDrift = (
  frames: Array<{ shot: number; stats: FrameStats }>,
  thresholds: DriftThresholds = DRIFT_THRESHOLDS,
  compare: ReadonlyArray<DriftMetric> = DEFAULT_DRIFT_METRICS,
): DriftReport => {
  if (frames.length < MIN_SHOTS_FOR_DRIFT) return { checked: frames.length, enough: false, findings: [] };
  const metrics = compare;
  const middle = Object.fromEntries((['luma', 'contrast', 'warmth', 'saturation', 'corners'] as const).map((metric) => [metric, median(frames.map((frame) => frame.stats[metric]))])) as FrameStats;
  const findings: DriftFinding[] = [];
  for (const frame of frames) {
    const reasons = metrics.filter((metric) => Math.abs(frame.stats[metric] - middle[metric]) > thresholds[metric]).map((metric) => describe(metric, frame.stats[metric], middle[metric]));
    if (reasons.length) findings.push({ shot: frame.shot, reasons });
  }
  return { checked: frames.length, enough: true, findings: findings.sort((a, b) => a.shot - b.shot), middle };
};

/** One line for the result. */
export const describeDriftReport = (report: DriftReport): string => {
  if (!report.enough) return `Only ${report.checked} picture${report.checked === 1 ? '' : 's'} to compare: at least ${MIN_SHOTS_FOR_DRIFT} are needed.`;
  if (!report.findings.length) return `${report.checked} pictures checked: none stands out from the others.`;
  return `${report.checked} pictures checked: ${report.findings.length} stand${report.findings.length === 1 ? 's' : ''} out. ${report.findings.map((f) => `Shot ${f.shot}: ${f.reasons.join(', ')}`).join('. ')}.`;
};
