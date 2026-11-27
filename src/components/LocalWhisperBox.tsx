import React, { useEffect, useState } from 'react';
import { notify } from '../services/appDialogs';
import { megabytes, rememberLocalInstalled, type LocalVoiceProgress } from '../services/localVoice';
import type { LocalWhisperStatus } from '../services/localWhisper';
import { getTranscriptionProvider, rememberLocalWhisperInstalled, setTranscriptionProvider, type TranscriptionProvider } from '../services/transcriptionService';
import ModelInstallCard from './ModelInstallCard';

type Props = {
  /** The page keeps the status; the box hands every new one back. */
  status: LocalWhisperStatus | null;
  onStatus: (status: LocalWhisperStatus) => void;
  desktop: boolean;
};

const errorText = (error: unknown) => (error instanceof Error ? error.message : String(error));

/** The offline transcription of the Voice page: install Whisper base on this computer, and choose it as the transcription provider. Nothing is downloaded until Install is pressed. */
const LocalWhisperBox: React.FC<Props> = ({ status, onStatus, desktop }) => {
  const [open, setOpen] = useState(false);
  const [working, setWorking] = useState(false);
  const [progress, setProgress] = useState<LocalVoiceProgress | null>(null);
  const [provider, setProvider] = useState<TranscriptionProvider>(() => getTranscriptionProvider());
  const packId = status?.pack.id;

  useEffect(() => {
    const bridge = typeof window !== 'undefined' ? window.electron?.localVoice : undefined;
    if (!bridge || !packId) return undefined;
    return bridge.onProgress((value) => { if (value.modelId === packId) setProgress(value); });
  }, [packId]);

  if (!desktop) {
    return (
      <div className="rounded-lg border border-fg/10 p-2 text-xs" data-testid="local-whisper">
        <strong>Offline transcription:</strong> <span className="text-fg-subtle">it needs the desktop app.</span>
      </div>
    );
  }

  const install = async () => {
    const bridge = window.electron?.localWhisper;
    if (!bridge || !status) return;
    setWorking(true);
    setProgress({ phase: 'download', modelId: status.pack.id, received: 0, total: status.pack.bytes });
    try {
      const result = await bridge.install();
      if (result.ok && result.status) { rememberLocalWhisperInstalled(result.status.installed); onStatus(result.status); notify('The offline transcription is installed. Choose it below to use it.', { tone: 'success' }); }
      else if (!result.canceled) notify(result.error || 'The install failed.', { tone: 'warning' });
    } catch (error) {
      notify(errorText(error), { tone: 'warning' });
    } finally {
      setWorking(false);
    }
  };

  const chooseFolder = async () => {
    try {
      const result = await window.electron!.localVoice!.chooseFolder();
      if ('canceled' in result && result.canceled) return;
      if ('error' in result && result.error) { notify(result.error, { tone: 'warning' }); return; }
      if ('modelsDir' in result) rememberLocalInstalled(result.installed);
      const fresh = await window.electron!.localWhisper!.status();
      rememberLocalWhisperInstalled(fresh.installed);
      onStatus(fresh);
    } catch (error) {
      notify(errorText(error), { tone: 'warning' });
    }
  };

  const choose = (next: TranscriptionProvider) => {
    setTranscriptionProvider(next);
    setProvider(next);
    notify(next === 'local-whisper' ? 'Transcription now runs on this computer: free, nothing is sent out.' : 'Transcription is back on Gemini.', { tone: 'success' });
  };

  const using = provider === 'local-whisper';
  return (
    <div className="rounded-lg border border-fg/10 p-2" data-testid="local-whisper">
      <button type="button" className="flex w-full items-center justify-between text-left text-xs" onClick={() => setOpen((value) => !value)} aria-expanded={open}>
        <span><strong>Offline transcription:</strong> {!status ? 'checking…' : status.installed ? (using ? 'installed, in use' : 'installed') : 'not installed'}</span>
        <span className="text-fg-subtle">{open ? 'Hide' : 'Show'}</span>
      </button>
      {open && status && (
        <div className="mt-2 flex flex-col gap-2 text-[11px] text-fg-muted">
          {status.installed ? (
            <>
              <p data-testid="local-whisper-installed">Installed in <span className="break-all font-mono">{status.modelsDir}</span>. Whisper base runs on this computer and sends nothing out.</p>
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={using} onChange={(event) => choose(event.target.checked ? 'local-whisper' : 'gemini')} data-testid="local-whisper-use" />
                Use it for transcription (word times, dubbing, subtitles); it replaces Gemini or Scribe while ticked, and is free
              </label>
              <ul className="list-disc pl-4 text-fg-subtle">
                <li>English is read well. <strong>Hindi is poor</strong> at this model size (words come out wrong and in Latin letters); a larger model would do better.</li>
                <li>It does not say who speaks: in <em>Dub a clip</em>, tick <em>Tell the speakers apart on this computer</em>.</li>
                <li>It gives the words, not a time for each: the word times are placed on the speech in the sound, close but not measured.</li>
                <li>About one-fifth of the recording's length on a laptop. Key terms are not used.</li>
              </ul>
            </>
          ) : (
            <ModelInstallCard
              title="Install the offline transcription"
              intro="Whisper base, a speech-to-text model that runs on this computer: free, no key, nothing sent out. Nothing is downloaded until you press Install."
              points={[
                `One download of ${megabytes(status.pack.bytes)} from the official sherpa-onnx release on github.com (k2-fsa), checked against its pinned SHA-256 before it is unpacked; about 160 MB stay on disk.`,
                `Licence ${status.pack.licence}.`,
                'English is read well; Hindi is poor at this size. No time for each word: the word times are placed on the speech.',
              ]}
              bytes={status.pack.bytes} needBytes={status.pack.needBytes} modelsDir={status.modelsDir} folderChosen={status.folderChosen} freeBytes={status.freeBytes}
              installing={working || status.installing} progress={progress}
              onInstall={() => void install()} onCancel={() => void window.electron?.localWhisper?.cancelInstall()} onChooseFolder={() => void chooseFolder()}
              testId="whisper-setup" installTestId="whisper-install"
            />
          )}
        </div>
      )}
    </div>
  );
};

export default LocalWhisperBox;
