const test = require('node:test');
const assert = require('node:assert/strict');
const { buildArgs } = require('./codex-text');
test('pipeline completion is ephemeral and isolated from tools and user config', () => {
  const args = buildArgs();
  for (const flag of ['--ignore-user-config', '--ephemeral', '--skip-git-repo-check', 'read-only', 'features.shell_tool=false', 'web_search="disabled"']) assert.ok(args.includes(flag), flag);
  assert.ok(!args.includes('--dangerously-bypass-approvals-and-sandbox'));
});
