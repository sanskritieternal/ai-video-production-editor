// APP-808: the offline edit and recovery diagnostic passes at every frame rate, including after an interrupted save.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { ALL_RATES, ALL_SCENARIOS, runDiagnostic } from './edit-recovery-diagnostic.mjs';

const require = createRequire(import.meta.url);
const ffmpeg = require('ffmpeg-static');
const hasFfmpeg = Boolean(ffmpeg) && fs.existsSync(ffmpeg);

test('the diagnostic covers 24, 25, 30, 23.976, 29.97 DF and 59.94 DF and three save scenarios', () => {
  assert.deepEqual(ALL_RATES, ['24', '25', '30', '23.976', '29.97df', '59.94df']);
  assert.deepEqual(ALL_SCENARIOS, ['normal', 'rename-fails', 'torn-primary']);
});

test('save, reopen, one-frame trim, render and checks pass at every rate, also after an interrupted save', { skip: !hasFfmpeg, timeout: 300000 }, async () => {
  const outcome = await runDiagnostic();
  assert.deepEqual(outcome.failures, [], outcome.failures.map((item) => `${item.rate} ${item.scenario}: ${item.name} (${item.detail})`).join('\n'));
  assert.equal(outcome.results.length, ALL_RATES.length);
  for (const entry of outcome.results) {
    const scenarios = new Set(entry.checks.map((item) => item.scenario));
    for (const name of ['reference', 'labels', ...ALL_SCENARIOS]) assert.ok(scenarios.has(name), `${entry.rate} is missing ${name}`);
    // the interrupted saves must really have gone through recovery
    for (const name of ['rename-fails', 'torn-primary']) {
      assert.ok(entry.checks.some((item) => item.scenario === name && /reopened from the backup/.test(item.name) && item.ok), `${entry.rate} ${name} did not recover`);
    }
  }
  // exact rates and drop-frame labels are part of the report
  const ntsc = outcome.results.find((entry) => entry.rate === '29.97df');
  assert.equal(ntsc.exactRate, '30000/1001');
  assert.equal(ntsc.dropFrame, true);
  assert.deepEqual(ntsc.labels.map((item) => item.label), ['00:00:00;01', '00:00:59;28', '00:10:00;00']);
  const high = outcome.results.find((entry) => entry.rate === '59.94df');
  assert.equal(high.exactRate, '60000/1001');
  assert.ok(high.labels.every((item) => item.label.includes(';')));
  const film = outcome.results.find((entry) => entry.rate === '23.976');
  assert.equal(film.exactRate, '24000/1001');
  assert.equal(film.dropFrame, false);
  assert.ok(film.labels.every((item) => item.label.includes(':') && !item.label.includes(';')));
  assert.equal(outcome.workRoot, null);
});
