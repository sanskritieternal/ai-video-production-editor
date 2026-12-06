import React, { useEffect, useState } from 'react';
import { notify } from '../services/appDialogs';
import { gigabytes, installBlocker, megabytes, progressText, rememberLocalInstalled, type LocalVoiceProgress } from '../services/localVoice';
import type { LocalWhisperStatus } from '../services/localWhisper';
import {
  getLocalWhisperLanguage, getLocalWhisperModel, getTranscriptionProvider, rememberLocalWhisperInstalled, setLocalWhisperLanguage, setLocalWhisperModel,
  setTranscriptionProvider, type TranscriptionProvider,
} from '../services/transcriptionService';
import { WHISPER_LANGUAGES, isWhisperModelKey, whisperChoiceWarning, type WhisperModelKey } from '../services/whisperChunks';

type Props = {
  /** The page keeps the status; the box hands every new one back. */
  status: LocalWhisperStatus | null;
  onStatus: (status: LocalWhisperStatus) => void;
  desktop: boolean;
};

const errorText = (error: unknown) => (error instanceof Error ? error.message : String(error));

/** The offline transcription of the Voice page: install a Whisper model (base, small or turbo) on this computer, choose which one and which language, and choose it as the transcription provider. Nothing is downloaded until Install is pressed. */
const LocalWhisperBox: React.FC<Props> = ({ status, onStatus, desktop }) => {
  const [open, setOpen] = useState(false);
  const [installingKey, setInstallingKey] = useState<string | null>(null);
  const [progress, setProgress] = useState<LocalVoiceProgress | null>(null);
  const [provider, setProvider] = useState<TranscriptionProvider>(() => getTranscriptionProvider());
  const [model, setModel] = useState<WhisperModelKey>(() => getLocalWhisperModel());
  const [language, setLanguage] = useState<string>(() => getLocalWhisperLanguage());
  const modelIds = status ? status.models.map((entry) => entry.id).join('|') : '';

  useEffect(() => {
    const bridge = typeof window !== 'undefined' ? window.electron?.localVoice : undefined;
    if (!bridge || !modelIds) return undefined;
    const ids = modelIds.split('|');
    return bridge.onProgress((value) => { if (ids.includes(value.modelId)) setProgress(value); });
  }, [modelIds]);

  if (!desktop) {
    return (
      <div className="rounded-lg border border-fg/10 p-2 text-xs" data-testid="local-whisper">
        <strong>Offline transcription:</strong> <span className="text-fg-subtle">it needs the desktop app.</span>
      </div>
    );
  }

  const chosen = status?.models.find((entry) => entry.key === model) ?? null;
  const using = provider === 'local-whisper';
  const busy = Boolean(installingKey) || Boolean(status?.installing);

  const install = async (key: string) => {
    const bridge = window.electron?.localWhisper;
    const entry = status?.models.find((item) => item.key === key);
    if (!bridge || !status || !entry) return;
    setInstallingKey(key);
    setProgress({ phase: 'download', modelId: entry.id, received: 0, total: entry.bytes });
    try {
      const result = await bridge.install({ model: key });
      if (result.ok && result.status) {
        // The model that was just installed is the one to use: that is why it was installed.
        if (isWhisperModelKey(key)) { setLocalWhisperModel(key); setModel(key); }
        rememberLocalWhisperInstalled(result.status.models.find((item) => item.key === key)?.installed ?? result.status.installed);
        onStatus(result.status);
        notify(`${entry.label} is installed and chosen. Tick the box below to use it for transcription.`, { tone: 'success' });
      } else if (!result.canceled) notify(result.error || 'The install failed.', { tone: 'warning' });
    } catch (error) {
      notify(errorText(error), { tone: 'warning' });
    } finally {
      setInstallingKey(null);
    }
  };

  const chooseFolder = async () => {
    try {
      const result = await window.electron!.localVoice!.chooseFolder();
      if ('canceled' in result && result.canceled) return;
      if ('error' in result && result.error) { notify(result.error, { tone: 'warning' }); return; }
      if ('modelsDir' in result) rememberLocalInstalled(result.installed);
      const fresh = await window.electron!.localWhisper!.status();
      rememberLocalWhisperInstalled(fresh.models.find((item) => item.key === model)?.installed ?? fresh.installed);
      onStatus(fresh);
    } catch (error) {
      notify(errorText(error), { tone: 'warning' });
    }
  };

  const chooseModel = (key: WhisperModelKey) => {
    setLocalWhisperModel(key);
    setModel(key);
    // What the page remembers as "installed" is about the chosen model.
    if (status) rememberLocalWhisperInstalled(status.models.find((item) => item.key === key)?.installed ?? false);
  };

  const chooseLanguage = (code: string) => {
    setLocalWhisperLanguage(code);
    setLanguage(code);
  };

  const choose = (next: TranscriptionProvider) => {
    setTranscriptionProvider(next);
    setProvider(next);
    notify(next === 'local-whisper' ? 'Transcription now runs on this computer: free, nothing is sent out.' : 'Transcription is back on Gemini.', { tone: 'success' });
  };

  const anyInstalled = Boolean(status?.models.some((entry) => entry.installed));
  const blockerFor = (needBytes: number) => installBlocker({ freeBytes: status?.freeBytes ?? null, model: { needBytes }, installing: false });
  const percent = progress && progress.phase === 'download' && progress.total ? Math.min(100, Math.floor(((progress.received || 0) / progress.total) * 100)) : null;

  return (
    <div className="rounded-lg border border-fg/10 p-2" data-testid="local-whisper">
      <button type="button" className="flex min-h-[22px] w-full items-center justify-between text-left text-xs" onClick={() => setOpen((value) => !value)} aria-expanded={open}>
        <span>
          <strong>Offline transcription:</strong>{' '}
          {!status ? 'checking…' : chosen?.installed ? `${chosen.label} installed${using ? ', in use' : ''}` : anyInstalled ? `${chosen?.label ?? 'this model'} not installed` : 'not installed'}
        </span>
        <span className="text-fg-subtle">{open ? 'Hide' : 'Show'}</span>
      </button>
      {open && status && (
        <div className="mt-2 flex flex-col gap-2 text-[11px] text-fg-muted">
          <p>
            Whisper is a speech-to-text model that runs on this computer: free, no key, nothing sent out. Each model is one download from the official sherpa-onnx release on github.com (k2-fsa),
            checked against its pinned SHA-256 before it is unpacked. Nothing is downloaded until you press Install.
          </p>
          <ul className="flex flex-col gap-1.5" data-testid="whisper-models">
            {status.models.map((entry) => {
              const key = entry.key as WhisperModelKey;
              const here = progress && progress.modelId === entry.id ? progress : null;
              const installingThis = installingKey === entry.key || entry.installing;
              const blocker = entry.installed ? null : blockerFor(entry.needBytes);
              return (
                <li key={entry.key} className="rounded border border-fg/10 bg-fg/5 p-2" data-testid={`whisper-model-${entry.key}`}>
                  <label className="flex items-start gap-2">
                    <input
                      type="radio" name="whisper-model" className="mt-0.5" checked={model === entry.key} disabled={!entry.installed || !isWhisperModelKey(key)}
                      onChange={() => chooseModel(key)} data-testid={`whisper-choose-${entry.key}`}
                    />
                    <span className="flex-1">
                      <span className="font-medium text-fg">{entry.label}</span>{' '}
                      <span className="text-fg-subtle">{entry.installed ? 'installed' : `${megabytes(entry.bytes)} download`} · {entry.licence}</span>
                      <span className="block text-fg-subtle">{entry.note}</span>
                    </span>
                  </label>
                  {!entry.installed && !installingThis && (
                    <div className="mt-1 pl-5">
                      {blocker && <p className="mb-1 text-warn" role="alert">{blocker}</p>}
                      <button type="button" className="app-button text-xs" disabled={busy || Boolean(blocker)} onClick={() => void install(entry.key)} data-testid={`whisper-install-${entry.key}`}>
                        Install ({megabytes(entry.bytes)})
                      </button>
                    </div>
                  )}
                  {installingThis && (
                    <div className="mt-1 flex flex-col gap-1 pl-5" role="status">
                      <div className="h-1.5 overflow-hidden rounded bg-fg/10"><div className="h-full bg-accent transition-all" style={{ width: `${percent ?? (here?.phase === 'download' || !here ? 0 : 100)}%` }} /></div>
                      <div data-testid="local-progress">{progressText(here)}</div>
                      <button type="button" className="app-button self-start text-xs" onClick={() => void window.electron?.localWhisper?.cancelInstall()}>Cancel</button>
                    </div>
                  )}
                  {here?.phase === 'error' && !installingThis && !here.canceled && <p className="mt-1 pl-5 text-danger" role="alert">{here.error}</p>}
                </li>
              );
            })}
          </ul>
          <p className="text-fg-subtle" data-testid="local-folder">
            Models folder: <span className="break-all font-mono text-fg-muted">{status.modelsDir}</span>
            {!status.folderChosen ? ' (suggested)' : ''}
            {status.freeBytes !== null ? ` · ${gigabytes(status.freeBytes)} free` : ''}
            {' '}<button type="button" className="underline" disabled={busy} onClick={() => void chooseFolder()}>Change…</button>
          </p>
          {anyInstalled && (
            <>
              <label className="flex items-center gap-2">
                Language
                <select className="app-input text-xs" value={language} onChange={(event) => chooseLanguage(event.target.value)} data-testid="whisper-language">
                  {WHISPER_LANGUAGES.map((entry) => <option key={entry.code || 'auto'} value={entry.code}>{entry.label}</option>)}
                </select>
                <span className="text-fg-subtle">Saying the language helps most for Hindi and other languages; detecting it can confuse them with English.</span>
              </label>
              {whisperChoiceWarning(model, language) && <p className="rounded bg-warn/10 px-2 py-1 text-warn" role="status" data-testid="whisper-choice-warning">{whisperChoiceWarning(model, language)}</p>}
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={using} disabled={!chosen?.installed} onChange={(event) => choose(event.target.checked ? 'local-whisper' : 'gemini')} data-testid="local-whisper-use" />
                Use it for transcription (word times, dubbing, subtitles); it replaces Gemini or Scribe while ticked, and is free
              </label>
              <ul className="list-disc pl-4 text-fg-subtle" data-testid="local-whisper-installed">
                <li>It does not say who speaks: in <em>Dub a clip</em>, tick <em>Tell the speakers apart on this computer</em>.</li>
                <li>It gives the words, not a time for each: the word times are placed on the speech in the sound, close but not measured.</li>
                <li>Larger models are slower: base takes about one-fifth of the recording's length on a laptop. Key terms are not used.</li>
              </ul>
            </>
          )}
        </div>
      )}
    </div>
  );
};

export default LocalWhisperBox;
