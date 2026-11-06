/** Starting providers for new projects. Saved project and manual model choices take precedence. */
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

export type DefaultModelOption = { id: string; label: string; provider: ImageProviderDefault | VideoProviderDefault; hubId: string };

export const IMAGE_DEFAULT_MODELS = [
  { id: 'gemini-pro', label: 'Gemini 3 Pro', provider: 'gemini', hubId: 'gemini-pro' },
  { id: 'imagen', label: 'Imagen 4', provider: 'gemini', hubId: 'imagen' },
  { id: 'seedream-v5-pro-fal', label: 'Seedream 5 Pro', provider: 'fal', hubId: 'seedream-v5-pro-fal' },
  { id: 'krea-2-large-fal', label: 'Krea 2 Large', provider: 'fal', hubId: 'krea-2-large-fal' },
  { id: 'ideogram-v4-fal', label: 'Ideogram 4', provider: 'fal', hubId: 'ideogram-v4-fal' },
  { id: 'flux-pro', label: 'Flux 1.1 Pro', provider: 'replicate', hubId: 'flux' },
  { id: 'z-image', label: 'Z-Image', provider: 'replicate', hubId: 'z-image' },
  { id: 'grok-image', label: 'Grok Image', provider: 'xai', hubId: 'grok-image' },
  { id: 'flux-3-klein-local', label: 'FLUX.3 Klein (ComfyUI)', provider: 'local', hubId: 'flux-3-klein-local' },
  { id: 'qwen-image-21-local', label: 'Qwen Image 2.1 (ComfyUI)', provider: 'local', hubId: 'qwen-image-21-local' },
] as const satisfies readonly DefaultModelOption[];

export const VIDEO_DEFAULT_MODELS = [
  { id: 'custom-video', label: 'Custom self-hosted video', provider: 'custom', hubId: 'custom-video' },
  { id: 'gemini-omni', label: 'Gemini Omni Flash', provider: 'gemini', hubId: 'gemini-omni-1.1-flash' },
  { id: 'seedance-25-t2v-fal', label: 'Seedance 2.5 Text-to-Video', provider: 'fal', hubId: 'seedance-2.5-t2v-fal' },
  { id: 'seedance-25-i2v-fal', label: 'Seedance 2.5 Image-to-Video', provider: 'fal', hubId: 'seedance-2.5-i2v-fal' },
  { id: 'kling-v3-pro-t2v-fal', label: 'Kling v3 Pro Text-to-Video', provider: 'fal', hubId: 'kling-v3-pro-t2v-fal' },
  { id: 'veo-fast', label: 'Veo 3.1 Fast (Replicate)', provider: 'replicate', hubId: 'veo-3.1-fast-generate-preview' },
  { id: 'ltx-23-fast', label: 'LTX 2.3 Fast (Replicate)', provider: 'replicate', hubId: 'ltx-2.3-fast' },
  { id: 'grok-video', label: 'Grok Imagine Video', provider: 'xai', hubId: 'grok-imagine-video' },
  { id: 'ltx-23-local', label: 'LTX-2.3 (ComfyUI)', provider: 'local', hubId: 'ltx-23-local' },
] as const satisfies readonly DefaultModelOption[];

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

export const getDefaultImageModel = () => IMAGE_DEFAULT_MODELS.find((option) => option.id === getAiModelDefaults().image)?.id || ({
  auto: 'auto', gemini: 'gemini-pro', fal: 'seedream-v5-pro-fal', replicate: 'flux-pro', xai: 'grok-image', local: 'flux-3-klein-local',
} as const)[getAiProviderDefaults().image];

export const getDefaultHubImageModel = () => IMAGE_DEFAULT_MODELS.find((option) => option.id === getAiModelDefaults().image)?.hubId || ({
  auto: 'auto', gemini: 'gemini-pro', fal: 'seedream-v5-pro-fal', replicate: 'flux', xai: 'grok-image', local: 'flux-3-klein-local',
} as const)[getAiProviderDefaults().image];

export const getDefaultVideoModel = () => VIDEO_DEFAULT_MODELS.find((option) => option.id === getAiModelDefaults().video)?.id || ({
  auto: 'auto', gemini: 'gemini-omni', fal: 'seedance-25-t2v-fal', replicate: 'veo-fast', xai: 'grok-video', local: 'ltx-23-local', custom: 'custom-video',
} as const)[getAiProviderDefaults().video];

export const getDefaultHubVideoModel = () => VIDEO_DEFAULT_MODELS.find((option) => option.id === getAiModelDefaults().video)?.hubId || ({
  auto: 'auto', gemini: 'gemini-omni-1.1-flash', fal: 'seedance-2.5-t2v-fal', replicate: 'veo-3.1-fast-generate-preview', xai: 'grok-imagine-video', local: 'ltx-23-local', custom: 'custom-video',
} as const)[getAiProviderDefaults().video];

export const getDefaultVoiceModel = (): string => getAiModelDefaults().voice || DEFAULT_ELEVENLABS_VOICE_MODEL;
