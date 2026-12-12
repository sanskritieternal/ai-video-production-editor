// The one-time agreement before the soundtrack is built by itself (plan 70, stage 4). Choosing "Build from my cues" is the consent, but
// the first time in a project it says what will happen and what it costs, so the later automatic run spends nothing the person was not told about.

import type { ShotPrompt } from '../types';
import { planSoundItems } from './cuePlan.ts';
import { confirmAction } from './appDialogs.ts';
import { getProjectMusicSources, markMusicAutoApproved } from './musicSource.ts';

/** About how many pieces the cues would make: music under shots with the same cue counts once, as in the real plan. */
export const estimatePieces = (shots: Array<Pick<ShotPrompt, 'shot' | 'musicCue' | 'sfxCue'>>): { music: number; effects: number } => {
  const ordered = [...shots].sort((a, b) => a.shot - b.shot);
  const spans = new Map(ordered.map((shot, index) => [shot.shot, { start: index * 6, end: (index + 1) * 6 }]));
  const { items } = planSoundItems(ordered, spans);
  const music = items.filter((item) => item.kind === 'music').length;
  return { music, effects: items.length - music };
};

/** True when the person agrees (now, or earlier in this project). The agreement is saved with the project. */
export const ensureAutoApproved = async (shots: Array<Pick<ShotPrompt, 'shot' | 'musicCue' | 'sfxCue'>>): Promise<boolean> => {
  if (getProjectMusicSources().approved) return true;
  const { music, effects } = estimatePieces(shots);
  const agreed = await confirmAction(
    `When filming finishes, the editor will build the soundtrack from your cues by itself: about ${music} music piece${music === 1 ? '' : 's'} and ${effects} sound effect${effects === 1 ? '' : 's'} from the shots as they are now. Each one spends provider credits (music comes from Lyria on Replicate and needs a Replicate key). You can stop it from the task list, and what is made stays on the Timeline.\n\nBuild the soundtrack by itself after filming?`,
    { title: 'Build the soundtrack after filming?', confirmLabel: 'Yes, build it after filming', cancelLabel: 'Not now' },
  );
  if (agreed) markMusicAutoApproved();
  return agreed;
};
