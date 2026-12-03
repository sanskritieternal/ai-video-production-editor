import test from 'node:test';
import assert from 'node:assert/strict';

import { copyName, describePresetUse, nicheIdOf, presetUses, structureSaveProblems, suggestedNicheChips, toggleSuggested } from './libraryEdit.ts';
import type { Beat, ShotDraft } from './types.ts';

const NICHES = [{ id: 'nature', name: 'Nature, Earth and Environment' }, { id: 'sanatan', name: 'Sanatan' }, { id: 'tech', name: 'Technology' }];

test('"Also suggested for" shows every niche by name, on when listed, and keeps entries no niche matches (APP-252)', () => {
  const chips = suggestedNicheChips(NICHES, ['sanatan', 'Technology', 'old-niche']);
  assert.deepEqual(chips.map((chip) => [chip.id, chip.on, chip.known]), [['nature', false, true], ['sanatan', true, true], ['tech', true, true], ['old-niche', true, false]]);
  assert.equal(chips[0].name, 'Nature, Earth and Environment');
  assert.equal(nicheIdOf(NICHES, ' sanatan '), 'sanatan');
  assert.equal(nicheIdOf(NICHES, 'technology'), 'tech', 'a name typed by hand links to its niche');
  assert.equal(nicheIdOf(NICHES, 'nope'), null);
});

test('switching a chip stores niche ids, turns a typed name into its id and keeps unknown entries', () => {
  assert.deepEqual(toggleSuggested(NICHES, ['Technology', 'old-niche'], 'nature'), ['tech', 'old-niche', 'nature']);
  assert.deepEqual(toggleSuggested(NICHES, ['tech', 'nature'], 'tech'), ['nature']);
  assert.deepEqual(toggleSuggested(NICHES, ['Technology'], 'tech'), [], 'a name switched off by its chip goes');
  assert.deepEqual(toggleSuggested(NICHES, [], 'sanatan'), ['sanatan']);
});

const beat = (over: Partial<Beat> = {}): Beat => ({ name: 'b', shareMin: 10, shareMax: 30, chapters: '1', card: 'none', mustDo: '', ...over });

test('a structure whose live checks fail cannot be saved, and says why (APP-252)', () => {
  assert.deepEqual(structureSaveProblems([beat({ shareMin: 40, shareMax: 60 }), beat({ shareMin: 40, shareMax: 60 })]), []);
  const bad = structureSaveProblems([beat({ chapters: '1+' }), beat({ chapters: '1+' })]);
  assert.ok(bad.some((text) => /marked 1\+ \(at most one is allowed\)/.test(text)));
  assert.ok(structureSaveProblems([]).some((text) => /No beats yet/.test(text)));
  assert.ok(structureSaveProblems([beat({ shareMin: 50, shareMax: 20 })]).some((text) => /minimum at or below its maximum/.test(text)));
});

test('a duplicate is named "Name copy", then "Name copy 2" (APP-252)', () => {
  assert.equal(copyName('Chalk Board', ['Chalk Board']), 'Chalk Board copy');
  assert.equal(copyName('Chalk Board', ['Chalk Board', 'chalk board copy']), 'Chalk Board copy 2');
  assert.equal(copyName('Chalk Board', ['Chalk Board', 'Chalk Board copy', 'Chalk Board copy 2']), 'Chalk Board copy 3');
});

test('each shot preset shows the runs and shots that use it (APP-252)', () => {
  const draft = (lighting: string, camera = ''): ShotDraft => ({ lighting, camera } as unknown as ShotDraft);
  const runs = [
    { id: 'r1', name: '04 Juno', shots: { drafts: { a: draft('golden'), b: draft('golden'), c: draft('golden', 'cam1'), d: draft('night') } } },
    { id: 'r2', name: 'Kites', shots: { drafts: { a: draft('golden') } } },
    { id: 'r3', name: 'Empty', shots: null },
  ];
  const lighting = presetUses(runs, 'lighting');
  assert.deepEqual(lighting.get('golden'), [{ runId: 'r1', runName: '04 Juno', shots: 3 }, { runId: 'r2', runName: 'Kites', shots: 1 }]);
  assert.deepEqual(lighting.get('night'), [{ runId: 'r1', runName: '04 Juno', shots: 1 }]);
  assert.equal(lighting.has(''), false, 'an empty id is not a use');
  assert.equal(describePresetUse(lighting.get('golden')), '04 Juno (3 shots), Kites (1 shot)');
  assert.equal(describePresetUse(undefined), '');
  assert.equal(describePresetUse([{ runId: '1', runName: 'A', shots: 1 }, { runId: '2', runName: 'B', shots: 1 }, { runId: '3', runName: 'C', shots: 1 }, { runId: '4', runName: 'D', shots: 2 }]), 'A (1 shot), B (1 shot), C (1 shot) and 1 more');
  assert.equal(presetUses(runs, 'camera').get('cam1')?.length, 1);
});

import { filterStyles, offeredBy } from './libraryEdit.ts';

test('the styles list can be cut to one group and to the ones that are yours (APP-252)', () => {
  const styles = [
    { group: 'Painted', origin: 'seed', edited: false, name: 'Ink Wash', variationIds: ['dawn'] },
    { group: 'Painted', origin: 'seed', edited: true, name: 'Oil Glow', variationIds: ['dawn', 'dusk'] },
    { group: 'Night', origin: 'user', edited: false, name: 'My Neon', variationIds: [] },
  ];
  assert.equal(filterStyles(styles, {}).length, 3);
  assert.deepEqual(filterStyles(styles, { group: 'Painted' }).map((s) => s.name), ['Ink Wash', 'Oil Glow']);
  assert.deepEqual(filterStyles(styles, { mineOnly: true }).map((s) => s.name), ['Oil Glow', 'My Neon'], 'made by you, or a built-in one you edited');
  assert.deepEqual(filterStyles(styles, { group: 'Painted', mineOnly: true }).map((s) => s.name), ['Oil Glow']);
});

test('"Offered by" names the styles that offer a variation, not the variation\'s own id (APP-252)', () => {
  const styles = [{ name: 'Ink Wash', variationIds: ['dawn'] }, { name: 'Oil Glow', variationIds: ['dawn', 'dusk'] }];
  assert.deepEqual(offeredBy(styles, 'dawn'), ['Ink Wash', 'Oil Glow']);
  assert.deepEqual(offeredBy(styles, 'dusk'), ['Oil Glow']);
  assert.deepEqual(offeredBy(styles, 'none'), []);
});
