import React, { useSyncExternalStore } from 'react';
import type { ShotPrompt } from '../types';
import {
  AUDIO_POLICIES, changeProjectAudioPolicy, changeSceneAudioPolicy, getProjectAudioPolicies, subscribeAudioPolicies, type AudioPolicy,
} from '../services/audioPolicy';

const subscribe = (onChange: () => void) => subscribeAudioPolicies(() => onChange());
const snapshot = () => JSON.stringify(getProjectAudioPolicies());

const PolicySelect: React.FC<{ value: AudioPolicy; onChange: (value: AudioPolicy) => void; label: string; automationId: string; inheritLabel?: string }> = ({ value, onChange, label, automationId, inheritLabel }) => (
  <select
    aria-label={label}
    data-automation-id={automationId}
    value={value}
    onChange={(event) => onChange(event.target.value as AudioPolicy)}
    className="bg-panel text-fg text-xs p-1.5 rounded border border-line-strong focus:border-accent"
    title={AUDIO_POLICIES.find((entry) => entry.id === value)?.hint}
  >
    {AUDIO_POLICIES.map((entry) => <option key={entry.id} value={entry.id}>{entry.id === 'auto' && inheritLabel ? inheritLabel : entry.label}</option>)}
  </select>
);

/** The sound policy for the whole film and for each scene. A shot can change it again in its own settings. */
const AudioPolicyPanel: React.FC<{ shots: ShotPrompt[] }> = ({ shots }) => {
  const policies = JSON.parse(useSyncExternalStore(subscribe, snapshot, snapshot)) as ReturnType<typeof getProjectAudioPolicies>;
  const scenes = Array.from(new Set(shots.map((shot) => shot.sceneNumber).filter((value): value is number => typeof value === 'number'))).sort((a, b) => a - b);
  return (
    <details className="rounded border border-line bg-panel/40 p-2 text-xs" data-automation-id="audio.policy.panel">
      <summary className="cursor-pointer font-medium text-fg">Sound policy{policies.global !== 'auto' ? `: ${AUDIO_POLICIES.find((entry) => entry.id === policies.global)?.label}` : ''}</summary>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <span className="text-fg-subtle">Whole film</span>
        <PolicySelect value={policies.global} onChange={changeProjectAudioPolicy} label="Sound policy for the whole film" automationId="audio.policy.global" />
      </div>
      {scenes.length > 0 ? (
        <div className="mt-2 grid grid-cols-1 gap-1 sm:grid-cols-2">
          {scenes.map((scene) => (
            <div key={scene} className="flex items-center gap-2">
              <span className="w-16 text-fg-subtle">Scene {scene}</span>
              <PolicySelect value={policies.scenes[String(scene)] ?? 'auto'} onChange={(value) => changeSceneAudioPolicy(scene, value)} label={`Sound policy for scene ${scene}`} automationId={`audio.policy.scene.${scene}`} inheritLabel="Like the whole film" />
            </div>
          ))}
        </div>
      ) : null}
      <p className="mt-2 text-fg-subtle">The most specific setting wins: shot, then scene, then the whole film. It decides whether the video model may make sound and adds a line about music to the prompt.</p>
    </details>
  );
};

export { PolicySelect };
export default AudioPolicyPanel;
