/**
 * Renderer side of the external-agent connection (electron/agent-connect.js and
 * electron/studio-mcp-server.js): status, one-click connect for Claude Code / Codex /
 * Claude Desktop, the token, and a live feed of tool calls agents make.
 */

export type StudioConnectClientId = 'claude-code' | 'codex' | 'claude-desktop';

export type StudioConnectStatus = {
  server: {
    running: boolean;
    port: number;
    mcpUrl: string | null;
    apiUrl: string | null;
    token: string;
    toolCount: number;
    discoveryFile: string;
  };
  serverName: string;
  /** Node's process.platform of the editor: 'win32', 'darwin' or 'linux'. */
  platform?: string;
  bridge: { command: string; args: string[]; env: Record<string, string>; installed?: boolean };
  /** Where each one-click client keeps the registration. */
  configFiles?: Partial<Record<StudioConnectClientId, string>>;
  clients: Array<{ id: StudioConnectClientId; label: string; installed: boolean; connected: boolean }>;
};

export type StudioConnectTestResult = { ok: boolean; stage: 'discovery' | 'server' | 'token' | 'tools' | 'done'; message: string; toolCount?: number };

export type StudioConnectActivity = { phase?: 'start' | 'end'; callId?: string; tool: string; source: string; client?: string; ok?: boolean; error?: string; at: string };

type StudioConnectBridge = {
  status: () => Promise<StudioConnectStatus>;
  connect: (payload: { client: StudioConnectClientId }) => Promise<{ ok: boolean; hint?: string }>;
  disconnect: (payload: { client: StudioConnectClientId }) => Promise<{ ok: boolean }>;
  regenerateToken: () => Promise<{ token: string }>;
  activity: () => Promise<StudioConnectActivity[]>;
  test?: () => Promise<StudioConnectTestResult>;
  prepareManual?: () => Promise<{ ok: boolean; bridge: StudioConnectStatus['bridge']; discoveryFile: string }>;
  reveal?: (payload: { target: 'bridge' | 'discovery' }) => Promise<{ ok: boolean }>;
  onActivity: (callback: (entry: StudioConnectActivity) => void) => () => void;
};

const api = (): StudioConnectBridge | undefined => (typeof window !== 'undefined' ? (window as any).electron?.studioConnect : undefined);

export const isStudioConnectAvailable = () => Boolean(api());
export const getStudioConnectStatus = () => api()?.status() ?? Promise.resolve(null);
export const connectStudioClient = (client: StudioConnectClientId) => api()!.connect({ client });
export const disconnectStudioClient = (client: StudioConnectClientId) => api()!.disconnect({ client });
export const regenerateStudioToken = () => api()!.regenerateToken();
export const getStudioConnectActivity = () => api()?.activity() ?? Promise.resolve([]);
export const onStudioConnectActivity = (callback: (entry: StudioConnectActivity) => void) => api()?.onActivity(callback) || (() => undefined);

/** Checks discovery file, server and token the way an outside client sees them. */
export const testStudioConnection = async (): Promise<StudioConnectTestResult> => {
  const test = api()?.test;
  if (!test) return { ok: false, stage: 'server', message: 'Restart the editor to finish updating, then test again.' };
  return test();
};
/** Writes the bridge script to disk so a hand-written client config has something to run. */
export const prepareStudioManualSetup = async () => (await api()?.prepareManual?.()) ?? null;
export const revealStudioFile = async (target: 'bridge' | 'discovery') => { await api()?.reveal?.({ target }); };

/** The stdio entry any MCP client accepts under "mcpServers". Holds no token: the bridge reads it from the connection file. */
export const buildMcpClientConfig = (serverName: string, bridge: Pick<StudioConnectStatus['bridge'], 'command' | 'args' | 'env'>) =>
  JSON.stringify({ mcpServers: { [serverName]: { command: bridge.command, args: bridge.args, ...(Object.keys(bridge.env || {}).length ? { env: bridge.env } : {}) } } }, null, 2);
