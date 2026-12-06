const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { rotateIfLarge } = require('./diagnostics-log');

test('rotateIfLarge keeps a small log and moves a large one aside once (audit F-043)', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'diaglog-'));
  const log = path.join(dir, 'diagnostics.log');
  assert.equal(rotateIfLarge(log, 100), false, 'no log yet');
  fs.writeFileSync(log, 'x'.repeat(50));
  assert.equal(rotateIfLarge(log, 100), false);
  assert.ok(fs.existsSync(log));
  fs.writeFileSync(log, 'y'.repeat(200));
  assert.equal(rotateIfLarge(log, 100), true);
  assert.ok(!fs.existsSync(log));
  assert.equal(fs.readFileSync(`${log}.1`, 'utf8').length, 200);
  fs.writeFileSync(log, 'z'.repeat(300));
  assert.equal(rotateIfLarge(log, 100), true, 'a second rotation replaces the first');
  assert.equal(fs.readFileSync(`${log}.1`, 'utf8').length, 300);
});
