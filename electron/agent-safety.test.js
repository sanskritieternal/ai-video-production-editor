const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { checkCwd, createRootsStore, createActivityLog, tooBroadReason } = require('./agent-safety');

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'agentsafe-'));

test('checkCwd accepts an approved folder and anything inside it', () => {
  const root = tmp();
  const inner = path.join(root, 'exports', 'a');
  fs.mkdirSync(inner, { recursive: true });
  assert.equal(checkCwd(root, [root]).ok, true);
  assert.equal(checkCwd(inner, [root]).ok, true);
});

test('checkCwd refuses a folder outside every approved root and says how to approve it', () => {
  const root = tmp();
  const other = tmp();
  const result = checkCwd(other, [root]);
  assert.equal(result.ok, false);
  assert.match(result.reason, /not inside an approved folder/);
  assert.match(result.reason, /Settings, Agents/);
  assert.equal(checkCwd(path.dirname(root), [root]).ok, false, 'the parent of a root is not approved');
  assert.equal(checkCwd(other, []).ok, false, 'no roots approves nothing');
});

test('checkCwd refuses ..-tricks, sibling folders with the same prefix and relative paths', () => {
  const root = tmp();
  const sibling = `${root}-evil`;
  fs.mkdirSync(sibling, { recursive: true });
  assert.equal(checkCwd(path.join(root, '..', path.basename(sibling)), [root]).ok, false);
  assert.equal(checkCwd(sibling, [root]).ok, false);
  assert.equal(checkCwd('relative/folder', [root]).ok, false);
  assert.equal(checkCwd('', [root]).ok, false);
  assert.equal(checkCwd(undefined, [root]).ok, false);
});

test('checkCwd follows a link out of the project instead of trusting its name', () => {
  const root = tmp();
  const outside = tmp();
  const link = path.join(root, 'out');
  try { fs.symlinkSync(outside, link, 'junction'); } catch { return; } // links not allowed on this machine
  assert.equal(checkCwd(link, [root]).ok, false);
});

test('the roots store keeps added folders, refuses missing files, drives and the home folder', () => {
  const dir = tmp();
  const store = createRootsStore({ filePath: path.join(dir, 'roots.json'), home: dir });
  const work = path.join(dir, 'work');
  fs.mkdirSync(work);
  assert.deepEqual(store.list(), []);
  assert.equal(store.add(work).ok, true);
  assert.equal(store.add(work).roots.length, 1, 'adding twice keeps one entry');
  assert.equal(createRootsStore({ filePath: path.join(dir, 'roots.json'), home: dir }).list().length, 1, 'saved on disk');
  assert.equal(store.add(path.join(dir, 'missing')).ok, false);
  const file = path.join(dir, 'f.txt');
  fs.writeFileSync(file, 'x');
  assert.equal(store.add(file).ok, false);
  assert.equal(store.add(dir).ok, false, 'the home folder itself is too broad');
  assert.match(tooBroadReason(path.parse(dir).root), /drive/);
  assert.equal(store.remove(work).roots.length, 0);
});

test('the activity log appends JSON lines, reads the newest, and keeps only short labels', () => {
  const dir = tmp();
  const log = createActivityLog({ filePath: path.join(dir, 'logs', 'agent-activity.jsonl'), now: () => new Date('2026-12-08T10:00:00Z') });
  assert.deepEqual(log.read(), []);
  assert.equal(log.append({ agent: 'codex', contextId: 'c1', event: 'permission', policy: 'ask', decision: 'allowed', tool: 'Run npm test\nsecond line', option: 'Allow once' }), true);
  log.append({ agent: 'codex', contextId: 'c1', event: 'permission', policy: 'allow', decision: 'auto-allowed', tool: 'x'.repeat(500) });
  const lines = fs.readFileSync(log.filePath, 'utf8').trim().split('\n');
  assert.equal(lines.length, 2);
  const first = JSON.parse(lines[0]);
  assert.equal(first.time, '2026-12-08T10:00:00.000Z');
  assert.equal(first.tool, 'Run npm test second line');
  assert.equal(first.decision, 'allowed');
  assert.ok(JSON.parse(lines[1]).tool.length <= 200);
  assert.equal(log.read(1).length, 1);
  assert.equal(log.read(1)[0].decision, 'auto-allowed');
  assert.equal(log.readText().split('\n').filter(Boolean).length, 2);
});

test('the activity log is capped: past the size it moves aside once and starts again', () => {
  const dir = tmp();
  const log = createActivityLog({ filePath: path.join(dir, 'a.jsonl'), maxBytes: 300 });
  for (let i = 0; i < 12; i += 1) log.append({ agent: 'claude-code', event: 'permission', decision: 'allowed', tool: `step ${i}` });
  assert.ok(fs.existsSync(path.join(dir, 'a.jsonl.1')), 'the old log was kept once');
  assert.ok(fs.statSync(path.join(dir, 'a.jsonl')).size <= 600, 'the live log stays small');
  assert.ok(log.read(100).length < 12, 'older entries live in the rotated file');
});

test('a cut-off last line does not break reading the log', () => {
  const dir = tmp();
  const file = path.join(dir, 'a.jsonl');
  fs.writeFileSync(file, '{"event":"permission","decision":"allowed"}\n{"event":"perm');
  const log = createActivityLog({ filePath: file });
  assert.equal(log.read().length, 1);
});

const { checkFilePath } = require('./agent-safety');

test('checkFilePath allows read and write paths inside an approved folder, also for a file that does not exist yet', () => {
  const root = tmp();
  fs.writeFileSync(path.join(root, 'a.txt'), 'x');
  assert.equal(checkFilePath(path.join(root, 'a.txt'), [root]).ok, true);
  assert.equal(checkFilePath(path.join(root, 'new', 'deep', 'b.txt'), [root]).ok, true);
});

test('checkFilePath refuses paths outside, ../ escapes and relative paths', () => {
  const root = tmp();
  const other = tmp();
  fs.writeFileSync(path.join(other, 's.txt'), 'x');
  const outside = checkFilePath(path.join(other, 's.txt'), [root]);
  assert.equal(outside.ok, false);
  assert.match(outside.reason, /outside the approved folders/);
  assert.equal(checkFilePath(path.join(root, '..', path.basename(other), 's.txt'), [root]).ok, false);
  assert.equal(checkFilePath(path.join(root, 'sub', '..', '..', 'x.txt'), [root]).ok, false);
  assert.equal(checkFilePath('a.txt', [root]).ok, false);
  assert.equal(checkFilePath(path.join(other, 'n.txt'), []).ok, false);
});

test('checkFilePath does not follow a link out of the project, for an existing or a new file', () => {
  const root = tmp();
  const outside = tmp();
  fs.writeFileSync(path.join(outside, 'secret.txt'), 'x');
  const link = path.join(root, 'out');
  try { fs.symlinkSync(outside, link, 'junction'); } catch { return; }
  assert.equal(checkFilePath(path.join(link, 'secret.txt'), [root]).ok, false);
  assert.equal(checkFilePath(path.join(link, 'new.txt'), [root]).ok, false);
});
