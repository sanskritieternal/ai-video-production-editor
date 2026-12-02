import React, { useRef, useState } from 'react';
import { AGENT_WAITING_TEXT, availabilityFor, checkOutcome, routeFor } from '../../scriptgen/aiRoute.ts';
import type { Run, ScriptGenSettings } from '../../scriptgen/types.ts';
import { getScriptGenStore } from './useLibrary';

type Availability = { available: boolean; reason: string };

/**
 * The agent route for one step component. In the "MCP agent" setting an AI button does not call the app model: `intercept(retry)` shows the
 * waiting notice instead (and returns true so the button's own function stops). The notice has a Check button that reloads the run from
 * the store (where the agent's answer was saved) and a link that runs the step with the app model after all.
 */
export const useAgentRoute = (settings: Pick<ScriptGenSettings, 'aiRoute'>, run: Run | null, commit: (next: Run, immediate?: boolean) => void) => {
  const route = routeFor(settings);
  const [waiting, setWaiting] = useState(false);
  const [checked, setChecked] = useState('');
  const bypass = useRef(false);
  const retry = useRef<(() => void) | null>(null);

  const intercept = (again: () => void): boolean => {
    if (route !== 'mcp' || bypass.current) { bypass.current = false; return false; }
    retry.current = again; setWaiting(true); setChecked('');
    return true;
  };
  const check = async () => {
    const fresh = await getScriptGenStore().runs.get(run?.id ?? '');
    if (!run) return;
    setChecked(checkOutcome(run, fresh));
    if (fresh && fresh.updatedAt !== run.updatedAt) commit(fresh, true);
  };
  const useAppModel = () => { bypass.current = true; setWaiting(false); retry.current?.(); };

  const notice = waiting && route === 'mcp' ? (
    <p className="sg-notice" role="status" aria-label="Waiting for your agent">
      {AGENT_WAITING_TEXT}{' '}
      <button type="button" className="app-button app-secondary" onClick={() => { void check(); }}>Check</button>{' '}
      <button type="button" className="sg-link" onClick={useAppModel}>Use the app model for this step</button>
      {checked && <> <span className="sg-hint">{checked}</span></>}
    </p>
  ) : null;

  return { routed: route === 'mcp', intercept, notice, availability: <T extends Availability>(value: T) => availabilityFor(route, value) };
};
