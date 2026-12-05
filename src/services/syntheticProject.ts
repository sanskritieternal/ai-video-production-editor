// A synthetic project of any size for measuring (audit Release 7). Shapes follow real projects: shots with prompts, scene numbering, versions
// of pictures and clips, references, a timeline and a bulk queue. Nothing here calls a provider; media paths are names only.
import type { ReferenceItem, ShotPrompt } from '../types';

const WORDS = ['harbour', 'lantern', 'steel', 'amber', 'rain', 'doorway', 'courtyard', 'engine', 'violin', 'window', 'ledger', 'compass', 'ferry', 'market', 'rooftop'];
const sentence = (seed: number, words: number) => Array.from({ length: words }, (_, i) => WORDS[(seed * 7 + i * 3) % WORDS.length]).join(' ');

export type SyntheticOptions = { shots: number; scenes?: number; references?: number };

export const syntheticReferences = (count: number): ReferenceItem[] =>
  Array.from({ length: count }, (_, i) => ({
    id: `ref-${i + 1}`, type: i % 4 === 0 ? 'environment' : i % 4 === 3 ? 'prop' : 'character', name: `Reference ${i + 1}`, description: sentence(i, 30), prompt: sentence(i + 3, 60),
    imageUrl: `media/references/ref_${i + 1}.png`, isGenerating: false, tags: ['a', 'b'], consistencyLocks: ['face', 'hair'],
  })) as ReferenceItem[];

export const syntheticShots = ({ shots, scenes, references = 12 }: SyntheticOptions): ShotPrompt[] => {
  const sceneCount = Math.max(1, scenes ?? Math.ceil(shots / 8));
  const perScene = Math.ceil(shots / sceneCount);
  return Array.from({ length: shots }, (_, i) => {
    const n = i + 1;
    const scene = Math.floor(i / perScene) + 1;
    return {
      shot: n, shotId: `shot_${n.toString(36)}`, sceneNumber: scene, sceneShotNumber: (i % perScene) + 1, shotLabel: `${scene}.${(i % perScene) + 1}`, sceneSlugline: `INT. LOCATION ${scene} - DAY`,
      prompt: sentence(n, 70), description: sentence(n + 1, 40), characters: [`Reference ${(n % Math.max(1, references)) + 1}`], environment: `Reference ${1 + (scene % 3) * 4}`,
      shotTypePresetId: ['closeup', 'wide', 'medium', 'ots'][n % 4], lightingPresetId: ['golden', 'soft', 'hard'][n % 3], cameraMovementPreset: n % 5 === 0 ? 'dolly-in' : 'none', motionPrompt: sentence(n + 2, 40),
      imageUrl: `media/images/storyboards/shot_${n}.png`, imageVersions: [`media/images/storyboards/shot_${n}.png`, `media/images/storyboards/shot_${n}_v2.png`], selectedVersionIndex: 0,
      videoUrl: n % 2 === 0 ? `media/videos/shot_${n}.mp4` : undefined, voiceoverText: n % 3 === 0 ? sentence(n + 4, 20) : undefined,
      mediaBaseline: { image: { hash: `h${n}`, media: `media/images/storyboards/shot_${n}.png` } },
    } as ShotPrompt;
  });
};

/** The project.json of a synthetic project, as the editor writes it (version 2, shots inside projectHub). */
export const syntheticProjectJson = (options: SyntheticOptions) => ({
  version: 2, name: `synthetic-${options.shots}`, savedAt: new Date(0).toISOString(),
  storyBible: { title: 'Synthetic', logline: 'Measured', characters: [], plotBeats: '', script: Array.from({ length: Math.ceil(options.shots / 8) }, (_, i) => `INT. LOCATION ${i + 1} - DAY\n${sentence(i, 40)}`).join('\n\n'), productionGuidelines: '' },
  references: syntheticReferences(options.references ?? 12), avatars: [], mediaItems: [], timelineClips: [], timelineTracks: [],
  projectHub: { shotPrompts: syntheticShots(options) },
});
