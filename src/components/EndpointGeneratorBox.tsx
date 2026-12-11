import React, { useEffect, useRef, useState } from 'react';
import { hideKeys, runEndpointGenerator, type GeneratorTurn } from '../services/endpointGenerator';
import type { ImportedEndpoint } from '../services/endpointImport';
import { describePipelineTextSelection, getPipelineTextAvailability } from '../services/pipelineTextService';

type Props = {
  /** The AI wrote settings the app can read; the caller shows them in the endpoint form. */
  onImported: (endpoint: ImportedEndpoint, warning: string) => void;
};

/** "AI provider generator": the app's own text provider reads pasted API documentation (APP-590 step 2). */
export const EndpointGeneratorBox: React.FC<Props> = ({ onImported }) => {
  const [turns, setTurns] = useState<GeneratorTurn[]>([]);
  const [text, setText] = useState('');
  const [reply, setReply] = useState('');
  const [error, setError] = useState('');
  const [hidden, setHidden] = useState(0);
  const [busy, setBusy] = useState(false);
  // An answer that arrives after the panel was closed is dropped.
  const open = useRef(true);
  useEffect(() => { open.current = true; return () => { open.current = false; }; }, []);

  const send = async () => {
    const availability = getPipelineTextAvailability();
    if (!availability.available) { setError(availability.reason || 'No text AI is ready. Choose one in Settings.'); return; }
    const safe = hideKeys(text.trim());
    setHidden(safe.hidden);
    setError('');
    setBusy(true);
    try {
      const { generateTextWithGemini3Pro } = await import('../services/geminiService');
      const outcome = await runEndpointGenerator([...turns, { role: 'user', text: safe.text }], generateTextWithGemini3Pro);
      if (!open.current) return;
      if (outcome.kind === 'endpoint') { onImported(outcome.endpoint, outcome.warning); return; }
      setTurns(outcome.turns);
      setReply(outcome.text);
      setText('');
    } catch (failure) {
      if (open.current) setError(failure instanceof Error ? failure.message : String(failure));
    } finally {
      if (open.current) setBusy(false);
    }
  };

  const started = turns.length > 0;
  return (
    <div className="pk-stack" data-testid="endpoint-generator">
      <p className="pk-hint">Uses your text AI: {describePipelineTextSelection().split(' · ')[0]}. What you paste here is sent to it; anything that looks like a key is hidden first. It can use your plan or cost money.</p>
      {reply && <p className="pk-hint" role="status" data-testid="endpoint-generator-reply"><strong>AI:</strong> {reply}</p>}
      <label className="pk-field"><span>{started ? 'Your answer' : 'The API’s documentation'}</span><textarea rows={started ? 3 : 8} value={text} spellCheck={false} placeholder={started ? '' : 'Paste the pages about making one result: the address, an example request and its answer.'} onChange={(event) => { setText(event.target.value); setError(''); }} /></label>
      <div className="settings-provider__test">
        <button type="button" className="edit-text-btn edit-text-btn--primary" disabled={busy || !text.trim()} onClick={() => { void send(); }} data-automation-id="settings.endpoint.generator.send">{busy ? 'Reading… this can take a few minutes' : started ? 'Send' : 'Make the settings'}</button>
        {started && !busy && <button type="button" className="edit-text-btn" onClick={() => { setTurns([]); setReply(''); setText(''); setError(''); setHidden(0); }}>Start again</button>}
        {error && <span className="settings-provider__test-result settings-provider__test-result--rejected" role="alert">{error}</span>}
      </div>
      {hidden > 0 && <p className="pk-hint">{hidden === 1 ? 'One thing that looks like a key was' : `${hidden} things that look like keys were`} hidden before sending.</p>}
    </div>
  );
};

export default EndpointGeneratorBox;
