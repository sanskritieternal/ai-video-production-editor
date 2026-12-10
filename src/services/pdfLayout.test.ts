import test from 'node:test';
import assert from 'node:assert/strict';
import { findGutter, pdfItemsToLines, type PdfItem } from './pdfLayout.ts';
import { chaptersToText, importedFromPdfPages, pdfPagesToBlocks } from './scriptImport.ts';

// ---- a PDF made for the tests, read back by the pdf.js the app ships -------------------------------------------------------------

type Piece = { x: number; y: number; size?: number; text: string };

const makePdf = (pages: Piece[][]): Uint8Array => {
  const objects: string[] = [];
  const add = (body: string) => { objects.push(body); return objects.length; };
  add('<< /Type /Catalog /Pages 2 0 R >>');
  add('');
  const font = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  const kids: number[] = [];
  for (const page of pages) {
    const stream = page.map((piece) => `BT /F1 ${piece.size ?? 10} Tf 1 0 0 1 ${piece.x} ${piece.y} Tm (${piece.text.replace(/[\\()]/g, '\\$&')}) Tj ET`).join('\n');
    const content = add(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
    kids.push(add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 ${font} 0 R >> >> /Contents ${content} 0 R >>`));
  }
  objects[1] = `<< /Type /Pages /Kids [${kids.map((id) => `${id} 0 R`).join(' ')}] /Count ${kids.length} >>`;
  let out = '%PDF-1.4\n';
  const offsets = objects.map((body, index) => { const at = out.length; out += `${index + 1} 0 obj\n${body}\nendobj\n`; return at; });
  const xref = out.length;
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map((at) => `${String(at).padStart(10, '0')} 00000 n \n`).join('')}`;
  out += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return new Uint8Array(Buffer.from(out, 'latin1'));
};

const itemsOfPdf = async (pages: Piece[][]): Promise<PdfItem[][]> => {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const pdf = await pdfjs.getDocument({ data: makePdf(pages), disableWorker: true, verbosity: 0 } as never).promise;
  const out: PdfItem[][] = [];
  for (let number = 1; number <= pdf.numPages; number += 1) out.push((await (await pdf.getPage(number)).getTextContent()).items as unknown as PdfItem[]);
  return out;
};

const read = async (pages: Piece[][]) => importedFromPdfPages('made.pdf', (await itemsOfPdf(pages)).map(pdfItemsToLines));

/** Lines of about `chars` characters made of numbered words, so that every word of the result can be put in order. */
const prose = (tag: string, count: number, chars: number): string[] => {
  let n = 0;
  return Array.from({ length: count }, () => {
    let line = '';
    while (line.length < chars) { n += 1; line += `${line ? ' ' : ''}${tag}${n}`; }
    return line;
  });
};
const column = (lines: string[], x: number, top: number, size = 10, step = 14): Piece[] => lines.map((text, index) => ({ x, y: top - index * step, size, text }));
const words = (text: string) => text.split(/\s+/).filter(Boolean);

// ---- columns -------------------------------------------------------------------------------------------------------------------------

test('two columns are read one after the other, under a title that runs across both', async () => {
  const left = prose('left', 20, 40);
  const right = prose('right', 20, 40);
  const script = await read([[
    { x: 60, y: 800, size: 16, text: 'A Title That Runs Across Both Of The Columns Here' },
    ...column(left, 60, 760),
    ...column(right, 320, 760),
    { x: 295, y: 40, text: '1' },
  ]]);
  const text = chaptersToText(script.chapters);
  assert.deepEqual(words(text), words(`A Title That Runs Across Both Of The Columns Here ${left.join(' ')} ${right.join(' ')}`));
  assert.ok(script.notes.some((note) => note.includes('two columns')));
  assert.equal(script.chapters[0].text.split('\n\n').length, 2, 'the columns make one paragraph under the title');
});

test('a narrow gutter and columns whose baselines do not line up are still kept apart', async () => {
  const left = prose('left', 18, 42);
  const right = prose('right', 18, 42);
  const script = await read([[...column(left, 50, 760), ...column(right, 300, 753)]]);
  assert.deepEqual(words(chaptersToText(script.chapters)), words(`${left.join(' ')} ${right.join(' ')}`));
});

test('a full-width line in the middle ends the columns above it', async () => {
  const [a, b, c, d] = ['aa', 'bb', 'cc', 'dd'].map((tag) => prose(tag, 8, 40));
  const wide = prose('wide', 1, 90)[0];
  const script = await read([[...column(a, 60, 760), ...column(b, 320, 760), { x: 60, y: 600, text: wide }, ...column(c, 60, 570), ...column(d, 320, 570)]]);
  assert.deepEqual(words(chaptersToText(script.chapters)), words([...a, ...b, wide, ...c, ...d].join(' ')));
});

test('one column of prose, a screenplay and a table of names are not taken for columns', async () => {
  const wide = column(prose('word', 30, 90), 60, 760);
  const screenplay: Piece[] = [];
  for (let i = 0; i < 6; i += 1) {
    const y = 760 - i * 90;
    screenplay.push({ x: 108, y, text: `The harbour is quiet while the boats come slowly in to rest number ${i}.` }, { x: 266, y: y - 28, text: 'MARA' }, { x: 180, y: y - 42, text: 'We should not be here after dark, you know that.' }, { x: 180, y: y - 56, text: 'Nobody comes back from it.' });
  }
  const table: Piece[] = [];
  for (let i = 0; i < 20; i += 1) table.push({ x: 60, y: 760 - i * 14, text: `Name ${i}` }, { x: 320, y: 760 - i * 14, text: String(1000 + i) });
  for (const page of await itemsOfPdf([wide, screenplay, table])) {
    assert.ok(pdfItemsToLines(page).every((line) => line.margin === undefined));
  }
});

test('one column of prose given word by word is not cut at a gap between words', () => {
  const rows = Array.from({ length: 30 }, (_unused, row) => {
    let x = 60;
    const parts = [];
    for (let word = 0; x < 480; word += 1) {
      const width = 18 + ((row * 7 + word * 13) % 30);
      parts.push({ text: 'word', x, right: x + width, size: 10 });
      x += width + 3;
    }
    return { y: 760 - row * 14, parts };
  });
  assert.equal(findGutter(rows), null);
});

// ---- footnotes -----------------------------------------------------------------------------------------------------------------------

test('footnotes leave the text, which then runs on across the page, and are kept in a last chapter', async () => {
  const first = prose('first', 20, 80);
  const second = prose('second', 20, 80);
  const script = await read([
    [...column(first, 60, 760), { x: 60, y: 123, size: 5, text: '1' }, { x: 66, y: 120, size: 8, text: 'The first note, which goes on' }, { x: 60, y: 110, size: 8, text: 'to a second line.' }, { x: 60, y: 100, size: 8, text: '2 The second note.' }, { x: 295, y: 40, text: '1' }],
    [...column(second, 60, 760), { x: 60, y: 100, size: 8, text: '* A note marked with a star.' }, { x: 295, y: 40, size: 8, text: '2' }],
  ]);
  assert.equal(script.chapters.length, 2);
  assert.deepEqual(words(script.chapters[0].text), words(`${first.join(' ')} ${second.join(' ')}`));
  assert.equal(script.chapters[1].title, 'Footnotes');
  assert.equal(script.chapters[1].text, 'Footnotes\n\n1 The first note, which goes on to a second line.\n\n2 The second note.\n\n* A note marked with a star.');
  assert.ok(script.notes.some((note) => note.startsWith('3 footnotes were taken out')));
});

test('footnotes at the foot of a column leave that column', async () => {
  const left = prose('left', 18, 40);
  const right = prose('right', 24, 40);
  const script = await read([[...column(left, 60, 760), { x: 60, y: 480, size: 7.5, text: '1 A note under the left column only.' }, ...column(right, 320, 760)]]);
  assert.deepEqual(words(script.chapters[0].text), words(`${left.join(' ')} ${right.join(' ')}`));
  assert.equal(script.chapters[1].text, 'Footnotes\n\n1 A note under the left column only.');
});

test('small print without a mark, small print in the middle and a page set small all stay in the text', async () => {
  const body = prose('body', 20, 80);
  const unmarked = await read([[...column(body, 60, 760), { x: 60, y: 100, size: 8, text: 'Printed on paper from managed forests.' }]]);
  assert.equal(unmarked.chapters.length, 1);
  assert.ok(unmarked.chapters[0].text.includes('managed forests'));
  const middle = await read([[...column(body.slice(0, 10), 60, 760), { x: 60, y: 600, size: 8, text: '1 A numbered item in small letters.' }, ...column(body.slice(10), 60, 560)]]);
  assert.equal(middle.chapters.length, 1);
  const allSmall = await read([column(body, 60, 760), column(body, 60, 760), [{ x: 60, y: 760, size: 8, text: '1 An endnote on a page of endnotes.' }]]);
  assert.ok(allSmall.chapters.every((chapter) => chapter.title !== 'Footnotes'));
});

test('a running header split over two columns is still dropped', async () => {
  const pages = [0, 1, 2].map((n) => [
    { x: 60, y: 810, text: 'The Harbour Review' }, { x: 420, y: 810, text: `Page ${n + 1}` },
    ...column(prose(`l${n}x`, 14, 40), 60, 760), ...column(prose(`r${n}x`, 14, 40), 320, 760),
  ]);
  const lines = (await itemsOfPdf(pages)).map(pdfItemsToLines);
  const text = pdfPagesToBlocks(lines).map((block) => block.text).join(' ');
  assert.ok(!text.includes('Harbour Review') && !text.includes('Page 2'), text.slice(0, 200));
});

// ---- tables in a PDF that has its text (APP-141) -----------------------------------------------------------------------------------

const cell = (str: string, x: number, y: number) => ({ str, transform: [11, 0, 0, 11, x, y], width: str.length * 5.5, height: 11 });

test('the rows of a table keep their cells apart; words a space apart stay one cell', () => {
  const rows = [['Office', 'Holder'], ['Harbour master', 'John Ashdown'], ['Town clerk', 'William Pettit']];
  const items = rows.flatMap((row, r) => [cell(row[0], 80, 700 - r * 18), cell(row[1], 300, 700 - r * 18)]);
  items.push(cell('The pilots', 72, 600), cell('told him.', 133, 600));
  const lines = pdfItemsToLines(items);
  assert.deepEqual(lines.map((line) => [line.text, Boolean(line.table)]), [['Office; Holder', true], ['Harbour master; John Ashdown', true], ['Town clerk; William Pettit', true], ['The pilots told him.', false]]);
});

test('a numbered list with its numbers set apart from long text is not a table, nor are two rows alone', () => {
  const list = [1, 2, 3, 4].flatMap((n) => [cell(`${n}.`, 80, 700 - n * 18), cell('A sentence of the list that is much longer than any cell of a table would be.', 130, 700 - n * 18)]);
  assert.ok(pdfItemsToLines(list).every((line) => !line.table && !line.text.includes('; ')));
  const two = pdfItemsToLines([cell('Left', 80, 700), cell('Right', 300, 700), cell('Left', 80, 682), cell('Right', 300, 682)]);
  assert.ok(two.every((line) => !line.table));
});
