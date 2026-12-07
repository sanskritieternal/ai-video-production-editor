const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { sweepStaleExportTemps } = require('./export-temp-sweep');

test('sweepStaleExportTemps removes old .tmp-base files only (audit E-013)', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'exptmp-'));
  const old = path.join(dir, '.tmp-base-1-a.mp4');
  const fresh = path.join(dir, '.tmp-base-2-b.mp4');
  const real = path.join(dir, 'final.mp4');
  for (const file of [old, fresh, real]) fs.writeFileSync(file, 'x');
  const now = Date.now();
  fs.utimesSync(old, new Date(now - 3 * 3600_000), new Date(now - 3 * 3600_000));
  fs.utimesSync(real, new Date(now - 9 * 3600_000), new Date(now - 9 * 3600_000));
  assert.equal(sweepStaleExportTemps(dir, 3600_000, now), 1);
  assert.ok(!fs.existsSync(old));
  assert.ok(fs.existsSync(fresh), 'a recent temp file may belong to a running export');
  assert.ok(fs.existsSync(real), 'finished exports are never touched');
  assert.equal(sweepStaleExportTemps(path.join(dir, 'missing'), 1, now), 0);
});
