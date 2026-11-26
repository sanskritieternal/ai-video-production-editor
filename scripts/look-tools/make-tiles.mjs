// Turns the generated pictures into look tiles: 480x300 JPEG (16:10 crop) in src/assets/styles/looks/<id>.jpg.
//   node scripts/look-tools/make-tiles.mjs [--work <folder>]
// Maps look id -> picture file through the job id saved in <work>/results/<id>.json. Needs the ffmpeg-static package.
import { readFileSync, readdirSync, mkdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { parseArgs, repoRoot } from './common.mjs';

const work = resolve(parseArgs().work || 'look-tools-work');
const mediaDir = join(work, 'pictures-project', 'media', 'images');
const outDir = join(repoRoot, 'src', 'assets', 'styles', 'looks');
const ffmpeg = createRequire(import.meta.url)('ffmpeg-static');
mkdirSync(outDir, { recursive: true });

const files = readdirSync(mediaDir);
const prompts = JSON.parse(readFileSync(join(work, 'prompts.json'), 'utf8'));
let made = 0;
const missing = [];
for (const look of prompts) {
  let jobId;
  try { jobId = JSON.parse(readFileSync(join(work, 'results', `${look.id}.json`), 'utf8')).result.mediaItems[0].id; } catch { missing.push(look.id); continue; }
  const tail = jobId.replace(/-/g, '_');
  const source = files.find((name) => name.includes(tail));
  if (!source) { missing.push(look.id); continue; }
  const run = spawnSync(ffmpeg, ['-y', '-loglevel', 'error', '-i', join(mediaDir, source), '-vf', 'scale=480:300:force_original_aspect_ratio=increase,crop=480:300', '-q:v', '4', join(outDir, `${look.id}.jpg`)], { encoding: 'utf8' });
  if (run.status !== 0) { console.error(look.id, run.stderr); missing.push(look.id); continue; }
  made += 1;
}
const sizes = readdirSync(outDir).map((name) => statSync(join(outDir, name)).size);
console.log(`made ${made}/${prompts.length}; missing: ${missing.join(', ') || 'none'}`);
console.log(`total ${(sizes.reduce((a, b) => a + b, 0) / 1024).toFixed(0)} KB, largest ${(Math.max(...sizes, 0) / 1024).toFixed(0)} KB (tests want each under 200 KB)`);
