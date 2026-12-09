// Speaks a line with the voice resolveVoice chose (plan 55 stage 3): a voice endpoint, or one of the engines of the Voice page.
import type { MediaItem } from '../types';
import { getAiModelDefaults, getAiProviderDefaults } from './aiProviderDefaults';
import { loadHubVoiceEndpoint } from './endpointPages';
import { isEndpointModelId } from './customEndpoints';
import type { DefaultVoiceProvider, ResolvedVoice } from './resolveVoice';
import { synthesizeVoice, type VoiceSettings } from './voiceStudio';

/** The Settings default voice (Settings, AI providers, Defaults), and under "custom" the voice endpoint saved with it. */
export const settingsVoiceDefault = (): { provider: DefaultVoiceProvider; endpoint?: string } => {
  const provider = getAiProviderDefaults().voice;
  const model = getAiModelDefaults().voice;
  return { provider, ...(provider === 'custom' && isEndpointModelId(model, 'audio') ? { endpoint: model } : {}) };
};

/** The voice endpoint picked in Project Hub, or ''. */
export const currentHubVoiceEndpoint = (): string => loadHubVoiceEndpoint();

export const speakResolved = async (text: string, resolved: ResolvedVoice): Promise<MediaItem> => {
  if (resolved.via === 'endpoint') {
    const { generateWithEndpoint } = await import('./endpointGenerate');
    return generateWithEndpoint(resolved.endpoint, 'audio', { prompt: text });
  }
  return synthesizeVoice(text, resolved.settings as VoiceSettings);
};
