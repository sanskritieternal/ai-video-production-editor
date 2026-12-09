// Publishing accounts (plan 51, O-40): the sign-in to each platform that has a public API, kept in the main process.
//
// Two kinds of sign-in:
//   'oauth' - a browser sign-in with a loopback redirect (PKCE where the platform supports it). The client ID (and, where the platform
//             needs one, the client secret) is typed in Settings. The token is kept encrypted with the operating system.
//   'token' - Telegram: a bot token, checked with the bot's own getMe call before it is kept.
// Platforms that have no public posting route (Snapchat, WhatsApp, WeChat, Bilibili, Rumble) are not in this file: they are export only.
//
// The screen only ever sees whether an account is connected, never a token or a secret.
//
// accounts.json: { "credentials": { "<platform>": { "clientId": "...", "clientSecret": "<encrypted base64>" } },
//                  "accounts":    { "<platform>": { "connectedAt": "ISO", "channelTitle": "...", "token": "<encrypted base64>" } } }

const crypto = require('crypto');
const fs = require('fs/promises');
const path = require('path');

const CALLBACK_PATH = '/callback';
const SIGN_IN_TIMEOUT_MS = 5 * 60 * 1000;

const META_GRAPH = 'https://graph.facebook.com/v21.0';

/**
 * What each platform needs. `clientIdParam` is the name the platform wants for the app's ID (TikTok calls it client_key).
 * `tokenMethod` 'GET' is for Meta, which takes the code in the query. Scopes and URLs are from memory and must be checked
 * against each platform's current docs before a real sign-in (see tracker O-63).
 */
const PROVIDERS = {
  youtube: {
    name: 'YouTube', kind: 'oauth', pkce: true, secret: false, clientIdParam: 'client_id',
    idLabel: 'Google client ID', idHint: '…apps.googleusercontent.com',
    authUrl: 'https://accounts.google.com/o/oauth2/v2/auth', tokenUrl: 'https://oauth2.googleapis.com/token',
    scope: 'https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/youtube.readonly',
    extraAuth: { access_type: 'offline', prompt: 'consent' },
    channelUrl: 'https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true',
  },
  tiktok: {
    name: 'TikTok', kind: 'oauth', pkce: true, secret: true, clientIdParam: 'client_key',
    idLabel: 'TikTok client key', idHint: 'from the TikTok developer portal',
    authUrl: 'https://www.tiktok.com/v2/auth/authorize/', tokenUrl: 'https://open.tiktokapis.com/v2/oauth/token/',
    scope: 'video.upload,video.publish',
  },
  instagram: {
    name: 'Instagram (Reels)', kind: 'oauth', pkce: false, secret: true, clientIdParam: 'client_id',
    idLabel: 'Meta app ID', idHint: 'from the Meta developer portal',
    authUrl: 'https://www.facebook.com/v21.0/dialog/oauth', tokenUrl: `${META_GRAPH}/oauth/access_token`, tokenMethod: 'GET',
    scope: 'instagram_business_basic,instagram_business_content_publish',
  },
  facebook: {
    name: 'Facebook Pages', kind: 'oauth', pkce: false, secret: true, clientIdParam: 'client_id',
    idLabel: 'Meta app ID', idHint: 'from the Meta developer portal',
    authUrl: 'https://www.facebook.com/v21.0/dialog/oauth', tokenUrl: `${META_GRAPH}/oauth/access_token`, tokenMethod: 'GET',
    scope: 'pages_manage_posts,pages_read_engagement,pages_show_list',
  },
  threads: {
    name: 'Threads', kind: 'oauth', pkce: false, secret: true, clientIdParam: 'client_id',
    idLabel: 'Threads app ID', idHint: 'from the Meta developer portal',
    authUrl: 'https://threads.net/oauth/authorize', tokenUrl: 'https://graph.threads.net/oauth/access_token',
    scope: 'threads_basic,threads_content_publish',
  },
  x: {
    name: 'X (Twitter)', kind: 'oauth', pkce: true, secret: false, clientIdParam: 'client_id',
    idLabel: 'X client ID', idHint: 'from the X developer portal',
    authUrl: 'https://x.com/i/oauth2/authorize', tokenUrl: 'https://api.x.com/2/oauth2/token',
    scope: 'tweet.write tweet.read users.read media.write offline.access',
  },
  pinterest: {
    name: 'Pinterest', kind: 'oauth', pkce: false, secret: true, clientIdParam: 'client_id',
    idLabel: 'Pinterest app ID', idHint: 'from the Pinterest developer portal',
    authUrl: 'https://www.pinterest.com/oauth/', tokenUrl: 'https://api.pinterest.com/v5/oauth/token',
    scope: 'boards:read,pins:read,pins:write',
  },
  linkedin: {
    name: 'LinkedIn', kind: 'oauth', pkce: false, secret: true, clientIdParam: 'client_id',
    idLabel: 'LinkedIn client ID', idHint: 'from the LinkedIn developer portal',
    authUrl: 'https://www.linkedin.com/oauth/v2/authorization', tokenUrl: 'https://www.linkedin.com/oauth/v2/accessToken',
    scope: 'w_member_social r_liteprofile',
  },
  vimeo: {
    name: 'Vimeo', kind: 'oauth', pkce: false, secret: true, clientIdParam: 'client_id',
    idLabel: 'Vimeo client identifier', idHint: 'from the Vimeo developer portal',
    authUrl: 'https://api.vimeo.com/oauth/authorize', tokenUrl: 'https://api.vimeo.com/oauth/access_token',
    scope: 'upload public',
  },
  dailymotion: {
    name: 'Dailymotion', kind: 'oauth', pkce: false, secret: true, clientIdParam: 'client_id',
    idLabel: 'Dailymotion API key', idHint: 'from the Dailymotion developer portal',
    authUrl: 'https://www.dailymotion.com/oauth/authorize', tokenUrl: 'https://api.dailymotion.com/oauth/token',
    scope: 'manage_videos',
  },
  telegram: {
    name: 'Telegram (channel)', kind: 'token', idLabel: 'Bot token', idHint: 'from @BotFather',
  },
};

const SUPPORTED = Object.keys(PROVIDERS);

const base64url = (buffer) => buffer.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

/** A PKCE verifier and its S256 challenge (RFC 7636). */
const makePkce = () => {
  const verifier = base64url(crypto.randomBytes(32));
  const challenge = base64url(crypto.createHash('sha256').update(verifier).digest());
  return { verifier, challenge };
};

/** The address the browser is sent to for the platform's sign-in. */
const authUrlFor = (platform, { clientId, redirectUri, challenge, state }) => {
  const provider = PROVIDERS[platform];
  const params = new URLSearchParams({
    [provider.clientIdParam]: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: provider.scope,
    state,
    ...(provider.pkce ? { code_challenge: challenge, code_challenge_method: 'S256' } : {}),
    ...(provider.extraAuth || {}),
  });
  return `${provider.authUrl}?${params.toString()}`;
};

/** Reads the callback request: returns the code when the state matches, or throws with the reason. */
const parseCallback = (requestUrl, expectedState) => {
  const url = new URL(requestUrl, 'http://127.0.0.1');
  if (url.pathname !== CALLBACK_PATH) throw new Error('Not the sign-in page.');
  const error = url.searchParams.get('error');
  if (error) throw new Error(`The platform did not allow the sign-in (${error}).`);
  if (url.searchParams.get('state') !== expectedState) throw new Error('The sign-in did not match this request. Try again.');
  const code = url.searchParams.get('code');
  if (!code) throw new Error('The sign-in returned no code. Try again.');
  return code;
};

/** The file store. `encrypt` and `decrypt` are the operating system's keychain calls; without them nothing secret is kept. */
const createStore = ({ root, encrypt, decrypt }) => {
  const file = path.join(root, 'accounts.json');
  const read = async () => {
    try {
      const data = JSON.parse(await fs.readFile(file, 'utf8'));
      return { credentials: data.credentials || {}, accounts: data.accounts || {} };
    } catch (error) {
      if (error && error.code === 'ENOENT') return { credentials: {}, accounts: {} };
      throw error;
    }
  };
  const write = async (data) => {
    await fs.mkdir(root, { recursive: true });
    const tmp = `${file}.tmp`;
    await fs.writeFile(tmp, JSON.stringify(data, null, 2), 'utf8');
    await fs.rename(tmp, file);
  };
  const seal = (text) => {
    if (!encrypt) throw new Error('This computer cannot keep a sign-in safely, so it cannot be saved.');
    return encrypt(text).toString('base64');
  };
  const open = (value) => (decrypt ? decrypt(Buffer.from(value, 'base64')) : null);
  return {
    read,
    async credentials(platform) {
      const entry = (await read()).credentials[platform] || {};
      return { clientId: entry.clientId || '', clientSecret: entry.clientSecret ? open(entry.clientSecret) : '' };
    },
    async setCredentials(platform, { clientId, clientSecret }) {
      const data = await read();
      const current = data.credentials[platform] || {};
      const next = { ...current };
      if (clientId !== undefined) next.clientId = String(clientId || '').trim();
      if (clientSecret !== undefined && String(clientSecret).trim()) next.clientSecret = seal(String(clientSecret).trim());
      data.credentials[platform] = next;
      await write(data);
    },
    async saveAccount(platform, { token, channelTitle }) {
      const data = await read();
      data.accounts[platform] = { connectedAt: new Date().toISOString(), channelTitle: channelTitle || '', token: seal(token) };
      await write(data);
    },
    async token(platform) {
      const account = (await read()).accounts[platform];
      if (!account || !account.token) return null;
      return open(account.token);
    },
    async removeAccount(platform) {
      const data = await read();
      delete data.accounts[platform];
      await write(data);
    },
  };
};

/** What the screen may see about one platform: never a token or a secret. */
const statusOf = (data, platform) => {
  const provider = PROVIDERS[platform];
  const credentials = (data.credentials || {})[platform] || {};
  const account = (data.accounts || {})[platform];
  const idSet = Boolean(credentials.clientId);
  return {
    platform,
    name: provider ? provider.name : platform,
    idLabel: provider ? provider.idLabel : '',
    idHint: provider ? provider.idHint || '' : '',
    kind: provider ? provider.kind : null,
    supported: Boolean(provider),
    needsSecret: Boolean(provider && provider.secret),
    clientIdSet: provider && provider.kind === 'token' ? Boolean(account) : idSet,
    secretSet: Boolean(credentials.clientSecret),
    connected: Boolean(account),
    connectedAt: account ? account.connectedAt : null,
    channelTitle: account ? account.channelTitle || '' : '',
  };
};

/** Turns a platform's answer into the token to keep: the refresh token where there is one, otherwise the access token. */
const tokenFrom = (data) => data.refresh_token || data.access_token || (data.data && data.data.access_token) || '';

/**
 * Exchanges the code for a token. `fetchImpl` is injected so the test does not touch the network. Google's channel title is read
 * when possible; a failed lookup is not an error.
 */
const exchangeCode = async ({ fetchImpl, platform, clientId, clientSecret, code, verifier, redirectUri }) => {
  const provider = PROVIDERS[platform];
  const params = new URLSearchParams({
    [provider.clientIdParam]: clientId,
    code,
    redirect_uri: redirectUri,
    grant_type: 'authorization_code',
    ...(provider.pkce ? { code_verifier: verifier } : {}),
    ...(provider.secret && clientSecret ? { client_secret: clientSecret } : {}),
  });
  const headers = { 'content-type': 'application/x-www-form-urlencoded' };
  const url = provider.tokenMethod === 'GET' ? `${provider.tokenUrl}?${params.toString()}` : provider.tokenUrl;
  const init = provider.tokenMethod === 'GET' ? { method: 'GET' } : { method: 'POST', headers, body: params.toString() };
  const response = await fetchImpl(url, init);
  const data = await response.json();
  const token = tokenFrom(data);
  if (!response.ok || !token) {
    const reason = data.error_description || data.error || (data.error && data.error.message) || 'no token came back';
    throw new Error(`${provider.name} did not give a sign-in to keep (${reason}). Check the client ID${provider.secret ? ' and secret' : ''} and that the sign-in was allowed.`);
  }
  let channelTitle = '';
  if (platform === 'youtube' && provider.channelUrl) {
    try {
      const channel = await fetchImpl(provider.channelUrl, { headers: { authorization: `Bearer ${data.access_token}` } });
      if (channel.ok) {
        const json = await channel.json();
        channelTitle = (json.items && json.items[0] && json.items[0].snippet && json.items[0].snippet.title) || '';
      }
    } catch {
      channelTitle = '';
    }
  }
  return { token, channelTitle };
};

/** Telegram: the bot token is checked with the bot's own getMe call. Returns the bot's username as the account name. */
const checkBotToken = async ({ fetchImpl, token }) => {
  const response = await fetchImpl(`https://api.telegram.org/bot${encodeURIComponent(token)}/getMe`);
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.ok) throw new Error('Telegram did not accept this bot token. Check it in @BotFather.');
  return (data.result && data.result.username) || '';
};

/**
 * One OAuth sign-in: a loopback server on a free port receives the redirect, the browser opens the platform's page, and the code is
 * exchanged. Resolves to the saved status; rejects with a plain reason.
 */
const runSignIn = async ({ store, platform, openExternal, fetchImpl, http, timeoutMs = SIGN_IN_TIMEOUT_MS }) => {
  const provider = PROVIDERS[platform];
  if (!provider) throw new Error('That platform is not available yet.');
  if (provider.kind !== 'oauth') throw new Error(`${provider.name} signs in with a token, not a browser sign-in.`);
  const { clientId, clientSecret } = await store.credentials(platform);
  if (!clientId) throw new Error(`Paste the ${provider.idLabel.toLowerCase()} first and save it.`);
  if (provider.secret && !clientSecret) throw new Error(`Paste the ${provider.name} client secret first and save it.`);
  const { verifier, challenge } = makePkce();
  const state = base64url(crypto.randomBytes(16));

  const server = http.createServer();
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
  const port = server.address().port;
  const redirectUri = `http://127.0.0.1:${port}${CALLBACK_PATH}`;

  try {
    const code = await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('The sign-in took too long. Try again.')), timeoutMs);
      server.on('request', (request, response) => {
        let outcome;
        try {
          outcome = { code: parseCallback(request.url, state) };
        } catch (error) {
          outcome = { error };
        }
        response.setHeader('content-type', 'text/html; charset=utf-8');
        response.end(outcome.error
          ? '<p>The sign-in did not finish. You can close this window and try again in the editor.</p>'
          : '<p>Signed in. You can close this window and return to the editor.</p>');
        clearTimeout(timer);
        if (outcome.error) reject(outcome.error); else resolve(outcome.code);
      });
      openExternal(authUrlFor(platform, { clientId, redirectUri, challenge, state })).catch((error) => { clearTimeout(timer); reject(error); });
    });
    const { token, channelTitle } = await exchangeCode({ fetchImpl, platform, clientId, clientSecret, code, verifier, redirectUri });
    await store.saveAccount(platform, { token, channelTitle });
  } finally {
    server.close();
  }
  return statusOf(await store.read(), platform);
};

/** Telegram: check the bot token, then keep it. */
const saveBotToken = async ({ store, platform, token, fetchImpl }) => {
  const provider = PROVIDERS[platform];
  if (!provider || provider.kind !== 'token') throw new Error('This platform does not sign in with a token.');
  const clean = String(token || '').trim();
  if (!clean) throw new Error(`Paste the ${provider.idLabel.toLowerCase()} first.`);
  const botName = await checkBotToken({ fetchImpl, token: clean });
  await store.saveAccount(platform, { token: clean, channelTitle: botName ? `@${botName}` : '' });
  return statusOf(await store.read(), platform);
};

/** Registers the IPC calls. The electron modules are passed in so the file can be tested without Electron. */
const register = ({ ipcMain, app, shell, safeStorage, http, fetchImpl }) => {
  const root = () => path.join(app.getPath('userData'), 'publish-accounts');
  const available = () => Boolean(safeStorage && safeStorage.isEncryptionAvailable());
  const store = () => createStore({
    root: root(),
    encrypt: available() ? (text) => safeStorage.encryptString(text) : null,
    decrypt: available() ? (buffer) => safeStorage.decryptString(buffer) : null,
  });
  const fetchFn = fetchImpl || ((...args) => fetch(...args));
  const checkPlatform = (platform) => {
    if (!PROVIDERS[platform]) throw new Error('That platform is not available yet.');
    return platform;
  };

  ipcMain.handle('publishAccounts:status', async () => {
    const data = await store().read();
    return SUPPORTED.map((platform) => statusOf(data, platform));
  });
  ipcMain.handle('publishAccounts:setCredentials', async (_event, payload) => {
    const { platform, clientId, clientSecret } = payload || {};
    checkPlatform(platform);
    await store().setCredentials(platform, { clientId, clientSecret });
    return statusOf(await store().read(), platform);
  });
  ipcMain.handle('publishAccounts:connect', async (_event, payload) => {
    const platform = checkPlatform(payload && payload.platform);
    if (PROVIDERS[platform].kind === 'token') {
      return saveBotToken({ store: store(), platform, token: payload && payload.token, fetchImpl: fetchFn });
    }
    return runSignIn({ store: store(), platform, openExternal: (url) => shell.openExternal(url), fetchImpl: fetchFn, http });
  });
  ipcMain.handle('publishAccounts:disconnect', async (_event, payload) => {
    const platform = checkPlatform(payload && payload.platform);
    await store().removeAccount(platform);
    return statusOf(await store().read(), platform);
  });
};

module.exports = {
  register,
  PROVIDERS,
  SUPPORTED,
  CALLBACK_PATH,
  makePkce,
  authUrlFor,
  parseCallback,
  createStore,
  statusOf,
  exchangeCode,
  runSignIn,
  saveBotToken,
  checkBotToken,
};
