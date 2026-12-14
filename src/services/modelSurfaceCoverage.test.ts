// Audit D-001 and D-006: the typed catalogs (fal's, MachGen's) and the pages that list models are separate sources, so a model added to
// a catalog can quietly be missing from a page. The page files cannot be imported by node, so this reads them as text, the way
// modelIdParity.test.ts does. Every typed-catalog video model must be on the Make Video page and in the Project hub; Node Space lists them since APP-876 (the list below holds what is still missing, and only ever gets shorter).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FAL_VIDEO_CATALOG } from './falVideoCatalog.ts';
import { MACHGEN_VIDEO_MODELS } from './machgenModels.ts';
import { BYTEPLUS_VIDEO_MODELS } from './byteplusModels.ts';
import { NODE_MODELS } from '../data/nodeModelIds.ts';

const read = (path: string): string => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const videoPage = read('workspaces/VideoGenerationWorkspace.tsx');
const hub = read('workspaces/project-hub/modelCatalogs.ts');
const nodeIds = new Set(NODE_MODELS.filter((entry) => entry.kind === 'video').map((entry) => entry.id));

const machgenPageId = (id: string): string => `machgen-${id.toLowerCase().replace(/\./g, '')}`;
const builtInFal = FAL_VIDEO_CATALOG.filter((entry) => !entry.userAdded).map((entry) => entry.id);
const machgen = Object.keys(MACHGEN_VIDEO_MODELS).map(machgenPageId);

/** Typed-catalog video models that Node Space does not offer. Remove an id here when Node Space gets it; never add one. */
const NOT_IN_NODE_SPACE = new Set<string>([]);

test('every built-in fal catalog video model is on the Make Video page', () => {
  const missing = builtInFal.filter((id) => !videoPage.includes(`'${id}'`));
  assert.deepEqual(missing, [], `not on the Make Video page: ${missing.join(', ')}`);
});

test('the Project hub lists every fal catalog video model (it spreads the catalog) and every MachGen one', () => {
  assert.match(hub, /FAL_VIDEO_CATALOG\.map\(/, 'the hub no longer reads the fal catalog');
  const missing = machgen.filter((id) => !hub.includes(`'${id}'`));
  assert.deepEqual(missing, [], `not in the Project hub: ${missing.join(', ')}`);
});

test('every MachGen video model is on the Make Video page', () => {
  const missing = machgen.filter((id) => !videoPage.includes(`'${id}'`));
  assert.deepEqual(missing, [], `not on the Make Video page: ${missing.join(', ')}`);
});

test('the list of catalog models missing from Node Space only holds models that are still missing', () => {
  const nowThere = [...NOT_IN_NODE_SPACE].filter((id) => nodeIds.has(id));
  assert.deepEqual(nowThere, [], `Node Space now has these: take them out of NOT_IN_NODE_SPACE: ${nowThere.join(', ')}`);
});

test('every built-in fal catalog video model and every MachGen video model is a Video node model (APP-876)', () => {
  const missing = [...builtInFal, ...machgen].filter((id) => !nodeIds.has(id) && !NOT_IN_NODE_SPACE.has(id));
  assert.deepEqual(missing, [], `not in Node Space and not written down as missing: ${missing.join(', ')}`);
});

test('every BytePlus Seedance video model is a Video node model (APP-898)', () => {
  const missing = Object.keys(BYTEPLUS_VIDEO_MODELS).filter((id) => !nodeIds.has(id));
  assert.deepEqual(missing, [], `BytePlus models not in Node Space: ${missing.join(', ')}`);
});
