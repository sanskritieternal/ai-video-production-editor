import test from 'node:test';
import assert from 'node:assert/strict';

import { MAX_INSTALL_LUTS, describePluginAsset, pluginGroupNote, pluginLutId } from './pluginAssetState.ts';

const lut = { id: 'tree-3', kind: 'lut' as const };

test('an installed LUT offers Add to Color until it is added, then shows In Color', () => {
  const none = describePluginAsset(lut, { pluginId: 'a/b', installed: true, addedLutIds: new Set() });
  assert.equal(none.colorAction, 'add');
  assert.equal(none.state, undefined);
  const added = describePluginAsset(lut, { pluginId: 'a/b', installed: true, addedLutIds: new Set([pluginLutId('a/b', 'tree-3')]) });
  assert.equal(added.colorAction, 'remove');
  assert.equal(added.state, 'In Color');
});

test('before install a LUT only says what will happen', () => {
  const early = describePluginAsset(lut, { pluginId: 'a/b', installed: false, addedLutIds: new Set(), lutIndex: 0 });
  assert.equal(early.colorAction, undefined);
  assert.equal(early.state, 'Added to Color on install');
  const late = describePluginAsset(lut, { pluginId: 'a/b', installed: false, addedLutIds: new Set(), lutIndex: MAX_INSTALL_LUTS });
  assert.equal(late.state, 'Add to Color after install');
});

test('a DCTL or OpenFX file is never offered to Color', () => {
  for (const kind of ['dctl', 'ofx'] as const) {
    const row = describePluginAsset({ id: 'x', kind }, { pluginId: 'a/b', installed: true, addedLutIds: new Set([pluginLutId('a/b', 'x')]) });
    assert.equal(row.colorAction, undefined, kind);
    assert.equal(row.state, undefined, kind);
    assert.doesNotMatch(row.saveLabel, /open|color/i, kind);
    assert.match(pluginGroupNote(kind) || '', /not in this editor|does not run/, kind);
  }
  assert.equal(describePluginAsset({ id: 'x', kind: 'dctl' }, { pluginId: 'a/b', installed: false, addedLutIds: new Set() }).saveLabel, 'Save for DaVinci Resolve');
  assert.equal(pluginGroupNote('lut'), null);
});
