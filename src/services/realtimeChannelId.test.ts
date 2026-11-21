import test from 'node:test';
import assert from 'node:assert/strict';
import { buildChannelName, normalizeProjectId } from './realtimeChannelId.ts';

test('normalizeProjectId falls back to a fixed name when the project has no title yet', () => {
  assert.equal(normalizeProjectId(''), 'untitled-project');
  assert.equal(normalizeProjectId('   '), 'untitled-project');
});

test('two unrelated teams whose project id is just "Untitled Project" must not land on the same channel', () => {
  // App.tsx prefixes the raw title with teamId before this is called, exactly to avoid this.
  const teamAChannel = buildChannelName('team-a:Untitled Project');
  const teamBChannel = buildChannelName('team-b:Untitled Project');
  assert.notEqual(teamAChannel, teamBChannel, 'different teams must resolve to different Realtime channels');
  assert.equal(buildChannelName('team-a:Untitled Project'), teamAChannel, 'the same team/title pair is still stable');
});

test('normalizeProjectId is safe to use as a Supabase channel name (lowercase, dashes, no spaces)', () => {
  assert.equal(normalizeProjectId('My Cool Project!! v2'), 'my-cool-project-v2');
  assert.equal(normalizeProjectId('team-a:Untitled Project'), 'team-a-untitled-project');
});
