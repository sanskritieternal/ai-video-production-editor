// Gemini CLI as a local agent. The CLI speaks ACP itself (`gemini --acp`, JSON-RPC over stdio), so no
// adapter package is needed. As with Claude Code and Codex, the app never reads the CLI's saved login:
// the user signs in with the CLI, and the CLI authenticates itself.
//
// Checked against @google/gemini-cli 0.70.0: initialize reports protocol 1 and its auth methods
// (oauth-personal, gemini-api-key, vertex-ai, gateway); session/new fails with -32000 until the session
// is authenticated; `authenticate` with a methodId then session/new works; models arrive as
// `models.availableModels` and are switched with `session/set_model`.

const fs = require('fs');
const path = require('path');

const PACKAGE_DIR = path.join('node_modules', '@google', 'gemini-cli');

/**
 * How to start the CLI. Windows installs an npm shim (gemini.cmd) that cannot be spawned directly, so the
 * package's own entry script runs under Electron's node. Elsewhere the `gemini` executable is used.
 * Returns { command, args, electronAsNode, entry, version } or null when it is not installed.
 */
const resolveGeminiLaunch = ({ dirs, platform = process.platform, exists = fs.existsSync, readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8')), execPath = process.execPath, findExecutable } = {}) => {
  const list = Array.isArray(dirs) ? dirs : [];
  if (platform !== 'win32') {
    const binary = findExecutable ? findExecutable('gemini') : null;
    return binary ? { command: binary, args: ['--acp'], electronAsNode: false, entry: binary, version: null } : null;
  }
  for (const dir of list) {
    const packageDir = path.join(dir, PACKAGE_DIR);
    const manifestPath = path.join(packageDir, 'package.json');
    if (!exists(manifestPath)) continue;
    try {
      const manifest = readJson(manifestPath);
      const bin = typeof manifest.bin === 'string' ? manifest.bin : manifest.bin && manifest.bin.gemini;
      if (!bin) continue;
      const entry = path.join(packageDir, bin);
      if (!exists(entry)) continue;
      return { command: execPath, args: [entry, '--acp'], electronAsNode: true, entry, version: manifest.version || null };
    } catch { /* unreadable package: try the next folder */ }
  }
  return null;
};

/** The sign-in methods Gemini CLI offers, in the order the app prefers them. */
const AUTH_PREFERENCE = ['gemini-api-key', 'vertex-ai', 'oauth-personal', 'gateway'];

/**
 * Which method to authenticate with. An API key in the environment means `gemini-api-key`; otherwise the CLI's
 * own saved choice is used by trying `oauth-personal` first. Returns null when the CLI offered nothing usable.
 */
const pickAuthMethod = (authMethods, env = process.env) => {
  const ids = (Array.isArray(authMethods) ? authMethods : []).map((method) => method && method.id).filter(Boolean);
  if (ids.length === 0) return null;
  const hasKey = Boolean(env.GEMINI_API_KEY || env.GOOGLE_API_KEY);
  const hasVertex = Boolean(env.GOOGLE_GENAI_USE_VERTEXAI || env.GOOGLE_CLOUD_PROJECT);
  if (hasKey && ids.includes('gemini-api-key')) return 'gemini-api-key';
  if (hasVertex && ids.includes('vertex-ai')) return 'vertex-ai';
  return AUTH_PREFERENCE.find((id) => ids.includes(id) && id !== 'gemini-api-key' && id !== 'vertex-ai') || ids[0];
};

/** True for the error session/new returns while the session is not authenticated yet. */
const isAuthError = (error) => {
  const text = String(error && error.message || error || '');
  return /api key is missing|not configured|auth(entication)?[ _-]?required|please (log in|sign in)|not (logged|signed) in|unauthenticated|login required/i.test(text);
};

/** `session.models` from session/new in the shape the model picker uses. */
const readGeminiModels = (session) => {
  const models = session && session.models && Array.isArray(session.models.availableModels) ? session.models.availableModels : null;
  if (!models || models.length === 0) return null;
  return {
    kind: 'set_model',
    current: session.models.currentModelId || null,
    models: models.map((model) => ({ value: model.modelId, name: model.name || model.modelId })),
  };
};

/** How long to wait for a sign-in that needs the user (a browser page) before giving up. */
const AUTH_TIMEOUT_MS = 20000;

const LOGIN_HINT = 'Run `gemini` in a terminal once and pick a sign-in method: a Gemini API key, Vertex AI, or Google login for an organisation account. Google One and free personal accounts moved to Antigravity CLI on 2026-06-18, so use an API key if you have no organisation login.';

/** Best cheap signal without reading any login file: an API key or Vertex setting in the environment. */
const geminiLoginStatus = (env = process.env) => (env.GEMINI_API_KEY || env.GOOGLE_API_KEY || env.GOOGLE_GENAI_USE_VERTEXAI ? 'likely' : 'unknown');

/** One sentence for a failed Gemini CLI request. */
const describeGeminiFailure = (stderr, code) => {
  const text = String(stderr || '');
  if (isAuthError(text) || /(401|403)|unauthenticated|permission denied|API key not valid/i.test(text)) {
    return `Gemini CLI is not signed in or its key was refused. ${LOGIN_HINT}`;
  }
  if (/quota|rate.?limit|resource.?exhausted|429/i.test(text)) return 'Gemini CLI hit a usage limit. Wait and try again, or choose another text provider.';
  if (/ENOTFOUND|ECONNRESET|ETIMEDOUT|network|fetch failed/i.test(text)) return 'Gemini CLI could not reach its service (network). Check the internet connection and try again.';
  const last = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean).pop() || `exit ${code}`;
  return `Gemini CLI text request failed: ${last.slice(0, 300)}`;
};

module.exports = { resolveGeminiLaunch, pickAuthMethod, isAuthError, readGeminiModels, geminiLoginStatus, describeGeminiFailure, LOGIN_HINT, AUTH_TIMEOUT_MS };
