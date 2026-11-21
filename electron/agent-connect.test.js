const { test } = require('node:test');
const assert = require('node:assert/strict');
const { claudeDesktopConfigPath, chooseBridgeSpec, clientEntry, testConnection } = require('./agent-connect-utils');

test('the bridge runs on system Node when there is one, so replacing the editor does not stop it', () => {
  const spec = chooseBridgeSpec({ nodeBinary: 'C:\\Program Files\\nodejs\\node.exe', execPath: 'F:\\app\\Editor.exe', bridgeFile: 'C:\\Users\\u\\.ai-video-production-editor\\studio-mcp-stdio.js' });
  assert.equal(spec.command, 'C:\\Program Files\\nodejs\\node.exe');
  assert.equal(spec.runner, 'node');
  assert.deepEqual(clientEntry(spec), { command: 'C:\\Program Files\\nodejs\\node.exe', args: ['C:\\Users\\u\\.ai-video-production-editor\\studio-mcp-stdio.js'] });
});

test('without Node the editor runs the bridge itself', () => {
  const spec = chooseBridgeSpec({ nodeBinary: null, execPath: '/Applications/Editor.app/Contents/MacOS/Editor', bridgeFile: '/Users/u/.ai-video-production-editor/studio-mcp-stdio.js' });
  assert.equal(spec.runner, 'editor');
  assert.deepEqual(clientEntry(spec), { command: '/Applications/Editor.app/Contents/MacOS/Editor', args: ['/Users/u/.ai-video-production-editor/studio-mcp-stdio.js'], env: { ELECTRON_RUN_AS_NODE: '1' } });
});

test('Claude Desktop config path follows the platform', () => {
  assert.equal(
    claudeDesktopConfigPath({ platform: 'darwin', home: '/Users/ana', env: {} }),
    '/Users/ana/Library/Application Support/Claude/claude_desktop_config.json',
  );
  assert.equal(
    claudeDesktopConfigPath({ platform: 'linux', home: '/home/ana', env: {} }),
    '/home/ana/.config/Claude/claude_desktop_config.json',
  );
  const env = { APPDATA: 'C:\\Users\\ana\\AppData\\Roaming', LOCALAPPDATA: 'C:\\Users\\ana\\AppData\\Local' };
  assert.equal(
    claudeDesktopConfigPath({ platform: 'win32', home: 'C:\\Users\\ana', env, list: () => { throw new Error('no folder'); } }),
    'C:\\Users\\ana\\AppData\\Roaming\\Claude\\claude_desktop_config.json',
  );
});

test('the Windows Store build of Claude Desktop keeps its config inside its package folder', () => {
  const env = { APPDATA: 'C:\\Users\\ana\\AppData\\Roaming', LOCALAPPDATA: 'C:\\Users\\ana\\AppData\\Local' };
  const packaged = 'C:\\Users\\ana\\AppData\\Local\\Packages\\Claude_abc123\\LocalCache\\Roaming\\Claude';
  assert.equal(
    claudeDesktopConfigPath({ platform: 'win32', home: 'C:\\Users\\ana', env, list: () => ['Microsoft.Edge_1', 'Claude_abc123'], exists: (dir) => dir === packaged }),
    `${packaged}\\claude_desktop_config.json`,
  );
  // A leftover package folder without the Claude data folder is ignored.
  assert.equal(
    claudeDesktopConfigPath({ platform: 'win32', home: 'C:\\Users\\ana', env, list: () => ['Claude_abc123'], exists: () => false }),
    'C:\\Users\\ana\\AppData\\Roaming\\Claude\\claude_desktop_config.json',
  );
});

const reply = (status, body) => ({ ok: status >= 200 && status < 300, status, json: async () => body });
const discovery = { apiUrl: 'http://127.0.0.1:47820/api', token: 'secret' };

test('the connection test names the step that failed', async () => {
  assert.equal((await testConnection({ readDiscovery: () => null })).stage, 'discovery');
  assert.equal((await testConnection({ readDiscovery: () => ({ apiUrl: discovery.apiUrl }) })).stage, 'discovery');

  const down = await testConnection({ readDiscovery: () => discovery, fetchImpl: async () => { throw new Error('ECONNREFUSED'); } });
  assert.deepEqual([down.ok, down.stage], [false, 'server']);

  const badToken = await testConnection({ readDiscovery: () => discovery, fetchImpl: async (url) => (url.endsWith('/health') ? reply(200, { ok: true }) : reply(401, {})) });
  assert.deepEqual([badToken.ok, badToken.stage], [false, 'token']);

  const noTools = await testConnection({ readDiscovery: () => discovery, fetchImpl: async (url) => (url.endsWith('/health') ? reply(200, { ok: true }) : reply(200, { tools: [] })) });
  assert.deepEqual([noTools.ok, noTools.stage], [false, 'tools']);
});

test('a working connection reports the tool count and sends the token only to the tool list', async () => {
  const seen = [];
  const result = await testConnection({
    readDiscovery: () => discovery,
    fetchImpl: async (url, options) => {
      seen.push([url, options.headers.Authorization]);
      return url.endsWith('/health') ? reply(200, { ok: true }) : reply(200, { tools: [{ name: 'a' }, { name: 'b' }] });
    },
  });
  assert.equal(result.ok, true);
  assert.equal(result.toolCount, 2);
  assert.match(result.message, /2 tools/);
  assert.equal(result.message.includes('secret'), false);
  assert.deepEqual(seen, [['http://127.0.0.1:47820/api/health', undefined], ['http://127.0.0.1:47820/api/tools', 'Bearer secret']]);
});
