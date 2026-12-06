import React, { useCallback, useEffect, useState } from 'react';
import {
  buildMcpClientConfig,
  connectStudioClient,
  disconnectStudioClient,
  getStudioConnectActivity,
  getStudioConnectStatus,
  isStudioConnectAvailable,
  onStudioConnectActivity,
  prepareStudioManualSetup,
  regenerateStudioToken,
  revealStudioFile,
  testStudioConnection,
  type StudioConnectTestResult,
  type StudioConnectActivity,
  type StudioConnectClientId,
  type StudioConnectStatus,
} from '../services/studioConnectService';

const CLIENT_BLURBS: Record<StudioConnectClientId, string> = {
  'claude-code': 'In the terminal or the Claude desktop app’s Code tab.',
  codex: 'OpenAI’s coding agent, signed in with your own login.',
  'claude-desktop': 'The Claude chat app on this computer (restart it after connecting).',
};

const copy = (text: string) => { void navigator.clipboard?.writeText(text); };

const timeAgo = (iso: string) => {
  const seconds = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  if (seconds < 60) return `${seconds}s ago`;
  if (seconds < 3600) return `${Math.round(seconds / 60)} min ago`;
  return `${Math.round(seconds / 3600)} h ago`;
};

/** Settings → Agents → Control from outside: let external agents read and write this project. */
const StudioConnectPanel: React.FC = () => {
  const [status, setStatus] = useState<StudioConnectStatus | null>(null);
  const [busy, setBusy] = useState<StudioConnectClientId | null>(null);
  const [notice, setNotice] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);
  const [activity, setActivity] = useState<StudioConnectActivity[]>([]);
  const [showToken, setShowToken] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<StudioConnectTestResult | null>(null);
  const [copied, setCopied] = useState('');

  const refresh = useCallback(() => { void getStudioConnectStatus().then(setStatus); }, []);

  useEffect(() => {
    if (!isStudioConnectAvailable()) return undefined;
    refresh();
    void getStudioConnectActivity().then(setActivity);
    return onStudioConnectActivity((entry) => setActivity((prev) => [entry, ...prev].slice(0, 20)));
  }, [refresh]);

  if (!isStudioConnectAvailable()) {
    return <div className="pk-alert pk-alert--info">Connecting Claude and Codex works in the desktop app only.</div>;
  }

  const toggle = async (client: StudioConnectClientId, connected: boolean) => {
    setBusy(client);
    setNotice(null);
    try {
      const result = connected ? await disconnectStudioClient(client) : await connectStudioClient(client);
      const hint = 'hint' in result && typeof result.hint === 'string' ? result.hint : '';
      setNotice({ tone: 'ok', text: connected ? 'Disconnected.' : hint || 'Connected.' });
    } catch (error) {
      setNotice({ tone: 'error', text: error instanceof Error ? error.message : String(error) });
    } finally {
      setBusy(null);
      refresh();
    }
  };

  const server = status?.server;
  const bridgeFile = status?.bridge.args[0] || '';
  const clientConfig = status ? buildMcpClientConfig(status.serverName, status.bridge) : '';

  const flashCopied = (key: string) => {
    setCopied(key);
    window.setTimeout(() => setCopied((current) => (current === key ? '' : current)), 1600);
  };
  const copyText = (key: string, text: string) => { copy(text); flashCopied(key); };
  /** The bridge script is only written on first use, so make sure it exists before pointing a client at it. */
  const copyClientConfig = async () => {
    try {
      const prepared = await prepareStudioManualSetup();
      copy(prepared && status ? buildMcpClientConfig(status.serverName, prepared.bridge) : clientConfig);
      flashCopied('config');
      refresh();
    } catch (error) {
      setNotice({ tone: 'error', text: error instanceof Error ? error.message : String(error) });
    }
  };
  const reveal = async (target: 'bridge' | 'discovery') => {
    try {
      if (target === 'bridge') await prepareStudioManualSetup();
      await revealStudioFile(target);
      refresh();
    } catch (error) {
      setNotice({ tone: 'error', text: error instanceof Error ? error.message : String(error) });
    }
  };
  const runTest = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      setTestResult(await testStudioConnection());
    } catch (error) {
      setTestResult({ ok: false, stage: 'server', message: error instanceof Error ? error.message : String(error) });
    } finally {
      setTesting(false);
    }
  };
  const curl = server?.apiUrl
    ? `curl -s -X POST ${server.apiUrl}/tools/project_get_overview -H "Authorization: Bearer $STUDIO_TOKEN"`
    : '';

  return (
    <div className="pk-stack">
      <div className="settings__head">
        <h3>Claude & Codex</h3>
        <p className="pk-hint">Work on this project from Claude Code, Codex or Claude Desktop. They read and write the script, cast, locations and storyboard and can start generations — every change shows up here while you watch.</p>
      </div>

      <p className="pk-hint">
        {server?.running
          ? <>Editor tools are available on this computer{server.toolCount ? ` · ${server.toolCount} tools` : ''}.</>
          : 'The tool server is not running. Restart the app.'}
      </p>

      <div className="settings__providers">
        {(status?.clients || []).map((client) => (
          <div key={client.id} className={`settings-provider ${client.connected ? 'settings-provider--on' : ''}`}>
            <div className="settings-provider__head">
              <div className="settings-provider__name">
                <span className={`settings-provider__dot ${client.connected ? 'settings-provider__dot--on' : ''}`} aria-hidden="true" />
                <strong>{client.label}</strong>
                {client.connected && <span className="pk-chip pk-chip--ok">connected</span>}
                {!client.installed && !client.connected && <span className="pk-chip pk-chip--warn">not installed</span>}
              </div>
              <span className="pk-actions">
                <button
                  type="button"
                  className={client.connected ? 'edit-text-btn' : 'edit-text-btn edit-text-btn--outline'}
                  disabled={busy !== null || (!client.installed && !client.connected)}
                  onClick={() => { void toggle(client.id, client.connected); }}
                >
                  {busy === client.id ? 'Working…' : client.connected ? 'Disconnect' : 'Connect'}
                </button>
              </span>
            </div>
            <p className="pk-hint">{CLIENT_BLURBS[client.id]}</p>
            {status?.configFiles?.[client.id] && <p className="pk-hint">Registered in <code className="pk-mono connect-path">{status.configFiles[client.id]}</code></p>}
          </div>
        ))}
      </div>

      {notice && <div className={`pk-alert ${notice.tone === 'error' ? 'pk-alert--danger' : 'pk-alert--ok'}`}>{notice.text}</div>}

      <p className="pk-hint">Then just ask, e.g. “Break the script into 12 storyboard shots and generate the frames” — the agent works in the open project.</p>

      {activity.length > 0 && (
        <div className="pk-stack">
          <strong className="pk-hint">Recent agent actions</strong>
          {activity.slice(0, 6).map((entry, index) => (
            <p key={`${entry.at}-${index}`} className="pk-hint">
              <code className="pk-mono">{entry.tool}</code> · {entry.ok ? 'done' : `failed: ${entry.error || ''}`} · {timeAgo(entry.at)}
            </p>
          ))}
        </div>
      )}

      <div className="pk-stack connect-setup">
        <div className="pk-actions pk-actions--split">
          <strong>Check the connection</strong>
          <button type="button" className="edit-text-btn edit-text-btn--outline" disabled={testing} onClick={() => { void runTest(); }}>{testing ? 'Testing…' : 'Test connection'}</button>
        </div>
        <p className="pk-hint">Checks the connection file, the tool server and the token, the same way an outside client reaches them.</p>
        {testResult && <div className={`pk-alert ${testResult.ok ? 'pk-alert--ok' : 'pk-alert--danger'}`}>{testResult.message}</div>}
      </div>

      {status && (
        <div className="pk-stack connect-setup">
          <strong>Set up any other MCP client</strong>
          <p className="pk-hint">For Cursor, VS Code, Gemini CLI or your own agent: add this server entry to the MCP settings of that client. It contains no token, and keeps working after a new token or port.</p>
          <pre className="pk-mono connect-code">{clientConfig}</pre>
          <div className="pk-actions">
            <button type="button" className="edit-text-btn edit-text-btn--outline" onClick={() => { void copyClientConfig(); }}>{copied === 'config' ? 'Copied' : 'Copy config'}</button>
          </div>
          <div className="connect-paths">
            <span className="pk-hint">Bridge script</span>
            <code className="pk-mono connect-path">{bridgeFile}</code>
            <span className="pk-actions">
              <button type="button" className="edit-text-btn edit-text-btn--outline" onClick={() => copyText('bridge', bridgeFile)}>{copied === 'bridge' ? 'Copied' : 'Copy'}</button>
              <button type="button" className="edit-text-btn edit-text-btn--outline" onClick={() => { void reveal('bridge'); }}>Show in folder</button>
            </span>
            <span className="pk-hint">Connection file</span>
            <code className="pk-mono connect-path">{status.server.discoveryFile}</code>
            <span className="pk-actions">
              <button type="button" className="edit-text-btn edit-text-btn--outline" onClick={() => copyText('discovery', status.server.discoveryFile)}>{copied === 'discovery' ? 'Copied' : 'Copy'}</button>
              <button type="button" className="edit-text-btn edit-text-btn--outline" onClick={() => { void reveal('discovery'); }}>Show in folder</button>
            </span>
            <span className="pk-hint">Runs with</span>
            <code className="pk-mono connect-path">{status.bridge.command}</code>
            <span className="pk-actions">
              <button type="button" className="edit-text-btn edit-text-btn--outline" onClick={() => copyText('command', status.bridge.command)}>{copied === 'command' ? 'Copied' : 'Copy'}</button>
            </span>
          </div>
          {status.bridge.installed === false && <p className="pk-hint">The bridge script is written to disk when you copy the config, press Show in folder, or connect a client above.</p>}
          <p className="pk-hint">The connection file holds the current address and token. Treat it like a password and do not share it.</p>
        </div>
      )}

      <details>
        <summary className="pk-hint" style={{ cursor: 'pointer' }}>Direct HTTP access for scripts (MCP URL / REST / token)</summary>
        {server?.running && (
          <div className="pk-stack" style={{ marginTop: 8 }}>
            <p className="pk-hint">MCP (Streamable HTTP): <code className="pk-mono">{server.mcpUrl}</code></p>
            <p className="pk-hint">REST: <code className="pk-mono">GET {server.apiUrl}/tools</code> · <code className="pk-mono">POST {server.apiUrl}/tools/&lt;name&gt;</code></p>
            <p className="pk-hint">
              Token: <code className="pk-mono">{showToken ? server.token : '•'.repeat(16)}</code>{' '}
              <button type="button" className="edit-text-btn edit-text-btn--outline" onClick={() => setShowToken((value) => !value)}>{showToken ? 'Hide' : 'Show'}</button>{' '}
              <button type="button" className="edit-text-btn edit-text-btn--outline" onClick={() => copy(server.token)}>Copy</button>{' '}
              <button type="button" className="edit-text-btn edit-text-btn--outline" onClick={() => { void regenerateStudioToken().then(refresh); }}>New token</button>
            </p>
            <p className="pk-hint">Send it as <code className="pk-mono">Authorization: Bearer &lt;token&gt;</code>. Connected apps above read it automatically and keep working after a new token.</p>
            <p className="pk-hint">Example: <code className="pk-mono">{curl}</code> <button type="button" className="edit-text-btn edit-text-btn--outline" onClick={() => copy(curl)}>Copy</button></p>
          </div>
        )}
      </details>
    </div>
  );
};

export default StudioConnectPanel;
