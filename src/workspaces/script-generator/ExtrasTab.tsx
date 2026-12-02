import React, { useState } from 'react';
import { confirmAction, notify, promptText } from '../../services/appDialogs';
import { CHECK_AREAS } from '../../scriptgen/packageView.ts';
import { limitsAgeDays } from '../../scriptgen/extraAge.ts';
import type { ExtraDefinition, ExtraLimit, ExtraSection } from '../../scriptgen/types.ts';
import { Field, MasterDetail, OriginNote, useDraft } from './ui';
import { getScriptGenStore, notifyLibraryChanged, type Library } from './useLibrary';

const STALE_DAYS = 90;

/** Read-only: what the built-in checker looks at in every run. It is code in the app, so it changes with the app. */
const BuiltInChecks: React.FC = () => (
  <section className="sg-card">
    <h3>Built-in checks</h3>
    <p className="sg-hint">What the check in step 5 looks at in every run. These are part of the app and cannot be edited here.</p>
    <ul className="sg-checks">
      {CHECK_AREAS.map((area) => <li key={area.name} className="is-ok"><strong>{area.name}:</strong> {area.looksAt}</li>)}
    </ul>
  </section>
);

export const ExtrasTab: React.FC<{ library: Library }> = ({ library }) => {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showChecks, setShowChecks] = useState(false);
  const selected = library.extras.find((extra) => extra.id === selectedId) ?? library.extras[0] ?? null;
  const [draft, patch, dirty, reset] = useDraft(selected);
  const store = getScriptGenStore();

  const create = async () => {
    const name = (await promptText('Name of the new extra', { title: 'New extra', placeholder: 'For example Instagram caption' }))?.trim();
    if (!name) return;
    const id = await store.extras.freeId(name);
    const stamp = new Date().toISOString();
    await store.extras.put({ id, name, origin: 'user', edited: false, createdAt: stamp, updatedAt: stamp, purpose: '', checkedOn: '', limits: [], sections: [], form: '', checkNotes: '' });
    setSelectedId(id);
    notifyLibraryChanged();
  };
  const save = async () => {
    if (!draft) return;
    await store.extras.saveEdit(draft);
    notifyLibraryChanged();
    notify(`Saved ${draft.name}.`, { tone: 'info' });
  };
  const remove = async () => {
    if (!draft) return;
    if (!await confirmAction(`Delete the extra "${draft.name}"?`, { title: 'Delete extra', confirmLabel: 'Delete', danger: true })) return;
    await store.extras.remove(draft.id);
    setSelectedId(null);
    notifyLibraryChanged();
  };

  const setLimit = (index: number, change: Partial<ExtraLimit>) => { if (draft) patch({ limits: draft.limits.map((limit, i) => (i === index ? { ...limit, ...change } : limit)) }); };
  const setSection = (index: number, change: Partial<ExtraSection>) => { if (draft) patch({ sections: draft.sections.map((section, i) => (i === index ? { ...section, ...change } : section)) }); };
  const age = draft ? limitsAgeDays(draft.checkedOn, new Date()) : null;

  return (
    <MasterDetail
      title="Extras"
      entries={library.extras.map((extra) => ({ id: extra.id, label: extra.name, sub: `${extra.sections.length} sections` }))}
      selectedId={selected?.id ?? null}
      onSelect={(id) => { setSelectedId(id); setShowChecks(false); }}
      onNew={() => { void create(); }}
      newLabel="New extra"
      empty="No extras yet. Add one, or import them from the old folder in Generator settings."
      listFooter={<button type="button" className={`app-button ${showChecks ? 'app-primary' : 'app-secondary'}`} onClick={() => setShowChecks((open) => !open)}>Built-in checks ({CHECK_AREAS.length})</button>}
    >
      {showChecks ? <BuiltInChecks /> : !draft ? <p className="sg-hint">Choose an extra on the left, or add a new one.</p> : (
        <>
          <div className="sg-editor__head">
            <h2>{draft.name}</h2>
            <div className="sg-actions">
              <button type="button" className="app-button app-secondary" onClick={() => { void remove(); }}>Delete</button>
              <button type="button" className="app-button app-secondary" disabled={!dirty} onClick={reset}>Undo changes</button>
              <button type="button" className="app-button app-primary" disabled={!dirty} onClick={() => { void save(); }}>Save</button>
            </div>
          </div>
          <OriginNote origin={draft.origin} edited={draft.edited} sourceName={draft.sourceName} />
          <p className="sg-hint">Used when the brief says <code>extras: {draft.id}</code>. The builder with ready-made checks comes with the extras step; for now you can edit the limits, the rules and the form.</p>
          <div className="sg-grid">
            <Field label="Name"><input className="sg-input" value={draft.name} onChange={(event) => patch({ name: event.target.value })} /></Field>
            <Field label="Limits last checked on" hint={age === null ? 'Not recorded.' : age > STALE_DAYS ? `${age} days ago. Check the limits again.` : `${age} days ago.`}>
              <input className="sg-input" type="date" value={draft.checkedOn} onChange={(event) => patch({ checkedOn: event.target.value })} />
            </Field>
          </div>
          {age !== null && age > STALE_DAYS && <p className="sg-warning" role="status">These limits were last checked {age} days ago. Platforms change their rules; check them again and update the date.</p>}
          <Field label="What it is for" wide><textarea className="sg-input sg-textarea" rows={2} value={draft.purpose} onChange={(event) => patch({ purpose: event.target.value })} /></Field>

          <div className="sg-editor__head"><h3>Platform limits</h3><button type="button" className="app-button app-secondary" onClick={() => patch({ limits: [...draft.limits, { item: '', limit: '', source: '' }] })}>Add limit</button></div>
          <div className="sg-table-wrap">
            <table className="sg-table">
              <thead><tr><th>Item</th><th>Limit</th><th>Source</th><th aria-label="Remove" /></tr></thead>
              <tbody>
                {draft.limits.map((limit, index) => (
                  <tr key={index}>
                    <td><input className="sg-input" aria-label={`Limit ${index + 1} item`} value={limit.item} onChange={(event) => setLimit(index, { item: event.target.value })} /></td>
                    <td><input className="sg-input" aria-label={`Limit ${index + 1} value`} value={limit.limit} onChange={(event) => setLimit(index, { limit: event.target.value })} /></td>
                    <td><input className="sg-input" aria-label={`Limit ${index + 1} source`} value={limit.source} onChange={(event) => setLimit(index, { source: event.target.value })} /></td>
                    <td><button type="button" className="app-button app-secondary" aria-label={`Remove limit ${index + 1}`} onClick={() => patch({ limits: draft.limits.filter((_, i) => i !== index) })}>✕</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="sg-editor__head"><h3>Sections and their rules</h3><button type="button" className="app-button app-secondary" onClick={() => patch({ sections: [...draft.sections, { name: 'New section', rules: '' }] })}>Add section</button></div>
          {draft.sections.map((section, index) => (
            <div key={index} className="sg-card">
              <div className="sg-editor__head">
                <input className="sg-input" aria-label={`Section ${index + 1} name`} value={section.name} onChange={(event) => setSection(index, { name: event.target.value })} />
                <button type="button" className="app-button app-secondary" aria-label={`Remove section ${index + 1}`} onClick={() => patch({ sections: draft.sections.filter((_, i) => i !== index) })}>Remove</button>
              </div>
              <textarea className="sg-input sg-textarea" rows={4} aria-label={`Section ${index + 1} rules`} value={section.rules} onChange={(event) => setSection(index, { rules: event.target.value })} />
            </div>
          ))}

          <Field label="The form the AI fills (kept as written)" wide><textarea className="sg-input sg-textarea sg-mono" rows={10} value={draft.form} onChange={(event) => patch({ form: event.target.value })} /></Field>
          <Field label="What the checker tests (notes)" wide><textarea className="sg-input sg-textarea" rows={5} value={draft.checkNotes} onChange={(event) => patch({ checkNotes: event.target.value })} /></Field>
        </>
      )}
    </MasterDetail>
  );
};

export default ExtrasTab;
