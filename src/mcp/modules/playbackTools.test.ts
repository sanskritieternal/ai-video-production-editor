import test from 'node:test';
import assert from 'node:assert/strict';

import './playbackTools.ts';
import { PLAYBACK_LIVE } from './playbackTools.ts';
import { createMcpHarness, createTestContext } from '../mcpHarness.ts';
import { registerLiveCommands } from '../liveCommands.ts';

const NAMES = [
    'playback_status', 'playback_set_render_cache', 'playback_render_range', 'playback_render_all',
    'playback_render_cancel', 'playback_clear_cache', 'playback_set_cache_limit', 'playback_set_proxies',
];

test('the eight playback tools are published with schemas', async () => {
    const { ctx } = createTestContext();
    const mcp = await createMcpHarness(ctx);
    try {
        const names = mcp.list().map((tool) => tool.name).filter((name) => name.startsWith('playback_'));
        assert.deepEqual([...names].sort(), [...NAMES].sort());
        assert.match(mcp.list().find((tool) => tool.name === 'playback_set_proxies')!.description, /changes the project/);
    } finally {
        mcp.dispose();
    }
});

test('each tool sends the right live command with checked arguments', async () => {
    const { ctx } = createTestContext();
    const calls: Array<[string, Record<string, unknown>]> = [];
    const dispose = registerLiveCommands(Object.fromEntries(Object.values(PLAYBACK_LIVE).map((name) => [name, (args: Record<string, unknown>) => { calls.push([name, args]); return { handled: name }; }])));
    const mcp = await createMcpHarness(ctx);
    try {
        assert.equal((await mcp.call('playback_status')).handled, PLAYBACK_LIVE.status);

        await mcp.call('playback_set_render_cache', { enabled: false });
        assert.deepEqual(calls.at(-1), [PLAYBACK_LIVE.setCache, { enabled: false }]);
        assert.equal((await mcp.call('playback_set_render_cache', {})).ok, false);

        await mcp.call('playback_render_range', { in: 2, out: 5 });
        assert.deepEqual(calls.at(-1), [PLAYBACK_LIVE.render, { mode: 'range', in: 2, out: 5 }]);
        await mcp.call('playback_render_range', { heavyOnly: true });
        assert.deepEqual(calls.at(-1), [PLAYBACK_LIVE.render, { mode: 'heavy', in: undefined, out: undefined }]);
        assert.equal((await mcp.call('playback_render_range', { in: 5, out: 2 })).ok, false);
        assert.equal((await mcp.call('playback_render_range', { in: -1 })).ok, false);

        await mcp.call('playback_render_all', {});
        assert.deepEqual(calls.at(-1), [PLAYBACK_LIVE.render, { mode: 'all', in: null, out: null, ignoreMarks: true }]);
        await mcp.call('playback_render_all', { heavyOnly: true });
        assert.equal(calls.at(-1)![1].mode, 'heavy');
        assert.equal(calls.at(-1)![1].ignoreMarks, true);

        await mcp.call('playback_render_cancel');
        assert.equal(calls.at(-1)![0], PLAYBACK_LIVE.cancel);
        await mcp.call('playback_clear_cache');
        assert.equal(calls.at(-1)![0], PLAYBACK_LIVE.clear);

        await mcp.call('playback_set_cache_limit', { gigabytes: 20 });
        assert.deepEqual(calls.at(-1), [PLAYBACK_LIVE.setLimit, { gigabytes: 20 }]);
        assert.equal((await mcp.call('playback_set_cache_limit', { gigabytes: 0.01 })).ok, false);
        assert.equal((await mcp.call('playback_set_cache_limit', { gigabytes: 9999 })).ok, false);

        await mcp.call('playback_set_proxies', { use: false });
        assert.deepEqual(calls.at(-1), [PLAYBACK_LIVE.proxies, { use: false, make: false }]);
        await mcp.call('playback_set_proxies', { make: true });
        assert.deepEqual(calls.at(-1), [PLAYBACK_LIVE.proxies, { use: undefined, make: true }]);
        await mcp.call('playback_set_proxies', { remake: true });
        assert.deepEqual(calls.at(-1), [PLAYBACK_LIVE.proxies, { use: undefined, make: false, remake: true }]);
        assert.equal((await mcp.call('playback_set_proxies', {})).ok, false);
    } finally {
        mcp.dispose();
        dispose();
    }
});
