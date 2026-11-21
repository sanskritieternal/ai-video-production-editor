import test from 'node:test';
import assert from 'node:assert/strict';

import './roughCutTools.ts';
import { createMcpHarness, createTestContext } from '../mcpHarness.ts';

test('scriptflow_assemble plans and places a rough cut from media ids', async () => {
  const { ctx, state } = createTestContext();
  state.mediaItems = [
    { id: 'v1', name: 'a.mp4', type: 'video', url: 'data:v1', source: 'generated', duration: 8 },
    { id: 'n1', name: 'a.mp3', type: 'audio', url: 'data:n1', source: 'generated', duration: 3 },
  ];
  const mcp = await createMcpHarness(ctx);
  const plan = await mcp.call('scriptflow_assemble', { scenes: [{ text: 'Hello world.', videoMediaId: 'v1', voiceMediaId: 'n1' }], dryRun: true });
  assert.equal((plan.scenes as Array<{ length: number }>)[0].length, 3.4);
  const before = state.timelineClips.length;
  const done = await mcp.call('scriptflow_assemble', { scenes: [{ text: 'Hello world.', videoMediaId: 'v1', voiceMediaId: 'n1' }] });
  assert.match(String(done.message), /1 clip, 1 narration line, 1 subtitle/);
  assert.equal(state.timelineClips.length, before + 3);
  const missing = await mcp.call('scriptflow_assemble', { scenes: [{ videoMediaId: 'nope' }] });
  assert.equal(missing.ok, false);
  assert.match(String(missing.message), /not in the Media Bin/);
});
