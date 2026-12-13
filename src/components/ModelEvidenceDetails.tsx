import React, { useState, useSyncExternalStore } from 'react';
import type { ModelCapabilityRecord } from '../services/modelCapabilityRegistry';
import {
  describeEvidenceEntry,
  describePaidCheckPrompt,
  getModelEvidenceHistory,
  getModelEvidenceSnapshot,
  isFreeCheck,
  runModelCheck,
  subscribeModelEvidence,
  summarizeModelEvidence,
  type ModelCheckRequest,
  type ModelCheckResult,
} from '../services/modelEvidence';

export const useModelEvidence = () => useSyncExternalStore(subscribeModelEvidence, getModelEvidenceSnapshot, getModelEvidenceSnapshot);

type Props = {
  record: ModelCapabilityRecord;
  /**
   * Optional. When given, the list offers a check. A check that may cost money
   * shows its cost and runs only after the person confirms; nothing here runs
   * on its own.
   */
  check?: { operation: string; estimatedCostUsd: number | null; run: ModelCheckRequest['run']; onDone?: (result: ModelCheckResult) => void };
  /** Runs a check; defaults to the shared one. Tests pass a stand-in. */
  runner?: (request: ModelCheckRequest) => Promise<ModelCheckResult>;
};

/** Compact "evidence" line for a model status control: summary plus the last few checks, opened on demand. */
export const ModelEvidenceDetails: React.FC<Props> = ({ record, check, runner }) => {
  const store = useModelEvidence();
  const history = getModelEvidenceHistory(record, store);
  const summary = summarizeModelEvidence(history);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  const confirmAndRun = async () => {
    if (!check) return;
    setBusy(true);
    const run = runner || runModelCheck;
    const result = await run({
      record, operation: check.operation, estimatedCostUsd: check.estimatedCostUsd,
      optIn: { confirmed: true, acknowledgedCostUsd: check.estimatedCostUsd }, run: check.run,
    });
    setBusy(false);
    setAsking(false);
    setMessage(result.status === 'blocked' ? result.reason : result.status === 'failed' ? 'The check failed. It is in the list.' : 'Check recorded.');
    check.onDone?.(result);
  };

  return (
    <details className="model-evidence" data-testid="model-evidence" data-model-key={record.key}>
      <summary className="model-evidence__summary">{summary.label}</summary>
      {history.length === 0 ? <p className="model-evidence__empty">Nothing has been checked for this model on this computer yet.</p> : (
        <ul className="model-evidence__list">
          {history.map((entry, index) => (
            <li key={`${entry.at}-${index}`} data-kind={entry.kind}>
              {describeEvidenceEntry(entry)}{entry.source === 'registry' ? ' (from the app)' : ''}{entry.note ? ` — ${entry.note}` : ''}
            </li>
          ))}
        </ul>
      )}
      {check && !asking && (
        <button type="button" className="app-button app-secondary text-xs" onClick={() => (isFreeCheck(check.estimatedCostUsd) ? void confirmAndRun() : setAsking(true))} disabled={busy}>
          {isFreeCheck(check.estimatedCostUsd) ? 'Run a free check' : 'Run a sample check…'}
        </button>
      )}
      {check && asking && (
        <div className="model-evidence__confirm" role="group" aria-label="Confirm a check that may cost money">
          <p>{describePaidCheckPrompt(check.estimatedCostUsd)}</p>
          <button type="button" className="app-button app-primary text-xs" onClick={() => void confirmAndRun()} disabled={busy}>Confirm and run</button>
          <button type="button" className="app-button app-secondary text-xs" onClick={() => setAsking(false)} disabled={busy}>Cancel</button>
        </div>
      )}
      {message && <p className="model-evidence__empty" role="status">{message}</p>}
    </details>
  );
};
