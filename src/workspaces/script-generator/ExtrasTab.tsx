import React, { useEffect, useState } from 'react';
import { confirmAction, notify, promptText } from '../../services/appDialogs';
import { CHECK_AREAS } from '../../scriptgen/packageView.ts';
import { limitsAgeDays } from '../../scriptgen/extraAge.ts';
import { definitionProblems, hasForm, newSection } from '../../scriptgen/extraBuilder.ts';
import { isYoutubeId } from '../../scriptgen/extraIds.ts';
import { copyName } from '../../scriptgen/libraryEdit.ts';
import { LIMITS_STALE_DAYS, YOUTUBE_LIMIT_FIELDS, limitProblems, limitsAreCustom, limitsFrom, staleLimitsText, withDefaultLimits, withLimit, youtubeDefinitionOf, type LimitField } from '../../scriptgen/extraLimits.ts';
import type { ExtraDefinition, ExtraLimit, ExtraSection } from '../../scriptgen/types.ts';
import ExtraSectionEditor from './ExtraSectionEditor';
import { Field, MasterDetail, OriginNote, useDraft } from './ui';
import { getScriptGenStore, notifyLibraryChanged, type Library } from './useLibrary';

/** One number of the limits. It keeps what you type until you leave the box, and only a whole number inside the range reaches the extra. */
const LimitNumber: React.FC<{ field: LimitField; value: number; onChange: (value: number) => void }> = ({ field, value, onChange }) => {
  const [text, setText] = useState<string | null>(null);
  useEffect(() => { setText(null); }, [value]); // a number that changed from outside (Undo, Use the generator's numbers) replaces what was typed
  const shown = text ?? String(value);
  const parsed = shown.trim() === '' ? Number.NaN : Number(shown);
  const valid = Number.isInteger(parsed) && parsed >= field.min && parsed <= field.max;
  return (
    <label className="sg-field">
      <span className="sg-field__label">{field.label}</span>
      <input className="sg-input sg-num sg-num--limit" type="number" min={field.min} max={field.max} step={1} aria-label={field.label} aria-invalid={!valid} value={shown}
        onChange={(event) => { setText(event.target.value); const n = Number(event.target.value); if (event.target.value.trim() !== '' && Number.isInteger(n) && n >= field.min && n <= field.max) onChange(n); }}
        onBlur={() => setText(null)} />
      <span className="sg-hint">{field.unit}</span>
      {!valid && <span className="sg-warning" role="alert">A whole number from {field.min} to {field.max}.</span>}
    </label>
  );
};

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
  const duplicate = async () => {
    if (!draft) return;
    const name = copyName(draft.name, library.extras.map((extra) => extra.name));
    const id = await store.extras.freeId(name);
    const stamp = new Date().toISOString();
    await store.extras.put({ ...draft, id, name, origin: 'user', edited: false, sourceName: undefined, createdAt: stamp, updatedAt: stamp });
    setSelectedId(id);
    notifyLibraryChanged();
    notify(`Made ${name}.`, { tone: 'info' });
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
  /** A section as the builder changed it, without the keys that were emptied (a missing limit is no key, not an undefined one). */
  const replaceSection = (index: number, next: ExtraSection) => {
    if (!draft) return;
    const clean = Object.fromEntries(Object.entries(next).filter(([, value]) => value !== undefined)) as unknown as ExtraSection;
    patch({ sections: draft.sections.map((section, i) => (i === index ? clean : section)) });
  };
  const moveSection = (index: number, direction: -1 | 1) => {
    if (!draft) return;
    const to = index + direction;
    if (to < 0 || to >= draft.sections.length) return;
    const sections = [...draft.sections];
    [sections[index], sections[to]] = [sections[to], sections[index]];
    patch({ sections });
  };
  const age = draft ? limitsAgeDays(draft.checkedOn, new Date()) : null;
  const isYoutube = Boolean(draft && youtubeDefinitionOf([draft])?.id === draft.id);
  /** The extra that is built into the app (its form and checks are code); every other extra is made from sections. */
  const builtIn = Boolean(draft && isYoutubeId(draft.id));
  const buildProblems = draft && !builtIn ? definitionProblems(draft) : [];
  const limits = limitsFrom(draft?.limitNumbers);
  const problems = isYoutube ? limitProblems(limits) : [];
  const stale = draft ? staleLimitsText(draft.checkedOn, new Date(), `The limits of ${draft.name}`) : null;
  const setNumber = (field: LimitField, value: number) => { if (!draft) return; const next = withLimit(draft, field.key, value); patch({ limitNumbers: next.limitNumbers, checkedOn: next.checkedOn }); };
  const useDefaults = () => { if (!draft) return; const next = withDefaultLimits(draft); patch({ limitNumbers: next.limitNumbers, checkedOn: next.checkedOn }); };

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
              <button type="button" className="app-button app-secondary" onClick={() => { void duplicate(); }}>Duplicate</button>
              <button type="button" className="app-button app-secondary" onClick={() => { void remove(); }}>Delete</button>
              <button type="button" className="app-button app-secondary" disabled={!dirty} onClick={reset}>Undo changes</button>
              <button type="button" className="app-button app-primary" disabled={!dirty || buildProblems.length > 0} title={buildProblems.length ? 'Fix the problems under Sections first' : ''} onClick={() => { void save(); }}>Save</button>
            </div>
          </div>
          <OriginNote origin={draft.origin} edited={draft.edited} sourceName={draft.sourceName} />
          <p className="sg-hint">Used when the brief says <code>extras: {draft.id}</code> (tick it in step 1), and written in step 6.{isYoutube ? ' The numbers below are what the check reads: change one, save, and the next check uses it.' : ''}</p>
          <div className="sg-grid">
            <Field label="Name"><input className="sg-input" value={draft.name} onChange={(event) => patch({ name: event.target.value })} /></Field>
            <Field label="Limits last checked on" hint={age === null ? 'Not recorded.' : age > LIMITS_STALE_DAYS ? `${age} days ago. Check the limits again.` : `${age} days ago. Changing a number below sets it to today.`}>
              <input className="sg-input" type="date" value={draft.checkedOn} onChange={(event) => patch({ checkedOn: event.target.value })} />
            </Field>
          </div>
          {stale && <p className="sg-warning" role="status">{stale}</p>}
          <Field label="What it is for" wide><textarea className="sg-input sg-textarea" rows={2} value={draft.purpose} onChange={(event) => patch({ purpose: event.target.value })} /></Field>

          {isYoutube && (
            <section className="sg-card" aria-label="Numbers the check reads">
              <div className="sg-editor__head"><h3>Numbers the check reads</h3>
                <button type="button" className="app-button app-secondary" disabled={!limitsAreCustom(limits)} title="Put back the numbers of the generator's own checker" onClick={useDefaults}>Use the generator's numbers</button></div>
              <div className="sg-limit-grid">{YOUTUBE_LIMIT_FIELDS.map((field) => <LimitNumber key={field.key} field={field} value={limits[field.key]} onChange={(value) => setNumber(field, value)} />)}</div>
              {problems.map((problem) => <p key={problem} className="sg-warning" role="status">{problem}</p>)}
              <p className="sg-hint">The first chapter is always at 00:00 and the times must rise; those are YouTube's rules, not numbers.</p>
            </section>
          )}
          <div className="sg-editor__head"><h3>Platform limits and their sources</h3><button type="button" className="app-button app-secondary" onClick={() => patch({ limits: [...draft.limits, { item: '', limit: '', source: '' }] })}>Add limit</button></div>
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

          {builtIn ? (
            <>
              <div className="sg-editor__head"><h3>Sections and their rules</h3><button type="button" className="app-button app-secondary" onClick={() => patch({ sections: [...draft.sections, { name: 'New section', rules: '' }] })}>Add section</button></div>
              <p className="sg-hint">The YouTube form and its checks are built into the app. These rules describe the old generator's own form, kept for reading; the numbers above are what the check reads.</p>
              {draft.sections.map((section, index) => (
                <div key={index} className="sg-card">
                  <div className="sg-editor__head">
                    <input className="sg-input" aria-label={`Section ${index + 1} name`} value={section.name} onChange={(event) => setSection(index, { name: event.target.value })} />
                    <button type="button" className="app-button app-secondary" aria-label={`Remove section ${index + 1}`} onClick={() => patch({ sections: draft.sections.filter((_, i) => i !== index) })}>Remove</button>
                  </div>
                  <textarea className="sg-input sg-textarea" rows={4} aria-label={`Section ${index + 1} rules`} value={section.rules} onChange={(event) => setSection(index, { rules: event.target.value })} />
                </div>
              ))}
            </>
          ) : (
            <>
              <div className="sg-editor__head"><h3>Sections (the form of step 6, in order)</h3><button type="button" className="app-button app-secondary" onClick={() => patch({ sections: [...draft.sections, newSection('')] })}>Add section</button></div>
              {!hasForm(draft) && <p className="sg-hint">Add a section and choose its kind to make this extra a form in step 6. Until a section has a kind it is only a description.</p>}
              {buildProblems.map((problem) => <p key={problem} className="sg-warning" role="status">{problem}</p>)}
              {draft.sections.map((section, index) => (
                <ExtraSectionEditor key={index} section={section} index={index} total={draft.sections.length} onChange={(next) => replaceSection(index, next)}
                  onRemove={() => patch({ sections: draft.sections.filter((_, i) => i !== index) })} onMove={(direction) => moveSection(index, direction)} />
              ))}
              <p className="sg-hint">The checks are chosen for each section from a fixed menu: length, no leftover placeholder, times that match the shots, links only from the bible's sources. "No facts that are not in the research" is a rule the model is told in every draft; the app cannot check it by code.</p>
            </>
          )}

          <Field label="The form the AI fills (kept as written)" wide><textarea className="sg-input sg-textarea sg-mono" rows={10} value={draft.form} onChange={(event) => patch({ form: event.target.value })} /></Field>
          <Field label="What the checker tests (notes)" wide><textarea className="sg-input sg-textarea" rows={5} value={draft.checkNotes} onChange={(event) => patch({ checkNotes: event.target.value })} /></Field>
        </>
      )}
    </MasterDetail>
  );
};

export default ExtrasTab;
