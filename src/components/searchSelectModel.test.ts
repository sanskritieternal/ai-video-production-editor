import test from 'node:test';
import assert from 'node:assert/strict';
import { filterOptions, flatEnabled, groupOptions, pushRecent, RECENT_LIMIT, stepIndex, type SearchOption } from './searchSelectModel.ts';

const models: SearchOption[] = [
  { id: 'veo', label: 'Veo 3.1 Lite', group: 'VEO Studio', hint: 'fast and cheap' },
  { id: 'wan', label: 'Wan 3.0', group: 'FAL', hint: 'up to 30 s' },
  { id: 'happy', label: 'HappyWan', group: 'FAL', hint: 'up to 45 s', badge: '45 s' },
  { id: 'magi', label: 'MAGI-2', group: 'FAL', hint: '4 to 30 s' },
  { id: 'gone', label: 'Old model', group: 'FAL', disabled: true, disabledReason: 'Not supported' },
];

test('every typed word has to match, in any order, ignoring case and accents', () => {
  assert.deepEqual(filterOptions(models, 'happy').map((o) => o.id), ['happy']);
  assert.deepEqual(filterOptions(models, 'fal 30').map((o) => o.id), ['wan', 'magi']);
  assert.deepEqual(filterOptions(models, '  WAN  ').map((o) => o.id), ['wan', 'happy']);
  assert.deepEqual(filterOptions(models, 'zzz'), []);
  assert.equal(filterOptions(models, '').length, models.length);
  assert.deepEqual(filterOptions([{ id: 'a', label: 'Café' }], 'cafe').length, 1);
});

test('groups keep the order they first appear; recent choices lead when nothing is typed', () => {
  const plain = groupOptions(models, '');
  assert.deepEqual(plain.map((g) => g.heading), ['VEO Studio', 'FAL']);
  const withRecent = groupOptions(models, '', ['magi', 'veo', 'gone', 'missing']);
  assert.deepEqual(withRecent.map((g) => g.heading), ['Recent', 'VEO Studio', 'FAL']);
  assert.deepEqual(withRecent[0].options.map((o) => o.id), ['magi', 'veo'], 'a disabled or missing id is not listed as recent');
  assert.deepEqual(groupOptions(models, 'wan', ['magi']).map((g) => g.heading), ['FAL'], 'no Recent group while searching');
});

test('recent: newest first, no repeats, a small limit', () => {
  assert.deepEqual(pushRecent(['a', 'b'], 'b'), ['b', 'a']);
  assert.equal(pushRecent(['a', 'b', 'c', 'd'], 'e').length, RECENT_LIMIT);
  assert.deepEqual(pushRecent([], 'x'), ['x']);
});

test('arrow keys skip disabled options, list each option once, and wrap', () => {
  const flat = flatEnabled(groupOptions(models, '', ['veo']));
  assert.deepEqual(flat.map((o) => o.id), ['veo', 'wan', 'happy', 'magi']);
  assert.equal(stepIndex(3, 1, 4), 0);
  assert.equal(stepIndex(0, -1, 4), 3);
  assert.equal(stepIndex(0, 1, 0), -1);
});
