// The film look style test set (APP-150, part 7): renders chosen film looks on the fixed scenes of the Film Look Bible. SPENDS CREDITS.
//   node scripts/look-tools/film-look-test-set.mjs --looks amber,noir --scenes night-street [--strength 70] [--work <folder>] [--dry-run]
// Every picture is made as the ONLY shot of the open project (the shot list is replaced each time), because a shot is anchored on the
// picture of the shot before it, which would carry a look from one render to the next. Run it in a scratch project, never in real work:
// it replaces the shot list and the film look of the open project and puts the film look back at the end. Pictures go to <work>/film-look-test-set/.
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { callTool, makeLogger, parseArgs, repoRoot } from './common.mjs';

const { FILM_LOOK_TEST_SCENES } = await import(pathToFileURL(join(repoRoot, 'src', 'services', 'filmLookBible.ts')).href);
const { FILM_LOOKS } = await import(pathToFileURL(join(repoRoot, 'src', 'data', 'filmLookData.ts')).href);

const args = parseArgs();
if (typeof args.looks !== 'string') { console.error('Give --looks look-id,look-id (ids from docs/FILM_LOOK_BIBLE.md), and optionally --scenes ' + FILM_LOOK_TEST_SCENES.map((s) => s.id).join(',')); process.exit(2); }
const lookIds = args.looks.split(',').map((id) => id.trim()).filter(Boolean);
const sceneIds = typeof args.scenes === 'string' ? args.scenes.split(',').map((id) => id.trim()) : FILM_LOOK_TEST_SCENES.map((s) => s.id);
const byId = new Map(FILM_LOOKS.map((look) => [look.id, look]));
const unknownLooks = lookIds.filter((id) => !byId.has(id));
const unknownScenes = sceneIds.filter((id) => !FILM_LOOK_TEST_SCENES.some((s) => s.id === id));
if (unknownLooks.length || unknownScenes.length) { console.error(`Unknown: ${[...unknownLooks, ...unknownScenes].join(', ')}`); process.exit(2); }
const strength = Number(args.strength ?? 70);
const total = lookIds.length * sceneIds.length;
console.log(`${total} picture${total === 1 ? '' : 's'}: looks ${lookIds.join(', ')} on scenes ${sceneIds.join(', ')} at strength ${strength}${args['dry-run'] ? ' (dry run: nothing is sent)' : ', each uses image credits'}`);
if (args['dry-run']) process.exit(0);

const work = resolve(args.work || 'look-tools-work');
const outDir = join(work, 'film-look-test-set');
mkdirSync(outDir, { recursive: true });
const log = makeLogger(join(work, 'film-look-test-set.log'));
const results = [];

// The look to put back at the end: the open project's own.
const before = await callTool('project_get_film_look', {});
const previous = before?.result?.filmLook || {};

const typeOf = (id) => byId.get(id).type;
try {
  for (const lookId of lookIds) for (const scene of FILM_LOOK_TEST_SCENES.filter((s) => sceneIds.includes(s.id))) {
    const file = join(outDir, `${lookId}__${scene.id}.jpg`);
    if (existsSync(file)) { log(`skip ${lookId} on ${scene.id}: picture exists`); continue; }
    await callTool('project_update_film_look', { clear: true, locked: false });
    const look = typeOf(lookId) === 'complete' ? { primary: lookId, intensity: strength } : { layers: [lookId], intensity: strength };
    await callTool('project_update_film_look', look);
    await callTool('project_upsert_shots', { replace: true, shots: [{ shot: 1, description: `${lookId} on ${scene.id}`, prompt: scene.prompt, shotTypePresetId: 'medium_long' }] });
    const render = await callTool('project_generate_shot_images', { shots: [1], autoRefine: false });
    const image = await callTool('project_view_image', { shot: 1 });
    const content = (image.result || image).__mcpContent || [];
    const picture = content.find((part) => part.type === 'image');
    if (picture) writeFileSync(file, Buffer.from(picture.data, 'base64'));
    results.push({ look: lookId, scene: scene.id, ok: Boolean(picture), render: render?.result?.results?.[0]?.ok });
    log(`${lookId} on ${scene.id}: ${picture ? 'ok' : 'NO PICTURE'}`);
  }
} finally {
  await callTool('project_update_film_look', { clear: true, locked: false }).catch(() => undefined);
  const restore = {};
  if (previous.primaryId) restore.primary = previous.primaryId;
  if (previous.secondaryId) restore.secondary = previous.secondaryId;
  if (previous.layerIds?.length) restore.layers = previous.layerIds;
  if (previous.intensity !== undefined) restore.intensity = previous.intensity;
  if (Object.keys(restore).length) await callTool('project_update_film_look', restore).catch(() => undefined);
  writeFileSync(join(outDir, 'results.json'), JSON.stringify(results, null, 2));
}
console.log(`done: ${results.filter((row) => row.ok).length} of ${results.length} pictures in ${outDir}`);
