import React, { useState } from 'react';
import { listModelProviders, type ModelProviderRecord } from '../services/modelProviderRegistry';
import {
  ensureEndpointHostAllowed,
  fetchEndpointModels,
  resolveTextTarget,
  saveProviderModels,
  validateEndpointBaseUrl,
  type CustomEndpointModel,
} from '../services/customEndpoints';
import { endpointFetch } from '../services/endpointTransport';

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
              saveProviderModels(provider.id, chosen.map((id) => ({ id, label: id })));
              setMessage(`${chosen.length} added to the model list.`);
              onChanged();
            }}
          >Add selected</button>
        </div>
      )}
    </div>
  );
};

/** Connect hosted providers with a key. Custom endpoints have their own list in Settings > AI providers. */
export const ProviderConnections: React.FC<Props> = ({ onChanged }) => {
  const [rev, setRev] = useState(0);
  const changed = () => { setRev((value) => value + 1); onChanged(); };
  const connectable = listModelProviders().filter((provider) => (provider.protocol === 'openai-compatible' && provider.kind !== 'custom') || (provider.id === 'deepgram' && provider.status === 'integrated'));
  return (
    <div className="provider-connections" data-testid="provider-connections" data-rev={rev}>
      <h4>Hosted providers</h4>
      <p className="model-capability-panel__intro">Paste a key to use a provider’s models. Keys stay on this computer and are never saved in a project.</p>
      {connectable.map((provider) => <ProviderRow key={provider.id} provider={provider} onChanged={changed} />)}
    </div>
  );
};

export default ProviderConnections;
