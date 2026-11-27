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

const { buildImageArgs, buildImageMessage, cleanImages, parseImageResult } = require('./claude-text');
const resultLine = (fields) => JSON.stringify({ type: 'result', ...fields }) + '\n';

test('a request with pictures runs headless with every tool off, reads one stream-json message and writes the result line', () => {
  const args = buildImageArgs();
  assert.ok(args.includes('-p') && args.includes('--no-session-persistence') && args.includes('--verbose'));
  assert.equal(args[args.indexOf('--input-format') + 1], 'stream-json');
  assert.equal(args[args.indexOf('--output-format') + 1], 'stream-json');
  assert.equal(args[args.indexOf('--tools') + 1], '');
  assert.equal(args[args.indexOf('--setting-sources') + 1], '');
});

test('the message carries the question first, then each picture as an image block with its label', () => {
  const line = buildImageMessage('Is the clock right?', [
    { base64: 'AAAA', mimeType: 'image/png', label: 'current frame' },
    { base64: 'BBBB', mimeType: 'image/jpeg', label: '' },
  ]);
  assert.ok(line.endsWith('\n') && line.split('\n').length === 2, 'exactly one JSON line');
  const message = JSON.parse(line);
  assert.equal(message.type, 'user');
  assert.deepEqual(message.message.content, [
    { type: 'text', text: 'Is the clock right?' },
    { type: 'text', text: 'Image 1: current frame' },
    { type: 'image', source: { type: 'base64', media_type: 'image/png', data: 'AAAA' } },
    { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: 'BBBB' } },
  ]);
});

test('pictures are checked before anything is started', () => {
  assert.deepEqual(cleanImages(undefined), []);
  assert.deepEqual(cleanImages([{ base64: 'data:image/jpg;base64,QUJD', mimeType: 'image/JPG' }]), [{ base64: 'QUJD', mimeType: 'image/jpeg', label: '' }]);
  assert.throws(() => cleanImages([{ base64: '', mimeType: 'image/png' }]), /Picture 1 is empty/);
  assert.throws(() => cleanImages([{ base64: 'QUJD', mimeType: 'image/tiff' }]), /cannot read/);
  assert.throws(() => cleanImages(new Array(17).fill({ base64: 'QUJD', mimeType: 'image/png' })), /Too many pictures/);
  assert.throws(() => cleanImages([{ base64: 'A'.repeat(12000001), mimeType: 'image/png' }]), /too large/);
});

test('the answer is the last result line; an error result and a missing result are explained', () => {
  const stream = JSON.stringify({ type: 'system', subtype: 'init' }) + '\n' + resultLine({ is_error: false, result: '  The clock shows 3:15.  ' });
  assert.deepEqual(parseImageResult(stream), { text: 'The clock shows 3:15.' });
  assert.match(parseImageResult(resultLine({ is_error: true, result: 'Invalid API key · Please run /login' })).error, /not signed in/);
  assert.match(parseImageResult('not json\n').error, /no result/);
  assert.match(parseImageResult(resultLine({ is_error: false, result: ' ' })).error, /empty response/);
});

test('generate with pictures sends the message on stdin, uses the picture arguments and returns the answer', async () => {
  let child;
  let used;
  const stdout = JSON.stringify({ type: 'system' }) + '\n' + resultLine({ is_error: false, result: '{"score":90}' });
  const result = await generate(
    { prompt: 'Review this frame.', images: [{ base64: 'QUJD', mimeType: 'image/png', label: 'current frame' }] },
    { ...here, spawn: (binary, args) => { used = args; return (child = fakeChild({ stdout })); } },
  );
  assert.deepEqual(result, { text: '{"score":90}' });
  assert.ok(used.includes('stream-json'));
  const sent = JSON.parse(child.written);
  assert.equal(sent.message.content.at(-1).source.data, 'QUJD');
  // A request without pictures keeps the plain text path.
  let plain;
  await generate({ prompt: 'x' }, { ...here, spawn: (binary, args) => { plain = args; return fakeChild({ stdout: 'ok' }); } });
  assert.ok(!plain.includes('stream-json'));
});
