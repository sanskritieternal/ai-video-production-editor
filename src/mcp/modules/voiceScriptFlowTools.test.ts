import test from 'node:test';
import assert from 'node:assert/strict';

import { voiceSpeakText } from './voiceScriptFlowTools.ts';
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

const withMemoryStorage = () => {
  const store = new Map<string, string>();
  const g = globalThis as unknown as { window?: Record<string, unknown> };
  const previous = g.window;
  g.window = {
    ...(previous ?? {}),
    localStorage: {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => { store.set(key, String(value)); },
      removeItem: (key: string) => { store.delete(key); },
    },
  };
  return () => { g.window = previous; };
};

test('pronunciation list: get, add, replace and remove', async () => {
  const restore = withMemoryStorage();
  const { ctx } = createTestContext();
  const mcp = await createMcpHarness(ctx);
  try {
    assert.equal((await mcp.call('voice_pronunciations_get', {})).count, 0);
    const added = await mcp.call('voice_pronunciations_set', { entries: [{ write: 'Ekadashi', say: 'Eka-dashi' }, { write: 'AI', say: 'A I', matchCase: true }, { write: ' ', say: 'x' }] });
    assert.equal(added.count, 2);
    const updated = await mcp.call('voice_pronunciations_set', { entries: [{ write: 'ekadashi', say: 'Ekaa-dashi' }] });
    assert.equal(updated.count, 2, 'same word in any case is updated, not added');
    const read = await mcp.call('voice_pronunciations_get', {});
    assert.deepEqual(read.entries, [{ write: 'AI', say: 'A I', matchCase: true }, { write: 'ekadashi', say: 'Ekaa-dashi' }]);

    assert.equal(voiceSpeakText('AI on Ekadashi, ai.'), 'A I on Ekaa-dashi, ai.');
    assert.equal(voiceSpeakText('AI on Ekadashi.', false), 'AI on Ekadashi.');

    assert.equal((await mcp.call('voice_pronunciations_set', { remove: ['EKADASHI'] })).count, 1);
    const replaced = await mcp.call('voice_pronunciations_set', { mode: 'replace', entries: [{ write: 'राम', say: 'रा-म' }] });
    assert.deepEqual(replaced.entries, [{ write: 'राम', say: 'रा-म' }]);
    assert.equal(voiceSpeakText('राम और रामायण'), 'रा-म और रामायण');
  } finally {
    mcp.dispose();
    restore();
  }
});

test('voice_speak offers applyPronunciations', async () => {
  const { ctx } = createTestContext();
  const mcp = await createMcpHarness(ctx);
  const speak = mcp.list().find((tool) => tool.name === 'voice_speak');
  const properties = (speak?.inputSchema as { properties?: Record<string, { type?: string }> }).properties || {};
  assert.equal(properties.applyPronunciations?.type, 'boolean');
  assert.ok(mcp.list().some((tool) => tool.name === 'voice_pronunciations_get'));
  // The paid check still comes first, whatever applyPronunciations says.
  const refused = await mcp.call('voice_speak', { text: 'Hello', engine: 'gemini', applyPronunciations: false });
  assert.equal(refused.ok, false);
  mcp.dispose();
});

test('paid voice engines need confirm', async () => {
  const { ctx } = createTestContext();
  const mcp = await createMcpHarness(ctx);
  const refused = await mcp.call('voice_speak', { text: 'Hello', engine: 'elevenlabs' });
  assert.equal(refused.ok, false);
  assert.match(String(refused.message), /confirm: true/);
});
