// Which shots may already have music from the video model (plan 70, stage 2).
//
// The editor cannot tell music from room sound by listening: a check of a clip only knows "has sound" and a loudness. So the question
// is answered by rule. A clip may carry the model's music when it has a clip, its sound was not removed, it was not filmed with a
// prompt that asked for no music, and its Sound policy lets the model make music. A clip filmed before this was recorded
// (`filmedNoMusic` unset) is judged by the Sound policy as it is now, which is a guess for a narrated film; the question is asked once.

import type { ShotPrompt } from '../types';
import { audioPolicyEffects, resolveAudioPolicy, type ProjectAudioPolicies } from './audioPolicy.ts';
import { resolveMusicSource, type ProjectMusicSources } from './musicSource.ts';

export type MusicCheckShot = Pick<ShotPrompt, 'shot' | 'videoUrl' | 'audioRemoved' | 'filmedNoMusic' | 'sceneNumber' | 'audioPolicy' | 'musicSource' | 'musicCue' | 'sfxCue'>;

export const mayHaveModelMusic = (shot: Pick<MusicCheckShot, 'videoUrl' | 'audioRemoved' | 'filmedNoMusic' | 'sceneNumber' | 'audioPolicy'>, policies: ProjectAudioPolicies): boolean => {
  if (!shot.videoUrl || shot.audioRemoved || shot.filmedNoMusic) return false;
  const effects = audioPolicyEffects(resolveAudioPolicy(shot, policies).policy);
  return effects.allowModelAudio && effects.music;
};

export type MusicConflict = { shot: number; cue: string };

/** The shots the soundtrack would put music on (Music: Build from my cues, with a music cue) whose clip may already have the model's music. */
export const musicConflicts = (shots: MusicCheckShot[], policies: ProjectAudioPolicies, sources: ProjectMusicSources): MusicConflict[] => shots
  .filter((shot) => (shot.musicCue || '').trim() && resolveMusicSource(shot, sources).source === 'cues' && mayHaveModelMusic(shot, policies))
  .map((shot) => ({ shot: shot.shot, cue: (shot.musicCue || '').trim() }));
