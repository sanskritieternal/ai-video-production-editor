import React from 'react';
import type { BatchRunController } from '../hooks/useBatchRun';
import { useShotRuns } from '../hooks/useShotRuns';
import { shotRunKey, stopShotRun, type ShotRunKind } from '../services/shotRunControl';

type Props = {
  /** 'video' for a clip on the Filming page, 'image' for a frame on the Storyboard page. */
  kind: ShotRunKind;
  shot: number;
  /** The shot is being made now (its isFilming or isGenerating flag). */
  running: boolean;
  /** The page's batch, so a waiting shot can be held or taken out of it. */
  batch: BatchRunController;
  className?: string;
};

/**
 * The controls on one shot card (plan 99): Stop while it is being made, Hold or Remove while it waits in a batch,
 * Release or Remove while it is held. Shows nothing when there is nothing to do.
 * Stop cancels the shot now and keeps every finished clip and picture. A job already sent to the provider may still be charged.
 */
export const ShotRunControls: React.FC<Props> = ({ kind, shot, running, batch, className }) => {
  const openRuns = useShotRuns();
  const id = String(shot);
  const state = batch.itemState(id);
  const nowMaking = running || state === 'running' || openRuns.includes(shotRunKey(kind, shot));
  const noun = kind === 'video' ? 'clip' : 'picture';
  const label = `shot ${shot}`;

  if (nowMaking) {
    return (
      <div className={`shot-run ${className || ''}`} role="group" aria-label={`Controls for ${label}`}>
        <button
          type="button"
          className="app-button app-secondary text-xs"
          data-automation-id={`shot-stop-${kind}-${shot}`}
          title={`Stop making this ${noun} now. Finished ${noun}s are kept. A job already sent to the provider may still be charged.`}
          onClick={(event) => { event.stopPropagation(); if (!batch.stopItem(id)) stopShotRun(shotRunKey(kind, shot)); }}
        >
          Stop {label}
        </button>
      </div>
    );
  }
  if (state === 'queued' || state === 'held') {
    return (
      <div className={`shot-run ${className || ''}`} role="group" aria-label={`Controls for ${label}`}>
        <span className="shot-run__state" role="status">{state === 'held' ? 'Held' : 'Waiting'}</span>
        {state === 'queued' ? (
          <button
            type="button"
            className="app-button app-secondary text-xs"
            data-automation-id={`shot-hold-${kind}-${shot}`}
            title="Skip this shot while the batch runs. It stays in the batch until you release it."
            onClick={(event) => { event.stopPropagation(); batch.holdItem(id); }}
          >
            Hold
          </button>
        ) : (
          <button
            type="button"
            className="app-button app-primary text-xs"
            data-automation-id={`shot-release-${kind}-${shot}`}
            title="Put this shot back in the queue."
            onClick={(event) => { event.stopPropagation(); batch.releaseItem(id); }}
          >
            Release
          </button>
        )}
        <button
          type="button"
          className="app-button app-tertiary text-xs"
          data-automation-id={`shot-remove-${kind}-${shot}`}
          title="Take this shot out of the batch. Nothing is lost; you can film it again later."
          onClick={(event) => { event.stopPropagation(); batch.stopItem(id); }}
        >
          Remove
        </button>
      </div>
    );
  }
  return null;
};
