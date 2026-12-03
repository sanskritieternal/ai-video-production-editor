/**
 * CSV writer for the analysis tools (image to prompt, video breakdown).
 *
 * RFC 4180: a cell with a comma, a quote or a line break is quoted and its quotes are doubled. A cell that a
 * spreadsheet would run as a formula (it starts with = + - @ or a tab) gets a leading apostrophe, so a prompt
 * copied from a picture can never become a formula when the file is opened in Excel. Plain numbers such as -3 stay as they are.
 * Pure: no DOM, no Electron.
 */

const FORMULA_START = /^[=+\-@\t\r]/;
const PLAIN_NUMBER = /^[-+]?\d+(?:[.,]\d+)?$/;

export const csvCell = (value: unknown): string => {
  let text = value === null || value === undefined ? '' : String(value);
  if (FORMULA_START.test(text) && !PLAIN_NUMBER.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

/** One header row and one row per record, lines ended with CRLF. `columns` are the keys read from each record, in order. */
export const toCsv = (columns: ReadonlyArray<{ key: string; header: string }>, records: ReadonlyArray<Record<string, unknown>>): string => {
  const lines = [columns.map((column) => csvCell(column.header)).join(',')];
  for (const record of records) lines.push(columns.map((column) => csvCell(record[column.key])).join(','));
  return `${lines.join('\r\n')}\r\n`;
};

/** A file name part with no characters Windows refuses, for the CSV the user downloads. */
export const safeFileStem = (value: string, fallback = 'analysis'): string => {
  const stem = String(value || '').replace(/\.[A-Za-z0-9]{1,5}$/, '').normalize('NFKC').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
  return stem || fallback;
};

/** The UTF-8 byte order mark makes Excel read Hindi and other non-Latin prompts correctly. */
export const withByteOrderMark = (csv: string): string => (csv.startsWith('﻿') ? csv : `﻿${csv}`);
