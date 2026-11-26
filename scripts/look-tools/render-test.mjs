// Render test: does a look really change what the image model draws inside a project? SPENDS CREDITS (one image per look).
//   node scripts/look-tools/render-test.mjs --ids ink-wash,woodcut-print [--work <folder>] [--dry-run]
// Each look is rendered as the ONLY shot of a scratch project (the shot list is replaced every time), because consecutive
// shots anchor on the previous frame and would hide the look. The look is added as a custom look, so a prompt can be
// tried before it is changed in the app. Frames are copied to <work>/render-frames/<id>.jpg; results go to render-results.json.
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync, statSync, copyFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { callTool, ensureScratchProject, makeLogger, parseArgs, repoRoot, sleep } from './common.mjs';
import { loadLooks, NEUTRAL_SUBJECT } from './lookData.mjs';

const args = parseArgs();
if (typeof args.ids !== 'string') { console.error('Give --ids look-id,look-id'); process.exit(2); }
const work = resolve(args.work || 'look-tools-work');
const projectDir = join(work, 'render-project');
const framesDir = join(work, 'render-frames');
const resultsFile = join(work, 'render-results.json');
const log = makeLogger(join(work, 'render.log'));

const looks = Object.fromEntries(loadLooks(join(repoRoot, 'src', 'data', 'styleDataExtra.ts')).map((look) => [look.id, look]));
const overrides = typeof args.overrides === 'string' ? JSON.parse(readFileSync(args.overrides, 'utf8')) : {}; // { "<id>": { prompt, avoid } }
const ids = args.ids.split(',');
const unknown = ids.filter((id) => !looks[id]);
if (unknown.length) { console.error(`Unknown look ids: ${unknown.join(', ')}`); process.exit(2); }
console.log(`${ids.length} renders${args['dry-run'] ? ' (dry run: nothing is sent)' : ', each uses image credits'}`);
if (args['dry-run']) process.exit(0);

mkdirSync(framesDir, { recursive: true });
const results = existsSync(resultsFile) ? JSON.parse(readFileSync(resultsFile, 'utf8')) : {};

const newestFrame = () => {
  const dir = join(projectDir, 'media', 'images', 'storyboards');
  if (!existsSync(dir)) return null;
  const found = readdirSync(dir).filter((name) => /^shot_01_image/.test(name)).map((name) => ({ path: join(dir, name), t: statSync(join(dir, name)).mtimeMs })).sort((a, b) => b.t - a.t);
  return found[0] || null;
};

for (const id of ids) {
  if (results[id]?.ok && existsSync(join(framesDir, `${id}.jpg`))) continue;
  const look = { ...looks[id], ...(overrides[id] || {}) };
  let row;
  for (let attempt = 1; attempt <= 2 && !row?.ok; attempt += 1) {
    if (!(await ensureScratchProject(projectDir, 'Look render test (scratch)', log))) { log('editor never came back; stopping'); process.exit(3); }
    await callTool('project_upsert_shots', { shots: [{ shot: 1, prompt: NEUTRAL_SUBJECT }], replace: true });
    await callTool('project_update_world', { customLooks: [{ label: look.label, prompt: look.prompt, avoid: look.avoid }], lookStyleIds: [look.label] });
    const before = newestFrame();
    const started = Date.now();
    let response;
    try { response = await callTool('project_generate_shot_images', { shots: [1] }); } catch (error) { response = { error: String(error) }; }
    row = response?.result?.results?.[0];
    await callTool('project_save').catch(() => undefined);
    await sleep(1500);
    const after = newestFrame();
    const fresh = after && (!before || after.t > before.t || after.path !== before.path);
    if (fresh) { copyFileSync(after.path, join(framesDir, `${id}.jpg`)); if (row && !row.ok) row.ok = true; } else if (row?.ok) row.ok = false;
    log(`${id} attempt ${attempt} ok=${Boolean(row?.ok)} ${Math.round((Date.now() - started) / 1000)}s ${row?.ok ? '' : String(row?.error || response?.error || 'no new picture file').slice(0, 120)}`);
  }
  results[id] = { ok: Boolean(row?.ok), detail: row?.detail || row?.error || '' };
  writeFileSync(resultsFile, JSON.stringify(results, null, 1));
}
log(`DONE. Frames are in ${framesDir}`);
