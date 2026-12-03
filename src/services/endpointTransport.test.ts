import assert from 'node:assert/strict';
import test from 'node:test';
import { endpointFetch } from './endpointTransport.ts';

test('an https address goes through fetch; an http address goes through the local bridge with its headers', async () => {
  const realFetch = globalThis.fetch;
  const bridgeCalls: Array<{ url: string; headers: Record<string, string> }> = [];
  const fetchCalls: string[] = [];
  globalThis.fetch = (async (url: string) => { fetchCalls.push(String(url)); return new Response('{"data":[]}', { status: 200 }); }) as unknown as typeof fetch;
  (globalThis as any).window = {
    electron: { localAi: { request: async (payload: any) => { bridgeCalls.push({ url: payload.url, headers: payload.headers }); return { ok: true, status: 200, body: '{"data":[{"id":"m"}]}', contentType: 'application/json' }; } } },
  };
  try {
    const remote = await endpointFetch('https://api.example.com/v1/models', { headers: { Authorization: 'Bearer k' } });
    assert.equal(remote.status, 200);
    assert.deepEqual(fetchCalls, ['https://api.example.com/v1/models']);
    assert.equal(bridgeCalls.length, 0);

    const local = await endpointFetch('http://127.0.0.1:8099/v1/models', { headers: { Authorization: 'Bearer k' } });
    assert.equal(local.status, 200);
    assert.deepEqual(await local.json(), { data: [{ id: 'm' }] });
    assert.equal(fetchCalls.length, 1, 'a local address is not fetched by the page');
    assert.deepEqual(bridgeCalls, [{ url: 'http://127.0.0.1:8099/v1/models', headers: { authorization: 'Bearer k' } }]);
  } finally {
    globalThis.fetch = realFetch;
    delete (globalThis as any).window;
  }
});
