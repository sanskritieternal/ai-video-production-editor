/**
 * Custom endpoint models in Project Hub and Node Space (APP-399): the entries their pickers add, and what of a page's
 * request goes to the endpoint. The request itself is made by endpointGenerate.ts, like on Make Image and Make Video.
 */
import { findEndpointChoice, listAvatarEndpointChoices, listEndpointChoices, type EndpointChoice } from './customEndpoints.ts';
import { isVeoStudioOnline } from './veoStudioOnline.ts';
import type { EndpointMedia } from './endpointMapping.ts';
import { endpointPictureSupport, endpointTakesImage, endpointVideoShape, type EndpointInput } from './endpointRunner.ts';
import type { EndpointModelId } from './aiProviderDefaults.ts';
import type { EndpointPicture } from './veoStudioOnline.ts';

export type EndpointOption = { id: EndpointModelId; label: string; provider: string; goodFor: string };

export const endpointOptions = (media: Exclude<EndpointMedia, 'text'>): EndpointOption[] => listEndpointChoices(media).map((choice) => ({
  id: choice.id as EndpointModelId,
  label: choice.label,
  provider: choice.endpoint.label,
  goodFor: 'Your endpoint from Settings, AI providers',
}));

/** The user's own video endpoints that take a voice track, for the Avatar page's model list. */
export const avatarEndpointOptions = (): EndpointOption[] => listAvatarEndpointChoices().map((choice) => ({
  id: choice.id as EndpointModelId,
  label: choice.label,
  provider: choice.endpoint.label,
  goodFor: 'Your endpoint from Settings, AI providers',
}));

/** Changes when the saved endpoint models do, so a page can redraw its pickers. */
export const endpointPickerSignature = (): string => (['image', 'video', 'audio'] as const).map((media) => [...listEndpointChoices(media), ...(media === 'video' ? listAvatarEndpointChoices() : [])].map((choice) => `${choice.id}=${choice.label}`).join(',')).join('|');

export const endpointLabel = (id: string, media: Exclude<EndpointMedia, 'text'>): string | undefined => findEndpointChoice(id, media)?.label;

const needChoice = (id: string, media: Exclude<EndpointMedia, 'text'>): EndpointChoice => {
  const choice = findEndpointChoice(id, media);
  if (!choice) throw new Error(`The endpoint model ${id} is not set up any more. Pick another model, or add the endpoint again in Settings > AI providers.`);
  return choice;
};

/** How many reference pictures an image model takes; 0 when it makes pictures from words only. */
export const endpointReferenceLimit = (id: string): number => {
  const choice = findEndpointChoice(id, 'image');
  return choice ? endpointPictureSupport(choice.endpoint, choice.modelId).references : 0;
};

/**
 * An image request. A page may hold more pictures than the endpoint takes: the first ones go (pages put the subject or
 * the composition first), and a model that takes none gets the words alone, as the built-in text-only models do.
 */
export const endpointImageInput = (id: string, request: { prompt: string; aspectRatio?: string; references?: readonly EndpointPicture[] }): Omit<EndpointInput, 'model'> => {
  needChoice(id, 'image');
  const references = (request.references || []).slice(0, endpointReferenceLimit(id));
  return { prompt: request.prompt, aspectRatio: request.aspectRatio, ...(references.length ? { references } : {}) };
};

/** Which frames a video model takes. */
export const endpointFrames = (id: string): { start: boolean; end: boolean } => {
  const choice = findEndpointChoice(id, 'video');
  if (!choice) return { start: false, end: false };
  return { start: endpointTakesImage(choice.endpoint, choice.modelId) && endpointPictureSupport(choice.endpoint, choice.modelId).startFrame, end: endpointPictureSupport(choice.endpoint, choice.modelId).endFrame };
};

export const endpointDurations = (id: string): { supported: boolean; options: number[]; fallback: number } | undefined => {
  const choice = findEndpointChoice(id, 'video');
  if (!choice) return undefined;
  const shape = endpointVideoShape(choice.endpoint, choice.modelId);
  return { supported: true, options: shape.durations, fallback: shape.fallbackDuration };
};

/** A clip request: the frames the model takes, and the nearest length it offers. */
export const endpointVideoInput = (id: string, request: { prompt: string; aspectRatio?: string; durationSeconds?: number; startFrame?: EndpointPicture; endFrame?: EndpointPicture }): Omit<EndpointInput, 'model'> => {
  needChoice(id, 'video');
  const frames = endpointFrames(id);
  const lengths = endpointDurations(id)!;
  const wanted = request.durationSeconds ?? lengths.fallback;
  const start = frames.start ? request.startFrame : undefined;
  return {
    prompt: request.prompt,
    aspectRatio: request.aspectRatio,
    durationSeconds: lengths.options.reduce((best, seconds) => (Math.abs(seconds - wanted) < Math.abs(best - wanted) ? seconds : best), lengths.options[0]),
    ...(start ? { imageBase64: start.base64, imageMimeType: start.mimeType } : {}),
    ...(start && frames.end && request.endFrame ? { endImage: request.endFrame } : {}),
  };
};

/** The model name to judge "does it speak from the prompt" by: VEO Studio online's Veo models do. */
export const endpointSpeakingModel = (id: string): string => {
  const choice = findEndpointChoice(id, 'video');
  return choice && isVeoStudioOnline(choice.endpoint) ? choice.modelId : id;
};

const HUB_VOICE_KEY = 'project_hub_voice_endpoint_v1';

/** The voice endpoint Project Hub records shot voiceovers with, or '' for ElevenLabs. */
export const loadHubVoiceEndpoint = (): string => {
  try {
    const id = window.localStorage.getItem(HUB_VOICE_KEY) || '';
    return findEndpointChoice(id, 'audio') ? id : '';
  } catch { return ''; }
};
export const saveHubVoiceEndpoint = (id: string) => {
  try { if (id) window.localStorage.setItem(HUB_VOICE_KEY, id); else window.localStorage.removeItem(HUB_VOICE_KEY); } catch { /* storage blocked */ }
};
