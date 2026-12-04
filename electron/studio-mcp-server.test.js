const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const Module = require('module');

// The server needs electron's app, ipcMain and BrowserWindow. Stub them and keep its files in a temp folder.
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'studio-mcp-test-'));
process.env.STUDIO_CONNECT_FILE = path.join(tmp, 'discovery', 'studio-connect.json');
const handlers = new Map();
const electronStub = {
  app: { getPath: () => path.join(tmp, 'userData') },
  ipcMain: { handle: (channel, fn) => handlers.set(channel, fn), on: () => undefined },
  BrowserWindow: { getAllWindows: () => [] },
};
const originalLoad = Module._load;
Module._load = function patched(request, ...rest) {
  if (request === 'electron') return electronStub;
  return originalLoad.call(this, request, ...rest);
};
const server = require('./studio-mcp-server');
Module._load = originalLoad;

const call = ({ port, path: urlPath, method = 'GET', headers = {}, body }) => new Promise((resolve, reject) => {
  const req = http.request({ host: '127.0.0.1', port, path: urlPath, method, headers }, (res) => {
    let data = '';
    res.on('data', (chunk) => { data += chunk; });
    res.on('end', () => resolve({ status: res.statusCode, body: data ? JSON.parse(data) : null }));
  });
  req.on('error', reject);
  if (body) req.write(body);
  req.end();
});

let info;
test.before(async () => {
  // The renderer registers its tools; without them an API call would wait for them.
  handlers.get('studioTools:register')({ sender: { id: 1 } }, [{ name: 'demo_tool', description: 'd' }]);
  info = await server.start();
});
test.after(() => {
  server.stop();
  fs.rmSync(tmp, { recursive: true, force: true });
});

test('it listens on the loopback address only', () => {
  assert.match(info.mcpUrl, /^http:\/\/127\.0\.0\.1:\d+\/mcp$/);
  assert.match(info.apiUrl, /^http:\/\/127\.0\.0\.1:\d+\/api$/);
});

test('health needs no token and reveals only the tool count', async () => {
  const res = await call({ port: info.port, path: '/api/health' });
  assert.equal(res.status, 200);
  assert.deepEqual(Object.keys(res.body).sort(), ['app', 'ok', 'tools']);
});

test('every other route is refused without a token, and with a wrong or empty one', async () => {
  for (const urlPath of ['/api/tools', '/mcp']) {
    for (const headers of [{}, { authorization: 'Bearer wrong' }, { authorization: 'Bearer ' }, { 'x-studio-token': 'nope' }, { authorization: `Basic ${info.token}` }]) {
      const res = await call({ port: info.port, path: urlPath, headers });
      assert.equal(res.status, 401, `${urlPath} with ${JSON.stringify(headers)}`);
    }
  }
});

test('a token of a different length is refused without throwing', async () => {
  const res = await call({ port: info.port, path: '/api/tools', headers: { authorization: `Bearer ${info.token}extra` } });
  assert.equal(res.status, 401);
});

test('the right token works as a Bearer header and as x-studio-token', async () => {
  const bearer = await call({ port: info.port, path: '/api/tools', headers: { authorization: `Bearer ${info.token}` } });
  assert.equal(bearer.status, 200);
  assert.equal(bearer.body.tools[0].name, 'demo_tool');
  const header = await call({ port: info.port, path: '/api/tools', headers: { 'x-studio-token': info.token } });
  assert.equal(header.status, 200);
});

test('a browser page is refused even with the right token (DNS rebinding and drive-by pages)', async () => {
  const res = await call({ port: info.port, path: '/api/tools', headers: { authorization: `Bearer ${info.token}`, origin: 'https://evil.example' } });
  assert.equal(res.status, 403);
});

test('a request for another host name is refused even with the right token', async () => {
  const res = await call({ port: info.port, path: '/api/tools', headers: { authorization: `Bearer ${info.token}`, host: 'evil.example' } });
  assert.equal(res.status, 403);
});

test('an unknown tool is a 404 and an unknown route is a 404, not a crash', async () => {
  const auth = { authorization: `Bearer ${info.token}` };
  const tool = await call({ port: info.port, path: '/api/tools/not_a_tool', method: 'POST', headers: auth, body: '{}' });
  assert.equal(tool.status, 404);
  const route = await call({ port: info.port, path: '/api/other', headers: auth });
  assert.equal(route.status, 404);
});

test('a malformed MCP body is answered with an error, not a crash', async () => {
  const res = await call({ port: info.port, path: '/mcp', method: 'POST', headers: { authorization: `Bearer ${info.token}`, 'content-type': 'application/json' }, body: '{not json' });
  assert.ok(res.status >= 400 && res.status < 500, `got ${res.status}`);
});

test('the connection file is readable by its owner only', { skip: process.platform === 'win32' }, () => {
  const mode = fs.statSync(server.DISCOVERY_FILE).mode & 0o777;
  assert.equal(mode & 0o077, 0, `mode was ${mode.toString(8)}`);
  const content = JSON.parse(fs.readFileSync(server.DISCOVERY_FILE, 'utf8'));
  assert.equal(content.token, info.token);
});

test('regenerating the token locks out the old one at once', async () => {
  const old = info.token;
  const fresh = server.regenerateToken();
  assert.notEqual(fresh, old);
  assert.equal((await call({ port: info.port, path: '/api/tools', headers: { authorization: `Bearer ${old}` } })).status, 401);
  assert.equal((await call({ port: info.port, path: '/api/tools', headers: { authorization: `Bearer ${fresh}` } })).status, 200);
});
