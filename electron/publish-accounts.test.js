const { test } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('crypto');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const { PROVIDERS, SUPPORTED, makePkce, authUrlFor, parseCallback, createStore, statusOf, exchangeCode, runSignIn, saveBotToken, CALLBACK_PATH } = require('./publish-accounts');

const scratch = () => fs.mkdtempSync(path.join(os.tmpdir(), 'publish-accounts-test-'));
// A stand-in for the operating system's keychain: reversible, and the stored text is not the secret.
const fakeSafe = {
  encrypt: (text) => Buffer.from(`enc:${text}`, 'utf8'),
  decrypt: (buffer) => buffer.toString('utf8').replace(/^enc:/, ''),
};

test('every platform with a public API is listed, and the export-only ones are not', () => {
  assert.deepEqual(SUPPORTED.slice().sort(), ['dailymotion', 'facebook', 'instagram', 'linkedin', 'pinterest', 'telegram', 'threads', 'tiktok', 'vimeo', 'x', 'youtube'].sort());
  for (const id of ['snapchat', 'whatsapp', 'wechat', 'bilibili', 'rumble']) assert.equal(SUPPORTED.includes(id), false, id);
});

test('the PKCE challenge is the base64url SHA-256 of the verifier', () => {
  const { verifier, challenge } = makePkce();
  const expected = crypto.createHash('sha256').update(verifier).digest('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  assert.equal(challenge, expected);
  assert.match(verifier, /^[A-Za-z0-9_-]{43}$/);
});

test('the sign-in address uses each platform\'s own app-ID parameter, and PKCE only where the platform takes it', () => {
  const tiktok = new URL(authUrlFor('tiktok', { clientId: 'KEY', redirectUri: 'http://127.0.0.1:1/callback', challenge: 'CH', state: 'ST' }));
  assert.equal(tiktok.searchParams.get('client_key'), 'KEY');
  assert.equal(tiktok.searchParams.get('client_id'), null);
  assert.equal(tiktok.searchParams.get('code_challenge_method'), 'S256');
  const meta = new URL(authUrlFor('facebook', { clientId: 'APP', redirectUri: 'http://127.0.0.1:1/callback', challenge: 'CH', state: 'ST' }));
  assert.equal(meta.searchParams.get('client_id'), 'APP');
  assert.equal(meta.searchParams.get('code_challenge'), null);
  const google = new URL(authUrlFor('youtube', { clientId: 'G', redirectUri: 'http://127.0.0.1:1/callback', challenge: 'CH', state: 'ST' }));
  assert.equal(google.searchParams.get('access_type'), 'offline');
  assert.match(google.searchParams.get('scope'), /youtube\.upload/);
});

test('a callback with the right state gives the code; a wrong state, an error or the wrong path does not', () => {
  assert.equal(parseCallback(`${CALLBACK_PATH}?code=XYZ&state=S1`, 'S1'), 'XYZ');
  assert.throws(() => parseCallback(`${CALLBACK_PATH}?code=XYZ&state=other`, 'S1'), /did not match/);
  assert.throws(() => parseCallback(`${CALLBACK_PATH}?error=access_denied&state=S1`, 'S1'), /access_denied/);
  assert.throws(() => parseCallback(`${CALLBACK_PATH}?state=S1`, 'S1'), /no code/);
  assert.throws(() => parseCallback('/other?code=1&state=S1', 'S1'), /Not the sign-in page/);
});

test('the store keeps the token and the client secret encrypted and never reports either', async () => {
  const root = scratch();
  const store = createStore({ root, ...fakeSafe });
  await store.setCredentials('tiktok', { clientId: '  key-1 ', clientSecret: 'SECRET-XYZ' });
  await store.saveAccount('tiktok', { token: 'TOKEN-ABC', channelTitle: 'Film' });
  const raw = fs.readFileSync(path.join(root, 'accounts.json'), 'utf8');
  assert.equal(raw.includes('SECRET-XYZ'), false, 'the secret must not be written in plain text');
  assert.equal(raw.includes('TOKEN-ABC'), false, 'the token must not be written in plain text');
  assert.equal(await store.token('tiktok'), 'TOKEN-ABC');
  assert.equal((await store.credentials('tiktok')).clientSecret, 'SECRET-XYZ');
  const status = statusOf(await store.read(), 'tiktok');
  assert.deepEqual(Object.keys(status).sort(), ['channelTitle', 'clientIdSet', 'connected', 'connectedAt', 'idHint', 'idLabel', 'kind', 'name', 'needsSecret', 'platform', 'secretSet', 'supported']);
  assert.equal(status.connected, true);
  assert.equal(status.secretSet, true);
  assert.equal(JSON.stringify(status).includes('TOKEN-ABC'), false);
  assert.equal(JSON.stringify(status).includes('SECRET-XYZ'), false);
});

test('without a keychain nothing secret is saved', async () => {
  const root = scratch();
  const store = createStore({ root, encrypt: null, decrypt: null });
  await assert.rejects(store.saveAccount('youtube', { token: 'x' }), /cannot keep a sign-in safely/);
  await assert.rejects(store.setCredentials('tiktok', { clientId: 'k', clientSecret: 's' }), /cannot keep a sign-in safely/);
  assert.equal(fs.existsSync(path.join(root, 'accounts.json')), false);
});

test('disconnect removes the account and keeps the client ID', async () => {
  const store = createStore({ root: scratch(), ...fakeSafe });
  await store.setCredentials('x', { clientId: 'id-2' });
  await store.saveAccount('x', { token: 't' });
  await store.removeAccount('x');
  assert.equal(statusOf(await store.read(), 'x').connected, false);
  assert.equal((await store.credentials('x')).clientId, 'id-2');
});

test('a platform\'s refusal keeps nothing', async () => {
  const fetchImpl = async () => ({ ok: false, json: async () => ({ error: 'invalid_grant' }) });
  await assert.rejects(exchangeCode({ fetchImpl, platform: 'youtube', clientId: 'c', code: 'x', verifier: 'v', redirectUri: 'r' }), /invalid_grant/);
});

test('a good Google exchange returns the refresh token and the channel title; a failed channel lookup is not an error', async () => {
  const calls = [];
  const fetchImpl = async (url) => {
    calls.push(url);
    if (String(url).includes('oauth2')) return { ok: true, json: async () => ({ refresh_token: 'RT', access_token: 'AT' }) };
    throw new Error('network down');
  };
  const result = await exchangeCode({ fetchImpl, platform: 'youtube', clientId: 'c', code: 'x', verifier: 'v', redirectUri: 'r' });
  assert.deepEqual(result, { token: 'RT', channelTitle: '' });
  assert.equal(calls.length, 2);
});

test('Meta returns only an access token, and the exchange sends the secret in the query', async () => {
  let requested = '';
  const fetchImpl = async (url) => { requested = String(url); return { ok: true, json: async () => ({ access_token: 'META-AT' }) }; };
  const result = await exchangeCode({ fetchImpl, platform: 'facebook', clientId: 'APP', clientSecret: 'S', code: 'C', verifier: 'v', redirectUri: 'r' });
  assert.equal(result.token, 'META-AT');
  const url = new URL(requested);
  assert.equal(url.searchParams.get('client_secret'), 'S');
  assert.equal(url.searchParams.get('code_verifier'), null);
});

test('a full sign-in saves the account, using a fake browser and a fake Google', async () => {
  const store = createStore({ root: scratch(), ...fakeSafe });
  await store.setCredentials('youtube', { clientId: 'client-x' });
  const fetchImpl = async (url) => {
    if (String(url).includes('oauth2')) return { ok: true, json: async () => ({ refresh_token: 'RT-9', access_token: 'AT' }) };
    return { ok: true, json: async () => ({ items: [{ snippet: { title: 'Film Channel' } }] }) };
  };
  const openExternal = async (url) => {
    const parsed = new URL(url);
    const redirect = new URL(parsed.searchParams.get('redirect_uri'));
    const state = parsed.searchParams.get('state');
    setImmediate(() => { http.get(`${redirect.origin}${redirect.pathname}?code=AUTH&state=${state}`, () => {}); });
  };
  const status = await runSignIn({ store, platform: 'youtube', openExternal, fetchImpl, http, timeoutMs: 5000 });
  assert.equal(status.connected, true);
  assert.equal(status.channelTitle, 'Film Channel');
  assert.equal(await store.token('youtube'), 'RT-9');
});

test('a sign-in that needs a secret is refused before any browser opens when the secret is missing', async () => {
  const store = createStore({ root: scratch(), ...fakeSafe });
  await store.setCredentials('tiktok', { clientId: 'key' });
  let opened = false;
  await assert.rejects(
    runSignIn({ store, platform: 'tiktok', openExternal: async () => { opened = true; }, fetchImpl: async () => ({}), http }),
    /client secret first/,
  );
  assert.equal(opened, false);
});

test('a sign-in with no client ID is refused before any browser opens', async () => {
  const store = createStore({ root: scratch(), ...fakeSafe });
  let opened = false;
  await assert.rejects(
    runSignIn({ store, platform: 'youtube', openExternal: async () => { opened = true; }, fetchImpl: async () => ({}), http }),
    /Paste the google client id first/i,
  );
  assert.equal(opened, false);
});

test('Telegram signs in with a bot token, checked by getMe, and the bot name is the account', async () => {
  const store = createStore({ root: scratch(), ...fakeSafe });
  const fetchImpl = async (url) => {
    assert.match(String(url), /getMe$/);
    return { ok: true, json: async () => ({ ok: true, result: { username: 'film_bot' } }) };
  };
  const status = await saveBotToken({ store, platform: 'telegram', token: '123:ABC', fetchImpl });
  assert.equal(status.connected, true);
  assert.equal(status.channelTitle, '@film_bot');
  assert.equal(await store.token('telegram'), '123:ABC');
});

test('a bot token Telegram refuses is not kept', async () => {
  const store = createStore({ root: scratch(), ...fakeSafe });
  const fetchImpl = async () => ({ ok: false, json: async () => ({ ok: false }) });
  await assert.rejects(saveBotToken({ store, platform: 'telegram', token: 'bad', fetchImpl }), /did not accept/);
  assert.equal(await store.token('telegram'), null);
});

test('export-only and unknown platforms are not available', async () => {
  const store = createStore({ root: scratch(), ...fakeSafe });
  await assert.rejects(runSignIn({ store, platform: 'snapchat', openExternal: async () => {}, fetchImpl: async () => ({}), http }), /not available yet/);
  assert.equal(PROVIDERS.telegram.kind, 'token');
});
