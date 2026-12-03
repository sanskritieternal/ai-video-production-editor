import React, { useRef, useState } from 'react';
import { approveStep, nextAction, parseStepId, runStepWithModel, unverifiedSourceCount } from '../../scriptgen/agentRoute.ts';
import { routeFor } from '../../scriptgen/aiRoute.ts';
import { runAll, type RunAllStopKind } from '../../scriptgen/runAll.ts';
import { describePipelineTextSelection, getPipelineTextAvailability } from '../../services/pipelineTextService';
import type { Run } from '../../scriptgen/types.ts';
import type { Library } from './useLibrary';

type Props = { run: Run; library: Library; commit: (next: Run, immediate?: boolean) => void; onShowStep: (step: number) => void };

/**
 * "Run all" for a run set to it (APP-244): the app's model goes through the steps one after another and stops where you have to act: the research
 * sources (open and tick each one), an approval the app refuses, a model failure, Stop, and step 7 (the import into a project).
 */
export const RunAllPanel: React.FC<Props> = ({ run, library, commit, onShowStep }) => {
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState('');
  const [result, setResult] = useState<{ kind: RunAllStopKind; text: string } | null>(null);
  const stopped = useRef(false);
  const availability = getPipelineTextAvailability();
  const agentRoute = routeFor(library.settings) === 'mcp';
  const finished = nextAction(run, library.extras).action === 'done';
  const reason = agentRoute ? "This run is set to the agent route (Generator settings), where an agent answers the steps. Run all uses the app's own model." : !availability.available ? availability.reason : '';

  const go = async () => {
    stopped.current = false; setRunning(true); setResult(null); setProgress('Starting…');
    try {
      const { askStructuredJson } = await import('../../services/geminiService');
      const done = await runAll(run, {
        next: (current) => nextAction(current, library.extras),
        draft: async (current, step) => (await runStepWithModel(askStructuredJson, current, parseStepId(step), library)).run,
        approve: (current, target) => approveStep(current, target, library).run,
        unticked: unverifiedSourceCount,
        save: (current) => commit(current, true),
        cancelled: () => stopped.current,
        progress: setProgress,
      });
      commit(done.run, true);
      setResult(done.stop);
      if (done.stop.kind === 'research-tick') onShowStep(2);
    } catch (error) {
      setResult({ kind: 'failed', text: error instanceof Error ? error.message : String(error) });
    } finally {
      setRunning(false); setProgress('');
    }
  };

  return (
    <section className="sg-card" aria-label="Run all">
      <div className="sg-editor__head">
        <h3>Run all</h3>
        <div className="sg-actions">
          <button type="button" className="app-button app-primary" disabled={running || finished || Boolean(reason)} title={reason || (finished ? 'Steps 1 to 6 are done' : '')} onClick={() => { void go(); }}>{running ? 'Running…' : 'Run all the steps'}</button>
          {running && <button type="button" className="app-button app-secondary" onClick={() => { stopped.current = true; setProgress('Stopping after this step…'); }}>Stop</button>}
        </div>
      </div>
      <p className="sg-hint">The model ({describePipelineTextSelection()}) drafts each step that is empty and approves each step that is ready, the same checks as your own Approve button. It stops at the research sources (you open and tick each one), at an approval the app refuses, if the model fails, and before step 7, the import into a project. Every step is saved as it finishes.</p>
      {reason && <p className="sg-warning" role="alert">{reason}</p>}
      {running && <p className="sg-notice" role="status">{progress}</p>}
      {result && <p className={result.kind === 'done' || result.kind === 'cancelled' ? 'sg-notice' : 'sg-warning'} role={result.kind === 'done' || result.kind === 'cancelled' ? 'status' : 'alert'}>{result.text}</p>}
    </section>
  );
};

export default RunAllPanel;
