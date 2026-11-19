#!/usr/bin/env node
// Follow-up to migrate-theme-classes.mjs. Semantic colours (accent/success/danger/warn) are tuned as TEXT
// colours: light on dark, dark on light. Used as a solid-ish FILL with white text (bg-accent/80 text-fg) they
// fail in both themes. This rewrites such fills to the *-fill tokens (same saturated colour in both themes)
// and puts text-white back, once per quoted class string so ternary branches stay independent.
//
//   node scripts/fix-fill-text.mjs src          rewrite in place
//   node scripts/fix-fill-text.mjs --check src  list remaining offenders, exit 1 if any
import fs from 'node:fs';
import path from 'node:path';

const check = process.argv.includes('--check');
const targets = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const FILL = /(^|[\s"'`{(])((?:[a-z0-9-]+:)*)bg-(accent|success|danger|warn|action)(?:\/(\d+))?(?=$|[\s"'`}):,])/g;
const TEXT_FG = /(^|[\s"'`{(])((?:[a-z0-9-]+:)*)text-fg(\/\d+)?(?=$|[\s"'`}):,])/g;
const UNIT = /"[^"\n{}<>]*"|'[^'\n{}<>]*'|`[^`\n${}<>]*`/g; // single-line, no JSX/braces: avoids pairing quotes across elements
const hits = [];

function fixUnit(unit, file, line) {
  if (!/bg-(accent|success|danger|warn|action)/.test(unit)) return unit;
  // Already-migrated fills count too, so the script can be re-run.
  const FILL2 = /(^|[\s"'`{(])((?:[a-z0-9-]+:)*)bg-(accent|success|danger|warn)(-fill)?(?:\/(\d+))?(?=$|[\s"'`}):,])|(^|[\s"'`{(])((?:[a-z0-9-]+:)*)bg-action(?=$|[\s"'`}):,])/g;
  let strong = false, mid = false;
  let out = unit.replace(FILL2, (m, pre, variants, name, isFill, alpha, pre2, variants2) => {
    if (name === undefined) { if (!variants2) strong = true; return m; } // bg-action
    if (variants) return m; // hover:/focus: fills say nothing about the resting text colour
    const a = alpha === undefined ? 100 : Number(alpha);
    if (a < 40) return m; // light tint: keeps text-<semantic>
    if (a >= 70) strong = true; else mid = true;
    return `${pre}${variants}bg-${name}-fill${alpha !== undefined ? `/${alpha}` : ''}`;
  });
  if (strong) out = out.replace(TEXT_FG, (m, pre, variants, alpha = '') => `${pre}${variants}text-white${alpha}`);
  else if (mid) out = out.replace(/(^|[\s"'`{(])((?:[a-z0-9-]+:)*)text-white(?=$|[\s"'`}):,])/g, (m, pre, variants) => `${pre}${variants}text-fg`);
  if (out !== unit) hits.push(`${file}:${line}`);
  return out;
}

function processFile(file) {
  const src = fs.readFileSync(file, 'utf8');
  const next = src.replace(UNIT, (u, offset) => fixUnit(u, file, src.slice(0, offset).split('\n').length));
  if (!check && next !== src) fs.writeFileSync(file, next);
  return next !== src;
}
function* walk(p) {
  const st = fs.statSync(p);
  if (st.isDirectory()) for (const e of fs.readdirSync(p)) yield* walk(path.join(p, e));
  else if (/\.(tsx|ts)$/.test(p) && !/\.test\./.test(p)) yield p;
}
let changed = 0;
for (const t of targets) for (const f of walk(t)) if (processFile(f)) changed += 1;
console.log(check ? `${hits.length} offender(s)` : `Rewrote ${changed} file(s), ${hits.length} class strings`);
if (check && hits.length) { hits.slice(0, 40).forEach((h) => console.log('  ' + h)); process.exit(1); }
