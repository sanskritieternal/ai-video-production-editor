import React, { useEffect, useMemo, useState } from 'react';
import { notify } from '../services/appDialogs';
import {
  gigabytes, installBlocker, lastLocalSpeed, megabytes, progressText, rememberLocalInstalled, type LocalVoiceInfo, type LocalVoiceProgress, type LocalVoiceStatus,
} from '../services/localVoice';
import { PlayIcon } from './icons';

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

  useEffect(() => {
    const bridge = typeof window !== 'undefined' ? window.electron?.localVoice : undefined;
    if (!bridge) return undefined;
    return bridge.onProgress((value) => setProgress(value));
  }, []);

  const blocker = useMemo(() => (status ? installBlocker({ freeBytes: status.freeBytes, model: status.model, installing: working || status.installing }) : null), [status, working]);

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
    const installing = working || status.installing;
    const percent = progress && progress.phase === 'download' && progress.total ? Math.min(100, Math.floor(((progress.received || 0) / progress.total) * 100)) : null;
    return (
      <div className="flex min-h-0 flex-col gap-2 overflow-y-auto rounded-lg border border-fg/10 bg-fg/5 p-3 text-xs" data-testid="local-setup">
        <div className="font-medium">Install the offline voice</div>
        <p className="text-fg-muted">
          {status.model.label}: {status.voices.filter((entry) => entry.language === 'en').length} English and {status.voices.filter((entry) => entry.language === 'hi').length} Hindi voices that run on this computer, with no internet and no key. Nothing is downloaded until you press Install.
        </p>
        <ul className="list-disc pl-4 text-[11px] text-fg-subtle">
          <li>One download of {megabytes(status.model.bytes)} from the official sherpa-onnx release on github.com (k2-fsa), checked against its published SHA-256 before it is unpacked.</li>
          <li>Licence {status.model.licence}. After the install nothing leaves this computer.</li>
          <li>On a computer without a strong graphics card it is slower than real time (a few seconds of waiting for each second of speech).</li>
        </ul>
        {folderLine}
        {blocker && !installing && <p className="text-warn" role="alert">{blocker}</p>}
        {installing ? (
          <div className="flex flex-col gap-1" role="status">
            <div className="h-1.5 overflow-hidden rounded bg-fg/10"><div className="h-full bg-accent transition-all" style={{ width: `${percent ?? (progress?.phase === 'download' ? 0 : 100)}%` }} /></div>
            <div className="text-fg-muted" data-testid="local-progress">{progressText(progress)}</div>
            <button type="button" className="app-button text-xs self-start" onClick={() => void bridge.cancelInstall()}>Cancel</button>
          </div>
        ) : (
          <button type="button" className="app-button app-primary text-xs self-start" disabled={Boolean(blocker)} onClick={() => void install()} data-testid="local-install">Install ({megabytes(status.model.bytes)})</button>
        )}
        {progress?.phase === 'error' && !installing && !progress.canceled && <p className="text-danger" role="alert">{progress.error}</p>}
      </div>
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
