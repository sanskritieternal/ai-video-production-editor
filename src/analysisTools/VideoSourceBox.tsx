import React, { useState } from 'react';
import { LIMITS } from './guards';
import { formatClock } from './framePlanner';
import { toolButton } from './toolUi';

export type VideoSource = { path: string; name: string; size: number; duration: number; width: number; height: number; fps: number };

const NEEDS_DESKTOP = 'The video tools read a video file with ffmpeg, so they work in the desktop app only.';

/** Reads a video from disk into a VideoSource: its length, size and frame rate come from ffmpeg in the main process. */
export const openVideoPath = async (filePath: string, name: string, size: number): Promise<VideoSource> => {
  const tools = window.electron?.analysisTools;
  if (!tools) throw new Error(NEEDS_DESKTOP);
  if (size > LIMITS.maxVideoBytes) throw new Error('The video is larger than 8 GB.');
  const probe = await tools.probeVideo({ filePath });
  if (!probe.ok || !probe.duration) throw new Error(probe.error || 'The video could not be read.');
  return { path: filePath, name, size, duration: probe.duration, width: probe.width || 0, height: probe.height || 0, fps: probe.fps || 0 };
};

type Props = {
  source: VideoSource | null;
  onChange: (source: VideoSource | null) => void;
  disabled?: boolean;
  /** Shown under the box, for example how long a video the tool is best for. */
  hint?: string;
  testId: string;
};

/** Choose or drop a local video file. Nothing is uploaded here: the file is only read from disk. */
const VideoSourceBox: React.FC<Props> = ({ source, onChange, disabled, hint, testId }) => {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [dragging, setDragging] = useState(false);
  const tools = typeof window === 'undefined' ? undefined : window.electron?.analysisTools;

  const load = async (task: () => Promise<VideoSource | null>) => {
    setBusy(true);
    setError('');
    try {
      const next = await task();
      if (next) onChange(next);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const choose = () => load(async () => {
    if (!tools) throw new Error(NEEDS_DESKTOP);
    const picked = await tools.pickVideo();
    if ('canceled' in picked && picked.canceled) return null;
    if (!('path' in picked)) return null;
    return openVideoPath(picked.path, picked.name, picked.size);
  });

  const drop = (file: File | undefined) => load(async () => {
    if (!file) return null;
    if (!tools) throw new Error(NEEDS_DESKTOP);
    const filePath = tools.pathForFile(file);
    if (!filePath) throw new Error('The app could not find where that file is stored. Use Choose a video instead.');
    return openVideoPath(filePath, file.name, file.size);
  });

  return (
    <div
      className={`rounded-xl border-2 border-dashed p-4 transition-colors ${dragging ? 'border-accent bg-accent-fill/10' : 'border-line bg-card/50'}`}
      onDragOver={(event) => { event.preventDefault(); event.stopPropagation(); if (!disabled) setDragging(true); }}
      onDragLeave={() => setDragging(false)}
      onDrop={(event) => { event.preventDefault(); event.stopPropagation(); setDragging(false); if (!disabled && !busy) void drop(event.dataTransfer.files[0]); }}
      data-testid={testId}
    >
      {source ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="font-semibold text-fg break-all" data-testid="video-name">{source.name}</div>
            <div className="text-xs text-fg-muted" data-testid="video-info">
              {formatClock(source.duration)} long{source.width ? `, ${source.width}×${source.height}` : ''}{source.fps ? `, ${Math.round(source.fps * 100) / 100} frames a second` : ''}, {(source.size / 1048576).toFixed(1)} MB. Read from your disk; nothing is uploaded except the frames you choose to send.
            </div>
          </div>
          <div className="flex gap-2">
            <button type="button" className={toolButton} disabled={disabled || busy} onClick={() => { void choose(); }}>Replace</button>
            <button type="button" className={toolButton} disabled={disabled || busy} onClick={() => onChange(null)}>Remove</button>
          </div>
        </div>
      ) : (
        <div className="text-center">
          <p className="text-sm text-fg-muted">Drop a video file here, or choose one</p>
          <button type="button" className={`${toolButton} mt-3`} disabled={disabled || busy} onClick={() => { void choose(); }}>Choose a video…</button>
          {hint && <p className="mt-2 text-[11px] text-fg-subtle">{hint}</p>}
          {!tools && <p className="mt-2 text-xs analysis-route--blocked">{NEEDS_DESKTOP}</p>}
        </div>
      )}
      {busy && <p className="mt-2 text-xs text-fg-muted" role="status">Reading the video…</p>}
      {error && <p className="mt-2 text-xs text-danger" role="alert">{error}</p>}
    </div>
  );
};

export default VideoSourceBox;
