// Where things sit on a PDF page (APP-141): pdf.js text items become lines, a page set in two columns is read one column after the other,
// and footnotes at the foot of a page or column are taken out of the body. Pure code, so it runs under node's test runner.

/**
 * One line of a PDF page: its text, where it starts (x, from the left) and sits (y, from the bottom) and the size of its letters.
 * On a page read in columns a line also carries the run it belongs to (`flow`, a new one at every change of column) and the left edge of
 * its column (`margin`). A row of a table on a scan is marked `table`: it stays a line of its own.
 * `small` says whether a scanned line is set small beside the other lines of its own page; a line without it is judged by its size.
 */
export type PdfLine = { text: string; x: number; y: number; size: number; flow?: number; margin?: number; table?: boolean; small?: boolean };

/** A text item as pdf.js gives it. */
export type PdfItem = { str: string; transform: number[]; width?: number; height?: number };

/** Something with a place in a line: a text item, or a line the OCR found. */
export type PagePart = { text: string; x: number; right: number; size: number };
export type PageRow<T extends PagePart = PagePart> = { y: number; parts: T[] };

const quantile = (values: number[], q: number): number => { const s = [...values].sort((a, b) => a - b); return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * q))] : 0; };
const median = (values: number[]): number => quantile(values, 0.5);

// ---- columns -------------------------------------------------------------------------------------------------------------------

/** Each side of a gutter needs this many lines before a page is believed to have columns. */
const MIN_COLUMN_ROWS = 5;
/** A column is at least this share of the width of the text: a column of names, terms or page numbers is a table, not a column of prose. */
const MIN_COLUMN_SHARE = 0.3;
/** The usual line of a column fills at least this share of it. */
const MIN_COLUMN_FILL = 0.6;
/** This share of the lines of a column start at (about) its left edge. */
const MIN_ALIGNED = 0.6;

type Side = 'full' | 'left' | 'right' | 'both';

const sideOf = (parts: PagePart[], gutter: number, minGap: number): Side => {
  let leftEnd = Number.NEGATIVE_INFINITY;
  let rightStart = Number.POSITIVE_INFINITY;
  for (const part of parts) {
    if (part.x < gutter && part.right > gutter) return 'full';
    if (part.right <= gutter) leftEnd = Math.max(leftEnd, part.right); else rightStart = Math.min(rightStart, part.x);
  }
  if (leftEnd === Number.NEGATIVE_INFINITY) return 'right';
  if (rightStart === Number.POSITIVE_INFINITY) return 'left';
  return rightStart - leftEnd >= minGap ? 'both' : 'full';
};

/** A gutter is at least this many sizes of letter wide (the size of a line of OCR is its height, which is more than the em: scans pass a smaller factor, APP-552). */
export const GUTTER_GAP_EM = 0.9;

/** The x of the empty band between two columns of prose, or null when the page is not set that way. */
export const findGutter = (rows: PageRow[], gapFactor: number = GUTTER_GAP_EM): { gutter: number; minGap: number } | null => {
  const filled = rows.map((row) => ({ y: row.y, parts: row.parts.filter((part) => part.text.trim()) })).filter((row) => row.parts.length);
  if (filled.length < MIN_COLUMN_ROWS) return null;
  const all = filled.flatMap((row) => row.parts);
  const start = Math.min(...all.map((part) => part.x));
  const end = Math.max(...all.map((part) => part.right));
  const width = end - start;
  const size = median(all.map((part) => part.size)) || 10;
  const minGap = Math.max(6, size * gapFactor);
  if (!(width > size * 15)) return null;
  // The gutter is the x that the fewest lines run across; among equals, the middle of the longest stretch of them.
  const candidates: Array<{ x: number; full: number }> = [];
  const step = Math.max(1, size / 5);
  for (let x = start + width * MIN_COLUMN_SHARE; x <= end - width * MIN_COLUMN_SHARE; x += step) {
    let full = 0;
    let left = 0;
    let right = 0;
    for (const row of filled) {
      const side = sideOf(row.parts, x, minGap);
      if (side === 'full') full += 1;
      if (side === 'left' || side === 'both') left += 1;
      if (side === 'right' || side === 'both') right += 1;
    }
    if (left >= MIN_COLUMN_ROWS && right >= MIN_COLUMN_ROWS && full <= filled.length / 2) candidates.push({ x, full });
  }
  if (!candidates.length) return null;
  const fewest = Math.min(...candidates.map((candidate) => candidate.full));
  let best: number[] = [];
  let run: number[] = [];
  for (const candidate of candidates) {
    if (candidate.full !== fewest) { run = []; continue; }
    if (run.length && candidate.x - run[run.length - 1] > step * 1.5) run = [];
    run.push(candidate.x);
    if (run.length > best.length) best = [...run];
  }
  const gutter = best[Math.floor(best.length / 2)];
  // Both sides must look like columns of prose.
  const columnOf = (take: 'left' | 'right') => {
    const lines = filled
      .filter((row) => sideOf(row.parts, gutter, minGap) !== 'full')
      .map((row) => ({ y: row.y, parts: row.parts.filter((part) => (take === 'left' ? part.right <= gutter : part.x >= gutter)) }))
      .filter((row) => row.parts.length)
      .map((row) => ({ y: row.y, x: Math.min(...row.parts.map((part) => part.x)), right: Math.max(...row.parts.map((part) => part.right)) }));
    const edge = median(lines.map((line) => line.x));
    const columnWidth = quantile(lines.map((line) => line.right), 0.9) - edge;
    const prose = columnWidth >= width * MIN_COLUMN_SHARE
      && median(lines.map((line) => line.right - line.x)) >= columnWidth * MIN_COLUMN_FILL
      && lines.filter((line) => Math.abs(line.x - edge) <= size * 2.5).length >= lines.length * MIN_ALIGNED;
    return { prose, top: Math.max(...lines.map((line) => line.y)), bottom: Math.min(...lines.map((line) => line.y)) };
  };
  const left = columnOf('left');
  const right = columnOf('right');
  if (!left.prose || !right.prose) return null;
  // Side by side, not one above the other.
  const overlap = Math.min(left.top, right.top) - Math.max(left.bottom, right.bottom);
  if (overlap < 0.4 * Math.min(left.top - left.bottom, right.top - right.bottom)) return null;
  return { gutter, minGap };
};

/**
 * The lines of a page in the order they are read. A page of one column comes out from the top down. On a page of two columns the left column
 * comes first, then the right one; a line that runs across both (a title, a wide caption) ends the columns above it and is read in between.
 */
export const orderPageRows = <T extends PagePart>(rows: PageRow<T>[], build: (parts: T[], y: number) => PdfLine, gapFactor: number = GUTTER_GAP_EM): PdfLine[] => {
  const sorted = [...rows].sort((a, b) => b.y - a.y);
  const found = findGutter(sorted, gapFactor);
  if (!found) return sorted.map((row) => build(row.parts, row.y)).filter((line) => line.text);
  const { gutter, minGap } = found;
  const full: PdfLine[] = [];
  const left: PdfLine[] = [];
  const right: PdfLine[] = [];
  const out: PdfLine[] = [];
  let flow = 0;
  const flush = (lines: PdfLine[], column: boolean) => {
    if (!lines.length) return;
    const margin = column ? median(lines.map((line) => line.x)) : undefined;
    flow += 1;
    for (const line of lines) out.push(margin === undefined ? { ...line, flow } : { ...line, flow, margin });
    lines.length = 0;
  };
  const add = (into: PdfLine[], parts: T[], y: number) => { const line = build(parts, y); if (line.text) into.push(line); };
  for (const row of sorted) {
    const parts = row.parts.filter((part) => part.text.trim());
    if (!parts.length) continue;
    if (sideOf(parts, gutter, minGap) === 'full') {
      flush(left, true);
      flush(right, true);
      add(full, row.parts, row.y);
      continue;
    }
    flush(full, false);
    const leftParts = row.parts.filter((part) => part.right <= gutter);
    const rightParts = row.parts.filter((part) => part.x >= gutter);
    if (leftParts.length) add(left, leftParts, row.y);
    if (rightParts.length) add(right, rightParts, row.y);
  }
  flush(full, false);
  flush(left, true);
  flush(right, true);
  return out;
};

// ---- text items to lines ---------------------------------------------------------------------------------------------------------

const itemSize = (item: PdfItem): number => Math.abs(item.height || item.transform[3] || item.transform[0] || 10) || 10;

/** Items of one line, left to right, with a space where the gap between two is the width of one. */
const lineOfItems = (parts: Array<PagePart & { raw: string }>, y: number): PdfLine => {
  const sorted = [...parts].sort((a, b) => a.x - b.x);
  let text = '';
  let end = Number.NaN;
  for (const part of sorted) {
    if (text && Number.isFinite(end) && part.x - end > part.size * 0.2 && !/\s$/.test(text) && !/^\s/.test(part.raw)) text += ' ';
    text += part.raw;
    end = part.right;
  }
  // The size of a line is that of its longest piece, so a raised footnote mark or a drop cap at its start does not set it.
  const main = sorted.reduce((best, part) => (part.text.trim().length > best.text.trim().length ? part : best), sorted[0]);
  const first = sorted.find((part) => part.text.trim()) || sorted[0];
  return { text: text.replace(/\s+/g, ' ').trim(), x: first.x, y, size: main.size };
};

/** A page's text items as lines in reading order: items on one baseline make a line, and two columns are kept apart. */
export const pdfItemsToLines = (items: PdfItem[]): PdfLine[] => {
  const rows = new Map<number, Array<PagePart & { raw: string }>>();
  for (const item of items) {
    if (!item || typeof item.str !== 'string' || !Array.isArray(item.transform)) continue;
    const y = Math.round(item.transform[5]);
    // A baseline a point or two off belongs to the same line (a superscript, a drop cap).
    const key = [y, y - 1, y + 1, y - 2, y + 2].find((candidate) => rows.has(candidate)) ?? y;
    if (!rows.has(key)) rows.set(key, []);
    const x = item.transform[4];
    rows.get(key)!.push({ raw: item.str, text: item.str, x, right: x + (item.width || 0), size: itemSize(item) });
  }
  const placed = [...rows].map(([y, parts]) => ({ y, parts })).sort((a, b) => b.y - a.y);
  const tables = tableRows(placed);
  return orderPageRows(placed, (parts, y) => {
    const cells = tables.get(y);
    return cells ? { ...lineOfItems(parts, y), text: cells.map((cell) => lineOfItems(cell, y).text).join('; '), table: true } : lineOfItems(parts, y);
  });
};

// ---- tables ------------------------------------------------------------------------------------------------------------------------

/** Pieces further apart than this many sizes of letter are two cells and not two words. */
const CELL_GAP_EM = 1.6;
/** This many rows in a row with two or more cells are a table. */
const TABLE_MIN_ROWS = 3;
/** The cells of a table are mostly short; a list with its numbers set apart from long text is not a table. */
const SHORT_CELL = 24;
const SHORT_SHARE = 0.8;

/** The cells of a row: its pieces joined where they are only a word space apart. */
const cellsOf = <T extends PagePart>(parts: T[]): T[][] => {
  const cells: T[][] = [];
  let end = Number.NEGATIVE_INFINITY;
  for (const part of [...parts].filter((entry) => entry.text.trim()).sort((a, b) => a.x - b.x)) {
    if (cells.length && part.x - end <= part.size * CELL_GAP_EM) cells[cells.length - 1].push(part); else cells.push([part]);
    end = Math.max(end, part.right);
  }
  return cells;
};

/** The rows of a page that belong to a table, each with its cells, by their height on the page. A page of two columns of prose has none. */
const tableRows = <T extends PagePart>(rows: PageRow<T>[]): Map<number, T[][]> => {
  const found = new Map<number, T[][]>();
  if (findGutter(rows)) return found;
  const split = rows.map((row) => ({ y: row.y, cells: cellsOf(row.parts) })).filter((row) => row.cells.length);
  let from = 0;
  for (let i = 0; i <= split.length; i += 1) {
    if (i < split.length && split[i].cells.length >= 2) continue;
    const run = split.slice(from, i);
    from = i + 1;
    if (run.length < TABLE_MIN_ROWS) continue;
    const lengths = run.flatMap((row) => row.cells.map((cell) => cell.map((part) => part.text).join(' ').trim().length));
    if (lengths.filter((length) => length <= SHORT_CELL).length < lengths.length * SHORT_SHARE) continue;
    for (const row of run) found.set(row.y, row.cells);
  }
  return found;
};

// ---- footnotes ---------------------------------------------------------------------------------------------------------------------

/** A footnote is set in letters at most this share of the size of the text. */
const FOOTNOTE_SIZE = 0.85;
/** How a footnote starts: its number or sign before the words, or alone on its line (a raised mark). */
const FOOTNOTE_MARK = /^(?:\d{1,3}[.)\]]?\s*(?=[\p{L}"“‘'(\[])|[*†‡§¶]{1,3}\s*(?=\S)|(?:\d{1,3}|[*†‡§¶])$)/u;

const joinLines = (a: string, b: string) => (/[A-Za-z]-$/.test(a) && /^[a-z]/.test(b) ? a.slice(0, -1) + b : `${a} ${b}`);

/**
 * Takes the footnotes out of the pages. Only what can be told apart reliably is taken: a run of lines in clearly smaller letters at the foot
 * of a page or column, under text of the usual size, that starts with a footnote number or sign. `isFurniture` names a page number or running
 * footer, which may sit below the notes and is left where it is. Anything else (a footnote without a mark, a sidebar) stays in the text.
 */
export const takeFootnotes = (pages: PdfLine[][], isFurniture: (text: string) => boolean): { pages: PdfLine[][]; footnotes: string[] } => {
  const body = median(pages.flat().map((line) => line.size).filter((size) => size > 0));
  const footnotes: string[] = [];
  if (!body) return { pages, footnotes };
  // A scanned line says itself whether it is small for its page: pages of one scan are not all measured alike, so one figure for the whole book fails.
  const small = (line: PdfLine) => !line.table && (line.small ?? (line.size > 0 && line.size <= body * FOOTNOTE_SIZE));
  const cleaned = pages.map((page) => {
    const taken = new Set<PdfLine>();
    let from = 0;
    while (from < page.length) {
      let to = from + 1;
      while (to < page.length && page[to].flow === page[from].flow) to += 1;
      const run = page.slice(from, to);
      from = to;
      let end = run.length;
      while (end > 0 && !small(run[end - 1]) && isFurniture(run[end - 1].text)) end -= 1;
      // A page number in small letters under the notes: the last line only, so that a raised mark above a note is not mistaken for it.
      if (end > 0 && end === run.length && isFurniture(run[end - 1].text)) end -= 1;
      let begin = end;
      while (begin > 0 && small(run[begin - 1])) begin -= 1;
      while (begin < end && !FOOTNOTE_MARK.test(run[begin].text)) begin += 1;
      if (begin >= end) continue;
      // On a scan a raised number is often misread, so once one note shows its number the whole block of small lines above it is notes too.
      if (run[begin].small) while (begin > 0 && small(run[begin - 1])) begin -= 1;
      const notes = run.slice(begin, end);
      if (!page.some((line) => !small(line) && line.y > notes[0].y)) continue;
      let note = '';
      for (const line of notes) {
        const starts = FOOTNOTE_MARK.test(line.text);
        const markOnly = /^(?:\d{1,3}|[*†‡§¶])$/u.test(note);
        if (starts && note && !markOnly) { footnotes.push(note); note = ''; }
        note = note ? joinLines(note, line.text) : line.text;
        taken.add(line);
      }
      if (note) footnotes.push(note);
    }
    return taken.size ? page.filter((line) => !taken.has(line)) : page;
  });
  return { pages: cleaned, footnotes };
};
