import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  EMPTY_PREFS, MAX_RECENT, PROMO_CATEGORY_LABELS, cardFacts, filterTemplates, galleryChips, loopTime, markRecent, parsePrefs, posterTime, pruneUnknown, serializePrefs, toggleFavourite,
} from './promoGallery.ts';
import { PROMO_CATEGORIES, validatePromoTemplate } from './promoSchema.ts';
import { loadPromoTemplates } from './promoLoader.ts';
import type { PromoCategory, PromoTemplate } from './promoTypes.ts';

const make = (id: string, category: PromoCategory, durationSec = 10): PromoTemplate => ({
  id, name: id.toUpperCase(), category, aspect: '9:16', durationSec, background: '#000000', fields: [],
  scenes: [{ start: 0, end: durationSec, layers: [] }],
});
const LIST = [make('a', 'ecommerce'), make('b', 'saas'), make('c', 'ecommerce'), make('d', 'apps')];

test('every category has a label of our own', () => {
  for (const category of PROMO_CATEGORIES) assert.ok(PROMO_CATEGORY_LABELS[category], category);
  assert.equal(new Set(Object.values(PROMO_CATEGORY_LABELS)).size, PROMO_CATEGORIES.length, 'labels are different from each other');
});

test('a favourite is added, then taken out by the second press, and the others are left alone', () => {
  const one = toggleFavourite(EMPTY_PREFS, 'a');
  assert.deepEqual(one.favourites, ['a']);
  const two = toggleFavourite(one, 'c');
  assert.deepEqual(two.favourites, ['a', 'c']);
  assert.deepEqual(toggleFavourite(two, 'a').favourites, ['c']);
  assert.deepEqual(EMPTY_PREFS.favourites, [], 'the empty value is not changed');
});

test('recent: the latest first, each once, only the last few kept', () => {
  let prefs = EMPTY_PREFS;
  for (const id of ['a', 'b', 'c']) prefs = markRecent(prefs, id);
  assert.deepEqual(prefs.recent, ['c', 'b', 'a']);
  assert.deepEqual(markRecent(prefs, 'a').recent, ['a', 'c', 'b']);
  let many = EMPTY_PREFS;
  for (let i = 0; i < MAX_RECENT + 5; i += 1) many = markRecent(many, `t${i}`);
  assert.equal(many.recent.length, MAX_RECENT);
  assert.equal(many.recent[0], `t${MAX_RECENT + 4}`);
});

test('what was saved is read back; junk, a missing value or old data give empty lists and never an error', () => {
  const prefs = { favourites: ['a', 'b'], recent: ['b', 'a'] };
  assert.deepEqual(parsePrefs(serializePrefs(prefs)), prefs);
  for (const bad of [null, undefined, '', 'not json', '42', 'null', '[]', '{"favourites":"a"}']) assert.deepEqual(parsePrefs(bad), EMPTY_PREFS, String(bad));
  assert.deepEqual(parsePrefs('{"favourites":["a",1,null,"a","b"],"recent":["x",{},"y"]}'), { favourites: ['a', 'b'], recent: ['x', 'y'] });
  const long = JSON.stringify({ recent: Array.from({ length: 30 }, (_, i) => `r${i}`) });
  assert.equal(parsePrefs(long).recent.length, MAX_RECENT);
});

test('a template that is gone leaves both lists', () => {
  const pruned = pruneUnknown({ favourites: ['a', 'gone'], recent: ['gone', 'b'] }, LIST);
  assert.deepEqual(pruned, { favourites: ['a'], recent: ['b'] });
});

test('each chip shows what it says: all, favourites, recent in order, and one category', () => {
  const prefs = { favourites: ['c', 'b'], recent: ['d', 'a'] };
  assert.deepEqual(filterTemplates(LIST, 'all', prefs).map((t) => t.id), ['a', 'b', 'c', 'd']);
  assert.deepEqual(filterTemplates(LIST, 'favourites', prefs).map((t) => t.id), ['b', 'c'], 'list order');
  assert.deepEqual(filterTemplates(LIST, 'recent', prefs).map((t) => t.id), ['d', 'a'], 'latest first');
  assert.deepEqual(filterTemplates(LIST, 'ecommerce', prefs).map((t) => t.id), ['a', 'c']);
  assert.deepEqual(filterTemplates(LIST, 'agency', prefs), []);
});

test('chips: All always; Favourites and Recent only when they hold something; a category only when it has a template', () => {
  const none = galleryChips(LIST, EMPTY_PREFS);
  assert.deepEqual(none.map((chip) => chip.filter), ['all', 'ecommerce', 'apps', 'saas']);
  assert.deepEqual(none.map((chip) => chip.count), [4, 2, 1, 1]);
  const some = galleryChips(LIST, { favourites: ['a'], recent: ['gone', 'b'] });
  assert.deepEqual(some.map((chip) => chip.filter).slice(0, 3), ['all', 'favourites', 'recent']);
  assert.equal(some[1].count, 1);
  assert.equal(some[2].count, 1, 'a recent template that is gone is not counted');
  assert.deepEqual(galleryChips([], EMPTY_PREFS), [{ filter: 'all', label: 'All', count: 0 }]);
});

test('the card line, the still moment and the loop clock', () => {
  assert.equal(cardFacts({ durationSec: 14.6, aspect: '16:9' }), '15 s, 16:9');
  const t = make('x', 'saas', 15);
  const poster = posterTime(t);
  assert.ok(poster >= 0.79 && poster < 3.5);
  assert.ok(posterTime({ durationSec: 1, scenes: [{ start: 0, end: 0.3, layers: [] }] }) < 0.3, 'inside a very short first scene');
  assert.equal(posterTime({ durationSec: 1, scenes: [] }), 0);
  assert.equal(loopTime(t, 3), 3);
  assert.equal(loopTime(t, 16.5), 1.5);
  assert.equal(loopTime(t, -1), 14);
  assert.equal(loopTime({ durationSec: 0 }, 5), 0);
});

test('the shipped templates fill the gallery: eighteen cards, a chip for each of the six categories with three in it, and each card has a length and a shape', () => {
  const folder = path.join(path.dirname(fileURLToPath(import.meta.url)), 'templates');
  const raws = fs.readdirSync(folder).filter((file) => file.endsWith('.json')).map((file) => ({ source: file, data: JSON.parse(fs.readFileSync(path.join(folder, file), 'utf8')) }));
  const { templates, problems } = loadPromoTemplates(raws);
  assert.deepEqual(problems, []);
  assert.equal(templates.length, 18);
  const chips = galleryChips(templates, EMPTY_PREFS);
  assert.deepEqual(chips.map((chip) => chip.filter), ['all', ...PROMO_CATEGORIES], 'All, then the categories in their order, and no chip for an empty category');
  assert.equal(chips[0].count, 18);
  assert.deepEqual(chips.slice(1).map((chip) => chip.count), [3, 3, 3, 3, 3, 3]);
  for (const chip of chips.slice(1)) assert.equal(filterTemplates(templates, chip.filter, EMPTY_PREFS).length, 3, chip.label);
  for (const template of templates) assert.match(cardFacts(template), /^\d+ s, (9:16|16:9)$/, template.id);
});

test('Product Drop has a one-line summary for its card, and every shipped template has one', () => {
  const folder = path.join(path.dirname(fileURLToPath(import.meta.url)), 'templates');
  for (const name of fs.readdirSync(folder).filter((file) => file.endsWith('.json'))) {
    const result = validatePromoTemplate(JSON.parse(fs.readFileSync(path.join(folder, name), 'utf8')));
    assert.ok(result.ok, name);
    if (result.ok) assert.ok(result.template.summary && result.template.summary.length >= 20 && result.template.summary.length <= 140, `${name}: summary`);
  }
});
