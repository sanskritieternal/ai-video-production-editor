const test = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('events');
const { generate, cancel, buildArgs, describeFailure } = require('./claude-text');

const fakeChild = ({ stdout = '', stderr = '', code = 0, delay = 0 } = {}) => {
  const child = new EventEmitter();
  child.stdout = new EventEmitter();
  child.stderr = new EventEmitter();
  child.written = '';
  child.stdin = { on: () => {}, end: (text) => { child.written = text; } };
  child.kill = () => { child.killed = true; setImmediate(() => child.emit('close', null)); };
  if (delay === 0) setImmediate(() => { if (stdout) child.stdout.emit('data', stdout); if (stderr) child.stderr.emit('data', stderr); child.emit('close', code); });
  return child;
};
const here = { findBinary: () => 'claude' };

test('the request runs headless with every tool off and nothing saved', () => {
  const args = buildArgs();
  assert.ok(args.includes('-p') && args.includes('--no-session-persistence'));
  assert.equal(args[args.indexOf('--tools') + 1], '');
  assert.equal(args[args.indexOf('--setting-sources') + 1], '');
});

test('the prompt goes in on stdin and the answer comes back trimmed', async () => {
  let child;
  const result = await generate({ prompt: '{"messages":[]}' }, { ...here, spawn: () => (child = fakeChild({ stdout: '  {"ok":true}\n' })) });
  assert.deepEqual(result, { text: '{"ok":true}' });
  assert.equal(child.written, '{"messages":[]}');
});

test('a sign-in failure, an empty answer and a missing CLI are explained', async () => {
  assert.match(describeFailure('Invalid API key · Please run /login', 1), /not signed in/);
  await assert.rejects(() => generate({ prompt: 'x' }, { ...here, spawn: () => fakeChild({ stderr: 'Not logged in · Please run /login', code: 1 }) }), /not signed in/);
  await assert.rejects(() => generate({ prompt: 'x' }, { ...here, spawn: () => fakeChild({ stdout: ' ' }) }), /empty response/);
  await assert.rejects(() => generate({ prompt: 'x' }, { findBinary: () => null }), /not installed/);
  await assert.rejects(() => generate({ prompt: '' }, here), /Invalid pipeline text request/);
});

test('a request can be cancelled', async () => {
  let child;
  let started;
  const spawned = new Promise((resolve) => { started = resolve; });
  const pending = generate({ prompt: 'x', requestId: 'c1' }, { ...here, spawn: () => { child = fakeChild({ delay: 1 }); started(); return child; } });
  await spawned;
  assert.deepEqual(cancel({ requestId: 'c1' }), { ok: true });
  await assert.rejects(() => pending, /cancelled/);
  assert.equal(child.killed, true);
  assert.deepEqual(cancel({ requestId: 'nope' }), { ok: false });
});
