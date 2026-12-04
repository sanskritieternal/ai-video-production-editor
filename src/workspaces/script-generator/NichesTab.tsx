import React, { useState } from 'react';
import { confirmAction, notify, promptText } from '../../services/appDialogs';
import { runsUsing } from '../../scriptgen/libraryUse.ts';
import { NICHE_SECTIONS, type Niche, type NicheSectionKey } from '../../scriptgen/types.ts';
import { BibleRulesBox } from './BibleRulesBox';
import { Field, LinesBox, MasterDetail, OriginNote, UsedByRuns, useDraft } from './ui';
import { getScriptGenStore, notifyLibraryChanged, type Library } from './useLibrary';

const emptyNiche = (id: string, name: string): Niche => {
  const stamp = new Date().toISOString();
  return {
    id, name, origin: 'user', edited: false, createdAt: stamp, updatedAt: stamp, defaultStructureId: '',
    sections: Object.fromEntries(NICHE_SECTIONS.map((info) => [info.key, []])) as Record<NicheSectionKey, string[]>,
  };
};

export const NichesTab: React.FC<{ library: Library; onOpenRun?: (runId: string) => void }> = ({ library, onOpenRun }) => {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = library.niches.find((niche) => niche.id === selectedId) ?? library.niches[0] ?? null;
  const [draft, patch, dirty, reset] = useDraft(selected);
  const store = getScriptGenStore();

  const create = async () => {
    const name = (await promptText('Name of the new niche', { title: 'New niche', placeholder: 'For example Wildlife' }))?.trim();
    if (!name) return;
    const id = await store.niches.freeId(name);
    await store.niches.put(emptyNiche(id, name));
    setSelectedId(id);
    notifyLibraryChanged();
  };
  const duplicate = async () => {
    if (!draft) return;
    const name = `${draft.name} copy`;
    const id = await store.niches.freeId(name);
    const stamp = new Date().toISOString();
    await store.niches.put({ ...draft, id, name, origin: 'user', edited: false, sourceName: undefined, createdAt: stamp, updatedAt: stamp });
    setSelectedId(id);
    notifyLibraryChanged();
  };
  const save = async () => {
    if (!draft) return;
    await store.niches.saveEdit(draft);
    notifyLibraryChanged();
    notify(`Saved ${draft.name}.`, { tone: 'info' });
  };
  const remove = async () => {
    if (!draft) return;
    if (!await confirmAction(`Delete the niche "${draft.name}"? Runs already made keep their own copy of its rules.`, { title: 'Delete niche', confirmLabel: 'Delete', danger: true })) return;
    await store.niches.remove(draft.id);
    setSelectedId(null);
    notifyLibraryChanged();
  };

  const usedBy = (id: string) => library.structures.filter((structure) => structure.alsoSuggestedFor.includes(id)).map((structure) => structure.name);
  const knownStructure = draft ? library.structures.some((structure) => structure.id === draft.defaultStructureId) : true;

  return (
    <MasterDetail
      title="Niches"
      entries={library.niches.map((niche) => ({ id: niche.id, label: niche.name, sub: niche.defaultStructureId || 'no structure' }))}
      selectedId={selected?.id ?? null}
      onSelect={setSelectedId}
      onNew={() => { void create(); }}
      newLabel="New niche"
      empty="No niches yet. Add one, or import them from the old folder in Generator settings."
    >
      {!draft ? <p className="sg-hint">Choose a niche on the left, or add a new one.</p> : (
        <>
          <div className="sg-editor__head">
            <h2>{draft.name}</h2>
            <div className="sg-actions">
              <button type="button" className="app-button app-secondary" onClick={() => { void duplicate(); }}>Duplicate</button>
              <button type="button" className="app-button app-secondary" onClick={() => { void remove(); }}>Delete</button>
              <button type="button" className="app-button app-secondary" disabled={!dirty} onClick={reset}>Undo changes</button>
              <button type="button" className="app-button app-primary" disabled={!dirty} onClick={() => { void save(); }}>Save</button>
            </div>
          </div>
          <OriginNote origin={draft.origin} edited={draft.edited} sourceName={draft.sourceName} />
          <div className="sg-grid">
            <Field label="Name"><input className="sg-input" value={draft.name} onChange={(event) => patch({ name: event.target.value })} /></Field>
            <Field label="Default structure" hint="Set here and nowhere else. The brief can still choose another.">
              <select className="sg-input" value={draft.defaultStructureId} onChange={(event) => patch({ defaultStructureId: event.target.value })}>
                <option value="">None chosen</option>
                {!knownStructure && draft.defaultStructureId && <option value={draft.defaultStructureId}>{draft.defaultStructureId} (not in the Library)</option>}
                {library.structures.map((structure) => <option key={structure.id} value={structure.id}>{structure.name}</option>)}
              </select>
            </Field>
          </div>
          {NICHE_SECTIONS.map((info) => (info.key === 'bible' ? (
            <BibleRulesBox
              key={`${draft.id}:${info.key}`}
              value={draft.sections.bible}
              onChange={(next) => patch({ sections: { ...draft.sections, bible: next } })}
            />
          ) : (
            <LinesBox
              key={`${draft.id}:${info.key}`}
              label={info.label}
              hint={`${info.help} One line each.`}
              value={draft.sections[info.key]}
              rows={info.key === 'useWhen' ? 2 : 4}
              addLabel={info.key === 'must' || info.key === 'never' ? 'Add a rule' : undefined}
              onChange={(next) => patch({ sections: { ...draft.sections, [info.key]: next } })}
            />
          )))}
          <UsedByRuns uses={runsUsing(library.runs, 'niche', draft.id)} onOpen={(id) => onOpenRun?.(id)} />
          <p className="sg-hint">
            Editing a niche changes new runs only; a run keeps the rules it started with.
            {usedBy(draft.id).length > 0 && ` Also suggested by: ${usedBy(draft.id).join(', ')}.`}
          </p>
        </>
      )}
    </MasterDetail>
  );
};

export default NichesTab;
