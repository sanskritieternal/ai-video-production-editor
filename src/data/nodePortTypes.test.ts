import test from 'node:test';
import assert from 'node:assert/strict';
import { NODE_PORTS } from './nodeSpaceBlueprints.ts';
import { INPUT_TYPES, OUTPUT_TYPES, REQUIRED_INPUTS, checkConnection, findGraphPortIssues } from './nodePortTypes.ts';

test('the typed ports cover exactly the ports the nodes have', () => {
  for (const [kind, ports] of Object.entries(NODE_PORTS)) {
    assert.deepEqual(Object.keys(INPUT_TYPES[kind as keyof typeof INPUT_TYPES]).sort(), [...ports.inputs].sort(), `${kind} inputs`);
    assert.equal(OUTPUT_TYPES[kind as keyof typeof OUTPUT_TYPES] === null, ports.output === null, `${kind} output`);
    for (const handle of REQUIRED_INPUTS[kind as keyof typeof REQUIRED_INPUTS] ?? []) assert.ok(ports.inputs.includes(handle), `${kind} requires a port it has: ${handle}`);
  }
});

test('connections are allowed when the types fit and refused with a reason when they do not', () => {
  assert.deepEqual(checkConnection('prompt', 'model', 'prompt'), { ok: true });
  assert.deepEqual(checkConnection('imageInput', 'video', 'image'), { ok: true });
  assert.deepEqual(checkConnection('video', 'rife', 'video'), { ok: true });
  assert.deepEqual(checkConnection('music', 'output', 'image'), { ok: true });
  const wrong = checkConnection('video', 'model', 'prompt');
  assert.equal(wrong.ok, false);
  assert.match(wrong.reason ?? '', /takes text.*video/);
  assert.equal(checkConnection('prompt', 'video', 'image').ok, false);
  assert.equal(checkConnection('rife', 'sketch', 'image').ok, false);
  assert.equal(checkConnection('output', 'filter', 'image').ok, false);
  assert.equal(checkConnection('prompt', 'filter', 'nope').ok, false);
  assert.equal(checkConnection('mystery', 'filter', 'image').ok, false);
});

test('a graph is checked for wrong types, doubled inputs, missing inputs and loops', () => {
  const nodes = [
    { id: 'p', type: 'prompt', data: { label: 'Prompt' } },
    { id: 'm', type: 'model', data: { label: 'Model' } },
    { id: 'o', type: 'output', data: { label: 'Output' } },
    { id: 'v', type: 'video', data: { label: 'Video' } },
  ];
  const good = [
    { source: 'p', target: 'm', sourceHandle: 'prompt', targetHandle: 'prompt' },
    { source: 'm', target: 'o', sourceHandle: 'model', targetHandle: 'image' },
  ];
  assert.deepEqual(findGraphPortIssues(nodes.slice(0, 3), good), []);

  // a video wired into a prompt input, and the video node left with nothing in its picture input
  const wrongType = findGraphPortIssues(nodes, [...good, { source: 'v', target: 'm', sourceHandle: 'video', targetHandle: 'prompt' }]);
  assert.ok(wrongType.some((issue) => /Video to Model.*takes text/.test(issue)), wrongType.join('|'));
  assert.ok(wrongType.some((issue) => /Video needs something connected to its "image" input/.test(issue)));
  assert.ok(wrongType.some((issue) => /Model has 2 connections into its "prompt" input/.test(issue)));

  const loop = findGraphPortIssues([
    { id: 'a', type: 'filter', data: { label: 'A' } }, { id: 'b', type: 'filter', data: { label: 'B' } },
  ], [
    { source: 'a', target: 'b', targetHandle: 'image' }, { source: 'b', target: 'a', targetHandle: 'image' },
  ]);
  assert.ok(loop.some((issue) => /loops back on itself/.test(issue)));
});
