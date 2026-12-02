import assert from 'node:assert/strict';
import test from 'node:test';
import { exportPackage, plainIssueText, stepOfFile, type FolderBridge } from './packageView.ts';

test('the old file name in the checker sentences is shown in terms of this app', () => {
  assert.equal(plainIssueText("S01-01: lightingPresetId 'golden_hour' is not in PRESET_IDS.md — confirm the id in the app"), "S01-01: lightingPresetId 'golden_hour' is not one of the app's preset ids (Library > Shot presets)");
  assert.equal(plainIssueText("cameraMovementPreset 'Zoom In' is the label; write the id 'zoom-in' (see PRESET_IDS.md)"), "cameraMovementPreset 'Zoom In' is the label; write the id 'zoom-in' (the ids are in Library > Shot presets)");
  assert.ok(!plainIssueText('lens x is not in PRESET_IDS.md and more').includes('PRESET_IDS'));
  assert.equal(plainIssueText('nothing to change here'), 'nothing to change here');
});

test('each file belongs to the step where its issues are fixed', () => {
  assert.equal(stepOfFile('1_Brief.md'), 1);
  assert.equal(stepOfFile('2_Research.md'), 2);
  assert.equal(stepOfFile('3_Production_Bible.md'), 3);
  assert.equal(stepOfFile('4_Script.txt'), 4);
  assert.equal(stepOfFile('5_Shots.md'), 4);
  assert.equal(stepOfFile('Extras/YouTube_Metadata.md'), 6);
});

test('export as folder writes every file into a folder named after the run, and does nothing when cancelled', async () => {
  const written: Array<{ folderPath: string; relativePath: string; data: string }> = [];
  const bridge = (pick: string | null): FolderBridge => ({
    selectFolder: async () => pick,
    writeProjectFile: async (payload) => { written.push({ folderPath: payload.folderPath, relativePath: payload.relativePath, data: payload.data }); return { ok: true }; },
  });
  const files = [{ name: '1_Brief.md', text: 'brief' }, { name: 'Extras/YouTube_Metadata.md', text: 'yt' }];
  assert.equal(await exportPackage('Why kites fly', files, bridge(null)), null);
  assert.equal(written.length, 0);
  const result = await exportPackage('Why kites fly', files, bridge('D:\\Films\\'));
  assert.deepEqual(result, { folder: 'D:\\Films\\why-kites-fly', written: ['1_Brief.md', 'Extras/YouTube_Metadata.md'] });
  assert.deepEqual(written.map((file) => `${file.folderPath}|${file.relativePath}|${file.data}`), ['D:\\Films\\why-kites-fly|1_Brief.md|brief', 'D:\\Films\\why-kites-fly|Extras/YouTube_Metadata.md|yt']);
  await assert.rejects(exportPackage('x', files, { selectFolder: async () => '/tmp', writeProjectFile: async () => ({ ok: false }) }), /Could not write 1_Brief.md/);
});
