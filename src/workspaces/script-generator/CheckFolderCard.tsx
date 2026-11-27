import React, { useState } from 'react';
import { checkProject, contextFromLibrary, summaryLine, type CheckResult } from '../../scriptgen/checker/index.ts';
import { chooseGeneratorFolder, folderImportAvailable, readProjectFolder, type ProjectFolderRead } from '../../scriptgen/folderImport';
import type { Library } from './useLibrary';

const SHOWN = 200;

type Checked = { read: ProjectFolderRead; result: CheckResult };

/** Runs the checker on a generated project folder (brief, research, bible, script, shots, Extras). Reads only; nothing is written. */
export const CheckFolderCard: React.FC<{ library: Library }> = ({ library }) => {
  const [checked, setChecked] = useState<Checked | null>(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const desktop = folderImportAvailable();
  const libraryEmpty = library.loaded && library.structures.length === 0;

  const choose = async () => {
    setBusy(true); setMessage(''); setChecked(null);
    try {
      const folder = await chooseGeneratorFolder();
      if (!folder) return;
      const read = await readProjectFolder(folder);
      setChecked({ read, result: checkProject(read.files, contextFromLibrary(library)) });
    } catch (error) {
      setMessage(error instanceof Error ? error.message : String(error));
    } finally {
      setBusy(false);
    }
  };

  const result = checked?.result;
  return (
    <section className="sg-card">
      <h2>Check a project folder</h2>
      <p className="sg-hint">Runs the generator's checks on a project folder (<code>1_Brief.md</code> to <code>5_Shots.md</code>, and <code>Extras/YouTube_Metadata.md</code> when there). The same rules as <code>check_project.py</code>, using the structures and niches in the Library. Nothing is changed.</p>
      {!desktop && <p className="sg-warning" role="status">Checking a folder needs the desktop app.</p>}
      {libraryEmpty && <p className="sg-notice" role="status">The Library has no structures yet. Import the old folder first, or the structure and niche checks cannot run.</p>}
      <div className="sg-actions">
        <button type="button" className="app-button app-primary" disabled={!desktop || busy} onClick={() => { void choose(); }}>{busy ? 'Checking…' : 'Choose a project folder…'}</button>
      </div>
      {message && <p className="sg-warning" role="alert">{message}</p>}
      {checked && result && (
        <div className="sg-preview-box" aria-live="polite">
          <p><strong>{summaryLine(checked.read.name, result)}</strong></p>
          {checked.read.missing.length > 0 && <p className="sg-hint">Not in the folder: {checked.read.missing.join(', ')}.</p>}
          {result.errors.length === 0 && result.warnings.length === 0 && <p className="sg-notice">No errors and no warnings.</p>}
          {result.errors.length > 0 && (
            <details open>
              <summary>{result.errors.length} error(s): the project cannot be imported until these are fixed</summary>
              <ul className="sg-warnings sg-errors">{result.errors.slice(0, SHOWN).map((line, index) => <li key={`e${index}`}>{line}</li>)}</ul>
              {result.errors.length > SHOWN && <p className="sg-hint">… and {result.errors.length - SHOWN} more.</p>}
            </details>
          )}
          {result.warnings.length > 0 && (
            <details open={result.errors.length === 0}>
              <summary>{result.warnings.length} warning(s)</summary>
              <ul className="sg-warnings">{result.warnings.slice(0, SHOWN).map((line, index) => <li key={`w${index}`}>{line}</li>)}</ul>
              {result.warnings.length > SHOWN && <p className="sg-hint">… and {result.warnings.length - SHOWN} more.</p>}
            </details>
          )}
        </div>
      )}
    </section>
  );
};

export default CheckFolderCard;
