import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';

// styleDataExtra.ts uses Vite's import.meta.glob for the pictures, so it cannot be loaded by Node: read its source instead.
const extra = readFileSync(new URL('./styleDataExtra.ts', import.meta.url), 'utf8');
const base = readFileSync(new URL('./styleData.ts', import.meta.url), 'utf8');

const GROUPS = [
  'Cinematic and film', 'Animation and illustration', 'Horror and dark', 'Sci-fi and neon', 'Retro and lo-fi', 'Dreamy and abstract', 'Real-world and documentary',
  'Anime and manga', 'Paper and craft', 'Print and graphic', '3D and game', 'Folk and traditional art',
];

const lookLines = extra.split(/\r?\n/).filter((line) => /^\s*\{ id: '/.test(line));
const looks = lookLines.map((line) => ({
  id: /id: '([^']+)'/.exec(line)![1],
  label: /label: (['"])(.+?)\1/.exec(line)![2],
  group: /group: '([^']+)'/.exec(line)![1],
  tint: [...(/tint: \['(#[0-9a-f]{6})', '(#[0-9a-f]{6})'\]/i.exec(line) || [])].slice(1),
  prompt: /prompt: ['"](.+?)['"](?:, avoid:|\s*\},?$)/.exec(line)?.[1] || '',
}));

const baseIds = [...base.matchAll(/\bid: '([^']+)',\s*label: '([^']+)'/g)].map((match) => ({ id: match[1], label: match[2] }));
const baseGroupBlock = extra.slice(extra.indexOf('export const BASE_STYLE_GROUP'), extra.indexOf('const EXTRA_LOOKS'));
const baseGroups = Object.fromEntries([...baseGroupBlock.matchAll(/'?([a-z0-9-]+)'?: '([^']+)'/g)].map((match) => [match[1], match[2]]));

test('99 new looks, each with an id, label, group, prompt and gradient colours', () => {
  assert.equal(looks.length, 99);
  assert.equal(new Set(looks.map((look) => look.id)).size, 99, 'duplicate id');
  assert.equal(new Set(looks.map((look) => look.label.toLowerCase())).size, 99, 'duplicate label');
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

test('every original look has a group, and the totals are the planned 150 in 12 groups', () => {
  for (const entry of baseIds) assert.ok(GROUPS.includes(baseGroups[entry.id]), `${entry.id} has no group`);
  assert.equal(Object.keys(baseGroups).length, 51);
  const totals: Record<string, number> = {};
  for (const group of [...Object.values(baseGroups), ...looks.map((look) => look.group)]) totals[group] = (totals[group] || 0) + 1;
  assert.deepEqual(totals, {
    'Cinematic and film': 20, 'Animation and illustration': 25, 'Horror and dark': 9, 'Sci-fi and neon': 18, 'Retro and lo-fi': 11,
    'Dreamy and abstract': 9, 'Real-world and documentary': 8, 'Anime and manga': 15, 'Paper and craft': 11, 'Print and graphic': 12, '3D and game': 7,
    'Folk and traditional art': 5,
  });
  assert.equal(Object.values(totals).reduce((sum, count) => sum + count, 0), 150);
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
    // The floor only catches an empty or broken file: a mug on a white studio backdrop is a legitimate 3.5 KB tile.
    assert.ok(size > 2 * 1024 && size < 200 * 1024, `${look.label}: picture is ${size} bytes`);
    const head = readFileSync(file).subarray(0, 3);
    assert.deepEqual([...head], [0xff, 0xd8, 0xff], `${look.label}: not a JPEG`);
  }
});

test('the 36 older looks whose thumbnails were replaced use the new pictures and no longer import an old file', () => {
  const replaced = [...base.matchAll(/\bid: '([^']+)',\s*label: '[^']*',\s*prompt: '[^']*',\s*image: '',/g)].map((match) => match[1]);
  assert.equal(replaced.length, 36);
  const folder = new URL('../assets/styles/looks/', import.meta.url);
  for (const id of replaced) {
    const file = new URL(`${id}.jpg`, folder);
    assert.ok(existsSync(file), `${id}: missing src/assets/styles/looks/${id}.jpg`);
    assert.ok(statSync(file).size < 200 * 1024, `${id}: picture is too large`);
  }
  // The 15 looks made inside the app keep their own pictures; every image import in styleData.ts still points at a file.
  const imports = [...base.matchAll(/^import \w+ from '\.\.\/assets\/styles\/([^']+)';/gm)].map((match) => match[1]);
  assert.equal(imports.length, 15);
  for (const name of imports) assert.ok(existsSync(new URL(`../assets/styles/${name}`, import.meta.url)), `${name} is imported but missing`);
});

test('avoid lists do not fight the usual subject of a look', () => {
  const lineOf = (id: string) => lookLines.find((line) => line.includes(`id: '${id}'`)) || '';
  // Tanjore and Nature Documentary used to keep out people, which removed the characters from every shot with people in it.
  assert.ok(!/avoid:/.test(lineOf('tanjore-gold-leaf-painting')), 'Tanjore should have no avoid list');
  assert.ok(/avoid:/.test(lineOf('nature-documentary-wide')) && !/avoid: [^}]*people/.test(lineOf('nature-documentary-wide')), 'Nature Documentary must not avoid people');
  // Pixel art used to invent garbled game interface text.
  assert.ok(/avoid: [^}]*interface text/.test(lineOf('pixel-art-16-bit')), 'Pixel Art must avoid interface text');
});

test('look prompts describe a style, not a subject that would appear in every shot', () => {
  const lineOf = (id: string) => lookLines.find((line) => line.includes(`id: '${id}'`)) || '';
  // Mecha Anime used to say "giant robots", which put a giant robot into every frame made with the look.
  assert.ok(!/giant robots?/i.test(lineOf('mecha-anime')), 'Mecha Anime must not name a subject');
  // Webtoon used to ask for vertical-scroll panels, which gave narrow comic strips with speech bubbles in a widescreen frame.
  assert.ok(!/vertical-scroll|panel composition/.test(lineOf('webtoon-vertical-comic')), 'Webtoon must not ask for vertical panels');
  assert.ok(/avoid: [^}]*speech bubbles/.test(lineOf('webtoon-vertical-comic')), 'Webtoon must avoid speech bubbles');
  // Retro 80s came out clean and modern.
  assert.ok(/film grain/.test(lineOf('retro-80s-anime')), 'Retro 80s must ask for film grain');
});

test('looks that drew text into the picture avoid it, and the weak looks name what makes them recognisable', () => {
  const lineOf = (id: string) => lookLines.find((line) => line.includes(`id: '${id}'`)) || '';
  const avoidOf = (id: string) => /avoid: '([^']*)'/.exec(lineOf(id))?.[1] || '';
  const promptOf = (id: string) => /prompt: '([^']*)'/.exec(lineOf(id))?.[1] || '';
  // Render test, 2026-11-26: these four put readable text in the picture, and the text repeats in every shot made with the look.
  assert.match(avoidOf('silent-film-era'), /title cards/);
  assert.ok(!/title card/.test(promptOf('silent-film-era')), 'Silent Film must not ask for a painted-on title card');
  assert.match(avoidOf('found-footage-horror'), /timestamp/);
  assert.match(avoidOf('found-footage-horror'), /REC label/);
  assert.match(avoidOf('whiteboard-sketch-explainer'), /labels/);
  assert.match(avoidOf('whiteboard-sketch-explainer'), /readable text/);
  assert.match(avoidOf('photocopy-zine-collage'), /handwriting/);
  assert.ok(!/handwritten/.test(promptOf('photocopy-zine-collage')), 'Zine must not ask for handwritten marks');
  assert.match(avoidOf('holographic-interface'), /readable text/);
  // These four came out looking like a normal photo.
  assert.match(promptOf('16mm-indie-grain'), /heavy visible film grain/);
  assert.match(promptOf('crt-screen-glow'), /photographed off a CRT television screen/);
  assert.match(promptOf('holographic-interface'), /hologram panels/);
  assert.match(promptOf('clean-studio-product'), /no environment/);
  assert.match(avoidOf('clean-studio-product'), /buildings/);
  // Retro 80s Anime came out clean and drew a big neon sign with readable text (render test, 2026-11-26).
  assert.match(promptOf('retro-80s-anime'), /heavy visible film grain and dust specks/);
  assert.match(avoidOf('retro-80s-anime'), /readable text/);
});
