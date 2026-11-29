#!/usr/bin/env node
/**
 * Lists the words in the interface texts of the source that occur in no English text, so German (and other)
 * words show up even when nobody has put them on the word list of scripts/lib/language-detect.mjs.
 *
 *   node scripts/find-unknown-words.mjs [--out words.txt]
 *   npm run audit:source-words
 *
 * How it works: it reads the string literals and JSX texts of src/ and electron/ (not tests, comments or src/i18n),
 * splits them into words of four or more letters and keeps the words that are in no README of node_modules, in no
 * TypeScript or @types declaration file and in none of the project's own documents. The corpus is small (about
 * 30,000 words), so the list also holds many English names, brands and story words: it is a list to read, not a verdict.
 * It runs in a few seconds. Each row is: word, count, first place, first example.
 *
 * Words with an umlaut or ß are split by the letter and are better found with a search for [äöüÄÖÜß]. Files that are German
 * on purpose (the legal pages, the sample sentences for the German voice, the German filler words) are skipped.
 */
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';

const root = process.cwd();
const outIndex = process.argv.indexOf('--out');
const outFile = outIndex > 0 ? process.argv[outIndex + 1] : '';
const SKIP_DIRS = /^(locale|locales|i18n|lang|languages|intl|l10n|translations|\.git|dist|release|coverage)$/i;
// German or French on purpose: legal pages, landing pages and the customer portal (their own languages), voice samples, keyword lists.
const INTENTIONAL = /(agb|datenschutz|widerruf|LandingFooter|voiceHear|autoCutLocal|BurstFramePanel|KnowledgeGraphPanel|landing-fr|landing-en|landing)\.(tsx|ts)$|[\\/](portal|landing)[\\/]/;

const english = new Set();
const addWords = (text) => { for (const match of text.matchAll(/[A-Za-z]{4,}/g)) english.add(match[0].toLowerCase()); };
const walkCorpus = (dir, depth = 0) => {
  if (depth > 4) return;
  let names;
  try { names = readdirSync(dir); } catch { return; }
  for (const name of names) {
    const full = join(dir, name);
    let info;
    try { info = statSync(full); } catch { continue; }
    if (info.isDirectory()) {
      if (!SKIP_DIRS.test(name) && !(depth > 1 && name === 'node_modules')) walkCorpus(full, depth + 1);
      continue;
    }
    const readme = /^readme\.(md|markdown)$/i.test(name);
    const declaration = /\.d\.ts$/.test(name) && /(^|[\\/])(typescript[\\/]lib|@types)([\\/]|$)/.test(full);
    if ((readme || declaration) && info.size < 2_000_000) {
      try { addWords(readFileSync(full, 'utf8')); } catch { /* unreadable file */ }
    }
  }
};
walkCorpus(join(root, 'node_modules'));
for (const dir of ['docs', 'future-improve', 'future-improvements', 'qa-reports', 'tracker']) walkCorpus(join(root, dir));
for (const file of ['README.md', 'CHANGELOG.md', 'RELEASE_PROCESS.md', 'CLAUDE.md']) { try { addWords(readFileSync(join(root, file), 'utf8')); } catch { /* none */ } }

const files = [];
const walkSource = (dir) => {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) { if (!['node_modules', 'i18n', 'dist'].includes(name)) walkSource(full); continue; }
    if (/\.(tsx?|jsx?)$/.test(name) && !/\.test\./.test(name) && !INTENTIONAL.test(full)) files.push(full);
  }
};
walkSource(join(root, 'src'));
walkSource(join(root, 'electron'));

const found = new Map();
for (const file of files) {
  const rel = relative(root, file).replace(/\\/g, '/');
  readFileSync(file, 'utf8').split(/\r?\n/).forEach((line, index) => {
    const trimmed = line.trim();
    if (trimmed.startsWith('//') || trimmed.startsWith('*') || trimmed.startsWith('/*')) return;
    const strings = new Set();
    for (const match of line.matchAll(/'((?:[^'\\]|\\.){3,160})'|"((?:[^"\\]|\\.){3,160})"|`((?:[^`\\]|\\.){3,160})`/g)) {
      // The parts of a template string between ${...} are the text.
      strings.add((match[1] ?? match[2] ?? match[3]).replace(/\$\{(?:[^{}]|\{[^{}]*\})*\}/g, ' ').replace(/\s+/g, ' ').trim());
    }
    for (const match of line.matchAll(/>([^<>{}]{3,160})</g)) strings.add(match[1].trim());
    // JSX text next to an expression ("Frame {n} / {total}"), and a line that holds only text.
    if (/\.tsx$/.test(file)) {
      const pieces = [...line.matchAll(/>([^<>{}]{2,120})\{/g), ...line.matchAll(/\}([^<>{}"'`]{2,120})[<{]/g)].map((match) => match[1].trim());
      if (/^[A-ZÄÖÜ][^<>{}"'`=;()[\]|&]{2,100}$/.test(trimmed)) pieces.push(trimmed);
      for (const piece of pieces) {
        // Not code: no operators, no trailing comma (an import or property line) and no CamelCase name.
        if (piece.length >= 3 && piece.length <= 70 && /^[A-ZÄÖÜ]/.test(piece) && !/[=;(){}[\]]|=>|\?\.|&&|\|\||,$|[a-z][A-Z]/.test(piece)) strings.add(piece);
      }
    }
    for (const text of strings) {
      // Identifiers, paths and ids are not texts.
      if (!text || /^[a-z][\w./:#@-]*$/.test(text) || /^[\w-]*[./:#@_][\w./:#@_-]*$/.test(text)) continue;
      for (const match of text.matchAll(/[A-Za-zÄÖÜäöüß]{4,}/g)) {
        const lower = match[0].toLowerCase();
        if (english.has(lower)) continue;
        // A plural, past or "-er" form of a known word counts as known.
        if (/(s|es|ed|ing|er|ly|d)$/.test(lower) && english.has(lower.replace(/(es|ed|ing|er|ly|s|d)$/, ''))) continue;
        const entry = found.get(lower) || { count: 0, where: `${rel}:${index + 1}`, example: text.slice(0, 90) };
        entry.count += 1;
        found.set(lower, entry);
      }
    }
  });
}

const rows = [...found].sort((a, b) => a[0].localeCompare(b[0])).map(([word, entry]) => `${word}\t${entry.count}\t${entry.where}\t${entry.example}`);
if (outFile) {
  writeFileSync(outFile, `${rows.join('\n')}\n`);
  console.log(`${rows.length} words not found in any English text; written to ${outFile}`);
} else {
  console.log(rows.join('\n'));
}
