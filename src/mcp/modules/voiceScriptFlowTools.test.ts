import test from 'node:test';
import assert from 'node:assert/strict';

import './voiceScriptFlowTools.ts';
import { createMcpHarness, createTestContext } from '../mcpHarness.ts';

test('scriptflow_split and scriptflow_templates work without the browser', async () => {
  const { ctx } = createTestContext();
  const mcp = await createMcpHarness(ctx);
  const split = await mcp.call('scriptflow_split', { script: 'INT. HALL - DAY\nShe enters.\n\nEXT. GARDEN - NIGHT\nRain falls.' });
  assert.equal(split.count, 2);
  const scenes = split.scenes as Array<{ slugline: string; text: string }>;
  assert.match(scenes[1].slugline, /GARDEN/);
  assert.equal(scenes[0].text, 'She enters.');

  const pieces = await mcp.call('scriptflow_split', { script: 'One two three four. Five six seven eight. Nine ten eleven twelve.', mode: 'words', clipSeconds: 2 });
  assert.equal(pieces.count, 3);

  const list = await mcp.call('scriptflow_templates', {});
  assert.ok((list.templates as unknown[]).length >= 8);
  const built = await mcp.call('scriptflow_templates', { templateId: 'tpl-anime', sceneText: 'A boy runs to the train.', aspectRatio: '9:16' });
  assert.match(String(built.instruction), /anime/i);
  assert.match(String(built.instruction), /A boy runs to the train/);
});

test('paid voice engines need confirm', async () => {
  const { ctx } = createTestContext();
  const mcp = await createMcpHarness(ctx);
  const refused = await mcp.call('voice_speak', { text: 'Hello', engine: 'elevenlabs' });
  assert.equal(refused.ok, false);
  assert.match(String(refused.message), /confirm: true/);
});
