import React, { useState } from 'react';
import { ensureEndpointHostAllowed, fetchEndpointModels, resolveTextTarget, saveProviderModels, validateEndpointBaseUrl, type CustomEndpointModel } from '../services/customEndpoints';
import { endpointFetch } from '../services/endpointTransport';

/**
 * "Fetch models" on the key card of a hosted text provider: asks the provider which models the typed key
 * serves, and adds the chosen ones to the model list. It sends no prompt.
 */
export const useProviderModelFetch = (providerId: string, label: string, apiKey: string, onChanged: () => void) => {
  const [message, setMessage] = useState('');
  const [fetched, setFetched] = useState<CustomEndpointModel[]>([]);
  const [chosen, setChosen] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const fetchModels = async () => {
    setBusy(true);
    setMessage('');
    try {
      const target = resolveTextTarget(providerId);
      if (!target) { setMessage('This provider has no API address.'); return; }
      const checked = validateEndpointBaseUrl(target.baseUrl);
      if (checked.ok && !checked.local) {
        const allowed = await ensureEndpointHostAllowed(checked.host, label);
        if (!allowed.ok) { setMessage(allowed.error || 'Not allowed.'); return; }
      }
      const result = await fetchEndpointModels({ baseUrl: target.baseUrl, apiKey: apiKey.trim() }, endpointFetch);
      if (result.ok === false) { setMessage(apiKey.trim() ? result.error.split(apiKey.trim()).join('[key]') : result.error); return; }
      setFetched(result.models);
      setChosen([]);
      setMessage(`${result.models.length} models found.`);
    } finally {
      setBusy(false);
    }
  };

  const addChosen = () => {
    if (!chosen.length) { setMessage('Select one or more models first.'); return; }
    saveProviderModels(providerId, chosen.map((id) => ({ id, label: id })));
    setMessage(`${chosen.length} added to the model list.`);
    onChanged();
  };

  return { message, fetched, chosen, setChosen, busy, fetchModels, addChosen };
};

type CardProps = {
  providerId: string;
  label: string;
  apiKey: string;
  onChanged: () => void;
  /** Other checks shown on the same row (Test key). */
  children?: React.ReactNode;
};

export const ProviderModelFetch: React.FC<CardProps> = ({ providerId, label, apiKey, onChanged, children }) => {
  const { message, fetched, chosen, setChosen, busy, fetchModels, addChosen } = useProviderModelFetch(providerId, label, apiKey, onChanged);
  return (
    <>
      <div className="settings-provider__test">
        {children}
        <button type="button" className="edit-text-btn edit-text-btn--outline" disabled={busy || !apiKey.trim()} onClick={() => { void fetchModels(); }} data-automation-id={`settings.key.${providerId}.models`}>{busy ? 'Asking…' : 'Fetch models'}</button>
        {message && <span className="settings-provider__test-result" role="status">{message}</span>}
      </div>
      {fetched.length > 0 && (
        <div className="provider-connection__fetched">
          <select multiple size={Math.min(8, fetched.length)} aria-label={`${label} models found`} value={chosen} onChange={(event) => setChosen([...event.target.selectedOptions].map((option) => option.value))}>
            {fetched.map((model) => <option key={model.id} value={model.id}>{model.id}</option>)}
          </select>
          <button type="button" className="edit-text-btn edit-text-btn--outline" onClick={addChosen}>Add selected</button>
        </div>
      )}
    </>
  );
};

export default ProviderModelFetch;
