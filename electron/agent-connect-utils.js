// Pure helpers for agent-connect.js, kept free of Electron so they can be unit-tested.

const fs = require('fs');
const os = require('os');
const path = require('path');

const HOME = os.homedir();

/**
 * Where Claude Desktop keeps claude_desktop_config.json. On Windows the Store/MSIX build redirects
 * %APPDATA%\Claude into its package folder, so that one wins when it exists.
 */
const claudeDesktopConfigPath = ({ platform = process.platform, home = HOME, env = process.env, exists = fs.existsSync, list = (dir) => fs.readdirSync(dir) } = {}) => {
  const p = platform === 'win32' ? path.win32 : path.posix;
  if (platform === 'darwin') return p.join(home, 'Library', 'Application Support', 'Claude', 'claude_desktop_config.json');
  if (platform === 'win32') {
    const roaming = env.APPDATA || p.join(home, 'AppData', 'Roaming');
    const packages = p.join(env.LOCALAPPDATA || p.join(home, 'AppData', 'Local'), 'Packages');
    try {
      for (const name of list(packages)) {
        if (!/^Claude_/i.test(name)) continue;
        const dir = p.join(packages, name, 'LocalCache', 'Roaming', 'Claude');
        if (exists(dir)) return p.join(dir, 'claude_desktop_config.json');
      }
    } catch { /* no Packages folder */ }
    return p.join(roaming, 'Claude', 'claude_desktop_config.json');
  }
  return p.join(env.XDG_CONFIG_HOME || p.join(home, '.config'), 'Claude', 'claude_desktop_config.json');
};

/**
 * How a client starts the bridge. A Node installed on the computer is preferred: the bridge then
 * runs outside the editor's own program files, so replacing the editor (an update, a reinstall)
 * does not stop the bridges of the sessions that are open. Without Node the editor's own binary
 * runs it as Node, which needs nothing else installed.
 */
const chooseBridgeSpec = ({ nodeBinary, execPath, bridgeFile }) => (nodeBinary
  ? { command: nodeBinary, args: [bridgeFile], env: {}, runner: 'node' }
  : { command: execPath, args: [bridgeFile], env: { ELECTRON_RUN_AS_NODE: '1' }, runner: 'editor' });

/** The entry written into a client's config: no empty env block, no display-only fields. */
const clientEntry = (spec) => ({ command: spec.command, args: spec.args, ...(Object.keys(spec.env || {}).length ? { env: spec.env } : {}) });

/**
 * Checks the connection the way an outside client sees it: the discovery file the bridge reads,
 * then the server at that address, then the token. Says which of the three is wrong.
 */
const testConnection = async ({ readDiscovery, fetchImpl = fetch, timeoutMs = 4000 }) => {
  const discovery = readDiscovery();
  if (!discovery?.apiUrl || !discovery?.token) {
    return { ok: false, stage: 'discovery', message: 'The connection file is missing or incomplete. Restart the editor to write it again.' };
  }
  const request = async (url, headers) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      return await fetchImpl(url, { headers, signal: controller.signal });
    } finally {
      clearTimeout(timer);
    }
  };
  let health;
  try {
    health = await request(`${discovery.apiUrl}/health`, {});
  } catch {
    return { ok: false, stage: 'server', message: `Nothing answered at ${discovery.apiUrl}. The tool server is not running; restart the editor.` };
  }
  if (!health.ok) return { ok: false, stage: 'server', message: `The tool server answered with an error (HTTP ${health.status}).` };
  let listing;
  try {
    listing = await request(`${discovery.apiUrl}/tools`, { Authorization: `Bearer ${discovery.token}` });
  } catch {
    return { ok: false, stage: 'tools', message: 'The server is running, but the editor window did not publish its tools in time. Open a project window and try again.' };
  }
  if (listing.status === 401) return { ok: false, stage: 'token', message: 'The server rejected the token in the connection file. Press New token, then test again.' };
  if (!listing.ok) return { ok: false, stage: 'tools', message: `The tool list could not be read (HTTP ${listing.status}).` };
  const body = await listing.json().catch(() => null);
  const toolCount = Array.isArray(body?.tools) ? body.tools.length : 0;
  if (!toolCount) return { ok: false, stage: 'tools', message: 'The server is running, but no tools are published yet. Open a project window and try again.' };
  return { ok: true, stage: 'done', toolCount, apiUrl: discovery.apiUrl, message: `Working: ${toolCount} tools available at ${discovery.apiUrl}.` };
};

module.exports = { claudeDesktopConfigPath, chooseBridgeSpec, clientEntry, testConnection };
