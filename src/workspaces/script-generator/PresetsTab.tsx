import React, { useState } from 'react';
import { notify } from '../../services/appDialogs';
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

/** Read-only: these lists also drive the shot editor, so they change with the app, not here. */
export const PresetsTab: React.FC = () => {
  const [tabKey, setTabKey] = useState(TABS[0].key);
  const tab = TABS.find((entry) => entry.key === tabKey) ?? TABS[0];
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
          <thead><tr><th>Id (what the shot holds)</th><th>Label (what the editor shows)</th>{tab.hasPrompt && <th>Adds to the prompt</th>}</tr></thead>
          <tbody>
            {tab.rows.map((row) => (
              <tr key={row.id}><td><code>{row.id}</code></td><td>{row.label}</td>{tab.hasPrompt && <td>{row.prompt || ''}</td>}</tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default PresetsTab;
