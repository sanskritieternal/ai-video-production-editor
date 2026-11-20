const test = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('events');
const { generate, cancel, buildArgs, launchFor } = require('./gemini-text');

const fakeChild = ({ stdout = '', stderr = '', code = 0, delay = 0 } = {}) => {
  const child = new EventEmitter();
  child.stdout = new EventEmitter();
  child.stderr = new EventEmitter();
  child.written = '';
  child.stdin = { on: () => {}, end: (text) => { child.written = text; } };
  child.kill = () => { child.killed = true; setImmediate(() => child.emit('close', null)); };
  if (delay === 0) {
    setImmediate(() => { if (stdout) child.stdout.emit('data', stdout); if (stderr) child.stderr.emit('data', stderr); child.emit('close', code); });
  }
  return child;
};
const launch = () => ({ command: 'node', args: ['gemini.js', '--acp'], electronAsNode: false });

test('the request is read-only, headless and drops the ACP flag', () => {
  const args = buildArgs();
  assert.ok(args.includes('-p') && args.includes('plan') && args.includes('--skip-trust'));
  assert.deepEqual(launchFor({ resolveLaunch: launch }).args.slice(0, 1), ['gemini.js']);
  assert.ok(!launchFor({ resolveLaunch: launch }).args.includes('--acp'));
  assert.equal(launchFor({ resolveLaunch: () => null }), null);
});

test('the prompt goes in on stdin and the answer comes back trimmed', async () => {
  let child;
  const result = await generate({ prompt: '{"messages":[]}' }, { resolveLaunch: launch, spawn: () => (child = fakeChild({ stdout: '  {"ok":true}\n' })) });
  assert.deepEqual(result, { text: '{"ok":true}' });
  assert.equal(child.written, '{"messages":[]}');
});

test('a sign-in failure, an empty answer and a missing CLI are explained', async () => {
  await assert.rejects(() => generate({ prompt: 'x' }, { resolveLaunch: launch, spawn: () => fakeChild({ stderr: 'Gemini API key is missing or not configured.', code: 1 }) }), /not signed in or its key was refused/);
  await assert.rejects(() => generate({ prompt: 'x' }, { resolveLaunch: launch, spawn: () => fakeChild({ stdout: ' ' }) }), /empty response/);
  await assert.rejects(() => generate({ prompt: 'x' }, { resolveLaunch: () => null }), /not installed/);
  await assert.rejects(() => generate({ prompt: '' }, { resolveLaunch: launch }), /Invalid pipeline text request/);
});

test('a request can be cancelled', async () => {
  let child;
  let started;
  const spawned = new Promise((resolve) => { started = resolve; });
  const pending = generate({ prompt: 'x', requestId: 'r1' }, { resolveLaunch: launch, spawn: () => { child = fakeChild({ delay: 1 }); started(); return child; } });
  await spawned;
  assert.deepEqual(cancel({ requestId: 'r1' }), { ok: true });
  await assert.rejects(() => pending, /cancelled/);
  assert.equal(child.killed, true);
  assert.deepEqual(cancel({ requestId: 'nope' }), { ok: false });
});
