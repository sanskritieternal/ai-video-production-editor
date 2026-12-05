// Measures what a project of N shots costs in the parts that run on every edit, save and open (audit Release 7). Node only: the numbers of the
// window itself (open time, scroll, memory) come from the live runs written up next to the result. Writes qa-reports/scale/bench-<date>.json.
//   node scripts/bench-scale.mjs [100 500 1000 5000]
import { performance } from 'node:perf_hooks';
import { gzipSync, gunzipSync } from 'node:zlib';
import fs from 'node:fs';
import { syntheticProjectJson } from '../src/services/syntheticProject.ts';
import { reconcileShotTracking } from '../src/services/shotIdentity.ts';
import { findContinuityDefects } from '../src/services/continuityDefects.ts';
import { buildCoverageReview } from '../src/services/coverageReviewReport.ts';
import { syntheticReferences } from '../src/services/syntheticProject.ts';

const sizes = process.argv.slice(2).map(Number).filter(Boolean);
const list = sizes.length ? sizes : [100, 500, 1000, 5000];
const time = (fn, runs = 3) => { let best = Infinity; let result; for (let i = 0; i < runs; i += 1) { const t = performance.now(); result = fn(); best = Math.min(best, performance.now() - t); } return { ms: Math.round(best * 10) / 10, result }; };

const rows = [];
for (const n of list) {
  global.gc?.();
  const heap0 = process.memoryUsage().heapUsed;
  const project = syntheticProjectJson({ shots: n });
  const shots = project.projectHub.shotPrompts;
  const references = syntheticReferences(12);
  const stringify = time(() => JSON.stringify(project));
  const text = stringify.result;
  const parse = time(() => JSON.parse(text));
  const gzip = time(() => gzipSync(text));
  const gunzip = time(() => gunzipSync(gzip.result));
  const reconcile = time(() => reconcileShotTracking(shots));
  const continuity = time(() => findContinuityDefects(shots, references));
  const review = time(() => buildCoverageReview(project.storyBible.script, shots, references));
  const perEditStringify = time(() => JSON.stringify(shots));
  const heap = process.memoryUsage().heapUsed - heap0;
  rows.push({
    shots: n, projectJsonKB: Math.round(text.length / 1024), gzipKB: Math.round(gzip.result.length / 1024),
    stringifyMs: stringify.ms, parseMs: parse.ms, gzipMs: gzip.ms, gunzipMs: gunzip.ms,
    reconcileMs: reconcile.ms, continuityMs: continuity.ms, coverageReviewMs: review.ms, shotsStringifyMs: perEditStringify.ms, heapMB: Math.round(heap / 1048576),
  });
}
const out = { measuredAt: new Date().toISOString(), node: process.version, note: 'Node-side costs only (serialising, parsing, history compression, tracking, checks). Window numbers are in the live run notes.', rows };
console.table(rows);
fs.mkdirSync('qa-reports/scale', { recursive: true });
fs.writeFileSync(`qa-reports/scale/bench-${new Date().toISOString().slice(0, 10)}.json`, `${JSON.stringify(out, null, 2)}\n`);
