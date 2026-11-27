// Small helpers that make JavaScript behave like the Python the generator's checker was written in, so the TypeScript checker
// gives the same answers on the same text. Plain functions only (they run under node's test runner).

const WORD = '\\p{L}\\p{N}_';
const BOUNDARY = `(?:(?<=[${WORD}])(?![${WORD}])|(?<![${WORD}])(?=[${WORD}]))`;
const NOT_BOUNDARY = `(?:(?<=[${WORD}])(?=[${WORD}])|(?<![${WORD}])(?![${WORD}]))`;

/**
 * Builds a RegExp from a pattern written for Python's `re`: \b, \w and \d follow Python's Unicode rules (so a Devanagari letter next to an
 * English word is not a word boundary, as in Python), \Z is the end of the text, and a leading (?m) / (?s) / (?i) sets that flag.
 * Always compiled with the `u` flag.
 */
export const pyRe = (source: string, flags = ''): RegExp => {
  let rest = source;
  let extra = '';
  for (;;) {
    const lead = rest.match(/^\(\?([msi])\)/);
    if (!lead) break;
    extra += lead[1];
    rest = rest.slice(lead[0].length);
  }
  let out = '';
  let inClass = false;
  for (let i = 0; i < rest.length; i += 1) {
    const ch = rest[i];
    if (ch === '\\') {
      const next = rest[i + 1];
      i += 1;
      if (next === 'b' && !inClass) out += BOUNDARY;
      else if (next === 'B' && !inClass) out += NOT_BOUNDARY;
      else if (next === 'w') out += inClass ? WORD : `[${WORD}]`;
      else if (next === 'W') out += `[^${WORD}]`;
      else if (next === 'd') out += '\\p{Nd}';
      else if (next === 'Z') out += '(?![\\s\\S])';
      else out += `\\${next}`;
      continue;
    }
    if (ch === '[' && !inClass) inClass = true;
    else if (ch === ']' && inClass) inClass = false;
    out += ch;
  }
  const all = new Set((flags + extra + 'u').split(''));
  return new RegExp(out, [...all].join(''));
};

/** Python's re.escape for text that goes into a pattern. */
const ESCAPE = new RegExp('[.*+?^${}()|\\[\\]\\\\/]', 'g');
export const reEscape = (text: string): string => text.replace(ESCAPE, '\\$&');

const LINE_BREAKS = new RegExp('\r\n|[\n\r\v\f\x1c-\x1e\x85\u2028\u2029]');
/** Python's str.splitlines (no empty last element after a final newline). */
export const splitLines = (text: string): string[] => {
  const parts = text.split(LINE_BREAKS);
  if (parts.length && parts[parts.length - 1] === '' ) parts.pop();
  return parts;
};

/** Python's str.split() with no argument: words separated by any whitespace. */
export const words = (text: string): string[] => text.split(/\s+/).filter(Boolean);

/** Python's float(text) for plain numbers; null where Python raises ValueError (empty, letters). */
export const pyFloat = (text: string): number | null => {
  const t = text.trim();
  return /^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/.test(t) ? Number(t) : null;
};

/** Python's format(x, 'g') for the numbers the checker prints (six significant digits, no trailing zeros). */
export const fmtG = (n: number): string => {
  if (Number.isInteger(n) && Math.abs(n) < 1e6) return String(n);
  return String(Number(n.toPrecision(6)));
};

/** Python's format(x, '.0f'): halves go to the even neighbour. */
export const fmtFixed0 = (x: number): string => {
  const floor = Math.floor(x);
  const diff = x - floor;
  let rounded: number;
  if (diff === 0.5) rounded = floor % 2 === 0 ? floor : floor + 1;
  else rounded = Math.round(x);
  return String(Object.is(rounded, -0) ? 0 : rounded);
};

/** Python's repr() of a string (single quotes unless the text has one and no double quote). */
export const pyRepr = (text: string): string => {
  const hasSingle = text.includes("'");
  const hasDouble = text.includes('"');
  const quote = hasSingle && !hasDouble ? '"' : "'";
  const body = text.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/\r/g, '\\r').replace(/\t/g, '\\t');
  return quote + (quote === "'" ? body.replace(/'/g, "\\'") : body) + quote;
};

/** Python's dict repr for a small number-to-number map, in insertion order. */
export const pyDictRepr = (map: Map<number, number>): string => `{${[...map.entries()].map(([k, v]) => `${k}: ${v}`).join(', ')}}`;

/** Python's Counter: counts in insertion order. */
export const counter = <T,>(items: Iterable<T> = []): Map<T, number> => {
  const map = new Map<T, number>();
  for (const item of items) map.set(item, (map.get(item) || 0) + 1);
  return map;
};

/** Python's sorted() on strings (by code point; the checker's texts are all in the BMP or compare the same). */
export const sortedStrings = (items: Iterable<string>): string[] => [...items].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));

/** Python's bytes length of a string in UTF-8. */
export const utf8Length = (text: string): number => new TextEncoder().encode(text).length;

/** Python's len() of a string: counts code points, not UTF-16 units. */
export const plen = (text: string): number => Array.from(text).length;
