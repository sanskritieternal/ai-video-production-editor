import React, { useMemo, useState } from 'react';
import { confirmAction, notify } from '../../services/appDialogs';
import { applyImport, approveImport, importReady, previewImport, reopenImport } from '../../scriptgen/importStep.ts';
import { importTarget } from '../../scriptgen/publishing.ts';
import type { Run } from '../../scriptgen/types.ts';
import type { ProjectLink } from './projectLink';

export type ProjectArea = 'script' | 'storyboard' | 'publishing';
type Props = { run: Run; commit: (next: Run, immediate?: boolean) => void; project?: ProjectLink | null; onOpenProject?: (area: ProjectArea) => void; onOpenRuns?: () => void };

export const ImportStep: React.FC<Props> = ({ run, commit, project, onOpenProject, onOpenRuns }) => {
  const [message, setMessage] = useState<{ tone: 'info' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const done = run.approved.includes(7);
  const ready = importReady(run);
  const state = project?.state ?? null;
  // The preview follows the open project, so it is right even if the project changes while this page is open.
  const preview = useMemo(() => (ready && state ? previewImport(run, state) : null), [run, state?.storyBible, state?.references, state?.shotPrompts, state?.sceneWall, ready]);
  const s = preview?.summary;
  const record = run.projectImport;
  const target = preview ? importTarget(preview.projectHasContent) : null;

  const doImport = async () => {
    if (!project || !state || !preview) return;
    const replaces = [
      ...(preview.summary.replacesScript ? ['the script (the old one is kept as a revision)'] : []),
      ...(preview.summary.overwrites.length ? [`${preview.summary.overwrites.length} story field(s)`] : []),
    ];
    if (preview.projectHasContent) {
      const ok = await confirmAction(
        `"${project.name}" already has content. Shots and references are matched by number and name, so pictures already made are kept${replaces.length ? `; this will replace ${replaces.join(' and ')}` : ''}. Import into it?`,
        { title: 'Import into this project?', confirmLabel: 'Import' },
      );
      if (!ok) return;
    }
    setBusy(true); setMessage(null);
    try {
      const result = applyImport(run, state);
      project.apply(result.state);
      const counts = { shots: preview.summary.shots, scenes: preview.summary.scenes, references: preview.summary.newReferences + preview.summary.updatedReferences, scriptWords: preview.summary.scriptWords };
      commit(approveImport(run, { at: new Date().toISOString(), projectName: project.name, ...counts }), true);
      notify(`Imported ${counts.shots} shots and ${counts.references} references into "${project.name}".`, { tone: 'success' });
    } catch (error) {
      setMessage({ tone: 'error', text: error instanceof Error ? error.message : String(error) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      {message && <p className={message.tone === 'error' ? 'sg-warning' : 'sg-notice'} role={message.tone === 'error' ? 'alert' : 'status'}>{message.text}</p>}
      <div className="sg-wizard">
        <div className="sg-wizard__form">
          <section className="sg-card" aria-label="Import">
            <div className="sg-editor__head"><h2>Step 7: Import into the project</h2></div>
            <p className="sg-hint">Writes the approved package (brief, research, bible, script, shots{run.extras?.youtube ? ' and the YouTube extras' : ''}) into the project that is open now. It reads the files the way the "Script package folder" import does; nothing is saved to disk first.</p>
            {done && record && (
              <p className="sg-notice" role="status">
                Imported {new Date(record.at).toLocaleString()} into "{record.projectName}": {record.shots} shots in {record.scenes} scenes, {record.references} references, {record.scriptWords} words of script.{' '}
                <button type="button" className="sg-link" onClick={() => { commit(reopenImport(run), true); setMessage(null); }}>Reopen it</button> to import again (the project keeps what was imported; a second import merges into it).
              </p>
            )}
            {done && record && (
              <div className="sg-actions" aria-label="After the import">
                <button type="button" className="app-button app-primary" disabled={!onOpenProject} onClick={() => onOpenProject?.('script')}>Open the project</button>
                <button type="button" className="app-button app-secondary" disabled={!onOpenProject} onClick={() => onOpenProject?.('storyboard')}>Open Storyboard</button>
                <button type="button" className="app-button app-secondary" disabled={!onOpenProject} onClick={() => onOpenProject?.('publishing')}>Open Publishing</button>
                <button type="button" className="app-button app-secondary" disabled={!onOpenRuns} onClick={() => onOpenRuns?.()}>Back to Runs</button>
              </div>
            )}
            {!ready && <p className="sg-warning" role="alert">Approve steps 1 to 5 first.</p>}
            {ready && !project && <p className="sg-warning" role="alert">No project is open. Open or create one, then come back.</p>}
          </section>
          {preview && s && (
            <section className="sg-card" aria-label="What the import will do">
              <h3>What it will do to "{project?.name}"</h3>
              <ul className="sg-hint">
                {s.title && <li>Title: {s.title}</li>}
                <li>{s.scriptWords} words of script{s.replacesScript ? ' (replaces the current script; the old one is kept as a revision)' : ''}</li>
                <li>{s.shots} shots in {s.scenes} scenes ({s.newShots} new, {s.updatedShots} updated), {s.narratedShots} with narration</li>
                <li>{s.characters} characters, {s.environments} places, {s.props} props ({s.newReferences} new, {s.updatedReferences} updated)</li>
                {s.chapters > 0 && <li>{s.chapters} chapters</li>}
                {s.extraAssets > 0 && <li>{s.extraAssets} extra asset{s.extraAssets === 1 ? '' : 's'} (thumbnails, posters; the pictures are made later)</li>}
                {s.sources > 0 && <li>{s.sources} research sources, {s.glossaryTerms} glossary terms</li>}
                {preview.pkg.story.publishDetails ? <li>YouTube extra: title options, description, tags, settings. It goes to the project's Publishing tab.</li> : null}
                {(s.missingReferenceImages > 0 || s.missingShotImages > 0) && <li>{s.missingReferenceImages} reference pictures and {s.missingShotImages} shot frames do not exist yet; they are made in the project.</li>}
              </ul>
              {s.overwrites.length > 0 && (
                <div className="sg-hint">
                  <strong>These will be replaced:</strong>
                  <ul>{s.overwrites.map((entry) => <li key={entry.field}><em>{entry.field}</em>: "{entry.before}" → "{entry.after}"</li>)}</ul>
                </div>
              )}
              {preview.warnings.length > 0 && <ul className="sg-warnings">{preview.warnings.slice(0, 10).map((text, index) => <li key={index}>{text}</li>)}</ul>}
            </section>
          )}
        </div>
        <aside className="sg-wizard__side">
          <section className="sg-card">
            <h3>Import</h3>
            {target && (
              <fieldset className="sg-field sg-field--wide" aria-label="Target">
                <legend className="sg-field__label">Target</legend>
                <label className="sg-chip"><input type="radio" name="import-target" readOnly checked={target.mode === 'new'} disabled /> New project</label>{' '}
                <label className="sg-chip"><input type="radio" name="import-target" readOnly checked={target.mode === 'update'} disabled /> Update the open project</label>
                <p className="sg-hint">{target.note}</p>
              </fieldset>
            )}
            <p className="sg-hint">{project ? <>Open project: <strong>{project.name}</strong>{preview?.projectHasContent ? ' (it already has content; you will be asked before anything is merged)' : ' (empty)'}</> : 'No project is open.'}</p>
            <div className="sg-actions">
              <button type="button" className="app-button app-primary" disabled={!ready || !preview || busy || done} title={done ? 'Already imported; reopen the step to import again' : ''} onClick={() => { void doImport(); }}>
                {busy ? 'Importing…' : done ? 'Imported' : `Import into ${project?.name ?? 'the project'}`}
              </button>
            </div>
          </section>
        </aside>
      </div>
    </>
  );
};

export default ImportStep;
