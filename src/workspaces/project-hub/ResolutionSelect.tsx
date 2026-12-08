import React from 'react';
import { fitResolution, resolutionChoices, type VideoResolution } from '../../config/videoResolutions';
import { videoResolutionSpecForEngine } from '../../services/videoResolutionForEngine';

type Props = {
  /** The video engine that will make the clip. */
  engineId: string;
  /** This level's own choice; undefined means it follows the next level up. */
  value?: VideoResolution;
  /** What "no choice" means here, for example "Project: 1080p". Default: the engine's own size. */
  inheritedLabel?: string;
  /** The size that would apply when this level has no choice, to show what the engine will really use. */
  inheritedValue?: VideoResolution | null;
  onChange: (next: VideoResolution | undefined) => void;
  ariaLabel: string;
  className?: string;
};

/** One size picker for the Project Hub: the project's default and, in the same form, a single shot's own choice (plan 54). */
export const ResolutionSelect: React.FC<Props> = ({ engineId, value, inheritedLabel, inheritedValue, onChange, ariaLabel, className }) => {
  const spec = videoResolutionSpecForEngine(engineId);
  if (!spec) {
    return <span className="text-[10px] text-fg-muted" data-testid="hub-resolution-fixed">Fixed by this engine</span>;
  }
  const effective = fitResolution(spec, value ?? inheritedValue ?? null);
  return (
    <select
      aria-label={ariaLabel}
      value={value ?? ''}
      onChange={(event) => onChange((event.target.value || undefined) as VideoResolution | undefined)}
      title={effective.changed && effective.note ? effective.note : `This engine will make ${effective.resolution}.`}
      className={className || 'bg-raised text-fg text-xs font-bold py-1 px-2 rounded focus:outline-none'}
    >
      <option value="">{inheritedLabel || `Engine default (${spec.default})`}</option>
      {resolutionChoices(spec).map((choice) => <option key={choice.rung} value={choice.rung}>{choice.label}</option>)}
    </select>
  );
};
