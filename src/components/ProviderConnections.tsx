import React, { useState } from 'react';
import { confirmAction } from '../services/appDialogs';
import { listModelProviders, type ModelProviderRecord } from '../services/modelProviderRegistry';
import {
  deleteEndpoint,
  ensureEndpointHostAllowed,
  fetchEndpointModels,
  readEndpoints,
  resolveTextTarget,
  saveEndpoint,
  saveProviderModels,
  validateEndpointBaseUrl,
  type CustomEndpointModel,
} from '../services/customEndpoints';
import { endpointFetch } from '../services/endpointTransport';

const parseModelLines = (text: string): CustomEndpointModel[] =>
  text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean).map((line) => {
    const [id, ...rest] = line.split('|');
    return { id: id.trim(), label: (rest.join('|').trim() || id.trim()) };
  });

const modelLinesText = (models: readonly CustomEndpointModel[]) => models.map((model) => (model.label && model.label !== model.id ? `${model.id} | ${model.label}` : model.id)).join('\n');

type Props = {
  /** Called after a key, model or endpoint changed, so the page can refresh what is ready. */
  onChanged: () => void;
  /** Make a model the app's text model. */
  onUseText?: (providerId: string, modelId: string) => void;
};

const ProviderRow: React.FC<{ provider: ModelProviderRecord; onChanged: () => void }> = ({ provider, onChanged }) => {
  const [key, setKey] = useState('');
  const [saved, setSaved] = useState(() => Boolean(provider.keyStorage && localStorage.getItem(provider.keyStorage)?.trim()));
  const [message, setMessage] = useState('');
  const [fetched, setFetched] = useState<CustomEndpointModel[]>([]);
  const [busy, setBusy] = useState(false);

  const saveKey = () => {
    if (!provider.keyStorage) return;
    try {
      if (key.trim()) localStorage.setItem(provider.keyStorage, key.trim()); else localStorage.removeItem(provider.keyStorage);
    } catch { /* storage blocked */ }
    setSaved(Boolean(key.trim()));
    setKey('');
    setMessage(key.trim() ? 'Key saved on this computer.' : 'Key removed.');
    onChanged();
  };

  const fetchModels = async () => {
    setBusy(true);
    setMessage('');
    try {
      const target = resolveTextTarget(provider.id);
      if (!target) { setMessage('This provider has no API address.'); return; }
      const checked = validateEndpointBaseUrl(target.baseUrl);
      if (checked.ok && !checked.local) {
        const allowed = await ensureEndpointHostAllowed(checked.host, provider.label);
        if (!allowed.ok) { setMessage(allowed.error || 'Not allowed.'); return; }
      }
      const result = await fetchEndpointModels(target, endpointFetch);
      if (result.ok === false) { setMessage(result.error); return; }
      setFetched(result.models);
      setMessage(`${result.models.length} models found.`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="model-capability-row provider-connection" data-provider-id={provider.id}>
      <div className="model-capability-row__title"><strong>{provider.label}</strong><span>{provider.baseUrl}</span></div>
      {provider.notes && <div className="model-capability-row__meta"><span>{provider.notes}</span></div>}
      <div className="models-panel__actions">
        <input
          type="password"
          autoComplete="off"
          value={key}
          placeholder={saved ? 'Key saved (type to replace)' : 'API key'}
          aria-label={`${provider.label} API key`}
          onChange={(event) => setKey(event.target.value)}
        />
        <button type="button" className="btn-secondary" onClick={saveKey} disabled={!key.trim() && !saved}>{key.trim() ? 'Save key' : 'Remove key'}</button>
        {provider.protocol && <button type="button" className="btn-secondary" onClick={fetchModels} disabled={busy || (!saved && !provider.baseUrl?.startsWith('http://'))}>{busy ? 'Asking…' : 'Fetch models'}</button>}
      </div>
      {message && <div className="model-capability-row__meta" role="status"><span>{message}</span></div>}
      {fetched.length > 0 && (
        <div className="provider-connection__fetched">
          <select multiple size={Math.min(8, fetched.length)} aria-label={`${provider.label} models found`} id={`fetched-${provider.id}`}>
            {fetched.map((model) => <option key={model.id} value={model.id}>{model.id}</option>)}
          </select>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => {
              const select = document.getElementById(`fetched-${provider.id}`) as HTMLSelectElement | null;
              const chosen = [...(select?.selectedOptions || [])].map((option) => option.value);
              if (!chosen.length) { setMessage('Select one or more models first.'); return; }
              const endpoint = readEndpoints().find((item) => item.id === provider.id);
              if (endpoint) {
                const merged = saveEndpoint({ id: endpoint.id, label: endpoint.label, baseUrl: endpoint.baseUrl, models: [...endpoint.models, ...chosen.map((id) => ({ id, label: id }))] });
                if (merged.ok === false) { setMessage(merged.error); return; }
              } else {
                saveProviderModels(provider.id, chosen.map((id) => ({ id, label: id })));
              }
              setMessage(`${chosen.length} added to the model list.`);
              onChanged();
            }}
          >Add selected</button>
        </div>
      )}
    </div>
  );
};

const EndpointForm: React.FC<{ onChanged: () => void }> = ({ onChanged }) => {
  const [label, setLabel] = useState('');
  const [baseUrl, setBaseUrl] = useState('');
  const [key, setKey] = useState('');
  const [modelsText, setModelsText] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const probe = async () => {
    const checked = validateEndpointBaseUrl(baseUrl);
    if (checked.ok === false) { setMessage(checked.error); return; }
    setBusy(true);
    try {
      if (!checked.local) {
        const allowed = await ensureEndpointHostAllowed(checked.host, label || checked.host);
        if (!allowed.ok) { setMessage(allowed.error || 'Not allowed.'); return; }
      }
      const result = await fetchEndpointModels({ baseUrl: checked.baseUrl, apiKey: key.trim() }, endpointFetch);
      if (result.ok === false) { setMessage(result.error); return; }
      setModelsText(modelLinesText(result.models));
      setMessage(`${result.models.length} models found. Remove the lines you do not want.`);
    } finally {
      setBusy(false);
    }
  };

  const save = async () => {
    const checked = validateEndpointBaseUrl(baseUrl);
    if (checked.ok === false) { setMessage(checked.error); return; }
    const models = parseModelLines(modelsText);
    if (!models.length) { setMessage('Add at least one model id (one per line), or use Fetch models.'); return; }
    setBusy(true);
    try {
      if (!checked.local) {
        const allowed = await ensureEndpointHostAllowed(checked.host, label || checked.host);
        if (!allowed.ok) { setMessage(allowed.error || 'Not allowed.'); return; }
      }
      const result = saveEndpoint({ label, baseUrl, models, apiKey: key });
      if (result.ok === false) { setMessage(result.error); return; }
      setMessage(`Saved ${result.endpoint.label} with ${result.endpoint.models.length} models.`);
      setLabel(''); setBaseUrl(''); setKey(''); setModelsText('');
      onChanged();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="provider-connection provider-connection--form" data-testid="custom-endpoint-form">
      <p className="model-capability-panel__intro">
        Any server that speaks the OpenAI chat protocol: a hosted provider, a gateway, or one on your own network. Use the API root, for example https://api.example.com/v1.
        On the desktop you are asked once to allow a new internet host before the editor sends your key to it.
      </p>
      <div className="pk-field"><span>Name</span><input value={label} maxLength={40} placeholder="My gateway" onChange={(event) => setLabel(event.target.value)} /></div>
      <div className="pk-field"><span>API address</span><input value={baseUrl} placeholder="https://api.example.com/v1" onChange={(event) => setBaseUrl(event.target.value)} /></div>
      <div className="pk-field"><span>API key</span><input type="password" autoComplete="off" value={key} placeholder="Optional for local servers" onChange={(event) => setKey(event.target.value)} /></div>
      <div className="pk-field"><span>Models (one per line, “id | name”)</span><textarea rows={4} value={modelsText} onChange={(event) => setModelsText(event.target.value)} /></div>
      <div className="models-panel__actions">
        <button type="button" className="btn-secondary" onClick={probe} disabled={busy}>Fetch models</button>
        <button type="button" className="btn-primary" onClick={save} disabled={busy}>Save endpoint</button>
      </div>
      {message && <p className="model-capability-panel__intro" role="status">{message}</p>}
    </div>
  );
};

/** Connect hosted providers with a key, and add or remove custom endpoints. */
export const ProviderConnections: React.FC<Props> = ({ onChanged }) => {
  const [rev, setRev] = useState(0);
  const changed = () => { setRev((value) => value + 1); onChanged(); };
  const connectable = listModelProviders().filter((provider) => (provider.protocol === 'openai-compatible' && provider.kind !== 'custom') || (provider.id === 'deepgram' && provider.status === 'integrated'));
  const endpoints = readEndpoints();
  return (
    <div className="provider-connections" data-testid="provider-connections" data-rev={rev}>
      <h4>Hosted providers</h4>
      <p className="model-capability-panel__intro">Paste a key to use a provider’s models. Keys stay on this computer and are never saved in a project.</p>
      {connectable.map((provider) => <ProviderRow key={provider.id} provider={provider} onChanged={changed} />)}
      <h4>Your endpoints</h4>
      {endpoints.length === 0 && <p className="model-capability-panel__intro">None yet.</p>}
      {endpoints.map((endpoint) => {
        const provider = listModelProviders().find((item) => item.id === endpoint.id);
        return (
          <div key={endpoint.id} className="model-capability-row" data-provider-id={endpoint.id}>
            <div className="model-capability-row__title"><strong>{endpoint.label}</strong><span>{endpoint.baseUrl}</span></div>
            <div className="model-capability-row__meta"><span>{endpoint.models.map((model) => model.id).join(', ') || 'No models'}</span></div>
            {provider && <ProviderRow provider={provider} onChanged={changed} />}
            <div className="models-panel__actions">
              <button type="button" className="btn-secondary" onClick={async () => { if (await confirmAction(`Remove ${endpoint.label} and its saved key?`, { confirmLabel: 'Remove endpoint', danger: true })) { deleteEndpoint(endpoint.id); changed(); } }}>Remove endpoint</button>
            </div>
          </div>
        );
      })}
      <h4>Add a custom endpoint</h4>
      <EndpointForm onChanged={changed} />
    </div>
  );
};

export default ProviderConnections;
