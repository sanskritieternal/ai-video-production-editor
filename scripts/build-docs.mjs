#!/usr/bin/env node
// Guide sync from the command line. Rebuilds docs/reference/ and the generated blocks of four guide documents
// from the app source, archives the previous version in docs/history/ and records the run.
//
//   node scripts/build-docs.mjs                 sync (npm run docs:build)
//   node scripts/build-docs.mjs --check         write nothing; exit 1 when the generated files are out of date (npm run docs:check)
//   node scripts/build-docs.mjs --dry-run       print the sync report; write nothing
//   node scripts/build-docs.mjs --repo <folder> run against another checkout, for example a scratch copy
//   node scripts/build-docs.mjs --trigger <name> label the run in the Timeline: cli (default), build, dev-button, source-tree
//
// Exit code: 0 when the files are current or were rewritten, 1 when the sync failed or --check found them out of date.
// See docs/GUIDE_SYNC.md.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runSync } from './docs-gen/sync.mjs';

const TRIGGERS = ['cli', 'build', 'dev-button', 'source-tree'];

export function parseArgs(argv) {
  const args = { repo: '', mode: 'write', trigger: 'cli', help: false };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--repo') args.repo = argv[++i] ?? '';
    else if (a === '--check') args.mode = 'check';
    else if (a === '--dry-run') args.mode = 'dry';
    else if (a === '--trigger') args.trigger = argv[++i] ?? '';
    else if (a === '-h' || a === '--help') args.help = true;
    else throw new Error(`unknown option ${a}`);
  }
  if (!TRIGGERS.includes(args.trigger)) throw new Error(`--trigger must be one of: ${TRIGGERS.join(', ')}`);
  return args;
}

export function appVersion(repo) {
  try { return JSON.parse(fs.readFileSync(path.join(repo, 'package.json'), 'utf8')).version ?? ''; } catch { return ''; }
}

export function main(argv) {
  let args;
  try { args = parseArgs(argv); } catch (err) { console.error(err.message); return 2; }
  if (args.help) {
    console.log('Usage: node scripts/build-docs.mjs [--check | --dry-run] [--repo <folder>] [--trigger cli|build|dev-button|source-tree]');
    return 0;
  }
  const repo = path.resolve(args.repo || path.join(path.dirname(fileURLToPath(import.meta.url)), '..'));
  const result = runSync({ repo, mode: args.mode, trigger: args.trigger, version: appVersion(repo) });
  const c = result.counts;
  if (result.status === 'failed') {
    console.error('Guide sync failed: ' + result.error);
    if (args.mode === 'write') console.error('The last good version of the generated files was kept. The failure is recorded in docs/history/index.json.');
    return 1;
  }
  if (args.mode === 'dry') console.log(result.report);
  if (result.status === 'unchanged') {
    console.log('Guide sync: no changes. New: 0   Removed: 0   Changed: 0');
    return 0;
  }
  if (result.status === 'stale') {
    console.log(`Generated files that differ (${result.files.length}):`);
    for (const f of result.files) console.log('  ' + f);
    if (args.mode === 'check') { console.error('The generated guide files are out of date. Run: npm run docs:build'); return 1; }
    return 0;
  }
  console.log(`Guide sync done: ${result.files.length} files updated. ` + (c.firstRun ? 'New: first run   Removed: first run   Changed: first run' : `New: ${c.new}   Removed: ${c.removed}   Changed: ${c.changed}`));
  console.log('Previous versions are in docs/history/' + result.entry.id + '/before/');
  return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = main(process.argv.slice(2));
