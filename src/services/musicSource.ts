// Where a shot's music and sound effects come from (plan 70).
//
// "Model's own" leaves the clip as the video model made it (today's behaviour). "Build from my cues" turns the shot's music and
// sound-effect cues into generated pieces after filming, so the model is told not to make music. "No music" builds nothing and
// asks the model for none. The choice is made for the whole film, for a scene, or for one shot; the most specific one wins, the
// same order as the Sound policy (audioPolicy.ts). Pure functions plus a small store the editor fills from the saved project.

import type { AudioPolicyEffects } from './audioPolicy.ts';

export type MusicSource = 'auto' | 'model' | 'cues' | 'none';

/** The sentence added to a clip's prompt when the music must not come from the video model (the same words as the "No music" Sound policy). */
export const NO_MODEL_MUSIC_SENTENCE = 'No music, no score.';

export const MUSIC_SOURCES: Array<{ id: MusicSource; label: string; hint: string }> = [
  { id: 'auto', label: 'Automatic (the model\'s own music)', hint: 'Follows the scene, then the whole film.' },
  { id: 'model', label: 'Model\'s own music', hint: 'Nothing is built. The clip keeps whatever sound the video model made. This is how the editor worked before this setting.' },
  { id: 'cues', label: 'Build from my cues', hint: 'After filming, the shot\'s music cue and sound-effect cue are made as separate pieces and placed on the Timeline. The video model is asked for no music, so the two do not play together.' },
  { id: 'none', label: 'No music', hint: 'The video model is asked for no music and nothing is built, not even from the cues.' },
];

const IDS = new Set<string>(MUSIC_SOURCES.map((entry) => entry.id));
export const isMusicSource = (value: unknown): value is MusicSource => typeof value === 'string' && IDS.has(value);

/** The whole film is never "auto": with nothing chosen it is the model's own music. */
export type ProjectMusicSources = {
  global: Exclude<MusicSource, 'auto'>;
  scenes: Record<string, Exclude<MusicSource, 'auto'>>;
  /** When filming ends, put the filmed clips on the Timeline by themselves so the soundtrack can be built (off by default). */
  placeClips: boolean;
  /** The person has been told once what the automatic build costs and agreed. */
  approved: boolean;
};
export type ResolvedMusicSource = { source: Exclude<MusicSource, 'auto'>; from: 'shot' | 'scene' | 'project' | 'default' };

const concrete = (value: unknown): value is Exclude<MusicSource, 'auto'> => isMusicSource(value) && value !== 'auto';

/** Reads the saved project fields (`musicSource`, `sceneMusicSources`) into a clean value; unknown entries are dropped. */
export const normalizeProjectMusicSources = (global: unknown, scenes: unknown, extras: { placeClips?: unknown; approved?: unknown } = {}): ProjectMusicSources => {
  const cleaned: ProjectMusicSources['scenes'] = {};
  if (scenes && typeof scenes === 'object' && !Array.isArray(scenes)) {
    for (const [key, value] of Object.entries(scenes as Record<string, unknown>)) if (concrete(value)) cleaned[key] = value;
  }
  return { global: concrete(global) ? global : 'model', scenes: cleaned, placeClips: extras.placeClips === true, approved: extras.approved === true };
};

export const resolveMusicSource = (
  shot: { musicSource?: unknown; sceneNumber?: number | null } | null | undefined,
  project: ProjectMusicSources,
): ResolvedMusicSource => {
  if (shot && concrete(shot.musicSource)) return { source: shot.musicSource, from: 'shot' };
  const sceneKey = shot && shot.sceneNumber != null ? String(shot.sceneNumber) : '';
  if (sceneKey && project.scenes[sceneKey]) return { source: project.scenes[sceneKey], from: 'scene' };
  if (project.global !== 'model') return { source: project.global, from: 'project' };
  return { source: 'model', from: 'default' };
};

/** True when the shot's music and effects are made by the editor from the cues, not by the video model. */
export const buildsFromCues = (source: MusicSource): boolean => source === 'cues';

/**
 * Lays the music choice over what the Sound policy already allows. When the model must not make music, the prompt says so (once,
 * and not again when the policy's own sentence already says it), and `music` is false so no sentence that asks for music is sent next to it.
 * A policy that makes the model silent is left alone: there is nothing to add.
 */
export const applyMusicSourceToEffects = (effects: AudioPolicyEffects, source: MusicSource): AudioPolicyEffects => {
  if (source !== 'cues' && source !== 'none') return effects;
  if (!effects.allowModelAudio) return { ...effects, music: false };
  const said = /\bno music\b/i.test(effects.promptSuffix);
  const suffix = said ? effects.promptSuffix : (effects.promptSuffix ? `${effects.promptSuffix} ${NO_MODEL_MUSIC_SENTENCE}` : NO_MODEL_MUSIC_SENTENCE);
  return { ...effects, music: false, promptSuffix: suffix };
};

// The store the editor fills from the saved project.
let current: ProjectMusicSources = { global: 'model', scenes: {}, placeClips: false, approved: false };
type Listener = (value: ProjectMusicSources, source: 'project' | 'user') => void;
const listeners = new Set<Listener>();
export const getProjectMusicSources = (): ProjectMusicSources => current;
export const subscribeMusicSources = (listener: Listener): (() => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
const same = (a: ProjectMusicSources, b: ProjectMusicSources) => a.global === b.global && a.placeClips === b.placeClips && a.approved === b.approved && JSON.stringify(a.scenes) === JSON.stringify(b.scenes);
const apply = (next: ProjectMusicSources, source: 'project' | 'user') => { if (same(current, next)) return; current = next; listeners.forEach((listener) => listener(next, source)); };
export const setProjectMusicSources = (global: unknown, scenes: unknown, extras: { placeClips?: unknown; approved?: unknown } = {}): void => apply(normalizeProjectMusicSources(global, scenes, extras), 'project');
export const changePlaceClips = (placeClips: boolean): void => apply({ ...current, placeClips }, 'user');
export const markMusicAutoApproved = (): void => apply({ ...current, approved: true }, 'user');
export const changeProjectMusicSource = (global: Exclude<MusicSource, 'auto'>): void => apply({ ...current, global }, 'user');
export const changeSceneMusicSource = (sceneNumber: number | string, source: MusicSource): void => {
  const scenes = { ...current.scenes };
  if (source === 'auto') delete scenes[String(sceneNumber)]; else if (concrete(source)) scenes[String(sceneNumber)] = source;
  apply({ ...current, scenes }, 'user');
};
