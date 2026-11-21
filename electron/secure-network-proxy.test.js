const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { handleRemoteRequest, validateTarget, isAllowedHost, isPublicAddress, createPublicLookup } = require('./secure-network-proxy');

test('request bridge permits only known HTTPS hosts resolving to public addresses', async () => {
  const publicLookup = async () => [{ address: '8.8.8.8' }];
  assert.equal(isAllowedHost('api.replicate.com'), true);
  assert.equal(isAllowedHost('api.replicate.com.evil.test'), false);
  assert.equal(isPublicAddress('127.0.0.1'), false);
  assert.equal(isPublicAddress('192.168.1.2'), false);
  assert.equal(isPublicAddress('192.0.2.1'), false);
  assert.equal(isPublicAddress('198.18.0.1'), false);
  assert.equal(isPublicAddress('::ffff:10.0.0.1'), false);
  assert.equal(isPublicAddress('8.8.8.8'), true);
  assert.equal(isPublicAddress('2606:4700:4700::1111'), true);
  assert.equal((await validateTarget('https://api.replicate.com/v1/predictions', publicLookup)).hostname, 'api.replicate.com');
  await assert.rejects(validateTarget('http://api.replicate.com/', publicLookup));
  await assert.rejects(validateTarget('https://api.replicate.com.evil.test/', publicLookup));
  await assert.rejects(validateTarget('https://api.replicate.com/', async () => [{ address: '127.0.0.1' }]));
});

test('TLS connection lookup rejects a private address even after target validation', async () => {
  const connectionLookup = createPublicLookup(async () => [{ address: '127.0.0.1', family: 4 }]);
  await assert.rejects(new Promise((resolve, reject) => {
    connectionLookup('api.replicate.com', {}, (error, address) => error ? reject(error) : resolve(address));
  }), /public addresses/);
});

test('request bridge requires its token, preserves uploads and streams the response', async () => {
  const seen = [];
  const server = http.createServer((request, response) => {
    void handleRemoteRequest(request, response, 'secret', async (url, options) => {
      const chunks = [];
      if (options.body) for await (const chunk of options.body) chunks.push(chunk);
      seen.push({ url, method: options.method, body: Buffer.concat(chunks).toString(), authorization: options.headers.get('authorization') });
      return new Response('first\nsecond\n', { status: 201, headers: { 'Content-Type': 'application/x-ndjson' } });
    }, async (raw) => new URL(raw));
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const endpoint = `http://127.0.0.1:${server.address().port}/fetch`;
    const denied = await fetch(endpoint, { headers: { 'X-Studio-Target': 'https://api.replicate.com/v1/predictions' } });
    assert.equal(denied.status, 403);
    const result = await fetch(endpoint, {
      method: 'POST',
      headers: { 'X-Studio-Proxy-Token': 'secret', 'X-Studio-Target': 'https://api.replicate.com/v1/predictions', Authorization: 'Bearer test' },
      body: 'hello',
    });
    assert.equal(result.status, 201);
    assert.equal(result.headers.get('content-type'), 'application/x-ndjson');
    assert.equal(await result.text(), 'first\nsecond\n');
    assert.deepEqual(seen, [{ url: 'https://api.replicate.com/v1/predictions', method: 'POST', body: 'hello', authorization: 'Bearer test' }]);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('request bridge never forwards an upstream cache policy for the shared fetch URL', async () => {
  const server = http.createServer((request, response) => {
    void handleRemoteRequest(request, response, 'secret', async () => new Response('ok', {
      headers: { 'Cache-Control': 'public, max-age=3600', Expires: 'Wed, 01 Jan 2031 00:00:00 GMT' },
    }), async (raw) => new URL(raw));
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const result = await fetch(`http://127.0.0.1:${server.address().port}/fetch`, {
      headers: { 'X-Studio-Proxy-Token': 'secret', 'X-Studio-Target': 'https://api.replicate.com/' },
    });
    assert.equal(result.status, 200);
    assert.equal(result.headers.get('cache-control'), 'no-store');
    assert.equal(result.headers.get('expires'), null);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('request bridge preserves signed upload URL, length, and binary response bytes', async () => {
  const signedUrl = 'https://storage.googleapis.com/qa-object?X-Goog-Algorithm=GOOG4-RSA-SHA256&X-Goog-Signature=abc%2F123';
  const upload = Buffer.from([0, 1, 2, 127, 128, 255]);
  const download = Uint8Array.from([255, 128, 127, 2, 1, 0]);
  let seen;
  const server = http.createServer((request, response) => {
    void handleRemoteRequest(request, response, 'secret', async (url, options) => {
      const chunks = [];
      for await (const chunk of options.body) chunks.push(chunk);
      seen = {
        url,
        method: options.method,
        length: options.headers.get('content-length'),
        body: Buffer.concat(chunks),
      };
      return new Response(download, { status: 200, headers: { 'Content-Type': 'application/octet-stream' } });
    }, async (raw) => new URL(raw));
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const result = await fetch(`http://127.0.0.1:${server.address().port}/fetch`, {
      method: 'PUT', body: upload,
      headers: { 'X-Studio-Proxy-Token': 'secret', 'X-Studio-Target': signedUrl },
    });
    assert.equal(result.status, 200);
    assert.equal(result.headers.get('content-type'), 'application/octet-stream');
    assert.deepEqual(Buffer.from(await result.arrayBuffer()), Buffer.from(download));
    assert.equal(seen.url, signedUrl);
    assert.equal(seen.method, 'PUT');
    assert.equal(seen.length, String(upload.length));
    assert.deepEqual(seen.body, upload);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('request bridge rejects a redirect to an unapproved destination', async () => {
  const server = http.createServer((request, response) => {
    void handleRemoteRequest(request, response, 'secret', async () => new Response(null, {
      status: 302, headers: { Location: 'http://127.0.0.1/private' },
    }));
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const response = await fetch(`http://127.0.0.1:${server.address().port}/fetch`, {
      headers: { 'X-Studio-Proxy-Token': 'secret', 'X-Studio-Target': 'https://api.replicate.com/v1/predictions' },
    });
    assert.equal(response.status, 502);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('request bridge drops provider credentials on a cross-origin redirect', async () => {
  const seen = [];
  const server = http.createServer((request, response) => {
    void handleRemoteRequest(request, response, 'secret', async (url, options) => {
      seen.push({ url, authorization: options.headers.get('authorization') });
      return seen.length === 1
        ? new Response(null, { status: 302, headers: { Location: 'https://files.replicate.delivery/result.png' } })
        : new Response('image');
    }, async (raw) => new URL(raw));
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const result = await fetch(`http://127.0.0.1:${server.address().port}/fetch`, {
      headers: { 'X-Studio-Proxy-Token': 'secret', 'X-Studio-Target': 'https://api.replicate.com/v1/file', Authorization: 'Bearer test' },
    });
    assert.equal(await result.text(), 'image');
    assert.deepEqual(seen, [
      { url: 'https://api.replicate.com/v1/file', authorization: 'Bearer test' },
      { url: 'https://files.replicate.delivery/result.png', authorization: null },
    ]);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('request bridge rejects cross-origin redirects that repeat an upload body', async () => {
  let calls = 0;
  const server = http.createServer((request, response) => {
    void handleRemoteRequest(request, response, 'secret', async () => {
      calls += 1;
      return new Response(null, { status: 307, headers: { Location: 'https://files.replicate.delivery/upload' } });
    }, async (raw) => new URL(raw));
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const result = await fetch(`http://127.0.0.1:${server.address().port}/fetch`, {
      method: 'POST', body: 'signed body',
      headers: { 'X-Studio-Proxy-Token': 'secret', 'X-Studio-Target': 'https://api.replicate.com/v1/file' },
    });
    assert.equal(result.status, 502);
    assert.equal(calls, 1);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
