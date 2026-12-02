import React, { useState } from 'react';
import { describeDriftReport, findLookDrift, type DriftReport, type FrameStats } from '../services/filmLookDrift';
import { measureImageFrame } from '../services/filmLookDriftBrowser';

type Props = { shots: Array<{ shot: number; imageUrl?: string }> };

/** A hint under the film look: which shot pictures stand out in colour from the middle of the others (APP-150, part 4). It never blocks anything. */
export const FilmLookDriftCheck: React.FC<Props> = ({ shots }) => {
  const [busy, setBusy] = useState(false);
  const [report, setReport] = useState<DriftReport | null>(null);
  const [skipped, setSkipped] = useState<number[]>([]);
  const withPicture = shots.filter((entry) => entry.imageUrl);

  const run = async () => {
    setBusy(true);
    const frames: Array<{ shot: number; stats: FrameStats }> = [];
    const unreadable: number[] = [];
    for (const entry of withPicture) {
      try { frames.push({ shot: entry.shot, stats: await measureImageFrame(entry.imageUrl as string) }); } catch { unreadable.push(entry.shot); }
    }
    setReport(findLookDrift(frames));
    setSkipped(unreadable);
    setBusy(false);
  };

  return (
    <div className="space-y-1" data-testid="film-look-drift-check">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={run} disabled={busy || withPicture.length === 0} className="app-button app-secondary text-xs" title="Measures the colour cast and colour strength of every shot picture and lists the ones that stand out from the others. A hint only: pictures of very different scenes can differ for honest reasons.">
          {busy ? 'Measuring pictures…' : 'Check the pictures for look drift'}
        </button>
        <span className="text-[11px] text-fg-subtle">{withPicture.length} shot picture{withPicture.length === 1 ? '' : 's'} to compare</span>
      </div>
      {report && (
        <p className="text-xs text-fg-muted" role="status">
          {describeDriftReport(report)}{skipped.length ? ` Could not read the picture of shot ${skipped.join(', ')}.` : ''}
        </p>
      )}
    </div>
  );
};
