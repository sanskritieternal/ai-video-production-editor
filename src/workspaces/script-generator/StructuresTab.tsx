import React, { useState } from 'react';
import { confirmAction, notify, promptText } from '../../services/appDialogs';
import { checkBeats } from '../../scriptgen/beatChecks.ts';
import { runsUsing } from '../../scriptgen/libraryUse.ts';
import { copyName, structureSaveProblems, suggestedNicheChips, toggleSuggested } from '../../scriptgen/libraryEdit.ts';
import { CARD_KINDS, DEFAULT_FRAME_RULES, type Beat, type CardKind, type FrameRules } from '../../scriptgen/types.ts';
import { Field, MasterDetail, OriginNote, UsedByRuns, useDraft } from './ui';
import { getScriptGenStore, notifyLibraryChanged, type Library } from './useLibrary';

const emptyBeat = (): Beat => ({ name: 'New beat', shareMin: 5, shareMax: 10, chapters: '1', card: 'none', mustDo: '' });

const FramePanel: React.FC<{ rules: FrameRules }> = ({ rules }) => {
  const [draft, setDraft] = useState<FrameRules>(rules);
  const [dirty, setDirty] = useState(false);
  React.useEffect(() => { setDraft(rules); setDirty(false); }, [rules]);
  const store = getScriptGenStore();
  const save = async () => {
    const settings = await store.getSettings();
    await store.saveSettings({ ...settings, frameRules: draft });
    notifyLibraryChanged();
    notify('Saved the frame rules.', { tone: 'info' });
  };
  return (
    <section className="sg-card">
      <div className="sg-editor__head">
        <h3>Frame rules (one set for every structure)</h3>
        <div className="sg-actions">
          <button type="button" className="app-button app-secondary" onClick={() => { setDraft(DEFAULT_FRAME_RULES); setDirty(true); }}>Reset to the generator's wording</button>
          <button type="button" className="app-button app-primary" disabled={!dirty} onClick={() => { void save(); }}>Save</button>
        </div>
      </div>
      <p className="sg-hint">The four card values are fixed because the importer and checker depend on them. The generator reads "Applies to films of" (the shortest film that gets the frame), "Shots one card takes" (how long a card lasts when the brief gives it no seconds) and the wording of a card you changed (it becomes that card's ACTION line). The "Where" column is a note: the structure decides where cards go.</p>
      <table className="sg-table">
        <thead><tr><th>Card</th><th>What is added</th><th>Where</th></tr></thead>
        <tbody>
          {draft.rules.map((rule, index) => (
            <tr key={rule.card}>
              <td><code>{rule.card}</code></td>
              <td><input className="sg-input" value={rule.added} onChange={(event) => { setDraft({ ...draft, rules: draft.rules.map((entry, i) => (i === index ? { ...entry, added: event.target.value } : entry)) }); setDirty(true); }} /></td>
              <td><input className="sg-input" value={rule.where} onChange={(event) => { setDraft({ ...draft, rules: draft.rules.map((entry, i) => (i === index ? { ...entry, where: event.target.value } : entry)) }); setDirty(true); }} /></td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="sg-grid">
        <Field label="Applies to films of (seconds or more)"><input className="sg-input" type="number" min={0} value={draft.minSeconds} onChange={(event) => { setDraft({ ...draft, minSeconds: Number(event.target.value) || 0 }); setDirty(true); }} /></Field>
        <Field label="Shots one card takes"><input className="sg-input" type="number" min={1} value={draft.shotsPerCard} onChange={(event) => { setDraft({ ...draft, shotsPerCard: Math.max(1, Number(event.target.value) || 1) }); setDirty(true); }} /></Field>
      </div>
    </section>
  );
};

export const StructuresTab: React.FC<{ library: Library; onOpenRun?: (runId: string) => void }> = ({ library, onOpenRun }) => {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showFrame, setShowFrame] = useState(false);
  const selected = library.structures.find((structure) => structure.id === selectedId) ?? library.structures[0] ?? null;
  const [draft, patch, dirty, reset] = useDraft(selected);
  const store = getScriptGenStore();

  const create = async () => {
    const name = (await promptText('Name of the new structure', { title: 'New structure', placeholder: 'For example Interview' }))?.trim();
    if (!name) return;
    const id = await store.structures.freeId(name);
    const stamp = new Date().toISOString();
    await store.structures.put({ id, name, origin: 'user', edited: false, createdAt: stamp, updatedAt: stamp, description: '', alsoSuggestedFor: [], beats: [{ ...emptyBeat(), name: 'Hook', shareMin: 4, shareMax: 6 }, { ...emptyBeat(), name: 'Close', shareMin: 5, shareMax: 6, card: 'end' }] });
    setSelectedId(id);
    notifyLibraryChanged();
  };
  const duplicate = async () => {
    if (!draft) return;
    const name = copyName(draft.name, library.structures.map((structure) => structure.name));
    const id = await store.structures.freeId(name);
    const stamp = new Date().toISOString();
    await store.structures.put({ ...draft, id, name, origin: 'user', edited: false, sourceName: undefined, createdAt: stamp, updatedAt: stamp });
    setSelectedId(id);
    notifyLibraryChanged();
  };
  const problems = draft ? structureSaveProblems(draft.beats) : [];
  const save = async () => {
    if (!draft) return;
    if (problems.length) { notify(`Not saved: ${problems.join('; ')}.`, { tone: 'warning' }); return; }
    await store.structures.saveEdit(draft);
    notifyLibraryChanged();
    notify(`Saved ${draft.name}.`, { tone: 'info' });
  };
  const remove = async () => {
    if (!draft) return;
    const users = library.niches.filter((niche) => niche.defaultStructureId === draft.id).map((niche) => niche.name);
    const warning = users.length ? ` ${users.length} niche(s) use it as their default: ${users.slice(0, 5).join(', ')}${users.length > 5 ? ' ...' : ''}.` : '';
    if (!await confirmAction(`Delete the structure "${draft.name}"?${warning} Runs already made keep their own copy.`, { title: 'Delete structure', confirmLabel: 'Delete', danger: true })) return;
    await store.structures.remove(draft.id);
    setSelectedId(null);
    notifyLibraryChanged();
  };

  const setBeat = (index: number, change: Partial<Beat>) => { if (draft) patch({ beats: draft.beats.map((beat, i) => (i === index ? { ...beat, ...change } : beat)) }); };
  const moveBeat = (index: number, by: number) => {
    if (!draft) return;
    const target = index + by;
    if (target < 0 || target >= draft.beats.length) return;
    const beats = [...draft.beats];
    [beats[index], beats[target]] = [beats[target], beats[index]];
    patch({ beats });
  };
  const defaultFor = (id: string) => library.niches.filter((niche) => niche.defaultStructureId === id).map((niche) => niche.name);

  return (
    <MasterDetail
      title="Structures"
      entries={library.structures.map((structure) => ({ id: structure.id, label: structure.name, sub: `${structure.beats.length} beats${defaultFor(structure.id).length ? ' · default' : ''}` }))}
      selectedId={selected?.id ?? null}
      onSelect={(id) => { setSelectedId(id); setShowFrame(false); }}
      onNew={() => { void create(); }}
      newLabel="New structure"
      empty="No structures yet. Add one, or import them from the old folder in Generator settings."
      listFooter={<button type="button" className={`app-button ${showFrame ? 'app-primary' : 'app-secondary'}`} onClick={() => setShowFrame((open) => !open)}>Frame rules</button>}
    >
      {showFrame ? <FramePanel rules={library.settings.frameRules} /> : !draft ? <p className="sg-hint">Choose a structure on the left, or add a new one.</p> : (
        <>
          <div className="sg-editor__head">
            <h2>{draft.name}</h2>
            <div className="sg-actions">
              <button type="button" className="app-button app-secondary" onClick={() => { void duplicate(); }}>Duplicate</button>
              <button type="button" className="app-button app-secondary" onClick={() => { void remove(); }}>Delete</button>
              <button type="button" className="app-button app-secondary" disabled={!dirty} onClick={reset}>Undo changes</button>
              <button type="button" className="app-button app-primary" disabled={!dirty || problems.length > 0} title={problems.length ? `Fix the checks first: ${problems.join('; ')}` : ''} onClick={() => { void save(); }}>Save</button>
            </div>
          </div>
          <OriginNote origin={draft.origin} edited={draft.edited} sourceName={draft.sourceName} />
          <div className="sg-grid">
            <Field label="Name"><input className="sg-input" value={draft.name} onChange={(event) => patch({ name: event.target.value })} /></Field>
            <Field label="Id" hint="Used in the brief (for example structure: Story_Arc). Fixed once made."><input className="sg-input" value={draft.id} readOnly /></Field>
          </div>
          <Field label="What it is for" wide><textarea className="sg-input sg-textarea" rows={2} value={draft.description} onChange={(event) => patch({ description: event.target.value })} /></Field>
          <div className="sg-editor__head"><h3>Beats</h3><button type="button" className="app-button app-secondary" onClick={() => patch({ beats: [...draft.beats, emptyBeat()] })}>Add beat</button></div>
          <div className="sg-table-wrap">
            <table className="sg-table sg-beats">
              <thead><tr><th>#</th><th>Beat</th><th>Share % from</th><th>to</th><th>Chapters</th><th>Card</th><th>What it must do</th><th aria-label="Move or remove" /></tr></thead>
              <tbody>
                {draft.beats.map((beat, index) => (
                  <tr key={index}>
                    <td>{index + 1}</td>
                    <td><input className="sg-input" aria-label={`Beat ${index + 1} name`} value={beat.name} onChange={(event) => setBeat(index, { name: event.target.value })} /></td>
                    <td><input className="sg-input sg-num" type="number" min={0} aria-label={`Beat ${index + 1} minimum share`} value={beat.shareMin} onChange={(event) => setBeat(index, { shareMin: Number(event.target.value) || 0 })} /></td>
                    <td><input className="sg-input sg-num" type="number" min={0} aria-label={`Beat ${index + 1} maximum share`} value={beat.shareMax} onChange={(event) => setBeat(index, { shareMax: Number(event.target.value) || 0 })} /></td>
                    <td>
                      <select className="sg-input" aria-label={`Beat ${index + 1} chapters`} value={beat.chapters} onChange={(event) => setBeat(index, { chapters: event.target.value as Beat['chapters'] })}>
                        <option value="1">1</option><option value="1+">1+</option>
                      </select>
                    </td>
                    <td>
                      <select className="sg-input" aria-label={`Beat ${index + 1} card`} value={beat.card} onChange={(event) => setBeat(index, { card: event.target.value as CardKind })}>
                        {CARD_KINDS.map((kind) => <option key={kind} value={kind}>{kind}</option>)}
                      </select>
                    </td>
                    <td><input className="sg-input" aria-label={`Beat ${index + 1} must do`} value={beat.mustDo} onChange={(event) => setBeat(index, { mustDo: event.target.value })} /></td>
                    <td className="sg-row-actions">
                      <button type="button" className="app-button app-secondary" aria-label={`Move beat ${index + 1} up`} disabled={index === 0} onClick={() => moveBeat(index, -1)}>↑</button>
                      <button type="button" className="app-button app-secondary" aria-label={`Move beat ${index + 1} down`} disabled={index === draft.beats.length - 1} onClick={() => moveBeat(index, 1)}>↓</button>
                      <button type="button" className="app-button app-secondary" aria-label={`Remove beat ${index + 1}`} onClick={() => patch({ beats: draft.beats.filter((_, i) => i !== index) })}>✕</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul className="sg-checks">
            {checkBeats(draft.beats).map((check) => <li key={check.text} className={check.ok ? 'is-ok' : 'is-bad'}>{check.ok ? 'ok' : '!'} {check.text}</li>)}
          </ul>
          {problems.length > 0 && <p className="sg-warning" role="alert">This structure cannot be saved until every check above is ok.</p>}
          <p className="sg-hint"><strong>Default for:</strong> {defaultFor(draft.id).join(', ') || 'no niche (set the default on the niche page)'}.</p>
          <UsedByRuns uses={runsUsing(library.runs, 'structure', draft.id)} onOpen={(id) => onOpenRun?.(id)} />
          <Field label="Also suggested for" wide hint="Click a niche to add or remove it. The structure is offered first for its default niches, then for these.">
            <div className="sg-chips" role="group" aria-label="Also suggested for">
              {suggestedNicheChips(library.niches, draft.alsoSuggestedFor).map((chip) => (
                <button key={chip.id} type="button" className="sg-chip" aria-pressed={chip.on} title={chip.known ? '' : 'This entry matches no niche of the Library; click to remove it'} onClick={() => patch({ alsoSuggestedFor: toggleSuggested(library.niches, draft.alsoSuggestedFor, chip.id) })}>
                  {chip.on ? '✓ ' : ''}{chip.name}{chip.known ? '' : ' (not in the Library)'}
                </button>
              ))}
            </div>
          </Field>
        </>
      )}
    </MasterDetail>
  );
};

export default StructuresTab;
