import React from 'react';
import type { BatchRunController } from '../hooks/useBatchRun';

export type SceneRunScene = { sceneNumber: number; shotIds: string[] };

type Props = {
  batch: BatchRunController;
  scenes: SceneRunScene[];
  /** Words for the thing being made on this page: "frame" or "clip". */
  noun: string;
};

/**
 * One line per scene that has work in the running batch (plan 99): Pause (the shot being made finishes, the rest of the scene waits),
 * Resume and Stop. Other scenes keep going. Shows nothing when no batch is running or the scene has nothing waiting or running.
 */
export const SceneRunControls: React.FC<Props> = ({ batch, scenes, noun }) => {
  if (!batch.active) return null;
  const rows = scenes.map((scene) => {
    const states = scene.shotIds.map((id) => batch.itemState(id));
    const running = states.filter((state) => state === 'running').length;
    const queued = scene.shotIds.filter((_, index) => states[index] === 'queued');
    const held = scene.shotIds.filter((_, index) => states[index] === 'held');
    return { scene, running, queued, held };
  }).filter((row) => row.running + row.queued.length + row.held.length > 0);
  if (rows.length === 0) return null;
  return (
    <div className="scene-run" role="group" aria-label="Scene controls">
      {rows.map(({ scene, running, queued, held }) => {
        const waiting = queued.length + held.length;
        const allWaitingHeld = held.length > 0 && queued.length === 0;
        const n = scene.sceneNumber;
        return (
          <div key={n} className="scene-run__row" data-automation-id={`scene-run-${n}`}>
            <strong>Scene {n}</strong>
            <span className="scene-run__state" role="status">
              {running > 0 ? `${running} being made` : ''}{running > 0 && waiting > 0 ? ' · ' : ''}{waiting > 0 ? `${waiting} ${waiting === 1 ? noun : `${noun}s`} ${allWaitingHeld ? 'paused' : 'waiting'}` : ''}
            </span>
            {queued.length > 0 && (
              <button
                type="button"
                className="app-button app-secondary text-xs"
                data-automation-id={`scene-pause-${n}`}
                title={`Pause scene ${n}: the shot being made finishes, the rest of this scene waits. Other scenes keep going.`}
                onClick={() => batch.holdItems(queued)}
              >
                Pause scene
              </button>
            )}
            {held.length > 0 && (
              <button
                type="button"
                className="app-button app-primary text-xs"
                data-automation-id={`scene-resume-${n}`}
                title={`Put the paused shots of scene ${n} back in the queue.`}
                onClick={() => batch.releaseItems(held)}
              >
                Resume scene
              </button>
            )}
            <button
              type="button"
              className="app-button app-tertiary text-xs"
              data-automation-id={`scene-stop-${n}`}
              title={`Stop scene ${n}: the shot being made is cancelled and the waiting shots leave the batch. Finished ${noun}s are kept. Other scenes keep going.`}
              onClick={() => batch.stopItems(scene.shotIds)}
            >
              Stop scene
            </button>
          </div>
        );
      })}
    </div>
  );
};
