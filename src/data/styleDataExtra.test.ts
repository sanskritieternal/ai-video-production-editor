import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';

// styleDataExtra.ts uses Vite's import.meta.glob for the pictures, so it cannot be loaded by Node: read its source instead.
const extra = readFileSync(new URL('./styleDataExtra.ts', import.meta.url), 'utf8');
const base = readFileSync(new URL('./styleData.ts', import.meta.url), 'utf8');

const GROUPS = ['Cinematic and film', 'Animation and illustration', 'Horror and dark', 'Sci-fi and neon', 'Retro and lo-fi', 'Dreamy and abstract', 'Real-world and documentary'];

const lookLines = extra.split(/\r?\n/).filter((line) => /^\s*\{ id: '/.test(line));
const looks = lookLines.map((line) => ({
  id: /id: '([^']+)'/.exec(line)![1],
  label: /label: '([^']+)'/.exec(line)![1],
  group: /group: '([^']+)'/.exec(line)![1],
  tint: [...(/tint: \['(#[0-9a-f]{6})', '(#[0-9a-f]{6})'\]/i.exec(line) || [])].slice(1),
  prompt: /prompt: ['"](.+?)['"](?:, avoid:|\s*\},?$)/.exec(line)?.[1] || '',
}));

const baseIds = [...base.matchAll(/\bid: '([^']+)',\s*label: '([^']+)'/g)].map((match) => ({ id: match[1], label: match[2] }));
const baseGroupBlock = extra.slice(extra.indexOf('export const BASE_STYLE_GROUP'), extra.indexOf('const EXTRA_LOOKS'));
const baseGroups = Object.fromEntries([...baseGroupBlock.matchAll(/'?([a-z0-9-]+)'?: '([^']+)'/g)].map((match) => [match[1], match[2]]));

test('49 new looks, each with an id, label, group, prompt and gradient colours', () => {
  assert.equal(looks.length, 49);
  assert.equal(new Set(looks.map((look) => look.id)).size, 49, 'duplicate id');
  assert.equal(new Set(looks.map((look) => look.label.toLowerCase())).size, 49, 'duplicate label');
  for (const look of looks) {
    assert.match(look.id, /^[a-z0-9]+(-[a-z0-9]+)*$/, `${look.id} is not a safe file name`);
    assert.ok(GROUPS.includes(look.group), `${look.label}: unknown group`);
    assert.equal(look.tint.length, 2, `${look.label}: needs two gradient colours`);
    assert.ok(look.prompt.length >= 40, `${look.label}: prompt is too short`);
    assert.ok(!look.prompt.includes('{') && !look.prompt.includes('}'), `${look.label}: prompt was not parsed cleanly`);
  }
});

test('new looks do not collide with the original 51 or with the baked-in user ids', () => {
  assert.equal(baseIds.length, 51);
  const ids = new Set(baseIds.map((entry) => entry.id));
  const labels = new Set(baseIds.map((entry) => entry.label.toLowerCase()));
  for (const look of looks) {
    assert.ok(!ids.has(look.id), `${look.id} already exists`);
    assert.ok(!labels.has(look.label.toLowerCase()), `${look.label} already exists`);
    assert.ok(!look.id.startsWith('user-'), `${look.id} looks like a baked-in user look`);
  }
});

test('every original look has a group, and the totals are the planned 100 in 7 groups', () => {
  for (const entry of baseIds) assert.ok(GROUPS.includes(baseGroups[entry.id]), `${entry.id} has no group`);
  assert.equal(Object.keys(baseGroups).length, 51);
  const totals: Record<string, number> = {};
  for (const group of [...Object.values(baseGroups), ...looks.map((look) => look.group)]) totals[group] = (totals[group] || 0) + 1;
  assert.deepEqual(totals, {
    'Cinematic and film': 20, 'Animation and illustration': 25, 'Horror and dark': 9, 'Sci-fi and neon': 18, 'Retro and lo-fi': 11,
    'Dreamy and abstract': 9, 'Real-world and documentary': 8,
  });
  assert.equal(Object.values(totals).reduce((sum, count) => sum + count, 0), 100);
});

test('the group list in the source matches the tabs', () => {
  const listed = [...extra.slice(extra.indexOf('export const STYLE_GROUPS'), extra.indexOf('] as const')).matchAll(/'([^']+)'/g)].map((match) => match[1]);
  assert.deepEqual(listed, GROUPS);
});

test('every new look has its picture, a small JPEG tile', () => {
  const folder = new URL('../assets/styles/looks/', import.meta.url);
  for (const look of looks) {
    const file = new URL(`${look.id}.jpg`, folder);
    assert.ok(existsSync(file), `${look.label}: missing src/assets/styles/looks/${look.id}.jpg`);
    const size = statSync(file).size;
    assert.ok(size > 4 * 1024 && size < 200 * 1024, `${look.label}: picture is ${size} bytes`);
    const head = readFileSync(file).subarray(0, 3);
    assert.deepEqual([...head], [0xff, 0xd8, 0xff], `${look.label}: not a JPEG`);
  }
});
