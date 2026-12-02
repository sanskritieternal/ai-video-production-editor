import React, { useState } from 'react';
import { confirmAction, notify, promptText } from '../../services/appDialogs';
import { musicProblems, newMusicStyle, tagsOf } from '../../scriptgen/music.ts';
import { Field, MasterDetail, OriginNote, useDraft } from './ui';
import { getScriptGenStore, notifyLibraryChanged, type Library } from './useLibrary';

/** The music styles: a list the user edits. A shot's music cue can be filled from one (the words below). */
export const MusicTab: React.FC<{ library: Library }> = ({ library }) => {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = library.music.find((style) => style.id === selectedId) ?? library.music[0] ?? null;
  const [draft, patch, dirty, reset] = useDraft(selected);
  const [moodText, setMoodText] = useState<string | null>(null);
  const store = getScriptGenStore();

  const create = async () => {
    const name = (await promptText('Name of the new music style', { title: 'New music style', placeholder: 'For example Soft flute' }))?.trim();
    if (!name) return;
    const id = await store.music.freeId(name);
    await store.music.put(newMusicStyle(id, name, new Date().toISOString()));
    setSelectedId(id);
    notifyLibraryChanged();
  };
  const duplicate = async () => {
    if (!draft) return;
    const name = `${draft.name} copy`;
    const id = await store.music.freeId(name);
    const stamp = new Date().toISOString();
    await store.music.put({ ...draft, id, name, origin: 'user', edited: false, sourceName: undefined, createdAt: stamp, updatedAt: stamp });
    setSelectedId(id);
    notifyLibraryChanged();
  };
  const save = async () => {
    if (!draft) return;
    const problems = musicProblems(draft);
    if (problems.length) { notify(problems.join(' '), { tone: 'error' }); return; }
    await store.music.saveEdit({ ...draft, moods: moodText === null ? draft.moods : tagsOf(moodText) });
    setMoodText(null);
    notifyLibraryChanged();
    notify(`Saved ${draft.name}.`, { tone: 'info' });
  };
  const remove = async () => {
    if (!draft) return;
    if (!await confirmAction(`Delete the music style "${draft.name}"? Shots that already hold its words keep them.`, { title: 'Delete music style', confirmLabel: 'Delete', danger: true })) return;
    await store.music.remove(draft.id);
    setSelectedId(null);
    notifyLibraryChanged();
  };
  const toggleNiche = (id: string) => {
    if (!draft) return;
    patch({ suitsNiches: draft.suitsNiches.includes(id) ? draft.suitsNiches.filter((entry) => entry !== id) : [...draft.suitsNiches, id] });
  };

  return (
    <MasterDetail
      title="Music styles"
      entries={library.music.map((style) => ({ id: style.id, label: style.name, sub: style.moods.slice(0, 3).join(', '), group: style.group }))}
      selectedId={selected?.id ?? null}
      onSelect={(id) => { setSelectedId(id); setMoodText(null); }}
      onNew={() => { void create(); }}
      newLabel="New style"
      empty="No music styles yet. Add one."
    >
      {!draft ? <p className="sg-hint">Choose a music style on the left, or add a new one.</p> : (
        <>
          <div className="sg-editor__head">
            <h2>{draft.name}</h2>
            <div className="sg-actions">
              <button type="button" className="app-button app-secondary" onClick={() => { void duplicate(); }}>Duplicate</button>
              <button type="button" className="app-button app-secondary" onClick={() => { void remove(); }}>Delete</button>
              <button type="button" className="app-button app-secondary" disabled={!dirty && moodText === null} onClick={() => { reset(); setMoodText(null); }}>Undo changes</button>
              <button type="button" className="app-button app-primary" disabled={!dirty && moodText === null} onClick={() => { void save(); }}>Save</button>
            </div>
          </div>
          <OriginNote origin={draft.origin} edited={draft.edited} sourceName={draft.sourceName} />
          <p className="sg-hint">The old generator folder has no music list. Choosing a style on a shot writes its words into the music cue, which you can still change by hand.</p>
          <div className="sg-grid">
            <Field label="Name"><input className="sg-input" value={draft.name} onChange={(event) => patch({ name: event.target.value })} /></Field>
            <Field label="Id" hint="Fixed once made."><input className="sg-input" value={draft.id} readOnly /></Field>
            <Field label="Group" hint="For example Calm and warm."><input className="sg-input" value={draft.group} onChange={(event) => patch({ group: event.target.value })} /></Field>
            <Field label="Mood tags" hint="Separate with commas.">
              <input className="sg-input" value={moodText ?? draft.moods.join(', ')} onChange={(event) => { setMoodText(event.target.value); }} />
            </Field>
          </div>
          <Field label="Text added to the music cue" wide hint="Style, instruments, tempo, mood. Say no vocals when the music sits under a voice.">
            <textarea className="sg-input sg-textarea" rows={3} value={draft.words} onChange={(event) => patch({ words: event.target.value })} />
          </Field>
          <fieldset className="sg-field sg-field--wide">
            <legend className="sg-field__label">Suggested for niches</legend>
            {library.niches.length === 0 && <span className="sg-hint">No niches in the Library yet.</span>}
            <div className="sg-actions">
              {library.niches.map((niche) => (
                <label key={niche.id}><input type="checkbox" checked={draft.suitsNiches.includes(niche.id)} onChange={() => toggleNiche(niche.id)} /> {niche.name}</label>
              ))}
            </div>
          </fieldset>
        </>
      )}
    </MasterDetail>
  );
};

export default MusicTab;
