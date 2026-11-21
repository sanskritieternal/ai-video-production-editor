import test from 'node:test';
import assert from 'node:assert/strict';
import { buildNodeCapabilityAudit, buildLocalUgcFinish } from './nodeCapabilityAudit.ts';
import { NODE_PORTS } from './nodeSpaceBlueprints.ts';

test('capability graph connects all remaining node families using declared handles', () => {
  const {nodes,edges}=buildNodeCapabilityAudit('file:///portrait.jpg','file:///scene.mp4');
  assert.equal(nodes.length,16);
  for (const edge of edges) {
    const source=nodes.find(node=>node.id===edge.source)!;
    const target=nodes.find(node=>node.id===edge.target)!;
    assert.equal(NODE_PORTS[source.type].output,edge.sourceHandle);
    assert.ok(NODE_PORTS[target.type].inputs.includes(edge.targetHandle));
  }
});

test('local UGC finishing has no provider-backed nodes or dangling edges', () => {
  const graph=buildLocalUgcFinish('file:///portrait.jpg');
  assert.equal(graph.nodes.length,7);
  assert.ok(graph.nodes.every(node=>['imageInput','filter','sketch','chroma','output','blend'].includes(node.type)));
  assert.ok(graph.edges.every(edge=>graph.nodes.some(node=>node.id===edge.source)&&graph.nodes.some(node=>node.id===edge.target)));
});
