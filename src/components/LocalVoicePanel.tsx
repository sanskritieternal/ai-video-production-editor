import React, { useEffect, useState } from 'react';
import { notify } from '../services/appDialogs';
import {
  gigabytes, lastLocalSpeed, megabytes, progressText, rememberLocalInstalled, type LocalVoiceInfo, type LocalVoiceProgress, type LocalVoiceStatus,
} from '../services/localVoice';
import { PlayIcon } from './icons';
import ModelInstallCard from './ModelInstallCard';

type Props = {
  status: LocalVoiceStatus | null;
  /** The page keeps the status (it needs the voice list for speakers); the panel hands every new one back. */
  onStatus: (status: LocalVoiceStatus) => void;
  voice: string;
  onPick: (voice: string) => void;
  onSample: (voice: string) => void;
  sampling: string | null;
  trayToggle: (voice: string) => React.ReactNode;
  desktop: boolean;
};

const GROUPS: Array<{ key: string; label: string; match: (voice: LocalVoiceInfo) => boolean }> = [
  { key: 'hi', label: 'Hindi', match: (voice) => voice.language === 'hi' },
  { key: 'en-US', label: 'American English', match: (voice) => voice.locale === 'en-US' },
  { key: 'en-GB', label: 'British English', match: (voice) => voice.locale === 'en-GB' },
];

const errorText = (error: unknown) => (error instanceof Error ? error.message : String(error));

/** The offline voices: a setup card until the model is installed (folder, size, source, checksum, install), then the voice list. */
const LocalVoicePanel: React.FC<Props> = ({ status, onStatus, voice, onPick, onSample, sampling, trayToggle, desktop }) => {
  const [progress, setProgress] = useState<LocalVoiceProgress | null>(null);
  const [working, setWorking] = useState(false);

  const modelId = status?.model.id;
  useEffect(() => {
    const bridge = typeof window !== 'undefined' ? window.electron?.localVoice : undefined;
    if (!bridge || !modelId) return undefined;
    // The speaker tools install through the same channel; their progress is not this card's.
    return bridge.onProgress((value) => { if (value.modelId === modelId) setProgress(value); });
  }, [modelId]);

  if (!desktop) return <p className="p-2 text-xs text-warn">The offline voices need the desktop app.</p>;
  if (!status) return <p className="p-2 text-xs text-fg-muted">Checking the offline voice…</p>;
  const bridge = window.electron!.localVoice!;

  const install = async () => {
    setWorking(true);
    setProgress({ phase: 'download', modelId: status.model.id, received: 0, total: status.model.bytes });
    try {
      const result = await bridge.install();
      if (result.ok && result.status) { rememberLocalInstalled(result.status.installed); onStatus(result.status); notify('The offline voice is installed. Try a sample.', { tone: 'success' }); }
      else if (!result.canceled) notify(result.error || 'The install failed.', { tone: 'warning' });
    } catch (error) {
      notify(errorText(error), { tone: 'warning' });
    } finally {
      setWorking(false);
    }
  };
  const chooseFolder = async () => {
    try {
      const result = await bridge.chooseFolder();
      if ('canceled' in result && result.canceled) return;
      if ('error' in result && result.error) { notify(result.error, { tone: 'warning' }); return; }
      if ('modelsDir' in result) { rememberLocalInstalled(result.installed); onStatus(result); }
    } catch (error) {
      notify(errorText(error), { tone: 'warning' });
    }
  };

  const speed = lastLocalSpeed();
  const folderLine = (
    <p className="text-[11px] text-fg-subtle" data-testid="local-folder">
      Models folder: <span className="break-all font-mono text-fg-muted">{status.modelsDir}</span>
      {!status.folderChosen && !status.installed ? ' (suggested)' : ''}
      {status.freeBytes !== null ? ` · ${gigabytes(status.freeBytes)} free` : ''}
      {' '}<button type="button" className="underline" disabled={working || status.installing} onClick={() => void chooseFolder()}>Change…</button>
    </p>
  );

  if (!status.installed) {
    return (
      <ModelInstallCard
        title="Install the offline voice"
        intro={`${status.model.label}: ${status.voices.filter((entry) => entry.language === 'en').length} English and ${status.voices.filter((entry) => entry.language === 'hi').length} Hindi voices that run on this computer, with no internet and no key. Nothing is downloaded until you press Install.`}
        points={[
          `One download of ${megabytes(status.model.bytes)} from the official sherpa-onnx release on github.com (k2-fsa), checked against its published SHA-256 before it is unpacked.`,
          `Licence ${status.model.licence}. After the install nothing leaves this computer.`,
          'On a computer without a strong graphics card it is slower than real time (a few seconds of waiting for each second of speech).',
        ]}
        bytes={status.model.bytes} needBytes={status.model.needBytes} modelsDir={status.modelsDir} folderChosen={status.folderChosen} freeBytes={status.freeBytes}
        installing={working || status.installing} progress={progress}
        onInstall={() => void install()} onCancel={() => void bridge.cancelInstall()} onChooseFolder={() => void chooseFolder()}
        testId="local-setup" installTestId="local-install"
      />
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-1" data-testid="local-voices">
      {folderLine}
      <ul className="min-h-0 flex-1 overflow-y-auto pr-1" aria-label="Local voices">
        {GROUPS.map((group) => {
          const voices = status.voices.filter(group.match);
          if (!voices.length) return null;
          return (
            <React.Fragment key={group.key}>
              <li className="px-1 pb-1 pt-2 text-[10px] uppercase tracking-wide text-fg-subtle">{group.label}</li>
              {voices.map((entry) => (
                <li key={entry.id} className={`mb-1 flex items-center gap-2 rounded-lg border px-2 py-1.5 text-xs ${voice === entry.id ? 'border-accent/40 bg-accent/10' : 'border-transparent hover:bg-fg/5'}`}>
                  <button type="button" className="min-w-0 flex-1 text-left" onClick={() => onPick(entry.id)} aria-pressed={voice === entry.id}>
                    <div className="truncate font-medium">{entry.label.split(' · ')[0]} <span className="font-normal text-fg-subtle">· {entry.gender === 'Female' ? '♀' : '♂'}</span></div>
                    <div className="truncate text-[10px] text-fg-subtle">{entry.id}</div>
                  </button>
                  {trayToggle(entry.id)}
                  <button type="button" className="app-button text-[11px]" title="Play a sample (runs on this computer, so it takes a moment)" disabled={Boolean(sampling)} onClick={() => onSample(entry.id)}>{sampling === entry.id ? '…' : <PlayIcon className="h-3 w-3" />}</button>
                </li>
              ))}
            </React.Fragment>
          );
        })}
      </ul>
      {speed && <p className="text-[11px] text-fg-subtle" data-testid="local-speed">{speed}</p>}
    </div>
  );
};

export default LocalVoicePanel;
