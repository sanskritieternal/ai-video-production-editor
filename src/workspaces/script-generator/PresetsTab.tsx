import React, { useState } from 'react';
import { notify } from '../../services/appDialogs';
import { PRESET_FIELDS, unknownPresetUses, withAlias } from '../../scriptgen/presetAliases.ts';
import { describePresetUse, presetUses } from '../../scriptgen/libraryEdit.ts';
import { getScriptGenStore, notifyLibraryChanged, type Library } from './useLibrary';
import {
  CAMERA_MOVEMENT_PRESETS, CAMERA_PRESET_OPTIONS, LENS_PRESET_OPTIONS, LIGHTING_PRESET_OPTIONS, SHOT_TYPE_PRESET_OPTIONS, type PresetOption,
} from '../../data/shotPresetIds.ts';

type Row = PresetOption & { prompt?: string };
const TABS: Array<{ key: string; label: string; rows: Row[]; hasPrompt?: boolean; field: string }> = [
  { key: 'camera', label: 'Camera', rows: CAMERA_PRESET_OPTIONS, field: 'cameraPresetId' },
  { key: 'lens', label: 'Lens', rows: LENS_PRESET_OPTIONS, field: 'lensPresetId' },
  { key: 'movement', label: 'Camera movement', rows: CAMERA_MOVEMENT_PRESETS, hasPrompt: true, field: 'cameraMovementPreset' },
  { key: 'shotType', label: 'Shot type', rows: SHOT_TYPE_PRESET_OPTIONS, field: 'shotTypePresetId' },
  { key: 'lighting', label: 'Lighting', rows: LIGHTING_PRESET_OPTIONS, field: 'lightingPresetId' },
];

/** The label-to-id tables as plain text, for an agent or a note (the same facts PRESET_IDS.md held). */
export const presetIdsAsText = (): string => TABS.map((tab) => [
  `${tab.label} (${tab.field})`,
  ...tab.rows.map((row) => `  ${row.id}  =  ${row.label}`),
].join('\n')).join('\n\n');

/** One id the app does not have: pick the app preset that stands in for it. Nothing in the runs changes; the id is rewritten before the check. */
const ReplaceRow: React.FC<{ field: string; id: string; where?: string; onReplace: (id: string, to: string) => void }> = ({ field, id, where, onReplace }) => {
  const options = PRESET_FIELDS.find((entry) => entry.field === field)?.options ?? [];
  const [to, setTo] = useState('');
  return (
    <tr>
      <td><code>{id}</code></td>
      <td>{PRESET_FIELDS.find((entry) => entry.field === field)?.label}</td>
      <td>{where || ''}</td>
      <td>
        <select className="sg-input" aria-label={`Replace ${id} with`} value={to} onChange={(event) => setTo(event.target.value)}>
          <option value="">Pick an app preset</option>
          {options.map((option) => <option key={option.id} value={option.id}>{option.label} ({option.id})</option>)}
        </select>
      </td>
      <td><button type="button" className="app-button app-secondary" disabled={!to} onClick={() => onReplace(id, to)}>Replace</button></td>
    </tr>
  );
};

/** Preset ids the shots hold that the app does not have, and the replacements chosen for them. */
const Replacements: React.FC<{ library: Library }> = ({ library }) => {
  const aliases = library.settings.presetAliases ?? {};
  const unknown = unknownPresetUses(library.runs, aliases);
  const [typed, setTyped] = useState('');
  const [typedField, setTypedField] = useState(PRESET_FIELDS[1].field);
  const save = async (from: string, to: string | null) => {
    try {
      const store = getScriptGenStore();
      const settings = await store.getSettings();
      await store.saveSettings({ ...settings, presetAliases: withAlias(settings.presetAliases, from.trim(), to) });
      notifyLibraryChanged();
      notify(to ? `"${from}" now stands in as "${to}" when the shots are checked.` : `Removed the replacement for "${from}".`, { tone: 'info' });
    } catch (error) { notify(error instanceof Error ? error.message : String(error), { tone: 'error' }); }
  };
  const where = (use: ReturnType<typeof unknownPresetUses>[number]) => use.runs.map((run) => `${run.runName} (${run.shots.length} shot${run.shots.length === 1 ? '' : 's'})`).join(', ');
  return (
    <section className="sg-card" data-testid="preset-replace">
      <h3>Replace an id the app does not have</h3>
      <p className="sg-hint">A shot may hold an id such as <code>golden_hour</code> that is not one of the lists above. Pick the app preset that should stand in for it. The shot step and the check then read the real id; your runs and files are not changed.</p>
      {unknown.length === 0 ? <p className="sg-hint">No run holds an id the app does not have.</p> : (
        <div className="sg-table-wrap"><table className="sg-table">
          <thead><tr><th>Id in the shots</th><th>Field</th><th>Used in</th><th>Replace with</th><th aria-label="Replace" /></tr></thead>
          <tbody>{unknown.map((use) => <ReplaceRow key={`${use.field}:${use.id}`} field={use.field} id={use.id} where={where(use)} onReplace={(id, to) => { void save(id, to); }} />)}</tbody>
        </table></div>
      )}
      <h4>Replace an id by name</h4>
      <p className="sg-hint">For an id the check reported from a project folder.</p>
      <div className="sg-actions">
        <input className="sg-input" aria-label="Id to replace" placeholder="For example golden_hour" value={typed} onChange={(event) => setTyped(event.target.value)} />
        <select className="sg-input" aria-label="Field of the id" value={typedField} onChange={(event) => setTypedField(event.target.value)}>
          {PRESET_FIELDS.map((entry) => <option key={entry.field} value={entry.field}>{entry.label}</option>)}
        </select>
      </div>
      {typed.trim() && <div className="sg-table-wrap"><table className="sg-table"><tbody><ReplaceRow key={`${typedField}:${typed}`} field={typedField} id={typed.trim()} onReplace={(id, to) => { void save(id, to).then(() => setTyped('')); }} /></tbody></table></div>}
      {Object.keys(aliases).length > 0 && (
        <>
          <h4>Replacements in use</h4>
          <ul className="sg-checks">
            {Object.entries(aliases).map(([from, to]) => (
              <li key={from}><code>{from}</code> stands in as <code>{to}</code> <button type="button" className="sg-link" onClick={() => { void save(from, null); }}>Remove</button></li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
};

/** The lists are read from the app (they also drive the shot editor, so they change with the app, not here); replacements are kept here. */
export const PresetsTab: React.FC<{ library: Library }> = ({ library }) => {
  const [tabKey, setTabKey] = useState(TABS[0].key);
  const tab = TABS.find((entry) => entry.key === tabKey) ?? TABS[0];
  const uses = presetUses(library.runs, PRESET_FIELDS.find((entry) => entry.field === tab.field)!.key);
  const copy = async () => {
    try { await navigator.clipboard.writeText(presetIdsAsText()); notify('Copied the preset ids.', { tone: 'info' }); }
    catch { notify('Could not copy to the clipboard.', { tone: 'error' }); }
  };
  return (
    <div className="sg-single">
      <div className="sg-editor__head">
        <div className="sg-tabs" role="tablist" aria-label="Shot presets">
          {TABS.map((entry) => (
            <button key={entry.key} type="button" role="tab" aria-selected={entry.key === tab.key} className={`sg-tab ${entry.key === tab.key ? 'is-active' : ''}`} onClick={() => setTabKey(entry.key)}>{entry.label} ({entry.rows.length})</button>
          ))}
        </div>
        <button type="button" className="app-button app-secondary" onClick={() => { void copy(); }}>Copy all ids as text</button>
      </div>
      <p className="sg-hint">Read from the app (<code>src/data/shotPresetIds.ts</code>), the same lists the shot editor uses. A shot file holds the <strong>id</strong>, never the label. To add or remove a preset, change it in the app; the wizard and the checker follow.</p>
      <div className="sg-table-wrap">
        <table className="sg-table">
          <thead><tr><th>Id (what the shot holds)</th><th>Label (what the editor shows)</th>{tab.hasPrompt && <th>Adds to the prompt</th>}<th>Used in runs</th></tr></thead>
          <tbody>
            {tab.rows.map((row) => (
              <tr key={row.id}><td><code>{row.id}</code></td><td>{row.label}</td>{tab.hasPrompt && <td>{row.prompt || ''}</td>}<td className="sg-hint">{describePresetUse(uses.get(row.id)) || 'no run'}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
      <Replacements library={library} />
    </div>
  );
};

export default PresetsTab;
