// The offline OCR of scanned PDFs, the part that needs no app (3.2.123): what Tesseract gives for a page (its lines with where they sit) is turned into the lines
// the PDF reader works from, so a scanned book is cut into paragraphs and chapters by the same rules as a PDF that has a text layer (scriptImport.ts).
// Pure code, so it runs under node's test runner.
import { findGutter, orderPageRows, type PagePart, type PageRow, type PdfLine } from './pdfLayout.ts';
import { isChapterLine } from './scriptImport.ts';

/** One line of a page picture as the OCR gives it: its text, its box in pixels (from the top left) and how sure the OCR is of it (0 to 100). */
export type OcrLine = { text: string; x0: number; y0: number; x1: number; y1: number; confidence: number; letter?: number };

/** A scan is read at this resolution: 200 dpi is enough for body text, and a page is a picture of about 1650 by 2340 pixels. */
export const OCR_DPI = 200;
/** A line this much taller than the usual line of its page is a heading; every other line has the usual size, so a tall letter never makes a heading. */
export const OCR_HEADING_FACTOR = 1.3;
/** A line whose letters are at most this share of the usual ones is set small (a footnote); on a real page body lines measured within 3 percent of each other, footnotes 0.81. */
export const OCR_SMALL_LETTERS = 0.85;
/** A tall box is a heading only when the letters in it are larger too (a table's top row can have a tall box). */
const OCR_HEADING_LETTERS = 1.1;
/** This many rows in a row, each cut into pieces by wide gaps, are the rows of a table. */
const TABLE_MIN_ROWS = 3;
/** A line the OCR is this unsure of is noise (a speck, a page edge), not text. */
export const OCR_MIN_CONFIDENCE = 25;
/** The most pages one scan reads; a longer one is read in part, with a note. */
export const MAX_OCR_PAGES = 600;
/** The gutter between two columns of a scan is at least this share of the usual line height (the OCR worker cuts the lines of a page at a gutter that wide, APP-552). */
export const OCR_GUTTER_GAP = 0.4;

const median = (values: number[]): number => {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length ? (sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2) : 0;
};

/** The pieces of one row (in one column) as one line, left to right. */
const joinParts = (parts: Array<PagePart & { cell?: boolean; small?: boolean }>, y: number): PdfLine => {
  const sorted = [...parts].sort((a, b) => a.x - b.x);
  // The cells of a table row are told apart by "; ", so that "412" and "38,600" are not read as one number.
  const table = sorted.length > 1 && sorted.every((part) => part.cell);
  const line: PdfLine = { text: sorted.map((part) => part.text).join(table ? '; ' : ' '), x: sorted[0].x, y, size: Math.max(...sorted.map((part) => part.size)) };
  if (sorted.every((part) => part.small !== undefined)) line.small = sorted.every((part) => part.small);
  return table ? { ...line, table: true } : line;
};

/** Two pieces to a row whose usual length is over this many letters are lines of two columns of text, not cells of a table. */
const TABLE_CELL_LETTERS = 18;

type ColumnBlock = { after: number; right: PageRow<PagePart>[] };

/**
 * Looks at each run of rows that hold two or more pieces. Short pieces are the cells of a table and are marked. Two long pieces to a row are a
 * stretch of two columns inside a page of one (footnotes set side by side at the foot): the right pieces are taken out of the rows and given back
 * to be read after the left ones. A page that is two columns from top to bottom is left to the column reader.
 */
const splitRuns = (rows: PageRow<PagePart & { cell?: boolean }>[]): ColumnBlock[] => {
  const blocks: ColumnBlock[] = [];
  if (findGutter(rows, OCR_GUTTER_GAP)) return blocks;
  let from = 0;
  for (let i = 0; i <= rows.length; i += 1) {
    if (i < rows.length && rows[i].parts.length >= 2) continue;
    const run = rows.slice(from, i);
    from = i + 1;
    if (run.length < TABLE_MIN_ROWS) continue;
    const columns = run.every((row) => row.parts.length === 2) && median(run.flatMap((row) => row.parts.map((part) => part.text.length))) > TABLE_CELL_LETTERS;
    if (!columns) { for (const row of run) for (const part of row.parts) part.cell = true; continue; }
    const right: PageRow<PagePart>[] = [];
    for (const row of run) {
      row.parts.sort((a, b) => a.x - b.x);
      right.push({ y: row.y, parts: row.parts.splice(1) });
    }
    blocks.push({ after: run[run.length - 1].y, right });
  }
  return blocks;
};

/** Single Hindi or Gujarati characters (with their vowel signs) standing before a line that has none, or alone on its line: what the three languages together make of a speck or a raised number. */
const strayIndic = (text: string): string => {
  const rest = text.trim().replace(/^(?:(?=\p{L})[ऀ-ॿ઀-૿]\p{M}*(?:\s+|$))+/u, '');
  return /[ऀ-ॿ઀-૿]/u.test(rest) ? text : rest;
};

/**
 * The lines of one page as the PDF reader wants them: y counted up from the bottom, the size of the letters, and in reading order (from the top
 * down; on a page of two columns the left one first).
 */
export const ocrLinesToPdfLines = (lines: OcrLine[], pageHeight: number): PdfLine[] => {
  // A page that is mostly Latin has no use for a lone Indic character; a page of Hindi or Gujarati keeps every one of them.
  const all = (Array.isArray(lines) ? lines : []).filter((line) => line && typeof line.text === 'string');
  const letters = scriptLetterCounts(all.map((line) => line.text).join(' '));
  const latin = letters.latin > (letters.devanagari + letters.gujarati) * 4;
  const usable = all.map((line) => (latin ? { ...line, text: strayIndic(line.text) } : line)).filter((line) => line.text.trim()
    && [line.x0, line.y0, line.x1, line.y1].every((value) => Number.isFinite(value)) && line.y1 > line.y0
    && (!Number.isFinite(line.confidence) || line.confidence >= OCR_MIN_CONFIDENCE)
    // One or two marks with no letter or digit are specks or scraps of a rule, and under the footnotes they would hide them ("* * *" is kept).
    && !/^[^\p{L}\p{N}\s]{1,2}$/u.test(line.text.trim()));
  // Hindi and Sanskrit letters stand taller than Latin ones, so a verse quoted in an English book looks larger than the text around it (APP-592).
  const mostlyLatin = letters.latin > letters.devanagari + letters.gujarati;
  const quoted = (text: string): boolean => {
    if (/[।॥]/u.test(text)) return true;
    const counts = scriptLetterCounts(text);
    return mostlyLatin && counts.devanagari + counts.gujarati > counts.latin;
  };
  const usual = median(usable.map((line) => line.y1 - line.y0));
  const usualLetter = median(usable.map((line) => line.letter || 0).filter((letter) => letter > 0));
  const parts = usable
    .map((line) => {
      const height = line.y1 - line.y0;
      const text = line.text.replace(/\s+/g, ' ').trim();
      // A line that opens a chapter ("Chapter 3", "अध्याय 2", "પ્રકરણ 3") is a heading even when its letters are no larger than the text.
      const share = usualLetter && line.letter ? line.letter / usualLetter : 0;
      const heading = (usual && height > usual * OCR_HEADING_FACTOR && (!share || share > OCR_HEADING_LETTERS) && !quoted(text)) || isChapterLine(text);
      let size = usual || height;
      if (heading) size = Math.max(height, usual * (OCR_HEADING_FACTOR + 0.05));
      else if (share && share <= OCR_SMALL_LETTERS) size = size * share;
      const small = share ? !heading && share <= OCR_SMALL_LETTERS : undefined;
      return { text, x: line.x0, right: line.x1, y: pageHeight - line.y1, size, small };
    })
    .sort((a, b) => b.y - a.y);
  // Lines at about the same height are one row of the page: two columns put two there.
  const rows: PageRow<PagePart>[] = [];
  for (const { y, ...part } of parts) {
    const row = rows[rows.length - 1];
    if (row && row.y - y <= usual * 0.4) row.parts.push(part); else rows.push({ y, parts: [part] });
  }
  // A piece with no letter or digit beside other pieces is a speck or a scrap of a ruled line; a dash is kept, a table uses it for "none".
  for (const row of rows) {
    if (row.parts.length < 2) continue;
    const words = row.parts.filter((part) => /[\p{L}\p{N}]/u.test(part.text) || /^\s*[-–—]+\s*$/.test(part.text));
    if (words.length) row.parts = words;
  }
  const blocks = splitRuns(rows);
  const ordered = orderPageRows(rows, joinParts, OCR_GUTTER_GAP);
  for (const block of blocks) {
    const at = ordered.findIndex((line) => line.y === block.after);
    ordered.splice(at + 1, 0, ...block.right.map((row) => joinParts(row.parts, row.y)));
  }
  return ordered;
};

/** The sentence that tells a person the text came from OCR, and how sure it was: names, numbers and look-alike letters are where it goes wrong. */
export const describeOcrRead = (pages: number, confidences: number[], limitedTo?: number): string[] => {
  const notes: string[] = [];
  const sure = confidences.filter((value) => Number.isFinite(value) && value > 0);
  const average = sure.length ? Math.round(sure.reduce((a, b) => a + b, 0) / sure.length) : 0;
  notes.push(`Read from ${pages} scanned page${pages === 1 ? '' : 's'} by OCR on this computer${average ? ` (the OCR was ${average}% sure on average)` : ''}: check names, numbers and look-alike letters before you use the text.`);
  if (limitedTo) notes.push(`Only the first ${limitedTo} pages were read.`);
  const unsure = confidences.filter((value) => Number.isFinite(value) && value > 0 && value < 60).length;
  if (unsure) notes.push(`${unsure} page${unsure === 1 ? ' was' : 's were'} read with little certainty (a faint, crooked or crowded page): look at ${unsure === 1 ? 'it' : 'them'}.`);
  return notes;
};

/** The sentence for a PDF that has no text and no OCR to read it with. */
export const SCANNED_PDF_MESSAGE = 'No text was found in this PDF: its pages are pictures (a scan). The desktop app can read it with OCR on this computer, for English, Hindi and Gujarati.';

// ---- which language to read a scan in (APP-551) ------------------------------------------------------------------------------------

/** The languages the offline OCR reads every page with when it does not know the book's own (English, Hindi and Gujarati together). */
export const OCR_ALL_LANGUAGES = 'eng+hin+guj';
/** How many pages are read with all three languages to find the script of a book, and how many pages are tried to find that many with text. */
export const OCR_SAMPLE_PAGES = 3;
export const OCR_SAMPLE_TRIES = 8;
/** A sample page with fewer letters than this is a cover, a blank or a picture: it says nothing about the book's script. */
const SAMPLE_MIN_LETTERS = 60;

export type ScriptCounts = { devanagari: number; gujarati: number; latin: number };

/** How many letters of a text are Devanagari, Gujarati and Latin (other characters, digits and marks are not counted). */
export const scriptLetterCounts = (text: string): ScriptCounts => {
  const counts: ScriptCounts = { devanagari: 0, gujarati: 0, latin: 0 };
  for (const char of String(text || '')) {
    const code = char.codePointAt(0) ?? 0;
    if (code >= 0x0900 && code <= 0x097f) counts.devanagari += 1;
    else if (code >= 0x0a80 && code <= 0x0aff) counts.gujarati += 1;
    else if (code < 0x250 && /\p{L}/u.test(char)) counts.latin += 1;
  }
  return counts;
};

/**
 * The language to read a whole scan in, from the text that reading a few of its pages with all three languages gave. Read with all three, a page of
 * pure Hindi or Gujarati comes out with 15 to 49 percent junk Latin or wrong-script letters (a real Hindi page: 51 percent Devanagari, 36 percent
 * Latin, 13 percent Gujarati) and 100 percent in the right script with the one right language. So when one Indic script clearly holds the book
 * (at least 45 percent of the letters, and at least 75 percent of the Indic ones) the pages are read in that language alone; English words inside
 * such a book are then not read as English. A book that is mostly English, or does not clearly hold one Indic script, keeps all three languages.
 */
export const chooseOcrLanguages = (sampleTexts: string[]): { languages: string; note?: string } => {
  const total: ScriptCounts = { devanagari: 0, gujarati: 0, latin: 0 };
  let used = 0;
  for (const text of sampleTexts) {
    const counts = scriptLetterCounts(text);
    if (counts.devanagari + counts.gujarati + counts.latin < SAMPLE_MIN_LETTERS) continue;
    total.devanagari += counts.devanagari; total.gujarati += counts.gujarati; total.latin += counts.latin; used += 1;
  }
  const letters = total.devanagari + total.gujarati + total.latin;
  const indic = total.devanagari + total.gujarati;
  if (!used || !letters || indic < letters * 0.45) return { languages: OCR_ALL_LANGUAGES };
  if (total.devanagari >= indic * 0.75) return { languages: 'hin', note: 'The pages are mostly Devanagari, so they were read as Hindi only; English words in the book are not read as English.' };
  if (total.gujarati >= indic * 0.75) return { languages: 'guj', note: 'The pages are mostly Gujarati, so they were read as Gujarati only; English words in the book are not read as English.' };
  return { languages: OCR_ALL_LANGUAGES };
};
