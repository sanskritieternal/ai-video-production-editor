import React from 'react';
import type { ReferenceItem, ShotPrompt, StoryBible } from '../types';
import type { SpeakingModelOptions } from '../services/videoNarrationPrompt';
import { dialogueWarnings, summarizeDialogueWarnings } from '../services/dialogueRoute';

type Props = {
  shots: ShotPrompt[];
  storyBible: StoryBible;
  setShotPrompts: React.Dispatch<React.SetStateAction<ShotPrompt[]>>;
  modelId: string;
  modelName: string;
  references: ReferenceItem[];
  speakingOptions: SpeakingModelOptions;
};

const shotList = (numbers: number[]): string => `shot${numbers.length === 1 ? '' : 's'} ${numbers.join(', ')}`;

/** Before filming: the speaking characters whose voice will not match on the chosen model (plan 57 stage 1). Shows nothing when all is well. */
const DialogueRoutePanel: React.FC<Props> = ({ shots, storyBible, setShotPrompts, modelId, modelName, references, speakingOptions }) => {
  const warnings = dialogueWarnings(shots, modelId, modelName, storyBible.voiceSource, speakingOptions, { references, filmChoice: storyBible.dialogueVoice });
  if (warnings.length === 0) return null;
  const groups = summarizeDialogueWarnings(warnings);
  const apply = (numbers: number[], patch: Partial<ShotPrompt>) => {
    const wanted = new Set(numbers);
    setShotPrompts((previous) => previous.map((shot) => (wanted.has(shot.shot) ? { ...shot, ...patch } : shot)));
  };
  return (
    <div className="batch-controls" role="group" aria-label="Speaking characters that will not match">
      {groups.map((group) => {
        const fix = warnings.find((warning) => warning.kind === group.kind && warning.message === group.message)?.fix;
        return (
          <span key={`${group.kind}-${group.message}`} className="batch-controls__status" role="status" style={{ flexBasis: '100%' }}>
            {group.message} ({shotList(group.shots)}).{' '}
            {fix && <button type="button" className="app-button app-secondary text-[11px]" onClick={() => apply(group.shots, fix.patch)}>{fix.label} for {group.shots.length === 1 ? 'this shot' : `all ${group.shots.length}`}</button>}
            {!fix && group.kind === 'recording-missing' && 'Record the voice first, or choose a model that speaks.'}
            {!fix && group.kind === 'model-silent' && 'Choose a model that makes sound (or switch its sound on).'}
          </span>
        );
      })}
    </div>
  );
};

export default DialogueRoutePanel;
