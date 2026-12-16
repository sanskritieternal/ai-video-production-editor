import test from 'node:test';
import assert from 'node:assert/strict';
import { activeRunSignalCount, providerFetch, registerRunSignal } from './providerAbort.ts';

test('cancelling a registered run aborts the requests it has open, and a finished run no longer does', async () => {
  const original = globalThis.fetch;
  const seen: Array<AbortSignal | undefined> = [];
  globalThis.fetch = ((_input: unknown, init?: RequestInit) => new Promise<Response>((resolve, reject) => {
    seen.push(init?.signal ?? undefined);
    init?.signal?.addEventListener('abort', () => reject(Object.assign(new Error('The operation was aborted'), { name: 'AbortError' })));
    if (!init?.signal) resolve(new Response('ok'));
  })) as typeof fetch;
  try {
    const run = new AbortController();
    const stop = registerRunSignal(run.signal);
    assert.equal(activeRunSignalCount(), 1);
    const pending = providerFetch('https://example.invalid/status');
    run.abort();
    await assert.rejects(pending, /aborted/);
    stop();
    assert.equal(activeRunSignalCount(), 0);
    const plain = await providerFetch('https://example.invalid/after');
    assert.equal(await plain.text(), 'ok');
    assert.equal(seen[1], undefined, 'with no run active the request carries no signal');

    // the caller's own signal and a run signal both count
    const own = new AbortController();
    const other = new AbortController();
    const stop2 = registerRunSignal(other.signal);
    const both = providerFetch('https://example.invalid/both', { signal: own.signal });
    own.abort();
    await assert.rejects(both, /aborted/);
    stop2();
  } finally { globalThis.fetch = original; }
});

test('isProviderCancel tells a cancel from a provider failure, so a fallback does not send the request again after Stop', async () => {
  const { isProviderCancel } = await import('./providerAbort.ts');
  assert.equal(isProviderCancel(new DOMException('The operation was aborted.', 'AbortError')), true);
  assert.equal(isProviderCancel(new Error('Cancelled.')), true);
  const stopped = new Error('Stopped.'); stopped.name = 'ShotStoppedError';
  assert.equal(isProviderCancel(stopped), true);
  assert.equal(isProviderCancel(new Error('Replicate API Error (500): boom')), false);
  assert.equal(isProviderCancel(new Error('Replicate Polling Error: Unauthorized')), false);
  assert.equal(isProviderCancel(null), false);
});
