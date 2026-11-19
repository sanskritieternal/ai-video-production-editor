/** Starting providers for new projects. Saved project and manual model choices take precedence. */
import {
  IMAGE_DEFAULT_MODELS,
  VIDEO_DEFAULT_MODELS,
  findModelCapability,
} from './modelCapabilityRegistry.ts';
import { getConfiguredProviderIds, resolveAppWideProvider, type PreferredWorkflow } from './appWidePreferredProvider.ts';
import { isCustomVideoAdapterReady } from './customVideoAdapter.ts';

// A fresh install with only VEO Studio connected — no Gemini/FAL/Replicate/xAI/local key at
// all — still defaulted new image/video jobs to Gemini (the hardcoded `baseDefaults` below),
// so the very first generation failed outright with a raw provider error instead of using the
// one thing that was actually configured. Only kicks in when VEO Studio is the *sole*
// configured provider, so it never second-guesses someone who has set up anything else
// (including Gemini through a path getConfiguredProviderIds can't see, like AI Studio).
// Only providers that can make images or video count against it. A local text model or a
// voice key says nothing about where images and video should come from.
const MEDIA_PROVIDER_IDS = new Set(['gemini', 'fal', 'replicate', 'xai']);
const onlyVeoStudioConfigured = (): boolean =>
  isCustomVideoAdapterReady() && [...getConfiguredProviderIds()].every((id) => !MEDIA_PROVIDER_IDS.has(id));

export { IMAGE_DEFAULT_MODELS, VIDEO_DEFAULT_MODELS } from './modelCapabilityRegistry.ts';
export type AiDefaultMode = 'gemini' | 'auto';
export type TextProviderDefault = 'gemini' | 'local';
export type ImageProviderDefault = 'auto' | 'gemini' | 'fal' | 'replicate' | 'xai' | 'local';
export type VideoProviderDefault = 'auto' | 'gemini' | 'fal' | 'replicate' | 'xai' | 'local' | 'custom';
export type VoiceProviderDefault = 'elevenlabs' | 'minimax';
export type MusicProviderDefault = 'lyria2' | 'sonauto-v3';

export type AiProviderDefaults = {
  text: TextProviderDefault;
  image: ImageProviderDefault;
  video: VideoProviderDefault;
  voice: VoiceProviderDefault;
  music: MusicProviderDefault;
};

export type { DefaultModelOption } from './modelCapabilityRegistry.ts';

export type AiModelDefaults = { image: string; video: string; voice: string };
export const DEFAULT_ELEVENLABS_VOICE_MODEL = 'eleven_multilingual_v2';
const MODEL_STORAGE_KEY = 'ai_model_defaults_v1';

const STORAGE_KEY = 'ai_provider_defaults_v1';
const LEGACY_STORAGE_KEY = 'ai_default_mode_v1';
const defaultChangeListeners = new Set<() => void>();

export const subscribeAiProviderDefaults = (listener: () => void): (() => void) => {
  defaultChangeListeners.add(listener);
  return () => { defaultChangeListeners.delete(listener); };
};

const notifyAiProviderDefaultsChanged = (): void => {
  for (const listener of defaultChangeListeners) listener();
};

const choices: { [K in keyof AiProviderDefaults]: readonly AiProviderDefaults[K][] } = {
  text: ['gemini', 'local'],
  image: ['auto', 'gemini', 'fal', 'replicate', 'xai', 'local'],
  video: ['auto', 'gemini', 'fal', 'replicate', 'xai', 'local', 'custom'],
  voice: ['elevenlabs', 'minimax'],
  music: ['lyria2', 'sonauto-v3'],
};

const baseDefaults: AiProviderDefaults = {
  text: 'gemini', image: 'gemini', video: 'gemini', voice: 'elevenlabs', music: 'lyria2',
};

export const getAiProviderDefaults = (): AiProviderDefaults => {
  if (typeof window === 'undefined') return { ...baseDefaults };
  try {
    const legacyAuto = window.localStorage.getItem(LEGACY_STORAGE_KEY) === 'auto';
    const fallback: AiProviderDefaults = legacyAuto ? { ...baseDefaults, image: 'auto', video: 'auto' } : baseDefaults;
    const stored = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || '{}') as Partial<AiProviderDefaults>;
    return {
      text: choices.text.includes(stored.text as TextProviderDefault) ? stored.text! : fallback.text,
      image: choices.image.includes(stored.image as ImageProviderDefault) ? stored.image! : fallback.image,
      video: choices.video.includes(stored.video as VideoProviderDefault) ? stored.video! : fallback.video,
      voice: choices.voice.includes(stored.voice as VoiceProviderDefault) ? stored.voice! : fallback.voice,
      music: choices.music.includes(stored.music as MusicProviderDefault) ? stored.music! : fallback.music,
    };
  } catch { return { ...baseDefaults }; }
};

export const setAiProviderDefaults = (defaults: AiProviderDefaults): void => {
  if (typeof window === 'undefined') return;
  const safe = Object.fromEntries(
    (Object.keys(choices) as Array<keyof AiProviderDefaults>).map((key) => [key, choices[key].includes(defaults[key] as never) ? defaults[key] : baseDefaults[key]]),
  ) as AiProviderDefaults;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(safe));
    notifyAiProviderDefaultsChanged();
  }
  catch { /* storage unavailable */ }
};

export const getAiModelDefaults = (): AiModelDefaults => {
  if (typeof window === 'undefined') return { image: '', video: '', voice: '' };
  try {
    const stored = JSON.parse(window.localStorage.getItem(MODEL_STORAGE_KEY) || '{}') as Partial<AiModelDefaults>;
    const providers = getAiProviderDefaults();
    return {
      image: IMAGE_DEFAULT_MODELS.some((option) => option.id === stored?.image && option.provider === providers.image) ? stored.image! : '',
      video: VIDEO_DEFAULT_MODELS.some((option) => option.id === stored?.video && option.provider === providers.video) ? stored.video! : '',
      voice: providers.voice === 'elevenlabs' && typeof stored?.voice === 'string' && stored.voice.trim().length <= 100 ? stored.voice.trim() : '',
    };
  } catch { return { image: '', video: '', voice: '' }; }
};

export const setAiModelDefaults = (defaults: AiModelDefaults): void => {
  if (typeof window === 'undefined') return;
  const providers = getAiProviderDefaults();
  const safe: AiModelDefaults = {
    image: IMAGE_DEFAULT_MODELS.some((option) => option.id === defaults.image && option.provider === providers.image) ? defaults.image : '',
    video: VIDEO_DEFAULT_MODELS.some((option) => option.id === defaults.video && option.provider === providers.video) ? defaults.video : '',
    voice: providers.voice === 'elevenlabs' && typeof defaults.voice === 'string' && defaults.voice.trim().length <= 100 ? defaults.voice.trim() : '',
  };
  try {
    window.localStorage.setItem(MODEL_STORAGE_KEY, JSON.stringify(safe));
    notifyAiProviderDefaultsChanged();
  }
  catch { /* storage unavailable */ }
};

export const getAiDefaultMode = (): AiDefaultMode => {
  const { image, video } = getAiProviderDefaults();
  return image === 'auto' && video === 'auto' ? 'auto' : 'gemini';
};

export const setAiDefaultMode = (mode: AiDefaultMode): void => {
  const defaults = getAiProviderDefaults();
  setAiProviderDefaults({ ...defaults, image: mode === 'auto' ? 'auto' : 'gemini', video: mode === 'auto' ? 'auto' : 'gemini' });
};

const resolvePreferredDefault = <T extends string>(workflow: PreferredWorkflow, fallbackProvider: string, fallbackModelId: T, entryPoint: 'settings' | 'project-hub'): T => {
  const resolution = resolveAppWideProvider({ workflow, fallbackProvider, fallbackModelId, configuredProviders: getConfiguredProviderIds() });
  if (resolution.source !== 'preferred-provider') return fallbackModelId;
  const record = findModelCapability(resolution.modelId) || findModelCapability(resolution.modelId, 'settings');
  return (record?.aliases[entryPoint]?.[0] || resolution.modelId) as T;
};

export const getDefaultImageModel = () => {
  if (onlyVeoStudioConfigured()) return resolvePreferredDefault('image', 'custom', 'veo-studio-image', 'settings');
  const providers = getAiProviderDefaults();
  const fallback = IMAGE_DEFAULT_MODELS.find((option) => option.id === getAiModelDefaults().image)?.id || ({
  auto: 'auto', gemini: 'gemini-pro', fal: 'seedream-v5-pro-fal', replicate: 'flux-pro', xai: 'grok-image', local: 'flux-3-klein-local',
  } as const)[providers.image];
  return resolvePreferredDefault('image', providers.image, fallback, 'settings');
};

export const getDefaultHubImageModel = () => {
  if (onlyVeoStudioConfigured()) return resolvePreferredDefault('image', 'custom', 'veo-studio-image', 'project-hub');
  const providers = getAiProviderDefaults();
  const fallback = IMAGE_DEFAULT_MODELS.find((option) => option.id === getAiModelDefaults().image)?.hubId || ({
  auto: 'auto', gemini: 'gemini-pro', fal: 'seedream-v5-pro-fal', replicate: 'flux', xai: 'grok-image', local: 'flux-3-klein-local',
  } as const)[providers.image];
  return resolvePreferredDefault('image', providers.image, fallback, 'project-hub');
};

export const getDefaultVideoModel = () => {
  if (onlyVeoStudioConfigured()) return resolvePreferredDefault('video', 'custom', 'custom-video', 'settings');
  const providers = getAiProviderDefaults();
  const fallback = VIDEO_DEFAULT_MODELS.find((option) => option.id === getAiModelDefaults().video)?.id || ({
  auto: 'auto', gemini: 'gemini-omni', fal: 'seedance-25-t2v-fal', replicate: 'veo-fast', xai: 'grok-video', local: 'ltx-23-local', custom: 'custom-video',
  } as const)[providers.video];
  return resolvePreferredDefault('video', providers.video, fallback, 'settings');
};

export const getDefaultHubVideoModel = () => {
  if (onlyVeoStudioConfigured()) return resolvePreferredDefault('video', 'custom', 'custom-video', 'project-hub');
  const providers = getAiProviderDefaults();
  const fallback = VIDEO_DEFAULT_MODELS.find((option) => option.id === getAiModelDefaults().video)?.hubId || ({
  auto: 'auto', gemini: 'gemini-omni-1.1-flash', fal: 'seedance-2.5-t2v-fal', replicate: 'veo-3.1-fast-generate-preview', xai: 'grok-imagine-video', local: 'ltx-23-local', custom: 'custom-video',
  } as const)[providers.video];
  return resolvePreferredDefault('video', providers.video, fallback, 'project-hub');
};

export const getDefaultVoiceModel = (): string => getAiModelDefaults().voice || DEFAULT_ELEVENLABS_VOICE_MODEL;
