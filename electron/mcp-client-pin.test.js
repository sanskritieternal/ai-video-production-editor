// Audit F-017: the NotebookLM server package is pinned to one version.
const test = require('node:test');
const assert = require('node:assert/strict');
const McpClient = require('./mcp-client.js');

test('the NotebookLM server is started from an exact package version', () => {
  assert.match(McpClient.NOTEBOOKLM_MCP_PACKAGE, /^notebooklm-mcp-server==\d+\.\d+\.\d+$/);
  assert.deepEqual(McpClient.NOTEBOOKLM_MCP_COMMAND.slice(0, 3), ['tool', 'run', '--from']);
  assert.equal(McpClient.NOTEBOOKLM_MCP_COMMAND[3], McpClient.NOTEBOOKLM_MCP_PACKAGE);
});

test('the client starts uv with that command and no other package name', () => {
  const source = require('node:fs').readFileSync(require('node:path').join(__dirname, 'mcp-client.js'), 'utf8');
  assert.match(source, /spawn\('uv', NOTEBOOKLM_MCP_COMMAND/);
  assert.doesNotMatch(source, /'--from', 'notebooklm-mcp-server'/);
});
