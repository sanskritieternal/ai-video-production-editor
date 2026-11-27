// The offline OCR of scanned PDFs, the part that needs no app (3.2.123): what Tesseract gives for a page (its lines with where they sit) is turned into the lines
// the PDF reader works from, so a scanned book is cut into paragraphs and chapters by the same rules as a PDF that has a text layer (scriptImport.ts).
// Pure code, so it runs under node's test runner.
import { isChapterLine, type PdfLine } from './scriptImport.ts';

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

const median = (values: number[]): number => {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length ? (sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2) : 0;
};

/** The lines of one page as the PDF reader wants them: from the top of the page down, y counted up from the bottom, and the size of the letters. */
export const ocrLinesToPdfLines = (lines: OcrLine[], pageHeight: number): PdfLine[] => {
  const usable = (Array.isArray(lines) ? lines : []).filter((line) => line
    && typeof line.text === 'string' && line.text.trim()
    && [line.x0, line.y0, line.x1, line.y1].every((value) => Number.isFinite(value)) && line.y1 > line.y0
    && (!Number.isFinite(line.confidence) || line.confidence >= OCR_MIN_CONFIDENCE));
  const usual = median(usable.map((line) => line.y1 - line.y0));
  return usable
    .map((line) => {
      const height = line.y1 - line.y0;
      const text = line.text.replace(/\s+/g, ' ').trim();
      // A line that opens a chapter ("Chapter 3", "अध्याय 2", "પ્રકરણ 3") is a heading even when its letters are no larger than the text.
      const heading = (usual && height > usual * OCR_HEADING_FACTOR) || isChapterLine(text);
      return { text, x: line.x0, y: pageHeight - line.y1, size: heading ? Math.max(height, usual * (OCR_HEADING_FACTOR + 0.05)) : usual || height };
    })
    .sort((a, b) => b.y - a.y);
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
