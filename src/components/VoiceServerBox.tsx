// The Voice page's "Custom server" settings: where the voice server is, how to talk to it, which voice, and a Test button.
// Everything is stored on this computer. The key is kept with the server it was typed for (see keyForServer).
import React, { useEffect, useState } from 'react';
import {
  DEFAULT_VOICE_SERVER, HOST_KIND_LABELS, VOICE_SERVER_PRESETS, parseServerUrl, parseTemplateBody, voiceServerProblem,
  type ServerVoice, type VoiceServerSettings,
} from '../services/voiceServer';
import {
  fetchServerVoices, loadVoiceEndpoint, saveVoiceEndpoint, subscribeVoiceEndpoint, loadVoiceServer, loadVoiceServerKey, saveVoiceServer, saveVoiceServerKey, testVoiceServer, type VoiceSettings,
} from '../services/voiceStudio';
import { listEndpointChoices } from '../services/customEndpoints';

type Props = {
  /** The Voice page settings: the voice name and speed are used for the test. */
  settings: VoiceSettings;
  onVoice: (voice: string) => void;
};

type Status = { tone: 'idle' | 'busy' | 'ok' | 'error'; text: string; url?: string };

const originOf = (value: string) => { const parsed = parseServerUrl(value); return parsed.ok ? parsed.origin : value; };
const fieldLabel = 'flex flex-col gap-0.5 text-[11px] text-fg-muted';

const VoiceServerBox: React.FC<Props> = ({ settings, onVoice }) => {
  const [server, setServer] = useState<VoiceServerSettings>(() => loadVoiceServer());
  const [apiKey, setApiKey] = useState(() => loadVoiceServerKey());
  const [voices, setVoices] = useState<ServerVoice[]>([]);
  const [status, setStatus] = useState<Status>({ tone: 'idle', text: '' });

  const endpointChoices = listEndpointChoices('audio');
  const [endpointModel, setEndpointModel] = useState(() => loadVoiceEndpoint());
  const pickEndpoint = (id: string) => saveVoiceEndpoint(id);
  // Also follows a choice made by an agent tool while the page is open.
  useEffect(() => subscribeVoiceEndpoint(() => { setEndpointModel(loadVoiceEndpoint()); setStatus({ tone: 'idle', text: '' }); }), []);

  const update = (patch: Partial<VoiceServerSettings>) => {
    const next = { ...server, ...patch };
    // Another server: "allow outside" is asked again, the voice list is stale, and the key typed for the old one stays behind.
    const moved = 'baseUrl' in patch && originOf(next.baseUrl) !== originOf(server.baseUrl);
    if (moved) next.allowOutside = false;
    setServer(next);
    saveVoiceServer(next);
    if (moved) { setApiKey(loadVoiceServerKey(next.baseUrl)); setVoices([]); }
  };
  const applyPreset = (id: string) => {
    const preset = VOICE_SERVER_PRESETS.find((entry) => entry.id === id);
    if (preset) update({ ...preset.settings, preset: id });
  };
  const changeKey = (value: string) => { setApiKey(value); saveVoiceServerKey(value, server.baseUrl); };

  const parsed = parseServerUrl(server.baseUrl);
  const outside = parsed.ok && parsed.kind === 'outside';
  const problem = voiceServerProblem(server);
  const preset = VOICE_SERVER_PRESETS.find((entry) => entry.id === server.preset);
  const template = server.mode === 'template' ? parseTemplateBody(server.templateBody) : null;

  const runTest = async () => {
    if (problem && !endpointModel) { setStatus({ tone: 'error', text: problem }); return; }
    setStatus({ tone: 'busy', text: 'Asking the server to say a test sentence…' });
    const result = await testVoiceServer(settings);
    setStatus(result.ok
      ? { tone: 'ok', text: `It works: ${result.item!.duration ? `${result.item!.duration!.toFixed(1)} s of audio` : 'audio'} in ${result.seconds! < 0.1 ? 'under 0.1 s' : `${result.seconds!.toFixed(1)} s`}.`, url: result.item.url }
      : { tone: 'error', text: result.error });
  };
  const loadVoices = async () => {
    setStatus({ tone: 'busy', text: 'Asking the server for its voices…' });
    try {
      const list = await fetchServerVoices();
      setVoices(list);
      setStatus({ tone: 'ok', text: `${list.length} voice${list.length === 1 ? '' : 's'} found. Pick one below, or type a name.` });
    } catch (error) {
      setStatus({ tone: 'error', text: error instanceof Error ? error.message : String(error) });
    }
  };

  return (
    <div className="flex shrink-0 flex-col gap-2" data-testid="voice-server-box">
      {endpointChoices.length > 0 && (
        <label className={fieldLabel}>Saved voice endpoint <span className="text-fg-subtle">(from Settings, AI providers)</span>
          <select className="app-select app-select--compact text-xs" value={endpointModel} onChange={(event) => pickEndpoint(event.target.value)} aria-label="Saved voice endpoint">
            <option value="">None: use the server below</option>
            {endpointChoices.map((choice) => <option key={choice.id} value={choice.id}>{choice.label}</option>)}
          </select>
        </label>
      )}
      {endpointModel ? (
        <>
          <label className={fieldLabel}>Voice
            <input className="app-input app-input--compact text-xs" placeholder="a voice name or id (empty = the endpoint's own)" value={settings.voice} onChange={(event) => onVoice(event.target.value)} aria-label="Voice server voice" autoComplete="off" />
          </label>
          <button type="button" className="app-button app-secondary self-start text-[11px]" disabled={status.tone === 'busy'} onClick={() => void runTest()} title="Speaks one short sentence. An outside service may charge a little for it." data-testid="voice-server-test">Test</button>
          {status.tone !== 'idle' && (
            <div className={`rounded-lg px-2 py-1 text-[11px] ${status.tone === 'error' ? 'bg-danger/10 text-danger' : status.tone === 'ok' ? 'bg-success/10 text-success' : 'bg-fg/5 text-fg-muted'}`} role="status" data-testid="voice-server-status">
              {status.text}
              {status.url && <audio controls src={status.url} className="mt-1 h-8 w-full" preload="metadata" />}
            </div>
          )}
        </>
      ) : (<>
      <label className={fieldLabel}>Server
        <select className="app-select app-select--compact text-xs" value={VOICE_SERVER_PRESETS.some((entry) => entry.id === server.preset) ? server.preset : 'other'} onChange={(event) => applyPreset(event.target.value)} aria-label="Voice server preset">
          {VOICE_SERVER_PRESETS.map((entry) => <option key={entry.id} value={entry.id}>{entry.label}</option>)}
        </select>
      </label>
      {preset && <p className="text-[11px] text-fg-subtle" data-testid="voice-server-note">{preset.note}</p>}

      <label className={fieldLabel}>Address
        <input className="app-input app-input--compact text-xs" placeholder="http://127.0.0.1:3900" value={server.baseUrl} onChange={(event) => update({ baseUrl: event.target.value })} aria-label="Voice server address" autoComplete="off" spellCheck={false} />
      </label>
      {server.baseUrl.trim() && (
        <div className={`rounded-lg px-2 py-1 text-[11px] ${parsed.ok ? (outside ? 'bg-warn/10 text-warn' : 'bg-success/10 text-success') : 'bg-danger/10 text-danger'}`} role="status" data-testid="voice-server-where">
          {parsed.ok ? `${HOST_KIND_LABELS[parsed.kind!]}${outside ? '. Your text and key are sent there, and it may cost money.' : '. Nothing leaves your own side.'}` : parsed.error}
        </div>
      )}
      {outside && (
        <label className="flex items-start gap-2 text-[11px] text-fg-muted">
          <input type="checkbox" className="mt-0.5" checked={server.allowOutside} onChange={(event) => update({ allowOutside: event.target.checked })} aria-label="Allow this outside service" />
          <span>Allow this outside service. I know my text is sent to {parsed.host} and that it can cost money.</span>
        </label>
      )}

      <label className={fieldLabel}>API key <span className="text-fg-subtle">(only if the server asks; kept with this address)</span>
        <input className="app-input app-input--compact text-xs" type="password" value={apiKey} onChange={(event) => changeKey(event.target.value)} aria-label="Voice server API key" autoComplete="off" />
      </label>

      <div className="grid grid-cols-2 gap-2">
        {server.mode === 'openai' && (
          <label className={fieldLabel}>Model
            <input className="app-input app-input--compact text-xs" placeholder="tts-1" value={server.model} onChange={(event) => update({ model: event.target.value })} aria-label="Voice server model" />
          </label>
        )}
        <label className={fieldLabel}>Language <span className="text-fg-subtle">(optional)</span>
          <input className="app-input app-input--compact text-xs" placeholder="e.g. hi, de" value={server.language} onChange={(event) => update({ language: event.target.value })} aria-label="Voice server language" />
        </label>
      </div>

      <div className="flex flex-col gap-1">
        <label className={fieldLabel}>Voice
          <input className="app-input app-input--compact text-xs" list="voice-server-voices" placeholder="a voice name or id (empty = the server's default)" value={settings.voice} onChange={(event) => onVoice(event.target.value)} aria-label="Voice server voice" autoComplete="off" />
        </label>
        <datalist id="voice-server-voices">
          {voices.map((voice) => <option key={voice.id} value={voice.id}>{voice.label}</option>)}
        </datalist>
        <div className="flex flex-wrap gap-1">
          <button type="button" className="app-button app-secondary text-[11px]" disabled={!server.voicesPath.trim() || status.tone === 'busy'} onClick={() => void loadVoices()} title={server.voicesPath.trim() ? 'Ask the server which voices it has' : 'This server has no voice list route set (see Advanced)'}>Load voices</button>
          <button type="button" className="app-button app-secondary text-[11px]" disabled={status.tone === 'busy'} onClick={() => void runTest()} title="Speaks one short sentence. A server outside your network may charge a little for it." data-testid="voice-server-test">Test</button>
        </div>
      </div>

      {status.tone !== 'idle' && (
        <div className={`rounded-lg px-2 py-1 text-[11px] ${status.tone === 'error' ? 'bg-danger/10 text-danger' : status.tone === 'ok' ? 'bg-success/10 text-success' : 'bg-fg/5 text-fg-muted'}`} role="status" data-testid="voice-server-status">
          {status.text}
          {status.url && <audio controls src={status.url} className="mt-1 h-8 w-full" preload="metadata" />}
        </div>
      )}
      {status.tone === 'idle' && problem && server.baseUrl.trim() && <p className="text-[11px] text-fg-subtle">{problem}</p>}

      <details className="rounded-lg border border-fg/10 p-2 text-[11px]">
        <summary className="cursor-pointer text-fg-muted">Advanced</summary>
        <div className="mt-2 flex flex-col gap-2">
          <label className={fieldLabel}>How to talk to it
            <select className="app-select app-select--compact text-xs" value={server.mode} onChange={(event) => update({ mode: event.target.value === 'template' ? 'template' : 'openai' })} aria-label="Voice server request style">
              <option value="openai">OpenAI-style (POST /v1/audio/speech)</option>
              <option value="template">My own request (template)</option>
            </select>
          </label>
          {server.mode === 'openai' ? (
            <label className={fieldLabel}>Speech route
              <input className="app-input app-input--compact text-xs" value={server.speechPath} onChange={(event) => update({ speechPath: event.target.value })} aria-label="Speech route" />
            </label>
          ) : (
            <>
              <label className={fieldLabel}>Route
                <input className="app-input app-input--compact text-xs" value={server.templatePath} onChange={(event) => update({ templatePath: event.target.value })} aria-label="Template route" />
              </label>
              <label className={fieldLabel}>Request body (JSON) <span className="text-fg-subtle">{'uses {{text}}, {{voice}}, {{language}}, {{speed}}, {{model}}, {{format}}; empty values are left out'}</span>
                <textarea className="app-input min-h-[110px] font-mono text-[11px]" value={server.templateBody} onChange={(event) => update({ templateBody: event.target.value })} aria-label="Template request body" spellCheck={false} />
              </label>
              {template && !template.ok && <p className="text-danger" role="alert">{template.error}</p>}
              <label className={fieldLabel}>Where the audio is in the answer <span className="text-fg-subtle">(empty = the answer is the audio; or a JSON path like result.audio)</span>
                <input className="app-input app-input--compact text-xs" value={server.responsePath} onChange={(event) => update({ responsePath: event.target.value })} aria-label="Response path" />
              </label>
            </>
          )}
          <label className={fieldLabel}>Voice list route <span className="text-fg-subtle">(empty = none)</span>
            <input className="app-input app-input--compact text-xs" value={server.voicesPath} onChange={(event) => update({ voicesPath: event.target.value })} aria-label="Voice list route" />
          </label>
          <div className="grid grid-cols-2 gap-2">
            <label className={fieldLabel}>Audio format
              <select className="app-select app-select--compact text-xs" value={server.responseFormat} onChange={(event) => update({ responseFormat: event.target.value === 'mp3' ? 'mp3' : 'wav' })} aria-label="Audio format">
                <option value="wav">WAV (best)</option>
                <option value="mp3">MP3</option>
              </select>
            </label>
            <label className={fieldLabel}>Timeout (seconds)
              <input className="app-input app-input--compact text-xs" type="number" min={5} max={600} value={server.timeoutSeconds} onChange={(event) => update({ timeoutSeconds: Number(event.target.value) || DEFAULT_VOICE_SERVER.timeoutSeconds })} aria-label="Timeout in seconds" />
            </label>
            <label className={fieldLabel}>Longest text per clip
              <input className="app-input app-input--compact text-xs" type="number" min={100} max={100000} value={server.maxChars} onChange={(event) => update({ maxChars: Number(event.target.value) || DEFAULT_VOICE_SERVER.maxChars })} aria-label="Longest text per clip" />
            </label>
            <label className={fieldLabel}>Key header
              <input className="app-input app-input--compact text-xs" value={server.keyHeader} onChange={(event) => update({ keyHeader: event.target.value })} aria-label="Key header" />
            </label>
            <label className={fieldLabel}>Before the key
              <input className="app-input app-input--compact text-xs" value={server.keyPrefix} onChange={(event) => update({ keyPrefix: event.target.value })} aria-label="Text before the key" />
            </label>
          </div>
        </div>
      </details>
      </>)}
    </div>
  );
};

export default VoiceServerBox;
