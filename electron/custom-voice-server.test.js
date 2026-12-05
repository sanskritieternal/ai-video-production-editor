const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const net = require('node:net');
const { sendRequest, _test } = require('./custom-voice-server');

const WAV = Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WAVE'), Buffer.from([1, 2, 3, 4])]);

/** A throwaway server on a free local port; `handler` sees each request with its body already read. */
const withServer = async (handler, run) => {
  const seen = [];
  const server = http.createServer((req, res) => {
    const chunks = [];
    req.on('data', (chunk) => chunks.push(chunk));
    req.on('end', () => {
      const entry = { method: req.method, url: req.url, headers: req.headers, body: Buffer.concat(chunks).toString('utf8') };
      seen.push(entry);
      handler(entry, res);
    });
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  try { return await run(base, seen); }
  finally { await new Promise((resolve) => { server.closeAllConnections?.(); server.close(resolve); }); }
};

test('a POST reaches the server with its body and headers, and the audio comes back as bytes', async () => {
  await withServer((_req, res) => { res.writeHead(200, { 'Content-Type': 'audio/wav' }); res.end(WAV); }, async (base, seen) => {
    const result = await sendRequest({ url: `${base}/v1/audio/speech`, method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer k1', 'x-extra': 'yes' }, body: '{"input":"नमस्ते"}', timeoutMs: 5000 });
    assert.equal(result.ok, true);
    assert.equal(result.status, 200);
    assert.equal(result.contentType, 'audio/wav');
    assert.deepEqual([...result.bytes], [...WAV]);
    assert.equal(seen[0].method, 'POST');
    assert.equal(seen[0].url, '/v1/audio/speech');
    assert.equal(seen[0].body, '{"input":"नमस्ते"}');
    assert.equal(seen[0].headers.authorization, 'Bearer k1');
    assert.equal(seen[0].headers['x-extra'], 'yes');
    assert.equal(seen[0].headers['content-length'], String(Buffer.byteLength('{"input":"नमस्ते"}')));
    assert.equal(seen[0].headers['user-agent'], 'ai-video-production-editor');
    // A web page would send an Origin; this request has none, which is what servers with a CORS list expect from a program.
    assert.equal(seen[0].headers.origin, undefined);
  });
});

test('a GET has no body, and headers a page must not set are dropped', async () => {
  await withServer((_req, res) => { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end('{"voices":[]}'); }, async (base, seen) => {
    const result = await sendRequest({ url: `${base}/v1/audio/voices`, method: 'GET', headers: { Accept: 'application/json', Host: 'evil.example', Origin: 'http://evil.example', 'Content-Length': '999', Cookie: 'a=b' } });
    assert.equal(result.ok, true);
    assert.equal(Buffer.from(result.bytes).toString(), '{"voices":[]}');
    assert.notEqual(seen[0].headers.host, 'evil.example');
    assert.equal(seen[0].headers.origin, undefined);
    assert.equal(seen[0].headers['content-length'], undefined);
    assert.equal(seen[0].headers.cookie, 'a=b');
    assert.equal(seen[0].body, '');
  });
});

test('an error answer keeps its status and the start of its message, not the bytes of a clip', async () => {
  await withServer((_req, res) => { res.writeHead(401, { 'Content-Type': 'application/json' }); res.end('{"error":{"message":"Bad key"}}'); }, async (base) => {
    const result = await sendRequest({ url: `${base}/v1/audio/speech`, method: 'POST', body: '{}' });
    assert.equal(result.ok, false);
    assert.equal(result.status, 401);
    assert.equal(result.code, 'HTTP_401');
    assert.equal(result.text, '{"error":{"message":"Bad key"}}');
    assert.equal(result.bytes, undefined);
  });
  await withServer((_req, res) => { res.writeHead(500); res.end('x'.repeat(50000)); }, async (base) => {
    const result = await sendRequest({ url: `${base}/`, method: 'GET' });
    assert.equal(result.status, 500);
    // A 50 KB error page is kept only for its first 4000 bytes.
    assert.equal(result.text.length, 4000);
  });
});

test('a redirect is reported and never followed, so the key stays with the address it was meant for', async () => {
  await withServer((_req, res) => { res.writeHead(200); res.end('target reached'); }, async (targetBase, targetSeen) => {
    await withServer((_req, res) => { res.writeHead(302, { Location: `${targetBase}/stolen` }); res.end(); }, async (base) => {
      const result = await sendRequest({ url: `${base}/v1/audio/speech`, method: 'POST', headers: { Authorization: 'Bearer secret' }, body: '{}' });
      assert.equal(result.ok, false);
      assert.equal(result.code, 'REDIRECT');
      assert.equal(result.status, 302);
      assert.equal(result.location, `${targetBase}/stolen`);
      assert.equal(targetSeen.length, 0);
    });
  });
});

test('an answer larger than the limit is cut off', async () => {
  await withServer((_req, res) => { res.writeHead(200, { 'Content-Type': 'audio/wav' }); res.end(Buffer.alloc(3 * 1024 * 1024, 1)); }, async (base) => {
    const result = await sendRequest({ url: `${base}/`, method: 'GET', maxBytes: 1024 * 1024 });
    assert.equal(result.ok, false);
    assert.equal(result.code, 'TOO_LARGE');
  });
});

test('a server that never answers hits the deadline; a closed port is refused', async () => {
  await withServer(() => { /* never answers */ }, async (base) => {
    const started = Date.now();
    const result = await sendRequest({ url: `${base}/`, method: 'GET', timeoutMs: 300 });
    assert.equal(result.ok, false);
    assert.equal(result.code, 'TIMEOUT');
    assert.ok(Date.now() - started < 3000);
  });
  const port = await new Promise((resolve) => { const probe = net.createServer(); probe.listen(0, '127.0.0.1', () => { const { port: free } = probe.address(); probe.close(() => resolve(free)); }); });
  const refused = await sendRequest({ url: `http://127.0.0.1:${port}/`, method: 'GET', timeoutMs: 3000 });
  assert.equal(refused.ok, false);
  assert.equal(refused.code, 'ECONNREFUSED');
});

test('a server that drops the connection is reported, not hung', async () => {
  await withServer((_req, res) => { res.socket.destroy(); }, async (base) => {
    const result = await sendRequest({ url: `${base}/`, method: 'POST', body: '{}', timeoutMs: 3000 });
    assert.equal(result.ok, false);
    assert.match(result.code, /ECONNRESET|FAILED|UND_ERR|EPIPE|ERR_/);
  });
});

test('requests that are not safe to send are refused before any connection', async () => {
  const bad = async (spec, pattern) => {
    const result = await sendRequest(spec);
    assert.equal(result.ok, false, JSON.stringify(spec));
    assert.equal(result.code, 'BAD_REQUEST');
    assert.match(result.error, pattern);
  };
  await bad(undefined, /no request/);
  await bad({ url: '' }, /not valid/);
  await bad({ url: 'file:///etc/passwd' }, /http:\/\/ or https:\/\//);
  await bad({ url: 'ftp://127.0.0.1/' }, /http:\/\/ or https:\/\//);
  await bad({ url: 'http://user:pw@127.0.0.1:3900/' }, /API key field/);
  await bad({ url: 'http://127.0.0.1:3900/', method: 'DELETE' }, /GET and POST/);
  await bad({ url: 'http://127.0.0.1:3900/', body: { a: 1 } }, /must be text/);
  await bad({ url: 'http://127.0.0.1:3900/', body: 'x'.repeat(2 * 1024 * 1024 + 1) }, /larger than 2 MB/);
  await bad({ url: 'http://127.0.0.1:3900/', headers: { 'bad name': 'x' } }, /not a valid header name/);
  await bad({ url: 'http://127.0.0.1:3900/', headers: { 'X-A': 'line\r\nInjected: 1' } }, /not valid/);
  await bad({ url: 'http://127.0.0.1:3900/', headers: { 'X-A': 5 } }, /not valid/);
  assert.ok(_test.DENIED_HEADERS.has('host'));
});

test('a cloud metadata address is refused, an ordinary or local server is not', () => {
  const { _test } = require('./custom-voice-server');
  for (const url of ['http://169.254.169.254/latest', 'http://metadata.google.internal/x', 'http://[fe80::1]/', 'http://[::ffff:169.254.169.254]/']) assert.equal(_test.checkRequest({ url }).ok, false, url);
  for (const url of ['http://127.0.0.1:8000/tts', 'http://192.168.1.20/tts', 'https://voice.example.com/tts']) assert.equal(_test.checkRequest({ url }).ok, true, url);
});
