// Which rows of a long table to render (audit E-037, L-09): the rows near the visible part, plus a few above and below, and the empty height
// of the rest, so the scrollbar still means something. The row height is an estimate (rows differ a little); a queue of up to
// ROW_WINDOW_THRESHOLD rows is rendered in full.
export const ROW_WINDOW_THRESHOLD = 60;
export const ESTIMATED_ROW_HEIGHT = 112;
const OVERSCAN = 12;

export type RowWindow = { start: number; end: number; spaceAbove: number; spaceBelow: number };

export const visibleRowWindow = (total: number, scrollTop: number, viewportHeight: number, rowHeight = ESTIMATED_ROW_HEIGHT): RowWindow => {
  if (total <= ROW_WINDOW_THRESHOLD) return { start: 0, end: total, spaceAbove: 0, spaceBelow: 0 };
  const first = Math.floor(Math.max(0, scrollTop) / rowHeight);
  const count = Math.ceil(Math.max(1, viewportHeight) / rowHeight);
  const start = Math.max(0, Math.min(total - 1, first - OVERSCAN));
  const end = Math.min(total, first + count + OVERSCAN);
  return { start, end: Math.max(end, start + 1), spaceAbove: start * rowHeight, spaceBelow: Math.max(0, (total - Math.max(end, start + 1)) * rowHeight) };
};
