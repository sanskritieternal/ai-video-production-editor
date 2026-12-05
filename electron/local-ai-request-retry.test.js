const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const { request } = require('./local-ai');

const listen = (server) => new Promise((resolve) => {
  server.listen(0, '127.0.0.1', () => resolve(server.address().port));
});

// Windows can hold a just-closed port in TIME_WAIT for a bit, so rebinding the exact same
// port right away can itself fail with EADDRINUSE - retry the listen rather than treat
// that as the server never coming up.
const listenOnPort = (server, port, deadline) => new Promise((resolve, reject) => {
  const tryListen = () => {
    server.once('error', (error) => {
      if (error.code === 'EADDRINUSE' && Date.now() < deadline) {
        setTimeout(tryListen, 20);
      } else {
        reject(error);
      }
    });
    server.listen(port, '127.0.0.1', () => resolve());
  };
  tryListen();
});

test('retries once after a connection refused and succeeds once the server comes up', async () => {
  // Reserve a free port, then free it again so the first attempt gets a real ECONNREFUSED
  // rather than hitting nothing.
  const probe = http.createServer();
  const port = await listen(probe);
  await new Promise((resolve) => probe.close(resolve));

  let hits = 0;
  const server = http.createServer((_req, res) => { hits += 1; res.writeHead(200, { 'Content-Type': 'text/plain' }); res.end('ok'); });
  // Start the real server partway through the 300ms retry delay, so the first attempt still
  // gets ECONNREFUSED and only the retry succeeds.
  const serverUp = new Promise((resolve, reject) => {
    setTimeout(() => listenOnPort(server, port, Date.now() + 4000).then(resolve, reject), 150);
  });

  try {
    const result = await request({ url: `http://127.0.0.1:${port}/`, method: 'GET', timeoutMs: 5000 });
    await serverUp;
    assert.equal(result.ok, true);
    assert.equal(result.status, 200);
    assert.equal(hits, 1);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('does not retry a real HTTP error response', async () => {
  let hits = 0;
  const server = http.createServer((_req, res) => { hits += 1; res.writeHead(500, { 'Content-Type': 'text/plain' }); res.end('boom'); });
  const port = await listen(server);
  try {
    const result = await request({ url: `http://127.0.0.1:${port}/`, method: 'GET', timeoutMs: 5000 });
    assert.equal(result.ok, false);
    assert.equal(result.status, 500);
    assert.equal(hits, 1, 'a real server response must not trigger a retry');
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('gives up after one retry when nothing is listening', async () => {
  const probe = http.createServer();
  const port = await listen(probe);
  await new Promise((resolve) => probe.close(resolve));

  const startedAt = Date.now();
  const result = await request({ url: `http://127.0.0.1:${port}/`, method: 'GET', timeoutMs: 5000 });
  const elapsedMs = Date.now() - startedAt;
  assert.equal(result.ok, false);
  assert.equal(result.status, 0);
  assert.match(result.error, /ECONNREFUSED|connect/i);
  assert.ok(elapsedMs < 2000, `expected the single retry to resolve quickly, took ${elapsedMs}ms`);
});

test('an already encoded body (a form with a file) arrives byte for byte with its content type', async () => {
  const sent = Buffer.from([0, 255, 13, 10, 45, 45, 200]);
  let got;
  const server = http.createServer((req, res) => {
    const chunks = [];
    req.on('data', (chunk) => chunks.push(chunk));
    req.on('end', () => { got = { type: req.headers['content-type'], length: req.headers['content-length'], body: Buffer.concat(chunks) }; res.writeHead(200); res.end('ok'); });
  });
  const port = await listen(server);
  try {
    const result = await request({ url: `http://127.0.0.1:${port}/x`, method: 'POST', headers: { 'Content-Type': 'multipart/form-data; boundary=b' }, bodyBase64: sent.toString('base64') });
    assert.equal(result.ok, true);
    assert.equal(got.type, 'multipart/form-data; boundary=b');
    assert.equal(got.length, String(sent.length));
    assert.deepEqual(got.body, sent);
  } finally {
    server.close();
  }
});
