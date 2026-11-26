// Makes one picture per look with the editor's image model, into a scratch project. SPENDS CREDITS (one image per look).
//   node scripts/look-tools/generate-pictures.mjs --dry-run                 list what would be made, spend nothing
//   node scripts/look-tools/generate-pictures.mjs --ids ink-wash,woodcut-print
//   node scripts/look-tools/generate-pictures.mjs --work <folder>           default: ./look-tools-work (not in git)
// Resumable: a look with a saved result in <work>/results is skipped. The editor must be open.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { callTool, ensureScratchProject, makeLogger, parseArgs, repoRoot } from './common.mjs';
import { buildPicturePrompt, loadLooks, parseSubjects } from './lookData.mjs';

const args = parseArgs();
const work = resolve(args.work || 'look-tools-work');
const resultsDir = join(work, 'results');
const log = makeLogger(join(work, 'generate.log'));

const plan = (name) => readFileSync(join(repoRoot, 'future-improvements', name), 'utf8');
const subjects = { ...parseSubjects(plan('24-look-picture-prompts.md')), ...parseSubjects(plan('25-more-looks.md')) };
const wanted = typeof args.ids === 'string' ? new Set(args.ids.split(',')) : null;
const looks = loadLooks(join(repoRoot, 'src', 'data', 'styleDataExtra.ts')).filter((look) => (!wanted || wanted.has(look.id)) && subjects[look.id]);
const prompts = looks.map((look) => buildPicturePrompt(subjects[look.id], look));

const done = (id) => {
  const file = join(resultsDir, `${id}.json`);
  if (!existsSync(file)) return false;
  try { return JSON.parse(readFileSync(file, 'utf8'))?.result?.mediaItems?.length > 0; } catch { return false; }
};
const todo = prompts.filter((entry) => !done(entry.id));
console.log(`${prompts.length} looks, ${todo.length} still to make${args['dry-run'] ? ' (dry run: nothing is sent)' : ''}`);
if (args['dry-run']) { for (const entry of todo) console.log(`- ${entry.id}: ${entry.prompt}`); process.exit(0); }
if (!todo.length) process.exit(0);
console.log(`This makes ${todo.length} images and uses image credits. Press Ctrl+C within 10 seconds to cancel.`);
await new Promise((go) => setTimeout(go, 10000));

mkdirSync(resultsDir, { recursive: true });
writeFileSync(join(work, 'prompts.json'), JSON.stringify(prompts, null, 1));
const scratch = join(work, 'pictures-project');
let count = 0;
for (const entry of todo) {
  for (let attempt = 1; attempt <= 3 && !done(entry.id); attempt += 1) {
    if (!(await ensureScratchProject(scratch, 'Look pictures (scratch)', log))) { log('editor never came back; stopping'); process.exit(3); }
    try {
      const result = await callTool('image_gen_generate', {
        confirm: true,
        settings: { activeTab: 'generate', modelId: 'veo-studio-image', aspectRatio: '16:9', imageSize: '1K', prompt: entry.prompt, negativePrompt: entry.negativePrompt, customStyle: '', selectedStyleId: '' },
      }, 900000);
      writeFileSync(join(resultsDir, `${entry.id}.json`), JSON.stringify(result));
    } catch (error) { log(`${entry.id}: ${error.message}`); }
    log(`${entry.id} attempt ${attempt} ${done(entry.id) ? 'ok' : 'FAILED'}`);
  }
  count += 1;
  if (count % 10 === 0) await callTool('project_save').catch(() => undefined);
}
await callTool('project_save').catch(() => undefined);
log('DONE. Next: node scripts/look-tools/make-tiles.mjs');
