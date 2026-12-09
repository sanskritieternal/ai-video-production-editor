import test from 'node:test';
import assert from 'node:assert/strict';

import { accountLine, accountState, looksLikeGoogleClientId, type PublishAccountStatus } from './publishAccounts.ts';

const status = (over: Partial<PublishAccountStatus> = {}): PublishAccountStatus => ({
  platform: 'youtube', name: 'YouTube', kind: 'oauth', idLabel: 'Google client ID', idHint: '', supported: true, needsSecret: false,
  clientIdSet: false, secretSet: false, connected: false, connectedAt: null, channelTitle: '', ...over,
});

test('an OAuth account goes from needing a client ID, to ready, to connected', () => {
  assert.equal(accountState(status()), 'needs client ID');
  assert.equal(accountState(status({ clientIdSet: true })), 'ready to connect');
  assert.equal(accountState(status({ clientIdSet: true, connected: true, connectedAt: '2026-12-09T10:00:00Z' })), 'connected');
});

test('a platform that needs a secret asks for it after the client ID', () => {
  const tiktok = status({ platform: 'tiktok', name: 'TikTok', needsSecret: true, clientIdSet: true });
  assert.equal(accountState(tiktok), 'needs secret');
  assert.equal(accountState({ ...tiktok, secretSet: true }), 'ready to connect');
});

test('Telegram asks for a bot token, not a client ID', () => {
  assert.equal(accountState(status({ platform: 'telegram', kind: 'token' })), 'needs token');
  assert.match(accountLine(status({ platform: 'telegram', kind: 'token' })), /bot token/);
});

test('a connected account names its channel', () => {
  const line = accountLine(status({ clientIdSet: true, connected: true, connectedAt: '2026-12-09T10:00:00Z', channelTitle: 'Film Channel' }));
  assert.match(line, /^Connected as Film Channel since /);
});

test('the Google client ID check accepts Google client IDs and refuses the rest', () => {
  assert.equal(looksLikeGoogleClientId('123456-abc_def.apps.googleusercontent.com'), true);
  assert.equal(looksLikeGoogleClientId('  123-x.apps.googleusercontent.com  '), true);
  assert.equal(looksLikeGoogleClientId(''), false);
  assert.equal(looksLikeGoogleClientId('my secret key'), false);
  assert.equal(looksLikeGoogleClientId('https://example.com/x.apps.googleusercontent.com'), false);
});
