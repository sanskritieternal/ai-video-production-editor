import test from 'node:test';
import assert from 'node:assert/strict';
import { OCR_GUTTER_GAP, MAX_OCR_PAGES, OCR_HEADING_FACTOR, OCR_MIN_CONFIDENCE, SCANNED_PDF_MESSAGE, describeOcrRead, ocrLinesToPdfLines, OCR_ALL_LANGUAGES, chooseOcrLanguages, scriptLetterCounts } from './ocrText.ts';
import { importedFromPdfPages, pdfPagesToBlocks } from './scriptImport.ts';

const line = (text: string, y0: number, height = 40, x0 = 200, confidence = 95) => ({ text, x0, y0, x1: x0 + 900, y1: y0 + height, confidence });

test('the lines of a page come out from the top down, with y counted up from the bottom, as a PDF with a text layer gives them', () => {
  const out = ocrLinesToPdfLines([line('second', 500), line('first', 300), line('third', 700)], 2339);
  assert.deepEqual(out.map((entry) => entry.text), ['first', 'second', 'third']);
  assert.deepEqual(out.map((entry) => entry.y), [2339 - 340, 2339 - 540, 2339 - 740], 'a line lower on the page has a lower y');
  assert.deepEqual(out.map((entry) => entry.x), [200, 200, 200]);
});

test('only a clearly taller line is a heading: letters that reach higher or lower do not make one', () => {
  const body = [line('one', 400, 34), line('two', 480, 43), line('three', 560, 38), line('four', 640, 34), line('five', 720, 43)];
  const out = ocrLinesToPdfLines([line('Chapter 1', 250, 54), ...body], 2339);
  const sizes = Object.fromEntries(out.map((entry) => [entry.text, entry.size]));
  assert.ok(sizes['Chapter 1'] >= 54, 'a line 1.4 times the usual height keeps at least its own size and reads as a heading');
  assert.deepEqual([sizes.one, sizes.two, sizes.three, sizes.four, sizes.five], [40.5, 40.5, 40.5, 40.5, 40.5], 'the others have the usual size (the median of the page), whatever their letters');
  assert.ok(54 / 38 > OCR_HEADING_FACTOR);
  const blocks = pdfPagesToBlocks([out]);
  assert.deepEqual(blocks.map((block) => [block.kind, block.kind === 'heading' ? block.text : '']), [['heading', 'Chapter 1'], ['paragraph', '']]);
  assert.match(blocks[1].kind === 'paragraph' ? blocks[1].text : '', /^one two three four five$/);
});

test('noise is dropped: lines with no text, no box, a box that is upside down or little certainty', () => {
  const out = ocrLinesToPdfLines([
    line('real text', 300), line('   ', 400), line('speck', 500, 40, 200, OCR_MIN_CONFIDENCE - 1),
    { text: 'no box', x0: Number.NaN, y0: 600, x1: 900, y1: 640, confidence: 90 }, { text: 'flat', x0: 0, y0: 700, x1: 900, y1: 700, confidence: 90 },
    null as never, { text: 7 as never, x0: 0, y0: 800, x1: 9, y1: 9, confidence: 90 },
  ], 2339);
  assert.deepEqual(out.map((entry) => entry.text), ['real text']);
  assert.deepEqual(ocrLinesToPdfLines([], 2339), []);
  assert.deepEqual(ocrLinesToPdfLines(undefined as never, 2339), []);
});

test('a line from a script that has no breaks inside it is kept as the OCR wrote it, with its spaces made single', () => {
  const out = ocrLinesToPdfLines([line('आज   सुबह  मौसम\nबहुत सुंदर है।', 300)], 2339);
  assert.equal(out[0].text, 'आज सुबह मौसम बहुत सुंदर है।');
});

test('a scanned book becomes paragraphs and chapters by the rules of a PDF with a text layer', () => {
  const page = (title: string, bodyText: string[], first = 250) => ocrLinesToPdfLines([line(title, first, 56), ...bodyText.map((text, index) => line(text, first + 140 + index * 62, 38))], 2339);
  const blocks = pdfPagesToBlocks([
    page('Chapter 1', ['The morning train leaves the station at six,', 'and nobody ever seems to be late.']),
    page('Chapter 2', ['A small biscuit with tea is all I need.']),
  ]);
  assert.deepEqual(blocks.filter((block) => block.kind === 'heading').map((block) => (block.kind === 'heading' ? block.text : '')), ['Chapter 1', 'Chapter 2']);
  assert.match(blocks.find((block) => block.kind === 'paragraph')!.kind === 'paragraph' ? (blocks.find((block) => block.kind === 'paragraph') as { text: string }).text : '', /^The morning train leaves the station at six, and nobody ever seems to be late\.$/);
});

test('the note says the text came from OCR, how sure it was, and which pages to look at', () => {
  const notes = describeOcrRead(3, [95, 90, 40]);
  assert.match(notes[0], /Read from 3 scanned pages by OCR on this computer \(the OCR was 75% sure on average\): check names, numbers/);
  assert.match(notes[1], /1 page was read with little certainty/);
  assert.equal(describeOcrRead(1, [96]).length, 1, 'a sure page needs no second note');
  assert.match(describeOcrRead(1, [96])[0], /1 scanned page by OCR/);
  assert.match(describeOcrRead(600, [90], 600)[1], /Only the first 600 pages were read/);
  assert.doesNotMatch(describeOcrRead(2, [0, Number.NaN])[0], /sure on average/, 'no average when the OCR gave none');
  assert.equal(MAX_OCR_PAGES, 600);
  assert.match(SCANNED_PDF_MESSAGE, /^No text was found in this PDF/);
});

test('a line that opens a chapter is a heading in English, Hindi and Gujarati even when its letters are no larger than the text', () => {
  const body = (y: number) => line('The text goes on and on.', y, 40);
  const lines = [line('Chapter 4', 200, 40), line('अध्याय 2', 300, 40), line('પ્રકરણ 3', 400, 40), ...[500, 580, 660, 740, 820, 900, 980, 1060].map(body)];
  const out = ocrLinesToPdfLines(lines, 2339);
  const heading = (text: string) => out.find((entry) => entry.text === text)!.size > 40 * OCR_HEADING_FACTOR;
  assert.deepEqual([heading('Chapter 4'), heading('अध्याय 2'), heading('પ્રકરણ 3')], [true, true, true]);
  assert.equal(out.find((entry) => entry.text === 'The text goes on and on.')!.size, 40, 'ordinary lines keep the usual size');
  const blocks = pdfPagesToBlocks([out]);
  assert.deepEqual(blocks.filter((block) => block.kind === 'heading').map((block) => (block.kind === 'heading' ? block.text : '')), ['Chapter 4', 'अध्याय 2', 'પ્રકરણ 3']);
});

// ---- APP-551: the language a scan is read in ----------------------------------------------------------------------------------------

const DEV = 'हिन्दी भाषा का एक वाक्य '.repeat(8);
const GUJ = 'ગુજરાતી ભાષાનું એક વાક્ય '.repeat(8);
const ENG = 'This is a sentence in English. '.repeat(8);

test('the letters of a text are counted by script; digits, marks and punctuation are not letters', () => {
  assert.deepEqual(scriptLetterCounts('abc 123 !'), { devanagari: 0, gujarati: 0, latin: 3 });
  assert.equal(scriptLetterCounts('हिन्दी').gujarati, 0);
  assert.ok(scriptLetterCounts('હિન્દી').gujarati > 0);
  assert.deepEqual(scriptLetterCounts(''), { devanagari: 0, gujarati: 0, latin: 0 });
});

test('a book whose pages are mostly Devanagari or mostly Gujarati is read in that one language, with a note', () => {
  const hindi = chooseOcrLanguages([DEV, DEV + ' junk Latin letters here', DEV]);
  assert.equal(hindi.languages, 'hin');
  assert.match(hindi.note ?? '', /Hindi only/);
  const gujarati = chooseOcrLanguages([GUJ, GUJ + ' wrong script ' + DEV.slice(0, 20), GUJ]);
  assert.equal(gujarati.languages, 'guj');
  assert.match(gujarati.note ?? '', /Gujarati only/);
});

test('the proportions seen on real pages decide the same way: Hindi pages that came out 51 percent Devanagari, 36 percent Latin and 13 percent Gujarati are Hindi', () => {
  const real = (dev: number, lat: number, guj: number) => 'क'.repeat(dev) + 'a'.repeat(lat) + 'ક'.repeat(guj);
  assert.equal(chooseOcrLanguages([real(510, 362, 127)]).languages, 'hin', 'a Hindi lithograph');
  assert.equal(chooseOcrLanguages([real(32, 147, 795)]).languages, 'guj', 'a Gujarati encyclopedia page');
  assert.equal(chooseOcrLanguages([real(830, 88, 82)]).languages, 'hin', 'a Hindi verse book');
});

test('an English book, a book with little text, or one that does not clearly hold one Indic script keeps all three languages', () => {
  assert.equal(chooseOcrLanguages([ENG, ENG, ENG]).languages, OCR_ALL_LANGUAGES);
  assert.equal(chooseOcrLanguages([ENG + DEV.slice(0, 30), ENG]).languages, OCR_ALL_LANGUAGES, 'an English book with two Sanskrit lines');
  assert.equal(chooseOcrLanguages([]).languages, OCR_ALL_LANGUAGES);
  assert.equal(chooseOcrLanguages(['', '12', 'क']).languages, OCR_ALL_LANGUAGES, 'a cover, a blank and a speck say nothing');
  assert.equal(chooseOcrLanguages([DEV + GUJ]).languages, OCR_ALL_LANGUAGES, 'half Hindi, half Gujarati');
  assert.equal(chooseOcrLanguages([DEV + ENG + ENG]).languages, OCR_ALL_LANGUAGES, 'Hindi under a lot of English');
});

test('a sample page with almost no letters does not count, so a blank first page does not decide the book', () => {
  assert.equal(chooseOcrLanguages(['', '', DEV]).languages, 'hin');
  assert.equal(chooseOcrLanguages(['page 1', DEV]).languages, 'hin', 'a page number is too little to count');
});

// ---- APP-552: columns whose gutter is narrow --------------------------------------------------------------------------------------------

test('APP-552: two columns of a scan with a gutter of about half a line height are read one after the other, the left one first', () => {
  const lines: Array<ReturnType<typeof line>> = [];
  for (let i = 0; i < 12; i += 1) {
    lines.push(line(`left column line ${i + 1} of the encyclopedia page text`, 200 + i * 60, 40, 100));
    lines.push({ ...line(`right column line ${i + 1} of the encyclopedia page text`, 200 + i * 60, 40, 100 + 800 + 20), x1: 100 + 820 + 800 });
  }
  const left = lines.filter((entry) => entry.x0 === 100).map((entry) => ({ ...entry, x1: 100 + 800 }));
  const right = lines.filter((entry) => entry.x0 !== 100);
  const out = ocrLinesToPdfLines([...left, ...right], 2000);
  const texts = out.map((entry) => entry.text);
  assert.equal(texts[0], 'left column line 1 of the encyclopedia page text');
  assert.equal(texts[11], 'left column line 12 of the encyclopedia page text', 'the whole left column first');
  assert.equal(texts[12], 'right column line 1 of the encyclopedia page text');
  assert.ok(OCR_GUTTER_GAP < 0.9);
});

// ---- footnotes and tables on scans (APP-141) ---------------------------------------------------------------------------------------

const sized = (text: string, y0: number, letter: number, x0 = 200, width = 900, height = Math.round(letter)) => ({ text, x0, y0, x1: x0 + width, y1: y0 + height, confidence: 90, letter });
const bodyLines = (from: number, count: number) => Array.from({ length: count }, (_, i) => sized(`Body line ${i + 1} of the page runs from one margin to the other.`, from + i * 42, 27));

test('small letters at the foot of a scanned page are footnotes, and a number the OCR misread does not leave the first one behind', () => {
  const page = ocrLinesToPdfLines([
    ...bodyLines(300, 8),
    sized('? Survey of the river mouth, folio 14.', 1900, 22),
    sized('2 See the minute book for June.', 1935, 22),
    sized('»', 2150, 28, 800, 20),
  ], 2339);
  const script = importedFromPdfPages('scan.pdf', [page]);
  assert.equal(script.chapters[script.chapters.length - 1].title, 'Footnotes');
  assert.match(script.chapters[script.chapters.length - 1].text, /Survey of the river mouth[\s\S]*minute book/);
  assert.doesNotMatch(script.chapters[0].text, /Survey|minute book|»/);
});

test('footnotes set side by side at the foot are read left column first', () => {
  const left = ['18 Chapter four, verse sixty one.', '19 Chapter eight, verse twenty two.', '20 The snowy mountains of the north.'];
  const right = ['the south, as the mountain does on the', 'north, the legislator must have had an', 'indistinct idea of the eastern end.'];
  const page = ocrLinesToPdfLines([
    ...bodyLines(300, 8),
    ...left.map((text, i) => sized(text, 1900 + i * 35, 22, 200, 400)),
    ...right.map((text, i) => sized(text, 1900 + i * 35, 22, 700, 400)),
  ], 2339);
  assert.deepEqual(page.slice(-6).map((line) => line.text), [...left, ...right]);
});

test('the rows of a table on a scan stay lines of their own, with their cells apart; a tall box with small letters is not a heading', () => {
  const row = (cells: string[], y0: number, height = 27) => cells.map((text, i) => sized(text, y0, 27, 200 + i * 300, 100, height));
  const page = ocrLinesToPdfLines([
    ...bodyLines(300, 4),
    ...row(['Office', 'Holder', 'Appointed'], 500, 36),
    ...row(['Pilot', 'Henry', 'April 1826'], 550),
    ...row(['Clerk', 'William', 'July 1831'], 600),
    ...bodyLines(700, 4),
  ], 2339);
  const texts = pdfPagesToBlocks([page]).map((block) => [block.kind, block.text]);
  assert.deepEqual(texts.slice(1, 4), [['paragraph', 'Office; Holder; Appointed'], ['paragraph', 'Pilot; Henry; April 1826'], ['paragraph', 'Clerk; William; July 1831']]);
});

test('footnotes are found on every page of a scan whose other pages have slightly smaller text', () => {
  const notes = ocrLinesToPdfLines([...bodyLines(300, 6), sized('1. Survey of the river mouth, folio 14.', 1900, 22)], 2339);
  // Pages of the same book measured a little smaller, and more of them: one figure for the whole book would drop below the notes.
  const other = () => ocrLinesToPdfLines(Array.from({ length: 20 }, (_, i) => sized(`Another page line ${i + 1} that runs to the margin.`, 300 + i * 42, 25.5)), 2339);
  const script = importedFromPdfPages('scan.pdf', [notes, other(), other()]);
  assert.equal(script.chapters[script.chapters.length - 1].title, 'Footnotes');
  assert.match(script.chapters[script.chapters.length - 1].text, /Survey of the river mouth/);
});

test('a lone Hindi or Gujarati character on an English page is a misread speck; a Hindi page keeps every one', () => {
  const english = ocrLinesToPdfLines([...bodyLines(300, 4), sized('ક 4 It was the instruction of the emperor.', 1900, 22), sized('ન', 1900, 28, 1156, 20)], 2339);
  assert.equal(english[english.length - 1].text, '4 It was the instruction of the emperor.');
  const hindi = ocrLinesToPdfLines([line('यह घर बहुत पुराना है', 300), line('व उसका आँगन बड़ा है', 400)], 2339);
  assert.deepEqual(hindi.map((entry) => entry.text), ['यह घर बहुत पुराना है', 'व उसका आँगन बड़ा है']);
});

test('a tall verse in an English book, or one with a danda, is not a heading; a tall title still is (APP-592)', () => {
  const line = (text: string, y0: number, height: number) => ({ text, x0: 100, y0, x1: 900, y1: y0 + height, confidence: 90, letter: height });
  const body = Array.from({ length: 6 }, (_, i) => line('This is an ordinary line of the commentary in the book', 100 + i * 60, 30));
  const sizes = (extra: ReturnType<typeof line>) => ocrLinesToPdfLines([...body, extra], 1000).find((row) => row.text === extra.text)!.size;
  assert.equal(sizes(line('यदा लेलायते हव्यवाहने ।', 500, 45)), 30);
  assert.equal(sizes(line('भूतेषु विचित्य धीरा', 500, 45)), 30);
  assert.ok(sizes(line('MUNDAKOPANISHAD', 500, 45)) > 39);
  const hindi = Array.from({ length: 6 }, (_, i) => line('यह किताब की एक साधारण पंक्ति है', 100 + i * 60, 30));
  assert.ok(ocrLinesToPdfLines([...hindi, line('पहला भाग', 500, 45)], 1000).find((row) => row.text === 'पहला भाग')!.size > 39);
});
