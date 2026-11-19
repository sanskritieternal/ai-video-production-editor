#!/usr/bin/env node
// Rewrites hardcoded dark-only Tailwind classes (gray-*, text-white ...) to the semantic,
// theme-aware ones defined in tailwind.config.cjs (bg-card, text-fg, border-line ...).
//
//   node scripts/migrate-theme-classes.mjs <file|dir> [...]   rewrite in place
//   node scripts/migrate-theme-classes.mjs --check <file|dir> [...]   list leftovers, exit 1 if any
//
// Things it will NOT guess and reports instead: light grays used as backgrounds (gray-50..300),
// dark grays used as text (gray-700..950), bg-white, bg-black. `text-white` is kept when the same
// class string has a coloured/gradient/black background, because white-on-colour is right in both themes.
import fs from 'node:fs';
import path from 'node:path';

const check = process.argv.includes('--check');
const targets = process.argv.slice(2).filter((a) => !a.startsWith('--'));

const SURFACE = { 950: 'surface', 900: 'panel', 800: 'card', 700: 'raised', 600: 'raised-2', 500: 'line-strong' };
const LINE = { 950: 'line', 900: 'line', 800: 'line', 700: 'line', 600: 'line-strong', 500: 'line-strong', 400: 'line-strong' };
const TEXT = { 50: 'fg', 100: 'fg', 200: 'fg', 300: 'fg-muted', 400: 'fg-muted', 500: 'fg-subtle', 600: 'fg-subtle' };
const MAPS = {
  bg: SURFACE, from: SURFACE, via: SURFACE, to: SURFACE,
  border: LINE, divide: LINE, ring: LINE, outline: LINE,
  text: TEXT, placeholder: TEXT, caret: TEXT, fill: TEXT, stroke: TEXT,
};

// Pastel status colours (text-amber-300, border-teal-500/40, bg-red-400/15 ...) were picked for a dark
// background and wash out on light. Fold each hue family into the matching semantic token.
const FAMILY = {
  amber: 'warn', yellow: 'warn', orange: 'warn',
  emerald: 'success', green: 'success', lime: 'success', teal: 'success',
  red: 'danger', rose: 'danger', pink: 'danger',
  sky: 'accent', blue: 'accent', indigo: 'accent', cyan: 'accent', purple: 'accent', violet: 'accent', fuchsia: 'accent',
};
const HUE = /(^|[\s"'`{(])((?:[a-z0-9-]+:)*)(bg|from|via|to|border|divide|ring|outline|text|placeholder|caret|fill|stroke)-(amber|yellow|orange|emerald|green|lime|teal|red|rose|pink|sky|blue|indigo|cyan|purple|violet|fuchsia)-(\d{2,3})(\/\d+|\/\[[^\]]+\])?(?=$|[\s"'`}):,])/g;

// Translucent white washes (bg-white/5, border-white/10) are the dark-theme way to draw a subtle surface or
// hairline; on light they vanish. fg flips with the theme, so the same alpha works in both.
const WHITE_WASH = /(^|[\s"'`{(])((?:[a-z0-9-]+:)*)(bg|from|via|to|border|divide|ring|outline|placeholder)-white(\/\d+|\/\[[^\]]+\])(?=$|[\s"'`}):,])/g;

// Solid brand-ish fills (bg-purple-600, hover:bg-indigo-500 ...) become the single action colour so every
// workspace shares one primary button. Status hues (red/green/amber) stay as they are.
const BRAND_SOLID = /(^|[\s"'`{(])((?:[a-z0-9-]+:)*)bg-(indigo|purple|violet|fuchsia|blue|sky|cyan)-(\d{3})(?=$|[\s"'`}):,])/g;

const GRAY = /(^|[\s"'`{(])((?:[a-z0-9-]+:)*)(bg|from|via|to|border|divide|ring|outline|text|placeholder|caret|fill|stroke)-(?:gray|slate|zinc|neutral|stone)-(\d{2,3})(\/\d+|\/\[[^\]]+\])?(?=$|[\s"'`}):,])/g;
const WHITE = /(^|[\s"'`{(])((?:[a-z0-9-]+:)*)text-white(\/\d+)?(?=$|[\s"'`}):,])/g;
const COLOURED_BG = /(?:^|[\s"'`{(:])(?:[a-z0-9-]+:)*(?:bg-(?!gray|slate|zinc|neutral|stone|white|transparent|black\/0)[a-z]+-\d{2,3}|bg-gradient|bg-black(?!\/\d)|bg-\[#|bg-(?:action|(?:danger|success|accent|warn)-fill)(?![\w-])|bg-(?:danger|success|accent|warn)(?![\w\/-]))/;
const LITERAL = /"[^"\n]*"|'[^'\n]*'|`[^`]*`/g;

const stats = {};
const leftovers = [];
const bump = (key) => { stats[key] = (stats[key] || 0) + 1; };

function rewriteLiteral(lit, file, offsetLine) {
  if (!/(?:gray|slate|zinc|neutral|stone|amber|yellow|orange|emerald|green|lime|teal|red|rose|pink|sky|blue|indigo|cyan|purple|violet|fuchsia)-\d|-white|bg-black/.test(lit)) return lit;
  let out = lit.replace(GRAY, (m, pre, variants, prop, shade, alpha = '') => {
    const target = MAPS[prop]?.[Number(shade)];
    if (!target) {
      leftovers.push(`${file}:${offsetLine}  ${prop}-gray-${shade}${alpha} (no safe mapping)`);
      return m;
    }
    bump(`${prop}-gray-${shade} -> ${prop}-${target}`);
    return `${pre}${variants}${prop}-${target}${alpha}`;
  });
  out = out.replace(WHITE_WASH, (m, pre, variants, prop, alpha) => {
    bump(`${prop}-white/N -> ${prop}-fg/N`);
    return `${pre}${variants}${prop}-fg${alpha}`;
  });
  out = out.replace(BRAND_SOLID, (m, pre, variants, family, shade) => {
    const n = Number(shade);
    if (n < 400 || n > 800) return m;
    if (variants.includes('hover:') || variants.includes('active:')) {
      bump('hover:bg-brand-N -> hover:brightness-110');
      return `${pre}${variants.replace(/(hover|active):/, '$1:')}brightness-110`.replace(/brightness-110$/, 'brightness-110');
    }
    bump(`bg-${family}-N -> bg-action`);
    return `${pre}${variants}bg-action`;
  });
  const keepWhite = COLOURED_BG.test(out);
  out = out.replace(HUE, (m, pre, variants, prop, family, shade, alpha = '') => {
    const n = Number(shade);
    const tint = Boolean(alpha);
    const ok = prop === 'text' ? n <= 500 : ['bg', 'from', 'via', 'to'].includes(prop) ? tint : n <= 600 || tint;
    if (!ok) return m;
    const target = FAMILY[family];
    bump(`${prop}-${family} -> ${prop}-${target}`);
    return `${pre}${variants}${prop}-${target}${alpha}`;
  });
  out = out.replace(WHITE, (m, pre, variants, alpha = '') => {
    if (keepWhite) return m;
    bump('text-white -> text-fg');
    return `${pre}${variants}text-fg${alpha}`;
  });
  if (/(^|[\s"'`])(?:[a-z0-9-]+:)*bg-white(?![\w-])/.test(out)) leftovers.push(`${file}:${offsetLine}  bg-white (decide by hand)`);
  return out;
}

function processFile(file) {
  const src = fs.readFileSync(file, 'utf8');
  const next = src.replace(LITERAL, (lit, offset) => {
    const line = src.slice(0, offset).split('\n').length;
    return rewriteLiteral(lit, file, line);
  });
  if (!check && next !== src) fs.writeFileSync(file, next);
  return next !== src;
}

function* walk(p) {
  const st = fs.statSync(p);
  if (st.isDirectory()) {
    for (const e of fs.readdirSync(p)) yield* walk(path.join(p, e));
  } else if (/\.(tsx|ts|jsx|js)$/.test(p) && !/\.test\./.test(p)) yield p;
}

let changed = 0;
for (const t of targets) for (const f of walk(t)) if (processFile(f)) changed += 1;

if (check) {
  const remaining = Object.keys(stats).length ? Object.entries(stats) : [];
  if (remaining.length || leftovers.length) {
    console.log('Not migrated yet:');
    remaining.forEach(([k, n]) => console.log(`  ${n}x ${k.split(' -> ')[0]}`));
    leftovers.slice(0, 60).forEach((l) => console.log('  ' + l));
    process.exit(1);
  }
  console.log('Clean: no hardcoded dark-only classes.');
} else {
  console.log(`Rewrote ${changed} file(s).`);
  Object.entries(stats).sort((a, b) => b[1] - a[1]).forEach(([k, n]) => console.log(`  ${n}x ${k}`));
  if (leftovers.length) {
    console.log(`\nNeeds a human (${leftovers.length}):`);
    leftovers.slice(0, 60).forEach((l) => console.log('  ' + l));
  }
}
