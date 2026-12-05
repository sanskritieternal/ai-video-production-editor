// Which items of a long grid to render (Release 7, L-19). The grid has `columns` tiles per row and every row is `rowHeight` tall (the gap included).
// `scrolledPast` is how many pixels of the grid are above the visible area and `viewportHeight` how tall the visible area is. Only the rows in
// view plus a few above and below exist; the empty height of the rest is padding on the grid, so the scroll height does not change.
export const GRID_WINDOW_THRESHOLD = 120;
const OVERSCAN_ROWS = 3;

export type GridWindow = { start: number; end: number; padTop: number; padBottom: number };

export const visibleGridWindow = (total: number, columns: number, rowHeight: number, scrolledPast: number, viewportHeight: number): GridWindow => {
  if (total <= GRID_WINDOW_THRESHOLD || columns < 1 || rowHeight < 1) return { start: 0, end: total, padTop: 0, padBottom: 0 };
  const rows = Math.ceil(total / columns);
  const firstRow = Math.floor(Math.max(0, scrolledPast) / rowHeight);
  const visibleRows = Math.ceil(Math.max(1, viewportHeight) / rowHeight);
  const startRow = Math.max(0, Math.min(rows - 1, firstRow - OVERSCAN_ROWS));
  const endRow = Math.min(rows, Math.max(startRow + 1, firstRow + visibleRows + OVERSCAN_ROWS));
  return { start: startRow * columns, end: Math.min(total, endRow * columns), padTop: startRow * rowHeight, padBottom: Math.max(0, (rows - endRow) * rowHeight) };
};
