const test = require('node:test');
const assert = require('node:assert/strict');
const { buildArgs, describeFailure } = require('./codex-text');
test('a failed request is explained in one sentence, not with the echoed prompt', () => {
  const echoedPrompt = 'user\n{"messages":[{"role":"user","content":"SECRET SCRIPT"}]}\n';
  const signedOut = describeFailure(`${echoedPrompt}2026-11-19T08:22:54Z ERROR codex_api::endpoint::responses_websocket: failed to connect to Responses WebSocket stage=Unknown\nERROR: Reconnecting... 5/5\nERROR: unexpected status 401 Unauthorized: Missing bearer or basic authentication in header`, 1);
  assert.match(signedOut, /^Sign in to Codex/);
  assert.ok(!signedOut.includes('SECRET SCRIPT'));
  const offline = describeFailure(`${echoedPrompt}2026-11-19T08:22:54Z ERROR codex_api::endpoint::responses_websocket: failed to connect to Responses WebSocket stage=Unknown\nERROR: Reconnecting... 5/5`, 1);
  assert.match(offline, /could not reach its service/);
  assert.ok(!offline.includes('SECRET SCRIPT'));
  assert.equal(describeFailure('ERROR: model not found', 1), 'Codex text request failed: model not found');
  assert.equal(describeFailure('', 3), 'Codex text request failed: exit 3');
});
test('pipeline completion is ephemeral and isolated from tools and user config', () => {
  const args = buildArgs();
  for (const flag of ['--ignore-user-config', '--ephemeral', '--skip-git-repo-check', 'read-only', 'features.shell_tool=false', 'web_search="disabled"']) assert.ok(args.includes(flag), flag);
  assert.ok(!args.includes('--dangerously-bypass-approvals-and-sandbox'));
});
