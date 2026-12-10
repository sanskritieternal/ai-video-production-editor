import React, { useState } from 'react';
import { copyToClipboard } from '../analysisTools/pictureIo';
import { ensureEndpointHostAllowed } from '../services/customEndpoints';
import { ENDPOINT_IMPORT_MAX_CHARS, checkImportLink, importFromLink, parseEndpointImport, type EndpointImportResult, type ImportedEndpoint } from '../services/endpointImport';
import { endpointPrompt } from '../services/endpointPrompt';
import { endpointFetch } from '../services/endpointTransport';
import EndpointGeneratorBox from './EndpointGeneratorBox';

type Method = 'paste' | 'file' | 'link';
const METHODS: Array<[Method, string]> = [['paste', 'Paste JSON'], ['file', 'From a file'], ['link', 'From a link']];

type Props = {
  /** The settings were read; the caller shows them in the endpoint form. Nothing is saved yet. */
  onImported: (endpoint: ImportedEndpoint, warning?: string) => void;
  onClose: () => void;
};

export const EndpointImportPanel: React.FC<Props> = ({ onImported, onClose }) => {
  const [method, setMethod] = useState<Method>('paste');
  const [text, setText] = useState('');
  const [link, setLink] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState('');
  const [generating, setGenerating] = useState(false);

  const take = (result: EndpointImportResult) => {
    if (result.ok === false) { setError(result.error); return; }
    onImported(result.endpoint);
  };

  const readFile = async (file: File | undefined) => {
    if (!file) return;
    setError('');
    if (file.size > ENDPOINT_IMPORT_MAX_CHARS) { setError('That file is too large for an endpoint file.'); return; }
    try { take(parseEndpointImport(await file.text())); } catch { setError('The file could not be read.'); }
  };

  const readLink = async () => {
    const checked = checkImportLink(link);
    if (checked.ok === false) { setError(checked.error); return; }
    setBusy(true);
    setError('');
    try {
      const allowed = checked.local ? { ok: true as const } : await ensureEndpointHostAllowed(checked.host, checked.host);
      if (!allowed.ok) { setError(('error' in allowed && allowed.error) || 'Not allowed.'); return; }
      take(await importFromLink(checked.url, endpointFetch));
    } finally {
      setBusy(false);
    }
  };

  const copyPrompt = async () => {
    setCopied(await copyToClipboard(endpointPrompt())
      ? 'Copied. Paste it into your AI together with your API documentation.'
      : 'Could not copy. Open “View the prompt” and copy the text yourself.');
  };

  return (
    <div className="settings-provider settings-endpoint-form" data-testid="endpoint-import">
      <div className="settings-provider__head"><div className="settings-provider__name"><strong>Import an endpoint</strong></div></div>
      <p className="pk-hint">An endpoint file is a short block of JSON settings: address, request and answer fields. It holds no key and runs no code. You check it in the form before saving.</p>
      <div className="settings-endpoints__preset-row" role="group" aria-label="Import method">
        {METHODS.map(([id, label]) => <button key={id} type="button" className={`edit-text-btn ${method === id ? 'edit-text-btn--primary' : 'edit-text-btn--outline'}`} aria-pressed={method === id} onClick={() => { setMethod(id); setError(''); }} data-automation-id={`settings.endpoint.import.${id}`}>{label}</button>)}
      </div>
      {method === 'paste' && <label className="pk-field"><span>Endpoint JSON</span><textarea rows={8} value={text} spellCheck={false} placeholder={'{ "type": "video", "format": "json", … }'} onChange={(event) => { setText(event.target.value); setError(''); }} /></label>}
      {method === 'file' && <label className="pk-field"><span>Endpoint file (.json)</span><input type="file" accept=".json,application/json" onChange={(event) => { void readFile(event.target.files?.[0]); event.target.value = ''; }} /></label>}
      {method === 'link' && (
        <>
          <label className="pk-field"><span>Direct link to the .json file</span><input value={link} spellCheck={false} placeholder="https://example.com/my-endpoint.json" onChange={(event) => { setLink(event.target.value); setError(''); }} /></label>
          <p className="pk-hint">Not the API’s own address or a documentation page. No key is sent with this request.</p>
        </>
      )}
      <div className="settings-provider__test">
        {method === 'paste' && <button type="button" className="edit-text-btn edit-text-btn--primary" disabled={!text.trim()} onClick={() => take(parseEndpointImport(text))}>Fill the form</button>}
        {method === 'link' && <button type="button" className="edit-text-btn edit-text-btn--primary" disabled={busy || !link.trim()} onClick={() => { void readLink(); }}>{busy ? 'Reading…' : 'Fill the form'}</button>}
        <button type="button" className="edit-text-btn" onClick={onClose}>Cancel</button>
        {error && <span className="settings-provider__test-result settings-provider__test-result--rejected" role="alert">{error}</span>}
      </div>
      <p className="pk-hint">No endpoint file yet? Let your AI read the API’s documentation here, or copy the prompt for ChatGPT, Claude or another AI and paste its JSON above.</p>
      <div className="settings-provider__test">
        <button type="button" className={`edit-text-btn ${generating ? 'edit-text-btn--primary' : 'edit-text-btn--outline'}`} aria-expanded={generating} onClick={() => setGenerating((value) => !value)} data-automation-id="settings.endpoint.import.generator">AI provider generator</button>
        <button type="button" className="edit-text-btn edit-text-btn--outline" onClick={() => { void copyPrompt(); }} data-automation-id="settings.endpoint.import.copyPrompt">Copy prompt for another AI</button>
        {copied && <span className="pk-hint" role="status">{copied}</span>}
      </div>
      {generating && <EndpointGeneratorBox onImported={onImported} />}
      <details className="settings-endpoint-details">
        <summary>View the prompt</summary>
        <label className="pk-field"><span>Prompt</span><textarea rows={12} readOnly value={endpointPrompt()} /></label>
      </details>
    </div>
  );
};

export default EndpointImportPanel;
