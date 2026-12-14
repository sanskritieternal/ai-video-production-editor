import React, { useMemo } from 'react';
import type { ShotPrompt } from '../types';
import { buildSceneProgress } from '../services/sceneProgress.ts';

interface SceneProgressCardProps {
  shots: ShotPrompt[];
  onOpenProject?: () => void;
}

/**
 * Dashboard block (audit A-033): one line per scene with how many shots have a picture and a clip, a mark for pictures and
 * clips that are out of date, and a short list of what needs attention. Shown only when the project has shots.
 */
const SceneProgressCard: React.FC<SceneProgressCardProps> = ({ shots, onOpenProject }) => {
  const { rows, attention, attentionTotal } = useMemo(() => buildSceneProgress(shots), [shots]);
  if (rows.length === 0) return null;
  return (
    <div className="ws-scenes" data-scene-progress>
      <ul className="ws-scenes__list" aria-label="Progress by scene">
        {rows.map((row) => {
          const filmed = row.total ? Math.round((row.filmed / row.total) * 100) : 0;
          const framed = row.total ? Math.round((row.framed / row.total) * 100) : 0;
          return (
            <li key={row.scene} className="ws-scenes__row">
              <div className="ws-scenes__name" title={row.label}>{row.label}</div>
              <div className="ws-scenes__bar" role="img" aria-label={`${row.framed} of ${row.total} shots have a picture, ${row.filmed} have a clip`}>
                <span className="ws-scenes__framed" style={{ width: `${framed}%` }} />
                <span className="ws-scenes__filmed" style={{ width: `${filmed}%` }} />
              </div>
              <div className="ws-scenes__count">
                {row.framed}/{row.total} pictures · {row.filmed}/{row.total} clips
                {row.working > 0 && <span className="ws-scenes__tag"> · {row.working} being made</span>}
                {row.stale > 0 && <span className="ws-scenes__tag ws-scenes__tag--warn"> · {row.stale} out of date</span>}
              </div>
            </li>
          );
        })}
      </ul>
      <p className="ws-note">The grey bar counts pictures, the green bar counts clips.</p>
      {attentionTotal > 0 ? (
        <div className="ws-scenes__attention">
          <div className="ws-scenes__title">Needs attention</div>
          <ul>
            {attention.map((item) => (
              <li key={`${item.shot}-${item.kind}`}>Shot {item.shot}{item.scene ? ` (scene ${item.scene})` : ''}: {item.text}.</li>
            ))}
          </ul>
          {attentionTotal > attention.length && <p className="ws-note">{attentionTotal - attention.length} more.</p>}
          {onOpenProject && <button type="button" className="app-button app-secondary text-xs" onClick={onOpenProject}>Open Project work</button>}
        </div>
      ) : (
        <p className="ws-note">Nothing is out of date.</p>
      )}
    </div>
  );
};

export default SceneProgressCard;
