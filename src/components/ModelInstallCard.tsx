import React from 'react';
import { gigabytes, installBlocker, megabytes, progressText, type LocalVoiceProgress } from '../services/localVoice';

type Props = {
  title: string;
  /** What the model does, in a sentence or two. */
  intro: React.ReactNode;
  /** One line each: what is downloaded and from where, the licence, what to expect. */
  points: React.ReactNode[];
  bytes: number;
  needBytes: number;
  modelsDir: string;
  folderChosen: boolean;
  freeBytes: number | null;
  /** True while this model (or any install) is running. */
  installing: boolean;
  progress: LocalVoiceProgress | null;
  onInstall: () => void;
  onCancel: () => void;
  onChooseFolder: () => void;
  testId?: string;
  installTestId?: string;
};

/** The setup card of an offline model: what will be downloaded, where it goes, and Install and Cancel. Nothing is downloaded until Install is pressed. */
const ModelInstallCard: React.FC<Props> = ({ title, intro, points, bytes, needBytes, modelsDir, folderChosen, freeBytes, installing, progress, onInstall, onCancel, onChooseFolder, testId = 'model-install', installTestId = 'model-install-button' }) => {
  const blocker = installBlocker({ freeBytes, model: { needBytes }, installing });
  const percent = progress && progress.phase === 'download' && progress.total ? Math.min(100, Math.floor(((progress.received || 0) / progress.total) * 100)) : null;
  return (
    <div className="flex min-h-0 flex-col gap-2 rounded-lg border border-fg/10 bg-fg/5 p-3 text-xs" data-testid={testId}>
      <div className="font-medium">{title}</div>
      <p className="text-fg-muted">{intro}</p>
      <ul className="list-disc pl-4 text-[11px] text-fg-subtle">{points.map((point, index) => <li key={index}>{point}</li>)}</ul>
      <p className="text-[11px] text-fg-subtle" data-testid="local-folder">
        Models folder: <span className="break-all font-mono text-fg-muted">{modelsDir}</span>
        {!folderChosen ? ' (suggested)' : ''}
        {freeBytes !== null ? ` · ${gigabytes(freeBytes)} free` : ''}
        {' '}<button type="button" className="underline" disabled={installing} onClick={onChooseFolder}>Change…</button>
      </p>
      {blocker && !installing && <p className="text-warn" role="alert">{blocker}</p>}
      {installing ? (
        <div className="flex flex-col gap-1" role="status">
          <div className="h-1.5 overflow-hidden rounded bg-fg/10"><div className="h-full bg-accent transition-all" style={{ width: `${percent ?? (progress?.phase === 'download' ? 0 : 100)}%` }} /></div>
          <div className="text-fg-muted" data-testid="local-progress">{progressText(progress)}</div>
          <button type="button" className="app-button self-start text-xs" onClick={onCancel}>Cancel</button>
        </div>
      ) : (
        <button type="button" className="app-button app-primary self-start text-xs" disabled={Boolean(blocker)} onClick={onInstall} data-testid={installTestId}>Install ({megabytes(bytes)})</button>
      )}
      {progress?.phase === 'error' && !installing && !progress.canceled && <p className="text-danger" role="alert">{progress.error}</p>}
    </div>
  );
};

export default ModelInstallCard;
