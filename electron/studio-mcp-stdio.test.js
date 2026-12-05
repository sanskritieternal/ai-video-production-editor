const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');

// The bridge runs as its own process against a stand-in editor that holds the first request until the test lets it go.
test('a request cancelled while it waits in the bridge is never sent to the editor', async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'studio-stdio-test-'));
  const received = [];
  let release;
  const held = new Promise((resolve) => { release = resolve; });
  const editor = http.createServer((req, res) => {
    let data = '';
    req.on('data', (chunk) => { data += chunk; });
    req.on('end', async () => {
      const message = JSON.parse(data);
      received.push(message.id ?? message.method);
      if (message.id === 1) await held;
      if (message.id === undefined) { res.writeHead(202); res.end(); return; }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ jsonrpc: '2.0', id: message.id, result: {} }));
    });
  });
  await new Promise((resolve) => editor.listen(0, '127.0.0.1', resolve));
  const discovery = path.join(tmp, 'studio-connect.json');
  fs.writeFileSync(discovery, JSON.stringify({ mcpUrl: `http://127.0.0.1:${editor.address().port}/mcp`, token: 'test-only' }));
  const bridge = spawn(process.execPath, [path.join(__dirname, 'studio-mcp-stdio.js')], { env: { ...process.env, STUDIO_CONNECT_FILE: discovery } });
  let output = '';
  bridge.stdout.on('data', (chunk) => { output += chunk; });
  const closed = new Promise((resolve) => bridge.on('close', resolve));
  const send = (message) => bridge.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', ...message })}\n`);
  try {
    send({ id: 1, method: 'tools/call', params: { name: 'a' } });
    send({ id: 2, method: 'tools/call', params: { name: 'b' } });
    send({ method: 'notifications/cancelled', params: { requestId: 2 } });
    send({ id: 3, method: 'tools/call', params: { name: 'c' } });
    for (let i = 0; i < 500 && received.length < 1; i += 1) await new Promise((resolve) => setTimeout(resolve, 10));
    release();
    bridge.stdin.end();
    await closed;
    assert.deepEqual(received, [1, 'notifications/cancelled', 3]);
    assert.deepEqual(output.trim().split('\n').map((line) => JSON.parse(line).id), [1, 3]);
  } finally {
    release();
    bridge.kill();
    editor.close();
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
