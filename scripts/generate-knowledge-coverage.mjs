#!/usr/bin/env node
// Writes docs/CINEMATIC_KNOWLEDGE_COVERAGE.md from the knowledge registry, so the list of what the shot tools understand is never typed by hand.
//   node scripts/generate-knowledge-coverage.mjs          writes the file
//   node scripts/generate-knowledge-coverage.mjs --check   exits 1 when the file is out of date
import { readFileSync, writeFileSync } from 'node:fs';
import { buildKnowledgeCoverageMarkdown } from '../src/knowledge/coverageDoc.ts';

const target = new URL('../docs/CINEMATIC_KNOWLEDGE_COVERAGE.md', import.meta.url);
const text = buildKnowledgeCoverageMarkdown();
if (process.argv.includes('--check')) {
  let current = '';
  try { current = readFileSync(target, 'utf8'); } catch { /* missing */ }
  if (current !== text) { console.error('docs/CINEMATIC_KNOWLEDGE_COVERAGE.md is out of date. Run: node scripts/generate-knowledge-coverage.mjs'); process.exit(1); }
  console.log('docs/CINEMATIC_KNOWLEDGE_COVERAGE.md is up to date.');
} else {
  writeFileSync(target, text);
  console.log('Wrote docs/CINEMATIC_KNOWLEDGE_COVERAGE.md');
}
