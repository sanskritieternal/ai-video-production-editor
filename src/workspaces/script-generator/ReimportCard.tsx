import React, { useEffect, useMemo, useState } from 'react';
import { notify } from '../../services/appDialogs';
import { DEFAULT_GENERATOR_FOLDER, GeneratorFolderMissing, chooseGeneratorFolder, folderImportAvailable, readGeneratorFolder } from '../../scriptgen/folderImport';
import { applyReimport, defaultTicks, planReimport, REIMPORT_KINDS, rememberedFolder, type ReimportItem, type ReimportKind, type ReimportStatus } from '../../scriptgen/folderReimport.ts';
import type { ImportBundle } from '../../scriptgen/importers.ts';
import { getScriptGenStore, notifyLibraryChanged, type Library } from './useLibrary';

const STATUS_TEXT: Record<ReimportStatus, string> = {
  new: 'not in the Library yet',
  same: 'the same as the Library',
  changed: 'differs from the Library (you have not edited it)',
  edited: 'you edited or made this in the app: the D: copy would replace your changes',
};

/** "Import from D:" on a Library tab: reads the generator folder again, lists what is new and what differs, and saves only what is ticked. */
export const ReimportCard: React.FC<{ kind: ReimportKind; library: Library; onClose: () => void }> = ({ kind, library, onClose }) => {
  const info = REIMPORT_KINDS.find((entry) => entry.kind === kind)!;
  const desktop = folderImportAvailable();
  const [folder, setFolder] = useState(() => rememberedFolder(library.settings.imports, DEFAULT_GENERATOR_FOLDER));
  const [bundle, setBundle] = useState<ImportBundle | null>(null);
  const [notThere, setNotThere] = useState('');
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  const [ticked, setTicked] = useState<string[]>([]);
  const [done, setDone] = useState('');

  const plan = useMemo(() => (bundle ? planReimport(kind, bundle, library) : null), [bundle, kind, library]);

  const read = async (from: string) => {
    setBusy(true); setNotThere(''); setProblem(''); setDone(''); setBundle(null);
    try {
      const result = await readGeneratorFolder(from);
      setFolder(from);
      setBundle(result.bundle);
      setTicked(defaultTicks(planReimport(kind, result.bundle, library)));
    } catch (error) {
      if (error instanceof GeneratorFolderMissing) setNotThere(error.message);
      else setProblem(error instanceof Error ? error.message : String(error));
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => { if (desktop) void read(folder); }, [kind]); // eslint-disable-line react-hooks/exhaustive-deps

  const chooseOther = async () => {
    try {
      const picked = await chooseGeneratorFolder();
      if (picked) await read(picked);
    } catch (error) {
      setProblem(error instanceof Error ? error.message : String(error));
    }
  };

  const toggle = (item: ReimportItem) => setTicked((current) => (current.includes(item.key) ? current.filter((key) => key !== item.key) : [...current, item.key]));

  const apply = async () => {
    if (!bundle || !plan) return;
    setBusy(true);
    try {
      const result = await applyReimport(getScriptGenStore(), bundle, plan, ticked, folder);
      notifyLibraryChanged();
      const total = result.applied.length;
      setDone(`${total === 0 ? 'Nothing was changed' : `Saved ${total} item${total === 1 ? '' : 's'} from the folder`}${result.leftAlone.length ? `; ${result.leftAlone.length} that differ were left alone` : ''}.`);
      notify(total === 0 ? 'Nothing was changed.' : `Imported ${total} from the folder.`, { tone: 'info' });
      setTicked([]);
    } catch (error) {
      setProblem(`The import failed: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      setBusy(false);
    }
  };

  const shown = plan ? plan.items.filter((item) => item.status !== 'same') : [];
  const count = plan ? plan.items.length : 0;
  const chosen = ticked.filter((key) => shown.some((item) => item.key === key)).length;
  return (
    <section className="sg-card sg-reimport" aria-label={`Import ${info.what} from the generator folder`}>
      <div className="sg-editor__head">
        <h2>Import {info.what} from D:</h2>
        <div className="sg-actions">
          <button type="button" className="app-button app-secondary" onClick={onClose}>Close</button>
        </div>
      </div>
      <p className="sg-hint">Reads <code>{folder}</code> again and shows what it holds. Nothing is saved until you tick items and press the button, and the folder itself is never changed. An item you edited in the app is replaced only if you tick it.</p>
      {!desktop && <p className="sg-warning" role="status">Importing from a folder needs the desktop app.</p>}
      {busy && !plan && <p className="sg-hint" role="status">Reading the folder…</p>}
      {notThere && (
        <div role="alert">
          <p className="sg-warning">{notThere} Nothing was changed.</p>
          <div className="sg-actions">
            <button type="button" className="app-button app-secondary" disabled={busy} onClick={() => { void read(folder); }}>Try again</button>
            <button type="button" className="app-button app-secondary" disabled={busy} onClick={() => { void chooseOther(); }}>Choose another folder…</button>
          </div>
        </div>
      )}
      {problem && <p className="sg-warning" role="alert">{problem}</p>}
      {plan && (
        <>
          <p role="status" className="sg-reimport__summary">
            On D: {count} {info.what}: {plan.counts.new} not in the Library, {plan.counts.same} the same, {plan.counts.changed} differ, {plan.counts.edited} you edited in the app.
          </p>
          {shown.length === 0 && <p className="sg-hint">Nothing to import: the Library already holds all of them as they are on D:.</p>}
          {shown.length > 0 && (
            <ul className="sg-reimport__list">
              {shown.map((item) => (
                <li key={item.key} data-status={item.status}>
                  <label className="sg-chip">
                    <input type="checkbox" checked={ticked.includes(item.key)} disabled={busy} onChange={() => toggle(item)} />
                    <span><strong>{item.name}</strong>{item.type === 'variations' ? ' (variation type)' : ''}: {STATUS_TEXT[item.status]}{item.differs.length ? `. Differs in: ${item.differs.join(', ')}` : ''}</span>
                  </label>
                </li>
              ))}
            </ul>
          )}
          {done && <p className="sg-notice" role="status">{done}</p>}
          <div className="sg-actions">
            <button type="button" className="app-button app-secondary" disabled={busy} onClick={() => { void read(folder); }}>Read again</button>
            <button type="button" className="app-button app-secondary" disabled={busy} onClick={() => { void chooseOther(); }}>Choose another folder…</button>
            <button type="button" className="app-button app-primary" disabled={busy || chosen === 0} onClick={() => { void apply(); }}>{busy ? 'Saving…' : `Import ${chosen} ticked`}</button>
          </div>
        </>
      )}
    </section>
  );
};

export default ReimportCard;
