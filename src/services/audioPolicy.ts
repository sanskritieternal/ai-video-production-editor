// Audio policy (audit E-023): what sound a film may have, set once for the project, changed for a scene, changed again for a shot.
// Before this the sound was inferred from the prompt text of each shot. The most specific setting wins: shot, then scene, then project.
// Pure functions plus one small store the editor fills from the saved project (the Project Hub reads it without extra props).

export type AudioPolicy = 'auto' | 'narration-only' | 'ambience-only' | 'dialogue-only' | 'no-music' | 'silent' | 'model-audio';

export const AUDIO_POLICIES: Array<{ id: AudioPolicy; label: string; hint: string }> = [
  { id: 'auto', label: 'Automatic (as the shot needs)', hint: 'Keeps today\'s behaviour: the model makes sound where the model setting says so. With Recorded voiceover, it follows "Clip sound under the narration" on the Filming page.' },
  { id: 'narration-only', label: 'Narration only', hint: 'Only the recorded narration is heard; the video model makes no sound, and a clip that has some anyway is cleared after filming (desktop app).' },
  { id: 'ambience-only', label: 'Ambience only (may still contain some music)', hint: 'Room sound and effects from the video model, with no voice and no music. Video models have no "effects but no music" switch, so this rests on the prompt and a clip may still have some music.' },
  { id: 'dialogue-only', label: 'Dialogue only', hint: 'Spoken lines and natural room sound; no music.' },
  { id: 'no-music', label: 'No music', hint: 'Sound from the model is allowed but the prompt says no music or score.' },
  { id: 'silent', label: 'Silent', hint: 'No sound from the model at all: a clip that has some anyway is cleared after filming (desktop app).' },
  { id: 'model-audio', label: 'Model sound on', hint: 'The video model makes the sound it is able to.' },
];

const IDS = new Set<string>(AUDIO_POLICIES.map((entry) => entry.id));
export const isAudioPolicy = (value: unknown): value is AudioPolicy => typeof value === 'string' && IDS.has(value);

export type ProjectAudioPolicies = { global: AudioPolicy; scenes: Record<string, AudioPolicy> };
export type ResolvedAudioPolicy = { policy: AudioPolicy; source: 'shot' | 'scene' | 'project' | 'default' | 'narration' };

/** Reads the saved project fields (`audioPolicy`, `sceneAudioPolicies`) into a clean value; unknown entries are dropped. */
export const normalizeProjectAudioPolicies = (global: unknown, scenes: unknown): ProjectAudioPolicies => {
  const cleaned: Record<string, AudioPolicy> = {};
  if (scenes && typeof scenes === 'object' && !Array.isArray(scenes)) {
    for (const [key, value] of Object.entries(scenes as Record<string, unknown>)) if (isAudioPolicy(value) && value !== 'auto') cleaned[key] = value;
  }
  return { global: isAudioPolicy(global) ? global : 'auto', scenes: cleaned };
};

export const resolveAudioPolicy = (
  shot: { audioPolicy?: unknown; sceneNumber?: number | null } | null | undefined,
  project: ProjectAudioPolicies,
): ResolvedAudioPolicy => {
  if (shot && isAudioPolicy(shot.audioPolicy) && shot.audioPolicy !== 'auto') return { policy: shot.audioPolicy, source: 'shot' };
  const sceneKey = shot && shot.sceneNumber != null ? String(shot.sceneNumber) : '';
  if (sceneKey && project.scenes[sceneKey]) return { policy: project.scenes[sceneKey], source: 'scene' };
  if (project.global !== 'auto') return { policy: project.global, source: 'project' };
  return { policy: 'auto', source: 'default' };
};

export type AudioPolicyEffects = {
  /** The video model may be asked to make sound (generateAudio). */
  allowModelAudio: boolean;
  /** Added to the prompt of the shot; empty when nothing needs saying. */
  promptSuffix: string;
  /** The model may add music. False where the policy asks for none, so a sentence that says "ambience and music" is not sent next to it. */
  music: boolean;
};

export const audioPolicyEffects = (policy: AudioPolicy): AudioPolicyEffects => {
  switch (policy) {
    case 'narration-only': return { allowModelAudio: false, music: false, promptSuffix: 'No music and no spoken dialogue in the picture; the sound comes from a separate narration.' };
    case 'ambience-only': return { allowModelAudio: true, music: false, promptSuffix: 'Only room sound and sound effects; no speech, no voice-over, no music, no score.' };
    case 'silent': return { allowModelAudio: false, music: false, promptSuffix: 'Silent footage, no sound.' };
    case 'dialogue-only': return { allowModelAudio: true, music: false, promptSuffix: 'Only the characters\' spoken lines and natural room sound; no music, no score.' };
    case 'no-music': return { allowModelAudio: true, music: false, promptSuffix: 'No music, no score.' };
    case 'model-audio': return { allowModelAudio: true, music: true, promptSuffix: '' };
    default: return { allowModelAudio: true, music: true, promptSuffix: '' };
  }
};

/** Adds the policy's sentence to a prompt once (a prompt that already ends with it is left alone). */
export const applyAudioPolicyToPrompt = (prompt: string, effects: AudioPolicyEffects): string => {
  const base = String(prompt || '').trim();
  if (!effects.promptSuffix || base.includes(effects.promptSuffix)) return base;
  return base ? `${base} ${effects.promptSuffix}` : effects.promptSuffix;
};

// The store the editor fills from the saved project.
let current: ProjectAudioPolicies = { global: 'auto', scenes: {} };
type Listener = (value: ProjectAudioPolicies, source: 'project' | 'user') => void;
const listeners = new Set<Listener>();
export const getProjectAudioPolicies = (): ProjectAudioPolicies => current;
export const subscribeAudioPolicies = (listener: Listener): (() => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
const same = (a: ProjectAudioPolicies, b: ProjectAudioPolicies) => a.global === b.global && JSON.stringify(a.scenes) === JSON.stringify(b.scenes);
const apply = (next: ProjectAudioPolicies, source: 'project' | 'user') => { if (same(current, next)) return; current = next; listeners.forEach((listener) => listener(next, source)); };
export const setProjectAudioPolicies = (global: unknown, scenes: unknown): void => apply(normalizeProjectAudioPolicies(global, scenes), 'project');
export const changeProjectAudioPolicy = (global: AudioPolicy): void => apply({ ...current, global }, 'user');
export const changeSceneAudioPolicy = (sceneNumber: number | string, policy: AudioPolicy): void => {
  const scenes = { ...current.scenes };
  if (policy === 'auto') delete scenes[String(sceneNumber)]; else scenes[String(sceneNumber)] = policy;
  apply({ ...current, scenes }, 'user');
};
