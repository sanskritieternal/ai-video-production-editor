import test from 'node:test';
import assert from 'node:assert/strict';

import './bulkQueueTools.ts';
import { createMcpHarness, createTestContext } from '../mcpHarness.ts';
import { resetBulkQueueForTests } from '../../services/bulkQueue.ts';
import { exportScenes, makeScenes } from '../../services/scriptFlow.ts';

test('bulk_queue tools add, read, update, remove and guard the paid run', async () => {
  resetBulkQueueForTests();
  const { ctx } = createTestContext();
  const mcp = await createMcpHarness(ctx);

  const scenes = makeScenes([{ text: 'a' }, { text: 'b' }]);
  scenes[0].prompt = 'Misty forest at dawn';
  scenes[1].prompt = 'Lantern-lit temple at night';
  const added = await mcp.call('bulk_queue_add', { text: exportScenes(scenes, 'json'), aspectRatio: '9:16', seconds: 6 });
  assert.equal(added.added, 2);
  const more = await mcp.call('bulk_queue_add', { prompts: ['A red kite'], kind: 'image', route: 'nano-banana-2' });
  assert.equal((more.rows as Array<{ number: number; route: string }>)[0].number, 3);
  assert.equal((more.rows as Array<{ route: string }>)[0].route, 'nano-banana-2');

  const bad = await mcp.call('bulk_queue_add', { prompts: ['x'], kind: 'image', route: 'custom-video' });
  assert.equal(bad.ok, false);

  const got = await mcp.call('bulk_queue_get', { includeRoutes: true });
  const rows = got.rows as Array<{ number: number; aspectRatio: string; seconds?: number; status: string; kind: string }>;
  assert.deepEqual(rows.map((row) => [row.number, row.kind, row.aspectRatio, row.seconds]), [[1, 'video', '9:16', 6], [2, 'video', '9:16', 6], [3, 'image', '16:9', undefined]]);
  assert.equal((got.counts as { queued: number }).queued, 3);
  assert.ok((got.routes as Array<{ id: string }>).some((route) => route.id === 'custom-video'));

  const updated = await mcp.call('bulk_queue_update', { numbers: [2], route: 'wan-3.0-fal', seconds: 10 });
  assert.equal((updated.rows as Array<{ route: string; seconds: number }>)[0].route, 'fal:wan-3.0-fal');

  const settings = await mcp.call('bulk_queue_set', { concurrency: 12, placeOnTimeline: true });
  assert.equal((settings.settings as { concurrency: number }).concurrency, 6);

  // The paid run needs confirm (the image route needs no setup check, so filter to row 3).
  const imageRow = (await mcp.call('bulk_queue_get', { status: 'queued' })).rows as Array<{ id: string; kind: string }>;
  const refused = await mcp.call('bulk_queue_run', { ids: [imageRow.find((row) => row.kind === 'image')!.id] });
  assert.equal(refused.ok, false);
  assert.match(String(refused.message), /confirm: true/);

  const control = await mcp.call('bulk_queue_control', { action: 'pause' });
  assert.equal(control.run, 'idle');

  const removed = await mcp.call('bulk_queue_remove', { numbers: [1, 3] });
  assert.equal(removed.removed, 2);
  const cleared = await mcp.call('bulk_queue_remove', { status: 'all' });
  assert.equal((cleared.counts as { total: number }).total, 0);
  resetBulkQueueForTests();
});
