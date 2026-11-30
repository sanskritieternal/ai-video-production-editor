import React from 'react';
import type { ShotPrompt } from '../types';
import { cameraAdviceForShot } from '../services/cameraAdvice';

type Props = {
  shot: Pick<ShotPrompt, 'shot' | 'sceneNumber' | 'sceneShotNumber' | 'description' | 'cameraMovementPreset' | 'shotTypePresetId'>;
  allShots: Array<Pick<ShotPrompt, 'shot' | 'sceneNumber' | 'sceneShotNumber' | 'description' | 'cameraMovementPreset' | 'shotTypePresetId'>>;
  /** Sets only the movement (the shot type and lens stay as the user chose them). */
  onUseMovement: (presetId: string) => void;
};

/** Under the camera controls of a Filming card (APP-194): the camera recipe for the feeling the shot names, and warnings about opposite directions between neighbouring shots. Text only; nothing is changed unless the button is pressed. */
const CameraAdviceNotes: React.FC<Props> = ({ shot, allShots, onUseMovement }) => {
  const advice = cameraAdviceForShot(shot, allShots);
  if (!advice.emotion && advice.warnings.length === 0) return null;
  const { emotion } = advice;
  return (
    <div className="space-y-1" data-testid="camera-advice">
      {emotion && (
        <div className="flex items-start justify-between gap-2 text-[10px] text-fg-subtle">
          <span>
            {emotion.emotion}: {emotion.hint} Try {emotion.movementLabel.toLowerCase()}, {emotion.shotTypeLabel.toLowerCase()}{emotion.lensLabel ? `, ${emotion.lensLabel.toLowerCase()}` : ''}.
          </span>
          {emotion.movementIsNew && (
            <button type="button" onClick={() => onUseMovement(emotion.movementId)} className="shrink-0 px-2 py-1 rounded border border-line text-fg hover:border-accent">Use movement</button>
          )}
        </div>
      )}
      {advice.warnings.map((text, index) => (
        <p key={index} className="text-[10px] text-warn">{text}</p>
      ))}
    </div>
  );
};

export default CameraAdviceNotes;
