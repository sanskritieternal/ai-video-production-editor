import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AUTONOMOUS_STEPS, DEFAULT_PRESETS, EXPORT_TARGETS, SETUP_DEFAULTS_KEY, SETUP_PRESETS_KEY,
  describeLength, extractSetupFromPackage, getExportTarget, isUnset, matchPreset, pickCopyableValues, planImport, readMyDefaults, readPresets,
  resetPreset, rowValue, sanitizeSetupPrefs, saveMyDefaults, savePreset, shouldPauseBefore, summarizeImport, updateImportRow,
} from './projectSetup.ts';

const memory = () => {
  const data = new Map<string, string>();
  return { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => { data.set(key, value); }, data };
};

test('presets: built-in values, the owner can change one and reset it, matchPreset finds the match', () => {
  const store = memory();
  assert.deepEqual(readPresets(store), DEFAULT_PRESETS);
  const changed = { ...DEFAULT_PRESETS.draft, imageSize: '2K' as const };
  savePreset('draft', changed, store);
  assert.equal(readPresets(store).draft.imageSize, '2K');
  assert.equal(readPresets(store).final.imageSize, '4K', 'the others are untouched');
  assert.equal(matchPreset(changed, readPresets(store)), 'draft');
  assert.equal(matchPreset({ ...changed, imageSize: '4K' }, readPresets(store)), 'custom');
  resetPreset('draft', store);
  assert.deepEqual(readPresets(store).draft, DEFAULT_PRESETS.draft);
  store.data.set(SETUP_PRESETS_KEY, '{not json');
  assert.deepEqual(readPresets(store), DEFAULT_PRESETS, 'a broken store falls back to the built-in values');
});

test('my defaults: saved, cleaned and read back; nothing saved reads as null', () => {
  const store = memory();
  assert.equal(readMyDefaults(store), null);
  assert.equal(saveMyDefaults({ values: { videoModel: 'happy-wan-fal', imageSize: '2K', videoSeconds: 12.4, aspectRatio: '  ' }, flags: { contextMemory: true }, prefs: { pauseMode: 'spend', exportTarget: 'shorts' } }, store), true);
  const back = readMyDefaults(store);
  assert.deepEqual(back?.values, { videoModel: 'happy-wan-fal', imageSize: '2K', videoSeconds: 12 });
  assert.equal(back?.flags.contextMemory, true);
  assert.equal(back?.prefs.pauseMode, 'spend');
  assert.equal(back?.prefs.exportTarget, 'shorts');
  store.data.set(SETUP_DEFAULTS_KEY, 'nope');
  assert.equal(readMyDefaults(store), null);
  assert.equal(readMyDefaults(null), null);
});

test('export targets set the frame and the size together; custom sets nothing', () => {
  assert.equal(getExportTarget('shorts').aspectRatio, '9:16');
  assert.equal(getExportTarget('youtube-4k').videoResolution, '2160p');
  assert.equal(getExportTarget('unknown').id, 'custom');
  assert.equal(getExportTarget('custom').aspectRatio, undefined);
  assert.ok(EXPORT_TARGETS.length >= 6);
});

test('pause rule: never, before each step, before spending', () => {
  const free = { paid: false };
  const paid = { paid: true };
  assert.equal(shouldPauseBefore('never', paid), false);
  assert.equal(shouldPauseBefore('step', free), true);
  assert.equal(shouldPauseBefore('spend', free), false);
  assert.equal(shouldPauseBefore('spend', paid), true);
  assert.ok(AUTONOMOUS_STEPS.some((step) => step.paid) && AUTONOMOUS_STEPS.some((step) => !step.paid));
});

test('clip length: native lengths are left alone; above the maximum it is a separate chain choice, never silent', () => {
  const veo = { supported: true, options: [4, 6, 8], fallback: 8 };
  assert.deepEqual(describeLength(veo, 6), { kind: 'native', seconds: 6 });
  assert.deepEqual(describeLength(veo, 20), { kind: 'above-max', seconds: 20, max: 8, clips: 3, clipSeconds: 6.7 });
  assert.deepEqual(describeLength(veo, 2), { kind: 'below-min', seconds: 2, min: 4 });
  const happy = { supported: true, options: [2, 5, 10, 45], fallback: 5 };
  assert.deepEqual(describeLength(happy, 45), { kind: 'native', seconds: 45 }, 'a model that makes 45 s natively needs no chaining');
  assert.deepEqual(describeLength({ supported: false, options: [], fallback: 5 }, 30), { kind: 'fixed', seconds: 5 });
});

test('package facts: resolution, the format frame, style, and plain brief keys; invalid values are dropped', () => {
  const facts = extractSetupFromPackage({ brief: { imageSize: '2k', videoSeconds: '12' }, story: { videoResolution: '1080p', productionFormat: 'microdrama', selectedStyle: ' Pixar ' } });
  assert.equal(facts.videoResolution, '1080p');
  assert.equal(facts.aspectRatio, '9:16');
  assert.equal(facts.visualStyle, 'Pixar');
  assert.equal(facts.imageSize, '2K');
  assert.equal(facts.videoSeconds, 12);
  assert.deepEqual(extractSetupFromPackage({ story: { videoResolution: '8K', productionFormat: 'nonsense' }, brief: { imageSize: '9K', videoSeconds: -3, aspectRatio: 'wide' } }), {});
  assert.deepEqual(extractSetupFromPackage(null), {});
});

test('import, fill empty only: empty and untouched fields are filled, your choices are kept', () => {
  const untouched = { videoModel: 'veo-3.1-lite', imageSize: '1K' as const };
  const current = { videoModel: 'wan-3.0-fal', imageSize: '1K' as const, aspectRatio: '' };
  const incoming = { videoModel: 'happy-wan-fal', imageSize: '2K' as const, aspectRatio: '9:16', videoSeconds: 12 };
  const { apply, rows } = planImport(current, incoming, 'fill-empty', untouched);
  assert.deepEqual(apply, { imageSize: '2K', aspectRatio: '9:16', videoSeconds: 12 });
  const byField = Object.fromEntries(rows.map((row) => [row.field, row.result]));
  assert.deepEqual(byField, { videoModel: 'kept', imageSize: 'filled', aspectRatio: 'filled', videoSeconds: 'filled' });
});

test('import, overwrite all and ask per field', () => {
  const current = { videoModel: 'wan-3.0-fal', imageSize: '2K' as const };
  const incoming = { videoModel: 'happy-wan-fal', imageSize: '2K' as const };
  const over = planImport(current, incoming, 'overwrite');
  assert.deepEqual(over.apply, { videoModel: 'happy-wan-fal' });
  assert.equal(over.rows.find((row) => row.field === 'videoModel')?.result, 'overwritten');
  assert.equal(over.rows.find((row) => row.field === 'imageSize')?.result, 'same');
  const ask = planImport(current, incoming, 'ask');
  assert.deepEqual(ask.apply, {});
  assert.equal(ask.rows.find((row) => row.field === 'videoModel')?.result, 'pending');
});

test('import record: use the package value or revert, by hand, row by row', () => {
  const { rows } = planImport({ videoModel: 'wan-3.0-fal' }, { videoModel: 'happy-wan-fal', videoSeconds: 12 }, 'fill-empty', {});
  const record = { at: 'now', source: 'pack', mode: 'fill-empty' as const, rows };
  const kept = rows.find((row) => row.field === 'videoModel')!;
  assert.equal(kept.result, 'kept');
  assert.equal(rowValue(kept, 'package'), 'happy-wan-fal');
  assert.equal(rowValue(kept, 'previous'), 'wan-3.0-fal');
  const seconds = rows.find((row) => row.field === 'videoSeconds')!;
  assert.equal(rowValue(seconds, 'package'), 12, 'seconds come back as a number');
  assert.equal(rowValue(seconds, 'previous'), undefined, 'reverting a field that was empty clears it');
  const updated = updateImportRow(record, 'videoModel', 'overwritten');
  assert.equal(updated.rows.find((row) => row.field === 'videoModel')?.result, 'overwritten');
  assert.equal(summarizeImport(record), '1 filled, 1 kept as you set them');
});

test('isUnset: empty, or still the untouched value', () => {
  assert.equal(isUnset('videoModel', {}, {}), true);
  assert.equal(isUnset('videoModel', { videoModel: 'a' }, { videoModel: 'a' }), true);
  assert.equal(isUnset('videoModel', { videoModel: 'b' }, { videoModel: 'a' }), false);
});

test('saved prefs are cleaned: unknown values are dropped, a broken import record is rebuilt', () => {
  assert.deepEqual(sanitizeSetupPrefs(null), {});
  const prefs = sanitizeSetupPrefs({ qualityPreset: 'final', exportTarget: 'nope', runMode: 'autonomous', pauseMode: 'sometimes', lastImport: { at: 1, source: 'x', mode: 'weird', rows: [{ field: 'videoModel', packageValue: 'a', previousValue: '', result: 'filled' }, { field: 'bogus', packageValue: 'a', previousValue: '', result: 'filled' }] } });
  assert.equal(prefs.qualityPreset, 'final');
  assert.equal(prefs.exportTarget, undefined);
  assert.equal(prefs.runMode, 'autonomous');
  assert.equal(prefs.pauseMode, undefined);
  assert.equal(prefs.lastImport?.mode, 'fill-empty');
  assert.equal(prefs.lastImport?.rows.length, 1);
});

test('copy from another project takes the models and switches, never a voice or a key', () => {
  const copied = pickCopyableValues({ referenceImageModel: 'nano-banana-2', videoModel: 'wan-3.0-fal', useGeminiContextMemory: false, useFilmingContinuityAutoRefine: true, activePhase: 'filming', selectedSceneNumber: 3 });
  assert.deepEqual(copied.values, { referenceImageModel: 'nano-banana-2', videoModel: 'wan-3.0-fal' });
  assert.deepEqual(copied.flags, { contextMemory: false, filmingAutoRefine: true });
  assert.deepEqual(pickCopyableValues(undefined), { values: {}, flags: {} });
});

test('the final picture size is kept only when it is SD, HD or 8K', () => {
  assert.equal(sanitizeSetupPrefs({ finalPictureSize: 'HD' }).finalPictureSize, 'HD');
  assert.equal(sanitizeSetupPrefs({ finalPictureSize: '8K' }).finalPictureSize, '8K');
  assert.equal(sanitizeSetupPrefs({ finalPictureSize: 'asMade' }).finalPictureSize, undefined);
  assert.equal(sanitizeSetupPrefs({ finalPictureSize: '16K' }).finalPictureSize, undefined);
});
