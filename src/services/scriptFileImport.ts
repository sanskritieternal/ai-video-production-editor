// Reading a DOCX, PDF or EPUB file into text for ScriptFlow and the Voice page (research F4). Browser only: mammoth reads a DOCX, pdf.js a PDF,
// and an EPUB is a ZIP that scriptImport.ts opens itself. The rules that turn their output into chapters are in scriptImport.ts.
import mammoth from 'mammoth/mammoth.browser';
import { getPdfJsLib } from './pdfParsingService';
import {
  IMPORT_LIMITS, htmlToBlocks, importedFromBlocks, importedFromEpub, importedFromPlainText, pdfPagesToBlocks, readEpub,
  type ImportedScript, type PdfLine,
} from './scriptImport';
import { MAX_OCR_PAGES, OCR_DPI, SCANNED_PDF_MESSAGE, describeOcrRead, ocrLinesToPdfLines, type OcrLine } from './ocrText';

/** A PDF with no text at all: its pages are pictures (a scan). The caller can offer OCR (scriptOcrFlow.ts) and read the file again with an OCR engine. */
export class ScannedPdfError extends Error {
  readonly pages: number;
  constructor(pages: number) {
    super(SCANNED_PDF_MESSAGE);
    this.name = 'ScannedPdfError';
    this.pages = pages;
  }
}

/** What reads a page picture for a scan: the offline OCR of the desktop app. */
export type OcrEngine = {
  readPage: (png: Uint8Array) => Promise<{ lines: OcrLine[]; confidence: number }>;
  onProgress?: (done: number, total: number) => void;
  /** True once the person has stopped the reading. */
  stopped?: () => boolean;
};
export type ReadOptions = { ocr?: OcrEngine };

/** What the import buttons accept: the plain text formats they always did, and the three book formats. */
export const SCRIPT_IMPORT_ACCEPT = '.txt,.md,.fountain,.docx,.pdf,.epub,text/plain';
export const BOOK_EXTENSIONS = ['docx', 'pdf', 'epub'] as const;
export const isBookFileName = (name: string): boolean => BOOK_EXTENSIONS.some((extension) => name.toLowerCase().endsWith(`.${extension}`));

const MAX_PDF_PAGES = 2500;

const extensionOf = (name: string) => (name.lastIndexOf('.') >= 0 ? name.slice(name.lastIndexOf('.') + 1).toLowerCase() : '');

type PdfItem = { str: string; transform: number[]; width?: number; height?: number };

/** A page's text items as lines: items on one baseline, left to right, with a space where the gap between two is the width of one. */
const pdfPageLines = (items: PdfItem[]): PdfLine[] => {
  const rows = new Map<number, PdfItem[]>();
  for (const item of items) {
    if (!item || typeof item.str !== 'string' || !Array.isArray(item.transform)) continue;
    const y = Math.round(item.transform[5]);
    // A baseline a point or two off belongs to the same line (a superscript, a drop cap).
    const key = [y, y - 1, y + 1, y - 2, y + 2].find((candidate) => rows.has(candidate)) ?? y;
    if (!rows.has(key)) rows.set(key, []);
    rows.get(key)!.push(item);
  }
  const lines: PdfLine[] = [];
  for (const [y, row] of rows) {
    const sorted = row.sort((a, b) => a.transform[4] - b.transform[4]);
    let text = '';
    let end = Number.NaN;
    for (const item of sorted) {
      const size = Math.abs(item.height || item.transform[3] || item.transform[0] || 10) || 10;
      if (text && Number.isFinite(end) && item.transform[4] - end > size * 0.2 && !/\s$/.test(text) && !/^\s/.test(item.str)) text += ' ';
      text += item.str;
      end = item.transform[4] + (item.width || 0);
    }
    const first = sorted[0];
    lines.push({ text: text.replace(/\s+/g, ' ').trim(), x: first.transform[4], y, size: Math.abs(first.height || first.transform[3] || first.transform[0] || 10) || 10 });
  }
  return lines.filter((line) => line.text).sort((a, b) => b.y - a.y);
};

type PdfPageLike = {
  getViewport: (options: { scale: number }) => { width: number; height: number };
  render: (options: { canvasContext: CanvasRenderingContext2D; viewport: unknown }) => { promise: Promise<unknown> };
};

/** A page drawn as a PNG picture at the resolution the OCR reads, with its height in pixels. */
const pageToPng = async (page: PdfPageLike): Promise<{ png: Uint8Array; height: number }> => {
  const viewport = page.getViewport({ scale: OCR_DPI / 72 });
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(viewport.width);
  canvas.height = Math.ceil(viewport.height);
  const context = canvas.getContext('2d');
  if (!context) throw new Error('This computer could not draw the page to read it.');
  context.fillStyle = 'white';
  context.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvasContext: context, viewport }).promise;
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('The page could not be turned into a picture.');
  const height = canvas.height;
  canvas.width = 0;
  canvas.height = 0;
  return { png: new Uint8Array(await blob.arrayBuffer()), height };
};

/** The pages of a scan read one by one by the OCR, and cut into paragraphs and chapters by the rules of a PDF that has a text layer. */
const readPdfByOcr = async (file: File, pdf: { numPages: number; getPage: (number: number) => Promise<unknown> }, ocr: OcrEngine): Promise<ImportedScript> => {
  const total = Math.min(pdf.numPages, MAX_OCR_PAGES);
  const pages: PdfLine[][] = [];
  const confidences: number[] = [];
  for (let number = 1; number <= total; number += 1) {
    if (ocr.stopped?.()) throw new Error('Reading the scanned pages was stopped.');
    const picture = await pageToPng((await pdf.getPage(number)) as PdfPageLike);
    const result = await ocr.readPage(picture.png);
    pages.push(ocrLinesToPdfLines(result.lines, picture.height));
    confidences.push(result.confidence);
    ocr.onProgress?.(number, total);
  }
  const script = importedFromBlocks(file.name, 'pdf', pdfPagesToBlocks(pages), { notes: describeOcrRead(total, confidences, pdf.numPages > total ? total : undefined) });
  if (!script.words) throw new Error('The OCR found no text on these pages. A very faint, crooked or crowded page, or a language other than English, Hindi and Gujarati, cannot be read.');
  return script;
};

const readPdf = async (file: File, options: ReadOptions = {}): Promise<ImportedScript> => {
  const pdfjs = await getPdfJsLib();
  const pdf = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()), disableWorker: true }).promise;
  const count = Math.min(pdf.numPages, MAX_PDF_PAGES);
  const pages: PdfLine[][] = [];
  for (let number = 1; number <= count; number += 1) {
    const page = await pdf.getPage(number);
    const content = await page.getTextContent();
    pages.push(pdfPageLines((content.items || []) as PdfItem[]));
  }
  const notes = pdf.numPages > count ? [`Only the first ${count} of ${pdf.numPages} pages were read.`] : [];
  const script = importedFromBlocks(file.name, 'pdf', pdfPagesToBlocks(pages), { notes });
  if (!script.words) {
    if (!options.ocr) throw new ScannedPdfError(pdf.numPages);
    return readPdfByOcr(file, pdf, options.ocr);
  }
  return script;
};

const readDocx = async (file: File): Promise<ImportedScript> => {
  const result = await mammoth.convertToHtml({ arrayBuffer: await file.arrayBuffer() });
  const script = importedFromBlocks(file.name, 'docx', htmlToBlocks(result.value || ''));
  if (!script.words) throw new Error('No text was found in this Word file.');
  return script;
};

/** The text of a DOCX, PDF or EPUB (or a text file) cut into chapters, or a sentence that says why it could not be read. */
export const readScriptFile = async (file: File, options: ReadOptions = {}): Promise<ImportedScript> => {
  if (file.size > IMPORT_LIMITS.fileBytes) throw new Error(`"${file.name}" is larger than ${Math.round(IMPORT_LIMITS.fileBytes / 1048576)} MB. Import a part of it.`);
  const extension = extensionOf(file.name);
  try {
    if (extension === 'docx') return await readDocx(file);
    if (extension === 'pdf') return await readPdf(file, options);
    if (extension === 'epub') return importedFromEpub(file.name, await readEpub(new Uint8Array(await file.arrayBuffer())));
  } catch (error) {
    if (error instanceof ScannedPdfError) throw error;
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(/^No text|^The |^This |^Reading |^"/.test(message) ? message : `"${file.name}" could not be read: ${message}`);
  }
  return importedFromPlainText(file.name, await file.text());
};
