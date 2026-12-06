import React, { useEffect, useState } from 'react';
import { notify } from '../services/appDialogs';
import { megabytes, rememberLocalInstalled, type LocalVoiceProgress } from '../services/localVoice';
import { rememberSpeakerToolsInstalled, type LocalSpeakerStatus } from '../services/localSpeaker';
import ModelInstallCard from './ModelInstallCard';

type Props = {
  /** The page keeps the status (the clip list and the dub box need to know whether the tools are installed); the box hands every new one back. */
  status: LocalSpeakerStatus | null;
  onStatus: (status: LocalSpeakerStatus) => void;
  desktop: boolean;
};

const errorText = (error: unknown) => (error instanceof Error ? error.message : String(error));

/** The offline speaker tools of the Voice page: install them (two small models), and what they are for. Nothing is downloaded until Install is pressed. */
const SpeakerToolsBox: React.FC<Props> = ({ status, onStatus, desktop }) => {
  const [open, setOpen] = useState(false);
  const [working, setWorking] = useState(false);
  const [progress, setProgress] = useState<LocalVoiceProgress | null>(null);
  const packId = status?.pack.id;

  useEffect(() => {
    const bridge = typeof window !== 'undefined' ? window.electron?.localVoice : undefined;
    if (!bridge || !packId) return undefined;
    return bridge.onProgress((value) => { if (value.modelId === packId) setProgress(value); });
  }, [packId]);

  if (!desktop) {
    return (
      <div className="rounded-lg border border-fg/10 p-2 text-xs" data-testid="speaker-tools">
        <strong>Speaker tools (offline):</strong> <span className="text-fg-subtle">they need the desktop app.</span>
      </div>
    );
  }

  const install = async () => {
    const bridge = window.electron?.localSpeaker;
    if (!bridge || !status) return;
    setWorking(true);
    setProgress({ phase: 'download', modelId: status.pack.id, received: 0, total: status.pack.bytes });
    try {
      const result = await bridge.install();
      if (result.ok && result.status) { rememberSpeakerToolsInstalled(result.status.installed); onStatus(result.status); notify('The speaker tools are installed.', { tone: 'success' }); }
      else if (!result.canceled) notify(result.error || 'The install failed.', { tone: 'warning' });
    } catch (error) {
      notify(errorText(error), { tone: 'warning' });
    } finally {
      setWorking(false);
    }
  };

  const chooseFolder = async () => {
    try {
      // The folder is the voice models' folder too: one place for every offline model.
      const result = await window.electron!.localVoice!.chooseFolder();
      if ('canceled' in result && result.canceled) return;
      if ('error' in result && result.error) { notify(result.error, { tone: 'warning' }); return; }
      if ('modelsDir' in result) rememberLocalInstalled(result.installed);
      const fresh = await window.electron!.localSpeaker!.status();
      rememberSpeakerToolsInstalled(fresh.installed);
      onStatus(fresh);
    } catch (error) {
      notify(errorText(error), { tone: 'warning' });
    }
  };

  return (
    <div className="rounded-lg border border-fg/10 p-2" data-testid="speaker-tools">
      <button type="button" className="flex min-h-[22px] w-full items-center justify-between text-left text-xs" onClick={() => setOpen((value) => !value)} aria-expanded={open}>
        <span><strong>Speaker tools (offline):</strong> {!status ? 'checking…' : status.installed ? 'installed' : 'not installed'}</span>
        <span className="text-fg-subtle">{open ? 'Hide' : 'Show'}</span>
      </button>
      {open && status && (
        <div className="mt-2 flex flex-col gap-2 text-[11px] text-fg-muted">
          {status.installed ? (
            <>
              <p data-testid="speaker-tools-installed">Installed in <span className="break-all font-mono">{status.modelsDir}</span>. They run on this computer and send nothing out.</p>
              <ul className="list-disc pl-4 text-fg-subtle">
                <li><strong>Check voices</strong> (above the clips): does each line still sound like the same voice as the others of its speaker?</li>
                <li><strong>Dub a clip → tell speakers apart on this computer</strong>: who speaks when in a recording, when the transcription does not say.</li>
                <li>The same two things for agents: <code>voice_check_drift</code> and <code>voice_diarize</code>.</li>
              </ul>
              <p className="text-fg-subtle">A score or a speaker count is a measurement, not a judgement: close voices can be mixed up, so listen before trusting it.</p>
            </>
          ) : (
            <ModelInstallCard
              title="Install the speaker tools"
              intro="Two small models that run on this computer: one finds who speaks when in a recording, the other tells whether two stretches of speech are the same voice. Nothing is downloaded until you press Install."
              points={[
                `Two files, ${megabytes(status.pack.bytes)} in all, from the official sherpa-onnx releases on github.com (k2-fsa), each checked against its pinned SHA-256 before it is unpacked.`,
                `Licences: ${status.pack.licence}. The embedding model asks for credit (CC-BY-4.0): WeSpeaker CAM++ trained on VoxCeleb.`,
                'They need a few seconds of work for a minute of speech on a laptop, and no graphics card.',
              ]}
              bytes={status.pack.bytes} needBytes={status.pack.needBytes} modelsDir={status.modelsDir} folderChosen={status.folderChosen} freeBytes={status.freeBytes}
              installing={working || status.installing} progress={progress}
              onInstall={() => void install()} onCancel={() => void window.electron?.localSpeaker?.cancelInstall()} onChooseFolder={() => void chooseFolder()}
              testId="speaker-setup" installTestId="speaker-install"
            />
          )}
        </div>
      )}
    </div>
  );
};

export default SpeakerToolsBox;
