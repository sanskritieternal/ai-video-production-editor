import { getAiProviderDefaults, getDefaultVoiceModel, type MusicProviderDefault, type VoiceProviderDefault } from './aiProviderDefaults.ts';

type SoundProviderPrefs = { voice?: VoiceProviderDefault; music?: MusicProviderDefault; voiceModelId?: string };
const STORAGE_KEY = 'sound_provider_prefs_v1';

export const soundProviderScope = (projectPath?: string | null, projectName?: string | null): string =>
  (projectPath || projectName || 'default').trim().toLowerCase();

export const readSoundProviderPrefs = (scope: string): SoundProviderPrefs => {
  if (typeof window === 'undefined') return {};
  try {
    const all = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || '{}') as Record<string, SoundProviderPrefs>;
    const stored = all?.[scope];
    if (!stored || typeof stored !== 'object') return {};
    return {
      ...(stored.voice === 'elevenlabs' || stored.voice === 'minimax' ? { voice: stored.voice } : {}),
      ...(stored.music === 'lyria2' || stored.music === 'sonauto-v3' ? { music: stored.music } : {}),
      ...(typeof stored.voiceModelId === 'string' && stored.voiceModelId.trim() && stored.voiceModelId.trim().length <= 100 ? { voiceModelId: stored.voiceModelId.trim() } : {}),
    };
  } catch { return {}; }
};

export const resolveSoundProviders = (scope: string): { voice: VoiceProviderDefault; music: MusicProviderDefault; voiceModelId: string } => {
  const defaults = getAiProviderDefaults();
  return { voice: defaults.voice, music: defaults.music, voiceModelId: getDefaultVoiceModel(), ...readSoundProviderPrefs(scope) };
};

export const saveSoundProviderPref = (scope: string, patch: SoundProviderPrefs): void => {
  if (typeof window === 'undefined') return;
  try {
    const all = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || '{}') as Record<string, SoundProviderPrefs>;
    all[scope] = { ...readSoundProviderPrefs(scope), ...patch };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
  } catch { /* storage unavailable */ }
};
