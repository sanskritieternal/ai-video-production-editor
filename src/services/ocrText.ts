// The offline OCR of scanned PDFs, the part that needs no app (3.2.123): what Tesseract gives for a page (its lines with where they sit) is turned into the lines
// the PDF reader works from, so a scanned book is cut into paragraphs and chapters by the same rules as a PDF that has a text layer (scriptImport.ts).
// Pure code, so it runs under node's test runner.
import { orderPageRows, type PagePart, type PageRow, type PdfLine } from './pdfLayout.ts';
import { isChapterLine } from './scriptImport.ts';

/** One line of a page picture as the OCR gives it: its text, its box in pixels (from the top left) and how sure the OCR is of it (0 to 100). */
export type OcrLine = { text: string; x0: number; y0: number; x1: number; y1: number; confidence: number };

/** A scan is read at this resolution: 200 dpi is enough for body text, and a page is a picture of about 1650 by 2340 pixels. */
export const OCR_DPI = 200;
/** A line this much taller than the usual line of its page is a heading; every other line has the usual size, so a tall letter never makes a heading. */
export const OCR_HEADING_FACTOR = 1.3;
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
const joinParts = (parts: PagePart[], y: number): PdfLine => {
  const sorted = [...parts].sort((a, b) => a.x - b.x);
  return { text: sorted.map((part) => part.text).join(' '), x: sorted[0].x, y, size: Math.max(...sorted.map((part) => part.size)) };
};

/**
 * The lines of one page as the PDF reader wants them: y counted up from the bottom, the size of the letters, and in reading order (from the top
 * down; on a page of two columns the left one first).
 */
export const ocrLinesToPdfLines = (lines: OcrLine[], pageHeight: number): PdfLine[] => {
  const usable = (Array.isArray(lines) ? lines : []).filter((line) => line
    && typeof line.text === 'string' && line.text.trim()
    && [line.x0, line.y0, line.x1, line.y1].every((value) => Number.isFinite(value)) && line.y1 > line.y0
    && (!Number.isFinite(line.confidence) || line.confidence >= OCR_MIN_CONFIDENCE));
  const usual = median(usable.map((line) => line.y1 - line.y0));
  const parts = usable
    .map((line) => {
      const height = line.y1 - line.y0;
      const text = line.text.replace(/\s+/g, ' ').trim();
      // A line that opens a chapter ("Chapter 3", "अध्याय 2", "પ્રકરણ 3") is a heading even when its letters are no larger than the text.
      const heading = (usual && height > usual * OCR_HEADING_FACTOR) || isChapterLine(text);
      return { text, x: line.x0, right: line.x1, y: pageHeight - line.y1, size: heading ? Math.max(height, usual * (OCR_HEADING_FACTOR + 0.05)) : usual || height };
    })
    .sort((a, b) => b.y - a.y);
  // Lines at about the same height are one row of the page: two columns put two there.
  const rows: PageRow<PagePart>[] = [];
  for (const { y, ...part } of parts) {
    const row = rows[rows.length - 1];
    if (row && row.y - y <= usual * 0.4) row.parts.push(part); else rows.push({ y, parts: [part] });
  }
  return orderPageRows(rows, joinParts, OCR_GUTTER_GAP);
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
