import test from 'node:test';
import assert from 'node:assert/strict';
import { parseNodeGraph, serializeNodeGraph } from './nodeGraphFile.ts';

const nodes = [
  { id: 'p', type: 'prompt', position: { x: 10.4, y: 20.6 }, data: { label: 'Prompt', value: 'a cat', secret: 'dropped' } },
  { id: 'm', type: 'model', position: { x: 300, y: 20 }, data: { label: 'Model', selected: 'Imagen', params: { aspectRatio: '16:9' } } },
  { id: 'o', type: 'output', position: { x: 600, y: 20 }, data: { label: 'Output' } },
];
const edges = [
  { id: 'e1', source: 'p', target: 'm', sourceHandle: 'prompt', targetHandle: 'prompt' },
  { id: 'e2', source: 'm', target: 'o', sourceHandle: 'model', targetHandle: 'image' },
];

test('a graph written to a file reads back the same, with only the listed fields', () => {
  const text = serializeNodeGraph(nodes, edges);
  assert.doesNotMatch(text, /dropped/);
  const back = parseNodeGraph(text);
  assert.equal(back.ok, true);
  assert.deepEqual(back.issues, []);
  assert.deepEqual(back.nodes.map((node) => [node.id, node.type, node.position.x, node.position.y]), [['p', 'prompt', 10, 21], ['m', 'model', 300, 20], ['o', 'output', 600, 20]]);
  assert.equal(back.nodes[1].data.selected, 'Imagen');
  assert.deepEqual(back.nodes[1].data.params, { aspectRatio: '16:9' });
  assert.deepEqual(back.edges.map((edge) => edge.id), ['e1', 'e2']);
});

test('a file that is not a graph, is newer, or is broken is refused with a reason', () => {
  assert.match(parseNodeGraph('not json').error ?? '', /not valid JSON/);
  assert.match(parseNodeGraph('{"kind":"other"}').error ?? '', /not a Node Space graph/);
  assert.match(parseNodeGraph(JSON.stringify({ kind: 'ai-video-studio-node-graph', version: 99, nodes: [], edges: [] })).error ?? '', /newer version/);
  const base = { kind: 'ai-video-studio-node-graph', version: 1 };
  assert.match(parseNodeGraph(JSON.stringify({ ...base, nodes: [{ id: 'x', type: 'teleporter' }], edges: [] })).error ?? '', /does not know: "teleporter"/);
  assert.match(parseNodeGraph(JSON.stringify({ ...base, nodes: [{ id: 'x', type: 'prompt' }, { id: 'x', type: 'prompt' }], edges: [] })).error ?? '', /twice/);
  assert.match(parseNodeGraph(JSON.stringify({ ...base, nodes: [{ id: 'x', type: 'prompt' }], edges: [{ source: 'x', target: 'gone' }] })).error ?? '', /not in the file/);
});

test('a file with a wrong-typed connection opens but lists the problem', () => {
  const text = serializeNodeGraph([
    { id: 'v', type: 'video', position: { x: 0, y: 0 }, data: { label: 'Video' } },
    { id: 'm', type: 'model', position: { x: 1, y: 1 }, data: { label: 'Model' } },
  ], [{ id: 'e', source: 'v', target: 'm', sourceHandle: 'video', targetHandle: 'prompt' }]);
  const back = parseNodeGraph(text);
  assert.equal(back.ok, true);
  assert.ok(back.issues.some((issue) => /takes text/.test(issue)));
});
