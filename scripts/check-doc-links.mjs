#!/usr/bin/env node
// Lists broken local Markdown links (no network). Usage:
//   node scripts/check-doc-links.mjs            report active docs and historical docs
//   node scripts/check-doc-links.mjs --strict   exit 1 if an ACTIVE doc has a broken link
// Historical evidence folders are reported but never fail the check (APP-800).
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const HISTORICAL = ['future-improve/', 'future-improvements/', 'qa-reports/', 'audit-reports/', 'docs/history/', 'design-mockups/', 'mockups/'];

export function markdownFiles() {
  try {
    const out = execFileSync('git', ['ls-files', '-z', '--', '*.md'], { cwd: root, encoding: 'utf8', maxBuffer: 1 << 26 });
    return out.split('\0').filter(Boolean).filter((f) => existsSync(path.join(root, f)));
  } catch {
    const found = [];
    const walk = (d) => {
      for (const n of readdirSync(d)) {
        if (['node_modules', '.git', '.claude', 'dist', 'release'].includes(n)) continue;
        const p = path.join(d, n);
        if (statSync(p).isDirectory()) walk(p);
        else if (n.endsWith('.md')) found.push(path.relative(root, p).split(path.sep).join('/'));
      }
    };
    walk(root);
    return found;
  }
}

export function isHistorical(file) {
  return HISTORICAL.some((h) => file.startsWith(h));
}

export function brokenLinks(file) {
  const text = readFileSync(path.join(root, file), 'utf8');
  const broken = [];
  let inFence = false;
  const lines = text.split(/\r?\n/);
  lines.forEach((line, i) => {
    if (/^\s*(```|~~~)/.test(line)) { inFence = !inFence; return; }
    if (inFence) return;
    const noCode = line.replace(/`[^`]*`/g, '');
    for (const m of noCode.matchAll(/!?\[[^\]]*\]\(\s*(<[^>]+>|[^)\s]+)(?:\s+"[^"]*")?\s*\)/g)) {
      let target = m[1].replace(/^<|>$/g, '');
      if (/^([a-z][a-z0-9+.-]*:|#|\/\/)/i.test(target)) continue;
      target = target.split('#')[0].split('?')[0];
      if (!target) continue;
      try { target = decodeURIComponent(target); } catch { /* keep raw */ }
      const resolved = target.startsWith('/')
        ? path.join(root, target)
        : path.resolve(root, path.dirname(file), target);
      if (!existsSync(resolved)) broken.push({ file, line: i + 1, target: m[1] });
    }
  });
  return broken;
}

export function scan() {
  const files = markdownFiles();
  const active = [];
  const historical = [];
  let occurrences = 0;
  for (const f of files) {
    const b = brokenLinks(f);
    (isHistorical(f) ? historical : active).push(...b);
    occurrences += (readFileSync(path.join(root, f), 'utf8').match(/\]\(/g) || []).length;
  }
  return { files: files.length, occurrences, active, historical };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const r = scan();
  const show = (title, list) => {
    console.log(`\n${title}: ${list.length}`);
    for (const b of list) console.log(`  ${b.file}:${b.line}  ->  ${b.target}`);
  };
  console.log(`Scanned ${r.files} Markdown files, about ${r.occurrences} links.`);
  show('Broken links in ACTIVE docs', r.active);
  if (!process.argv.includes('--quiet-historical')) show('Broken links in HISTORICAL evidence (left as is)', r.historical);
  else console.log(`\nBroken links in HISTORICAL evidence (left as is): ${r.historical.length}`);
  if (process.argv.includes('--strict') && r.active.length) process.exit(1);
}
