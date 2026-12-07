import React from 'react';
import type { ShotPrompt } from '../types';
import { CAMERA_FEEL_OPTIONS, CAMERA_FEEL_LABELS, getCameraFeelOption, suggestCameraFeelForBehavior, suggestCameraFeelForGenre, type CameraFeelKind } from '../data/cameraFeel';
import { applyCameraFeelLine, applyCameraFeelToPrompt, cameraFeelField } from '../services/cameraFeelPrompt';

type Props = {
  shot: Pick<ShotPrompt, 'motionPrompt' | 'focusStyle' | 'cameraStability' | 'cameraPace'>;
  /** The world genre text (comma-separated chips); used only for the suggestion line. */
  genre?: string;
  /** The Creative DNA camera behaviour of the project; used for the suggestion when the genre gives none. */
  behavior?: string;
  /** Fields to merge into the shot: the chosen id, the rewritten motion prompt, and the four continuity fields cleared. */
  onChange: (patch: Partial<ShotPrompt>) => void;
};

const KINDS: CameraFeelKind[] = ['focus', 'stability', 'pace'];
const SELECT_CLASS = 'w-full bg-panel text-fg text-xs p-2 rounded border border-line focus:border-accent';
const CLEARED = {
  filmingContinuityRefinedPrompt: undefined,
  filmingContinuityRefinementSummary: undefined,
  filmingContinuityRefinementPasses: undefined,
  continuityReview: undefined,
} as const;

/** Focus, camera stability and camera pace of a shot (APP-187, APP-190). Each choice writes one line into the motion prompt. */
const CameraFeelControls: React.FC<Props> = ({ shot, genre, behavior, onChange }) => {
  const valueOf = (kind: CameraFeelKind) => {
    const id = shot[cameraFeelField(kind)] || 'none';
    return getCameraFeelOption(kind, id) ? id : 'none';
  };

  const choose = (kind: CameraFeelKind, id: string) => {
    onChange({
      [cameraFeelField(kind)]: id,
      motionPrompt: applyCameraFeelLine(shot.motionPrompt || '', kind, id),
      ...CLEARED,
    });
  };

  const suggestion = suggestCameraFeelForGenre(genre) ?? suggestCameraFeelForBehavior(behavior);
  const pace = suggestion ? getCameraFeelOption('pace', suggestion.pace) : undefined;
  const stability = suggestion ? getCameraFeelOption('stability', suggestion.stability) : undefined;
  const alreadyApplied = !!suggestion && valueOf('pace') === suggestion.pace && valueOf('stability') === suggestion.stability;

  const applySuggestion = () => {
    if (!suggestion) return;
    const fields = { focusStyle: shot.focusStyle, cameraStability: suggestion.stability, cameraPace: suggestion.pace };
    onChange({
      cameraStability: suggestion.stability,
      cameraPace: suggestion.pace,
      motionPrompt: applyCameraFeelToPrompt(shot.motionPrompt || '', fields),
      ...CLEARED,
    });
  };

  return (
    <div className="space-y-2">
      {KINDS.map((kind) => {
        const selected = getCameraFeelOption(kind, valueOf(kind));
        return (
          <div key={kind} className="space-y-1">
            <span className="text-[10px] uppercase tracking-wider text-fg-subtle">{CAMERA_FEEL_LABELS[kind]}</span>
            <select value={valueOf(kind)} onChange={(e) => choose(kind, e.target.value)} className={SELECT_CLASS} aria-label={CAMERA_FEEL_LABELS[kind]}>
              {CAMERA_FEEL_OPTIONS[kind].map((option) => (
                <option key={option.id} value={option.id} title={option.note}>{option.note ? `${option.label} (may not work)` : option.label}</option>
              ))}
            </select>
            {selected?.note && <div className="text-[10px] text-warn">{selected.note}</div>}
          </div>
        );
      })}
      {suggestion && pace && stability && !alreadyApplied && (
        <div className="flex items-center justify-between gap-2 text-[10px] text-fg-subtle">
          <span>Suggested for {suggestion.chip}: {pace.label.toLowerCase()}, {stability.label.toLowerCase()}</span>
          <button type="button" onClick={applySuggestion} className="px-2 py-1 rounded border border-line text-fg hover:border-accent">Apply</button>
        </div>
      )}
    </div>
  );
};

export default CameraFeelControls;
