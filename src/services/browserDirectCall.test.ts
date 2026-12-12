import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { browserNeedsDesktopMessage, directProviderUrl } from './browserDirectCall.ts';
import { resolveImageFromWebUrl } from './moodboardResearchService.ts';

const withUserAgent = async (ua: string, run: () => unknown | Promise<unknown>) => {
  const saved = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  Object.defineProperty(globalThis, 'navigator', { value: { userAgent: ua }, configurable: true });
  try {
    return await run();
  } finally {
    if (saved) Object.defineProperty(globalThis, 'navigator', saved);
    else delete (globalThis as { navigator?: unknown }).navigator;
  }
};

const BROWSER = 'Mozilla/5.0 (Windows NT 10.0) Chrome/120 Safari/537.36';
const DESKTOP = 'Mozilla/5.0 (Windows NT 10.0) AppleWebKit/537.36 Chrome/120 Electron/30.0.0 Safari/537.36';

test('desktop app: the provider URL is used unchanged', async () => {
  await withUserAgent(DESKTOP, () => {
    assert.equal(directProviderUrl('https://queue.fal.run/x', 'fal'), 'https://queue.fal.run/x');
  });
});

test('plain browser: fails at once with a plain-English message and never builds a third-party URL', async () => {
  await withUserAgent(BROWSER, () => {
    assert.throws(() => directProviderUrl('https://queue.fal.run/x', 'fal'), (e: Error) => {
      assert.match(e.message, /needs the desktop app/);
      assert.match(e.message, /never sent through a third-party service/);
      assert.ok(!/corsproxy/i.test(e.message));
      return true;
    });
  });
  assert.match(browserNeedsDesktopMessage('Runway'), /^Runway needs the desktop app/);
});

test('plain browser: a service call makes no request at all', async () => {
  const original = globalThis.fetch;
  const calls: string[] = [];
  globalThis.fetch = (async (input: unknown) => {
    calls.push(String(input));
    return new Response('x');
  }) as typeof fetch;
  try {
    await withUserAgent(BROWSER, async () => {
      await assert.rejects(resolveImageFromWebUrl('https://example.com/page'), /needs the desktop app/);
    });
    assert.deepEqual(calls, [], 'no request, and nothing sent to corsproxy.io');
  } finally {
    globalThis.fetch = original;
  }
});

test('guard: the third-party proxy corsproxy never comes back in src', () => {
  const hits: string[] = [];
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const p = join(dir, name);
      if (statSync(p).isDirectory()) { walk(p); continue; }
      if (!/\.(ts|tsx|js|jsx|mjs)$/.test(name) || name === 'browserDirectCall.test.ts') continue;
      if (/corsproxy/i.test(readFileSync(p, 'utf8'))) hits.push(p);
    }
  };
  walk('src');
  assert.deepEqual(hits, [], 'API keys must never be sent through a third-party proxy (APP-720)');
});
