// Makes the pictures for the 13 new shot types and 8 new lenses (APP-199) with the editor's image model, in a scratch project. SPENDS CREDITS (one image each).
//   node scripts/look-tools/generate-camera-pictures.mjs --dry-run
//   node scripts/look-tools/generate-camera-pictures.mjs --ids two_shot,profile   (ids of shot types or lenses)
//   node scripts/look-tools/generate-camera-pictures.mjs --work <folder>           default: ./camera-pictures-work (not in git)
// Saves 1024x571 JPEG files into src/assets (visuals/ for shot types, lenses/ for lenses). Resumable: a finished id is skipped. The editor must be open.
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { callTool, ensureScratchProject, makeLogger, parseArgs, repoRoot } from './common.mjs';
import { ALL_PICTURES } from './cameraPictureData.mjs';

const args = parseArgs();
const work = resolve(args.work || 'camera-pictures-work');
const resultsDir = join(work, 'results');
const log = makeLogger(join(work, 'generate.log'));
const wanted = typeof args.ids === 'string' ? new Set(args.ids.split(',')) : null;
const outPath = (entry) => join(repoRoot, ...entry.out);
const todo = ALL_PICTURES.filter((entry) => (!wanted || wanted.has(entry.id)) && !existsSync(outPath(entry)));
console.log(`${ALL_PICTURES.length} pictures, ${todo.length} still to make${args['dry-run'] ? ' (dry run: nothing is sent)' : ''}`);
if (args['dry-run']) { for (const entry of todo) console.log(`- ${entry.kind} ${entry.id} -> ${entry.out.join('/')}: ${entry.prompt}`); process.exit(0); }
if (!todo.length) process.exit(0);

mkdirSync(resultsDir, { recursive: true });
const scratch = join(work, 'pictures-project');
const mediaDir = join(scratch, 'media', 'images');
const ffmpeg = createRequire(import.meta.url)('ffmpeg-static');
const savedMedia = (entry) => {
  try {
    const id = JSON.parse(readFileSync(join(resultsDir, `${entry.id}.json`), 'utf8')).result.mediaItems[0].id;
    const tail = id.replace(/-/g, '_');
    return readdirSync(mediaDir).find((name) => name.includes(tail));
  } catch { return undefined; }
};
for (const entry of todo) {
  for (let attempt = 1; attempt <= 3 && !savedMedia(entry); attempt += 1) {
    if (!(await ensureScratchProject(scratch, 'Camera pictures (scratch)', log))) { log('editor never came back; stopping'); process.exit(3); }
    try {
      const result = await callTool('image_gen_generate', {
        confirm: true,
        settings: { activeTab: 'generate', modelId: 'veo-studio-image', aspectRatio: '16:9', imageSize: '1K', prompt: entry.prompt, negativePrompt: 'text, letters, watermark, logo, caption, frame, border', customStyle: '', selectedStyleId: '' },
      }, 900000);
      writeFileSync(join(resultsDir, `${entry.id}.json`), JSON.stringify(result));
      // The picture reaches the project's media folder only when the project is saved.
      await callTool('project_save', {}, 120000).catch(() => undefined);
      await new Promise((go) => setTimeout(go, 2000));
    } catch (error) { log(`${entry.id}: ${error.message}`); }
    log(`${entry.id} attempt ${attempt} ${savedMedia(entry) ? 'ok' : 'FAILED'}`);
  }
  const source = savedMedia(entry);
  if (!source) continue;
  mkdirSync(join(repoRoot, ...entry.out.slice(0, -1)), { recursive: true });
  const run = spawnSync(ffmpeg, ['-y', '-loglevel', 'error', '-i', join(mediaDir, source), '-vf', 'scale=1024:571:force_original_aspect_ratio=increase,crop=1024:571', '-q:v', '4', outPath(entry)], { encoding: 'utf8' });
  log(`${entry.id} ${run.status === 0 ? 'saved ' + entry.out.join('/') : 'ffmpeg failed ' + run.stderr}`);
}
await callTool('project_save').catch(() => undefined);
log('DONE. Look at every picture before wiring it into the pickers.');
