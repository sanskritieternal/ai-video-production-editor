import test from 'node:test';
import assert from 'node:assert/strict';

import { registerStudioToolModule } from './toolModules.ts';
import { createMcpHarness, createTestContext } from './mcpHarness.ts';

registerStudioToolModule({
  id: 'test-unknown-params',
  label: 'Test',
  tools: [
    {
      name: 'test_unknown_params_echo',
      description: 'Echoes the args it recognizes.',
      parameters: { type: 'object', properties: { name: { type: 'string' } } },
      handler: (args) => ({ name: args.name ?? null }),
    },
  ],
});

registerStudioToolModule({
  id: 'test-large-data-url',
  label: 'Test',
  tools: [
    {
      name: 'test_large_data_url_echo',
      description: 'Returns a huge inline data: URL, like a generator tool would.',
      parameters: { type: 'object', properties: {} },
      handler: () => ({ media: { url: `data:image/png;base64,${'A'.repeat(5000)}` } }),
    },
  ],
});

test('a call with an unrecognized parameter still succeeds but is flagged, instead of silently dropping it', async () => {
  const { ctx } = createTestContext();
  const mcp = await createMcpHarness(ctx);
  try {
    const ok = await mcp.call('test_unknown_params_echo', { name: 'Hero' });
    assert.equal(ok.name, 'Hero');
    assert.equal('_unknownParameters' in ok, false, 'a call with only known parameters gets no warning');

    // Mirrors the real bug: passing "label" instead of "name" (scene_map_character_update)
    // used to rename nothing and report ok: true with no hint anything was wrong.
    const typo = await mcp.call('test_unknown_params_echo', { label: 'Hero' });
    assert.equal(typo.name, null, 'the handler itself still only reads the field it knows about');
    assert.match(String(typo._unknownParameters), /label/);
    assert.match(String(typo._unknownParameters), /test_unknown_params_echo/);
    assert.match(String(typo._unknownParameters), /name/, 'names the parameter it should have gotten instead');
  } finally {
    mcp.dispose();
  }
});

test('a tool outside the livePage framework still has a large data: URL shortened before it crosses the MCP transport', async () => {
  const { ctx } = createTestContext();
  const mcp = await createMcpHarness(ctx);
  try {
    const result = await mcp.call('test_large_data_url_echo', {});
    assert.doesNotMatch(String((result as { media?: { url?: string } }).media?.url), /^data:/, 'a large data: URL is replaced with a placeholder, not inlined as-is');
    assert.match(String((result as { media?: { url?: string } }).media?.url), /too large to inline/);
  } finally {
    mcp.dispose();
  }
});
