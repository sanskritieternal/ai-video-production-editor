import { getAiProviderDefaults, getDefaultVoiceModel, type MusicProviderDefault, type VoiceProviderDefault } from './aiProviderDefaults.ts';
import { getConfiguredProviderIds, resolveAppWideProvider } from './appWidePreferredProvider.ts';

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
      ...(stored.voice === 'elevenlabs' || stored.voice === 'minimax' || stored.voice === 'custom' ? { voice: stored.voice } : {}),
      ...(stored.music === 'lyria2' || stored.music === 'sonauto-v3' ? { music: stored.music } : {}),
      ...(typeof stored.voiceModelId === 'string' && stored.voiceModelId.trim() && stored.voiceModelId.trim().length <= 100 ? { voiceModelId: stored.voiceModelId.trim() } : {}),
    };
  } catch { return {}; }
};

export const resolveSoundProviders = (scope: string): { voice: VoiceProviderDefault; music: MusicProviderDefault; voiceModelId: string } => {
  const defaults = getAiProviderDefaults();
  const voice = resolveAppWideProvider({
    workflow: 'voice',
    fallbackProvider: defaults.voice === 'minimax' ? 'replicate' : defaults.voice,
    fallbackModelId: getDefaultVoiceModel(),
    configuredProviders: getConfiguredProviderIds(),
  });
  const music = resolveAppWideProvider({
    workflow: 'music',
    fallbackProvider: defaults.music === 'lyria2' ? 'replicate' : 'sonauto',
    fallbackModelId: defaults.music,
    configuredProviders: getConfiguredProviderIds(),
  });
  const resolvedVoice: VoiceProviderDefault = voice.source === 'preferred-provider' && voice.provider === 'replicate' ? 'minimax' : defaults.voice;
  const resolvedMusic: MusicProviderDefault = music.source === 'preferred-provider' && music.provider === 'replicate' ? 'lyria2' : music.source === 'preferred-provider' && music.provider === 'sonauto' ? 'sonauto-v3' : defaults.music;
  return { voice: resolvedVoice, music: resolvedMusic, voiceModelId: voice.modelId, ...readSoundProviderPrefs(scope) };
};

export const saveSoundProviderPref = (scope: string, patch: SoundProviderPrefs): void => {
  if (typeof window === 'undefined') return;
  try {
    const all = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || '{}') as Record<string, SoundProviderPrefs>;
    all[scope] = { ...readSoundProviderPrefs(scope), ...patch };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
  } catch { /* storage unavailable */ }
};
