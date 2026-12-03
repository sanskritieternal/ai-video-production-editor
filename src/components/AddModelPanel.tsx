import React, { useMemo, useState } from 'react';
import { FAL_VIDEO_CATALOG } from '../services/falVideoCatalog';
import { MODEL_CAPABILITY_RECORDS, findModelCapability } from '../services/modelCapabilityRegistry';
import { listModelProviders } from '../services/modelProviderRegistry';
import { setModelEnabled } from '../services/modelPrefs';
import { buildIdPairs, markReplaced, rewriteStoredChoices } from '../services/modelReplacements';
import { readEndpoints, saveEndpoint, saveProviderModels } from '../services/customEndpoints';
import { buildUserFalVideoEntry, readUserFalVideoEntries, removeUserFalVideoEntry, saveUserFalVideoEntry } from '../services/userFalVideoModels';

type Props = { onChanged: () => void };

/** Moves saved choices from an old model to its newer version and hides the old one. The old model stays registered, so projects that saved it still open. */
const retireOldModel = (oldKey: string, newKey: string, newRecordIds: Array<[string, string]>): string => {
  const marked = markReplaced(oldKey, newKey);
  if (marked.ok === false) return marked.error;
  setModelEnabled(oldKey, false);
  const moved = rewriteStoredChoices(newRecordIds);
  return moved.changed > 0
    ? `The older model is hidden from the pickers and ${moved.changed} saved choice${moved.changed === 1 ? '' : 's'} moved to the new one. Projects that saved the older model keep working.`
    : 'The older model is hidden from the pickers. Projects that saved it keep working.';
};

const TextModelForm: React.FC<Props> = ({ onChanged }) => {
  const providers = listModelProviders().filter((provider) => provider.protocol === 'openai-compatible');
  const [providerId, setProviderId] = useState(providers[0]?.id || '');
  const [modelId, setModelId] = useState('');
  const [label, setLabel] = useState('');
  const [replaces, setReplaces] = useState('');
  const [message, setMessage] = useState('');
  const older = MODEL_CAPABILITY_RECORDS.filter((record) => record.media === 'text' && record.provider === providerId);

  const save = () => {
    const id = modelId.trim();
    if (!id || /\s/.test(id)) { setMessage('Enter the model id exactly as the provider names it (no spaces), for example claude-opus-5-6.'); return; }
    const name = label.trim() || id;
    const endpoint = readEndpoints().find((item) => item.id === providerId);
    if (endpoint) {
      const saved = saveEndpoint({ id: endpoint.id, label: endpoint.label, baseUrl: endpoint.baseUrl, models: [...endpoint.models, { id, label: name }] });
      if (saved.ok === false) { setMessage(saved.error); return; }
    } else {
      saveProviderModels(providerId, [{ id, label: name }]);
    }
    let text = `${name} added.`;
    const added = findModelCapability(`${providerId}/${id}`, 'settings');
    const old = older.find((record) => record.key === replaces);
    if (old && added) text += ` ${retireOldModel(old.key, added.key, buildIdPairs(old, added))}`;
    setMessage(text);
    setModelId(''); setLabel(''); setReplaces('');
    onChanged();
  };

  return (
    <div className="provider-connection provider-connection--form" data-testid="add-text-model-form">
      <h5>Text model</h5>
      <div className="pk-field"><span>Provider</span>
        <select value={providerId} onChange={(event) => { setProviderId(event.target.value); setReplaces(''); }}>
          {providers.map((provider) => <option key={provider.id} value={provider.id}>{provider.label}</option>)}
        </select>
      </div>
      <div className="pk-field"><span>Model id</span><input value={modelId} placeholder="claude-opus-5-6" onChange={(event) => setModelId(event.target.value)} /></div>
      <div className="pk-field"><span>Name</span><input value={label} placeholder="Claude Opus 5.6" onChange={(event) => setLabel(event.target.value)} /></div>
      <div className="pk-field"><span>Replaces (optional)</span>
        <select value={replaces} onChange={(event) => setReplaces(event.target.value)}>
          <option value="">Nothing: keep both</option>
          {older.map((record) => <option key={record.key} value={record.key}>{record.label}</option>)}
        </select>
      </div>
      <div className="models-panel__actions"><button type="button" className="btn-primary" onClick={save}>Add model</button></div>
      {message && <p className="model-capability-panel__intro" role="status">{message}</p>}
    </div>
  );
};

const FalVideoForm: React.FC<Props> = ({ onChanged }) => {
  const bases = useMemo(() => FAL_VIDEO_CATALOG.filter((entry) => !entry.userAdded), []);
  const [baseId, setBaseId] = useState(bases[0]?.id || '');
  const [id, setId] = useState('');
  const [label, setLabel] = useState('');
  const [textPath, setTextPath] = useState('');
  const [imagePath, setImagePath] = useState('');
  const [cost, setCost] = useState('');
  const [replacesBase, setReplacesBase] = useState(true);
  const [message, setMessage] = useState('');
  const [needsRestart, setNeedsRestart] = useState(false);
  const mine = readUserFalVideoEntries();

  const save = () => {
    const base = bases.find((entry) => entry.id === baseId);
    if (!base) { setMessage('Pick the model it is a newer version of.'); return; }
    const taken = new Set(FAL_VIDEO_CATALOG.map((entry) => entry.id));
    const result = buildUserFalVideoEntry({ base, id, label, textPath, imagePath, costPerSecond: cost.trim() ? Number(cost) : undefined }, taken);
    if (result.ok === false) { setMessage(result.error); return; }
    saveUserFalVideoEntry(result.entry);
    let text = `${result.entry.label} saved. Restart the editor to use it.`;
    if (replacesBase) {
      const oldRecord = findModelCapability(base.id);
      if (oldRecord) text += ` ${retireOldModel(oldRecord.key, `fal:video:${result.entry.id}`, [[base.id, result.entry.id]])}`;
    }
    setMessage(text);
    setNeedsRestart(true);
    setId(''); setLabel(''); setTextPath(''); setImagePath(''); setCost('');
    onChanged();
  };

  return (
    <div className="provider-connection provider-connection--form" data-testid="add-fal-video-form">
      <h5>fal video model (a newer version of one you have)</h5>
      <p className="model-capability-panel__intro">
        A new version that takes the same inputs as an older one is a copy of it with new fal endpoint paths. It then runs through the same generator, in Project Hub filming and the Bulk queue.
        If the new version needs different inputs, it needs code and cannot be added here.
      </p>
      <div className="pk-field"><span>Newer version of</span>
        <select value={baseId} onChange={(event) => setBaseId(event.target.value)}>{bases.map((entry) => <option key={entry.id} value={entry.id}>{entry.label}</option>)}</select>
      </div>
      <div className="pk-field"><span>Id</span><input value={id} placeholder="seedance-3-t2v-fal" onChange={(event) => setId(event.target.value)} /></div>
      <div className="pk-field"><span>Name</span><input value={label} placeholder="Seedance 3 Text-to-Video (FAL)" onChange={(event) => setLabel(event.target.value)} /></div>
      <div className="pk-field"><span>Text-to-video path</span><input value={textPath} placeholder="bytedance/seedance/v3/text-to-video" onChange={(event) => setTextPath(event.target.value)} /></div>
      <div className="pk-field"><span>Image-to-video path</span><input value={imagePath} placeholder="bytedance/seedance/v3/image-to-video" onChange={(event) => setImagePath(event.target.value)} /></div>
      <div className="pk-field"><span>Cost per second, USD (optional)</span><input value={cost} inputMode="decimal" placeholder="same as the older one" onChange={(event) => setCost(event.target.value)} /></div>
      <label className="settings-check"><input type="checkbox" checked={replacesBase} onChange={(event) => setReplacesBase(event.target.checked)} /><span>It replaces the older model (hide the older one, move my saved choices)</span></label>
      <div className="models-panel__actions">
        <button type="button" className="btn-primary" onClick={save}>Add model</button>
        {needsRestart && <button type="button" className="btn-secondary" onClick={() => window.location.reload()}>Restart now</button>}
      </div>
      {message && <p className="model-capability-panel__intro" role="status">{message}</p>}
      {mine.length > 0 && (
        <div>
          <p className="model-capability-panel__intro">Models you added:</p>
          {mine.map((entry) => (
            <div className="model-capability-row" key={entry.id}>
              <div className="model-capability-row__title"><strong>{entry.label}</strong><span>{entry.id}</span></div>
              <div className="model-capability-row__meta"><span>{[entry.paths.text, entry.paths.image].filter(Boolean).join(' · ')}</span><span>based on {entry.basedOn}</span></div>
              <div className="models-panel__actions"><button type="button" className="btn-secondary" onClick={() => { removeUserFalVideoEntry(entry.id); setMessage(`${entry.label} removed. It disappears after a restart.`); setNeedsRestart(true); onChanged(); }}>Remove</button></div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

/** Add a model, or add the newer version of one (Claude Opus 5.5 to 5.6, Seedance 2.5 to 3, and so on). */
export const AddModelPanel: React.FC<Props> = ({ onChanged }) => (
  <div className="add-model-panel" data-testid="add-model-panel">
    <p className="model-capability-panel__intro">
      When a provider releases a newer version, add it here. Text models work at once. fal video models need a restart. The older model is kept so projects that used it still open; you can hide it from the pickers and move your saved choices to the new one.
      Image, voice and music models need a built-in request builder, so a new one of those has to be added in code.
    </p>
    <TextModelForm onChanged={onChanged} />
    <FalVideoForm onChanged={onChanged} />
  </div>
);

export default AddModelPanel;
