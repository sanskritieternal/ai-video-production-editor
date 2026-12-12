import React, { useSyncExternalStore } from 'react';
import type { ShotPrompt } from '../types';
import {
  MUSIC_SOURCES, changePlaceClips, changeProjectMusicSource, changeSceneMusicSource, getProjectMusicSources, subscribeMusicSources, type MusicSource,
} from '../services/musicSource';
import { ensureAutoApproved } from '../services/musicApproval';

/** Choosing "Build from my cues" is the consent to build by itself after filming, so the first time in a project it says what that costs. */
export const confirmMusicSource = async (value: MusicSource, shots: ShotPrompt[]): Promise<boolean> => (value === 'cues' ? ensureAutoApproved(shots) : true);

const subscribe = (onChange: () => void) => subscribeMusicSources(() => onChange());
const snapshot = () => JSON.stringify(getProjectMusicSources());

/** One choice of where the music and sound effects come from. `inheritLabel` names "auto" for a scene or a shot; the whole film has no "auto". */
export const MusicSourceSelect: React.FC<{ value: MusicSource; onChange: (value: MusicSource) => void; label: string; automationId: string; inheritLabel?: string }> = ({ value, onChange, label, automationId, inheritLabel }) => (
  <select
    aria-label={label}
    data-automation-id={automationId}
    value={value}
    onChange={(event) => onChange(event.target.value as MusicSource)}
    className="bg-panel text-fg text-xs p-1.5 rounded border border-line-strong focus:border-accent"
    title={MUSIC_SOURCES.find((entry) => entry.id === value)?.hint}
  >
    {MUSIC_SOURCES.filter((entry) => inheritLabel || entry.id !== 'auto').map((entry) => <option key={entry.id} value={entry.id}>{entry.id === 'auto' && inheritLabel ? inheritLabel : entry.label}</option>)}
  </select>
);

/** Where the music and sound effects come from: for the whole film and for each scene. A shot can change it again in its own settings. */
const MusicSourcePanel: React.FC<{ shots: ShotPrompt[] }> = ({ shots }) => {
  const sources = JSON.parse(useSyncExternalStore(subscribe, snapshot, snapshot)) as ReturnType<typeof getProjectMusicSources>;
  const scenes = Array.from(new Set(shots.map((shot) => shot.sceneNumber).filter((value): value is number => typeof value === 'number'))).sort((a, b) => a - b);
  const filmLabel = MUSIC_SOURCES.find((entry) => entry.id === sources.global)?.label;
  return (
    <details className="rounded border border-line bg-panel/40 p-2 text-xs" data-automation-id="music.source.panel">
      <summary className="cursor-pointer font-medium text-fg">Music{sources.global !== 'model' ? `: ${filmLabel}` : ''}</summary>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <span className="text-fg-subtle">Whole film</span>
        <MusicSourceSelect value={sources.global} onChange={(value) => { if (value !== 'auto') void confirmMusicSource(value, shots).then((ok) => { if (ok) changeProjectMusicSource(value); }); }} label="Music for the whole film" automationId="music.source.global" />
      </div>
      {scenes.length > 0 ? (
        <div className="mt-2 grid grid-cols-1 gap-1 sm:grid-cols-2">
          {scenes.map((scene) => (
            <div key={scene} className="flex items-center gap-2">
              <span className="w-16 text-fg-subtle">Scene {scene}</span>
              <MusicSourceSelect value={sources.scenes[String(scene)] ?? 'auto'} onChange={(value) => { void confirmMusicSource(value, shots.filter((shot) => shot.sceneNumber === scene)).then((ok) => { if (ok) changeSceneMusicSource(scene, value); }); }} label={`Music for scene ${scene}`} automationId={`music.source.scene.${scene}`} inheritLabel="Like the whole film" />
            </div>
          ))}
        </div>
      ) : null}
      <label className="mt-2 flex items-center gap-2 text-fg" title="When every shot has been filmed, put the clips on the Timeline by themselves so the soundtrack can be built. Off: you put them there yourself (Export to Timeline, or Assemble rough cut), and a notice reminds you.">
        <input type="checkbox" data-automation-id="music.source.placeClips" checked={sources.placeClips} onChange={(event) => changePlaceClips(event.target.checked)} />
        Put the clips on the Timeline when filming finishes
      </label>
      <p className="mt-2 text-fg-subtle">The most specific setting wins: shot, then scene, then the whole film. It covers the music and the sound effects. <strong>Build from my cues</strong> asks the video model for no music, so the music you build later does not play on top of its own. It changes the prompt for clips filmed after you set it. When filming finishes, shots set to <strong>Build from my cues</strong> have their music and sound effects made by themselves (each spends credits) and the planned transitions are set; stop it from the task list.</p>
    </details>
  );
};

export default MusicSourcePanel;
