'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { sessionKey, matchingSessionValues } = require('./agent-session-scope');

test('agent session keys isolate projects and threads', () => {
  assert.equal(sessionKey('codex', 'project-a::thread-1'), 'codex:project-a::thread-1');
  assert.notEqual(sessionKey('codex', 'project-a::thread-1'), sessionKey('codex', 'project-b::thread-1'));
  assert.notEqual(sessionKey('codex', 'project-a::thread-1'), sessionKey('codex', 'project-a::thread-2'));
});

test('context actions target one session while legacy actions target all sessions for an agent', () => {
  const a = { id: 'a' }; const b = { id: 'b' }; const claude = { id: 'claude' };
  const sessions = new Map([
    [sessionKey('codex', 'project-a::thread-1'), a],
    [sessionKey('codex', 'project-b::thread-1'), b],
    [sessionKey('claude-code', 'project-a::thread-1'), claude],
  ]);
  assert.deepEqual(matchingSessionValues(sessions, 'codex', 'project-a::thread-1'), [a]);
  assert.deepEqual(matchingSessionValues(sessions, 'codex'), [a, b]);
});
