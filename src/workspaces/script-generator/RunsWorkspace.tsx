import React, { useState } from 'react';
import { confirmAction } from '../../services/appDialogs';
import { createRun } from '../../scriptgen/brief.ts';
import { setCurrentRunId } from './currentRun';
import { getScriptGenStore, notifyLibraryChanged, useLibrary } from './useLibrary';

type Props = { onOpenWizard: () => void };

const stepLabel = (approved: number[], scriptApproved = false): string => {
  if (approved.includes(7)) return 'Imported into a project';
  if (approved.includes(6)) return 'Extras approved, import next';
  if (approved.includes(5)) return 'Package approved, import next';
  if (approved.includes(4)) return 'Script and shots approved';
  if (approved.includes(3)) return scriptApproved ? 'Script approved, shots next' : 'Bible approved, script next';
  if (approved.includes(2)) return 'Research approved';
  if (approved.includes(1)) return 'Brief approved, research next';
  return 'Brief (draft)';
};

const ScriptGeneratorRunsWorkspace: React.FC<Props> = ({ onOpenWizard }) => {
  const library = useLibrary();
  const [creating, setCreating] = useState(false);
  const [topic, setTopic] = useState('');
  const [nicheId, setNicheId] = useState('General');
  const [mode, setMode] = useState<'step-by-step' | 'run-all'>('step-by-step');
  const runs = [...library.runs].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  const start = async () => {
    if (!topic.trim()) return;
    const run = createRun(topic, nicheId, mode, { niches: library.niches, structures: library.structures, styles: library.styles, frameRules: library.settings.frameRules });
    await getScriptGenStore().runs.put(run);
    setCurrentRunId(run.id);
    notifyLibraryChanged();
    setCreating(false); setTopic('');
    onOpenWizard();
  };
  const open = (id: string) => { setCurrentRunId(id); onOpenWizard(); };
  const remove = async (id: string, name: string) => {
    if (!await confirmAction(`Delete the run "${name}"? Its brief is deleted with it.`, { title: 'Delete run', confirmLabel: 'Delete', danger: true })) return;
    await getScriptGenStore().runs.remove(id);
    notifyLibraryChanged();
  };

  return (
    <div className="sg-page">
      <header className="sg-page__head">
        <div>
          <h1>Script Generator runs</h1>
          <p className="sg-hint">One run is one film. This version covers the brief, the research, the bible, the script and the shots; the final check, the extras and the import into a project come in the next releases.</p>
        </div>
        <button type="button" className="app-button app-primary" onClick={() => setCreating(true)}>New run</button>
      </header>
      {library.loaded && library.niches.length === 0 && <p className="sg-notice" role="status">The Library has no niches yet. You can still start a run with the niche General, or import the old folder in Generator settings first.</p>}
      {creating && (
        <section className="sg-card" aria-label="New run">
          <h2>New run</h2>
          <label className="sg-field sg-field--wide"><span className="sg-field__label">Topic</span>
            <textarea className="sg-input sg-textarea" rows={2} autoFocus placeholder="For example: Why kites fly on Makar Sankranti" value={topic} onChange={(event) => setTopic(event.target.value)} />
          </label>
          <div className="sg-grid">
            <label className="sg-field"><span className="sg-field__label">Niche</span>
              <select className="sg-input" value={nicheId} onChange={(event) => setNicheId(event.target.value)}>
                <option value="General">General (no niche rules)</option>
                {library.niches.map((niche) => <option key={niche.id} value={niche.id}>{niche.name}</option>)}
              </select>
            </label>
            <fieldset className="sg-field"><legend className="sg-field__label">Approval</legend>
              <label className="sg-chip"><input type="radio" name="approval" checked={mode === 'step-by-step'} onChange={() => setMode('step-by-step')} /> Stop after each step</label>
              <label className="sg-chip"><input type="radio" name="approval" checked={mode === 'run-all'} onChange={() => setMode('run-all')} /> Run all, no stops</label>
            </fieldset>
          </div>
          <div className="sg-actions">
            <button type="button" className="app-button app-secondary" onClick={() => setCreating(false)}>Cancel</button>
            <button type="button" className="app-button app-primary" disabled={!topic.trim()} onClick={() => { void start(); }}>Start the brief</button>
          </div>
        </section>
      )}
      <div className="sg-page__body">
        {library.loaded && runs.length === 0 && !creating && <p className="sg-hint">No runs yet. Press New run to start one.</p>}
        {runs.length > 0 && (
          <div className="sg-table-wrap">
            <table className="sg-table sg-runs">
              <thead><tr><th>Run</th><th>Niche</th><th>Planned</th><th>Where it is</th><th>Changed</th><th aria-label="Actions" /></tr></thead>
              <tbody>
                {runs.map((run) => (
                  <tr key={run.id}>
                    <td><button type="button" className="sg-link" onClick={() => open(run.id)}>{run.name}</button></td>
                    <td>{run.brief.niche || 'General'}</td>
                    <td>{run.brief.lengthSeconds ? `${run.brief.lengthSeconds} s` : ''}</td>
                    <td>{stepLabel(run.approved, Boolean(run.script?.approved))}</td>
                    <td>{new Date(run.updatedAt).toLocaleString()}</td>
                    <td className="sg-row-actions">
                      <button type="button" className="app-button app-secondary" onClick={() => open(run.id)}>Open</button>
                      <button type="button" className="app-button app-secondary" aria-label={`Delete ${run.name}`} onClick={() => { void remove(run.id, run.name); }}>Delete</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default ScriptGeneratorRunsWorkspace;
