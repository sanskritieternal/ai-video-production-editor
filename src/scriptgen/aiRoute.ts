// Who answers the AI steps of the wizard: the app's own text model, or an agent that is connected to the editor over MCP and uses the
// script_generator_* tools. One helper decides it, so every step asks the same question. Plain functions (they run under node's test runner).
import type { ScriptGenSettings } from './types.ts';

export type AiRoute = 'app' | 'mcp';

/** The route in the settings; a missing or unknown value (an older save) means the app model. */
export const routeFor = (settings: Partial<Pick<ScriptGenSettings, 'aiRoute'>> | null | undefined): AiRoute => (settings?.aiRoute === 'mcp' ? 'mcp' : 'app');

export const AGENT_WAITING_TEXT = 'Waiting for your agent: ask it to run script_generator_get_run for this run.';

/** What the Check button says after it reloaded the run: whether the agent saved anything new. */
export const checkOutcome = (before: { updatedAt: string }, after: { updatedAt: string } | null): string => {
  if (!after) return 'This run was not found. Open it again from Runs.';
  return after.updatedAt !== before.updatedAt ? 'Loaded what your agent saved.' : 'Nothing new from your agent yet.';
};

/** In the agent route the AI buttons work without the app model, so the "model not ready" lock is lifted. */
export const availabilityFor = <T extends { available: boolean; reason?: string }>(route: AiRoute, availability: T): T | { available: true; reason: '' } => (route === 'mcp' ? { available: true, reason: '' } : availability);

export type BridgeStatus = { running: boolean; toolCount: number; message: string };

/** One line for the settings page: is the editor's MCP server up, and how many tools does it offer. */
export const bridgeLine = (status: { server?: { running?: boolean; toolCount?: number } } | null | undefined): BridgeStatus => {
  if (!status?.server) return { running: false, toolCount: 0, message: 'The editor\'s MCP server could not be read (it needs the desktop app).' };
  const running = Boolean(status.server.running);
  const toolCount = Number(status.server.toolCount) || 0;
  return running
    ? { running, toolCount, message: `The editor's MCP server is running with ${toolCount} tools. Connect an agent on the Connect page, then ask it to run script_generator_list_runs.` }
    : { running, toolCount, message: 'The editor\'s MCP server is not running. Open the Connect page to start it.' };
};
