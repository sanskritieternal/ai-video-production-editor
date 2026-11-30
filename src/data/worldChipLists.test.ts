import test from 'node:test';
import assert from 'node:assert/strict';

import {
  WORLD_CHIP_ROWS,
  addCustomChip,
  allBuiltInChips,
  cleanChipName,
  cleanCustomChipStore,
  hasChip,
  removeCustomChip,
  renameCustomChip,
  searchChips,
  selectedFirst,
  splitChipText,
  toggleListValue,
  unsavedChips,
  type WorldChipRowId,
} from './worldChipLists.ts';

const ROWS = Object.keys(WORLD_CHIP_ROWS) as WorldChipRowId[];
const norm = (value: string) => value.trim().toLowerCase();

test('chip lists have the planned sizes', () => {
  const count = (id: WorldChipRowId) => WORLD_CHIP_ROWS[id].groups.reduce((sum, entry) => sum + entry.items.length, 0);
  assert.equal(count('genre'), 135);
  assert.equal(WORLD_CHIP_ROWS.genre.groups.length, 14);
  assert.equal(count('blend'), 20);
  assert.equal(count('tone'), 61);
  assert.equal(WORLD_CHIP_ROWS.tone.groups.length, 5);
  assert.equal(count('era'), 60);
  assert.equal(WORLD_CHIP_ROWS.era.groups.length, 7);
  assert.equal(count('technology'), 40);
  assert.equal(WORLD_CHIP_ROWS.technology.groups.length, 5);
});

test('no chip is repeated inside a row, and no chip name has a comma', () => {
  for (const id of ROWS) {
    const names = WORLD_CHIP_ROWS[id].groups.flatMap((entry) => entry.items);
    assert.equal(new Set(names.map(norm)).size, names.length, `${id} repeats a chip`);
    for (const name of names) {
      assert.ok(!name.includes(','), `${id}: "${name}" has a comma, so it could not be picked as one chip`);
      assert.ok(name.trim() === name && name.length > 0 && name.length <= 48, `${id}: "${name}" is not a clean name`);
    }
  }
});

test('every chip that existed before the groups is still in a group', () => {
  for (const id of ROWS) {
    const row = WORLD_CHIP_ROWS[id];
    const grouped = new Set(row.groups.flatMap((entry) => entry.items).map(norm));
    for (const chip of row.popular) assert.ok(grouped.has(norm(chip)), `${id}: "${chip}" is missing from the groups`);
  }
  assert.equal(WORLD_CHIP_ROWS.genre.popular.length, 24);
  assert.equal(WORLD_CHIP_ROWS.tone.popular.length, 20);
  assert.equal(WORLD_CHIP_ROWS.era.popular.length, 16);
  assert.equal(WORLD_CHIP_ROWS.technology.popular.length, 12);
  assert.equal(WORLD_CHIP_ROWS.magic.popular.length, 10);
});

test('toggling a chip edits the comma-separated text and ignores capital letters', () => {
  assert.equal(toggleListValue('', 'Dark fantasy'), 'Dark fantasy');
  assert.equal(toggleListValue('Dark fantasy', 'Noir crime'), 'Dark fantasy, Noir crime');
  assert.equal(toggleListValue('Dark fantasy, Noir crime', 'dark FANTASY'), 'Noir crime');
  assert.equal(toggleListValue('a custom idea, Western', 'Western'), 'a custom idea');
  assert.ok(hasChip('Dark fantasy, Noir crime', 'NOIR CRIME'));
  assert.ok(!hasChip('Dark fantasy', 'Dark'));
  assert.deepEqual(splitChipText(' a ,, b ,'), ['a', 'b']);
});

test('search finds chips from every group, custom first, without repeats', () => {
  const row = WORLD_CHIP_ROWS.genre;
  assert.deepEqual(searchChips(row, [], ''), []);
  const found = searchChips(row, ['My noir twist'], 'noir');
  assert.equal(found[0], 'My noir twist');
  assert.ok(found.includes('Noir crime') && found.includes('Neo-noir'));
  assert.equal(new Set(found.map(norm)).size, found.length);
  assert.deepEqual(searchChips(row, [], 'zzzz'), []);
});

test('typed items that are not chips can be found, and picked chips come first', () => {
  const row = WORLD_CHIP_ROWS.tone;
  assert.deepEqual(unsavedChips(row, [], 'Melancholic, hopeful but bleak, Epic, hopeful but bleak'), ['hopeful but bleak']);
  assert.deepEqual(unsavedChips(row, ['hopeful but bleak'], 'Melancholic, hopeful but bleak'), []);
  assert.deepEqual(selectedFirst(['A', 'B', 'C'], 'c, a'), ['A', 'C', 'B']);
});

test('custom chips: add, refuse empty and duplicates, rename, remove', () => {
  const row = WORLD_CHIP_ROWS.genre;
  const first = addCustomChip(row, [], '  Desert   noir, with commas ');
  assert.equal(first.ok, true);
  assert.deepEqual(first.list, ['Desert noir with commas']);
  assert.equal(addCustomChip(row, first.list, '   ').reason, 'empty');
  assert.equal(addCustomChip(row, first.list, 'desert NOIR with commas').reason, 'duplicate');
  assert.equal(addCustomChip(row, first.list, 'dark fantasy').reason, 'duplicate');
  const renamed = renameCustomChip(row, first.list, 'Desert noir with commas', 'Sand noir');
  assert.deepEqual(renamed.list, ['Sand noir']);
  assert.equal(renameCustomChip(row, ['Sand noir', 'Ink'], 'Ink', 'sand NOIR').reason, 'duplicate');
  assert.equal(renameCustomChip(row, ['Sand noir'], 'Sand noir', 'Western').reason, 'duplicate');
  assert.deepEqual(renameCustomChip(row, ['Sand noir'], 'Sand noir', 'sand noir').list, ['sand noir']);
  assert.deepEqual(removeCustomChip(['Sand noir', 'Ink'], 'sand NOIR'), ['Ink']);
  assert.equal(cleanChipName('x'.repeat(80)).length, 48);
});

test('a saved store with junk is cleaned and old or empty data gives empty lists', () => {
  const empty = cleanCustomChipStore(null);
  assert.deepEqual(empty, { genre: [], blend: [], tone: [], era: [], technology: [], magic: [], archetype: [] });
  const store = cleanCustomChipStore({ genre: ['A', 'a', ' ', 5, 'B,C'], tone: 'nope', unknown: ['x'] });
  assert.deepEqual(store.genre, ['A', 'B C']);
  assert.deepEqual(store.tone, []);
  assert.equal(allBuiltInChips(WORLD_CHIP_ROWS.genre).length, 135);
});

test('the 15 genre chips from the genre library review are present, once each, in sensible groups', () => {
  const wanted: Record<string, string[]> = {
    'Nature and scenic': ['Wildlife documentary', 'Bird and insect behaviour', 'Underwater documentary', 'Landscape film', 'Scenic drone film', 'Botanical macro'],
    'Wellness and spirit': ['Medical explainer', 'Wellness and yoga', 'Ayurveda and traditional medicine', 'Meditation and relaxation', 'Devotional film'],
    'Real-world and documentary': ['Podcast and talk show', 'Urban street film', 'Architecture film', 'Property showcase'],
  };
  const groups = WORLD_CHIP_ROWS.genre.groups;
  const all = groups.flatMap((entry) => entry.items.map(norm));
  for (const [label, chips] of Object.entries(wanted)) {
    const entry = groups.find((candidate) => candidate.label === label);
    assert.ok(entry, `group ${label} is missing`);
    for (const chip of chips) {
      assert.ok(entry.items.includes(chip), `${chip} is not in ${label}`);
      assert.equal(all.filter((name) => name === norm(chip)).length, 1, `${chip} appears more than once`);
    }
  }
  assert.equal(Object.values(wanted).flat().length, 15);
});

test('genre chips do not repeat across groups, ignoring capital letters, and the group ids are unique', () => {
  const names = WORLD_CHIP_ROWS.genre.groups.flatMap((entry) => entry.items).map(norm);
  assert.equal(new Set(names).size, names.length);
  const ids = WORLD_CHIP_ROWS.genre.groups.map((entry) => entry.id);
  assert.equal(new Set(ids).size, ids.length);
});
