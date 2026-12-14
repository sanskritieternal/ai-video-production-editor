/**
 * Makes an image, clip or voice line with a model of a custom endpoint and
 * returns it as a media item, for the Image, Video, Voice and Bulk queue pages
 * (APP-398). The request itself is built in endpointRunner.ts.
 */
import type { MediaItem } from '../types';
import { endpointMedia, findEndpointChoice, readEndpointKey, type EndpointChoice } from './customEndpoints.ts';
import { prepareEndpointPicture } from './endpointPicture.ts';
import { runEndpointMedia, type EndpointInput } from './endpointRunner.ts';
import type { EndpointMedia } from './endpointMapping.ts';
import { localHttp } from './localLlmService.ts';
import { notify } from './appDialogs.ts';
import { trackTask } from './taskCenter.ts';
import { endpointUsageEntry } from './endpointUsage.ts';
import { recordUsage, type UsageTag } from '../utils/usageTracker.ts';

const EXTENSIONS: Record<string, string> = {
  'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif',
  'video/mp4': 'mp4', 'video/webm': 'webm', 'video/quicktime': 'mov',
  'audio/mpeg': 'mp3', 'audio/wav': 'wav', 'audio/x-wav': 'wav', 'audio/ogg': 'ogg', 'audio/mp4': 'm4a', 'audio/flac': 'flac',
};

export const requireEndpointChoice = (modelId: string, media: Exclude<EndpointMedia, 'text'>): EndpointChoice => {
  const choice = findEndpointChoice(modelId, media);
  if (!choice) throw new Error(`The endpoint model ${modelId} is not set up any more. Pick another model, or add the endpoint again in Settings > AI providers.`);
  return choice;
};

export const generateWithEndpoint = async (
  modelId: string,
  media: Exclude<EndpointMedia, 'text'>,
  input: Omit<EndpointInput, 'model'>,
  options: { onProgress?: (message: string) => void; /** The scene, shot and job of a tagged call, so the usage row names them with certainty. */ usage?: UsageTag } = {},
): Promise<MediaItem> => {
  const choice = requireEndpointChoice(modelId, media);
  const { endpoint } = choice;
  if (endpointMedia(endpoint) !== media) throw new Error(`${endpoint.label} is not a ${media} endpoint.`);
  let cancelled = false;
  return trackTask({
    label: choice.label,
    kind: media,
    provider: endpoint.id,
    estimatedMs: media === 'video' ? 180_000 : 30_000,
    message: 'Preparing request…',
    cancel: () => { cancelled = true; },
  }, async (task) => {
    const result = await runEndpointMedia(endpoint, { ...input, model: choice.modelId }, {
      http: localHttp,
      apiKey: readEndpointKey(endpoint.id),
      isCancelled: () => cancelled,
      preparePicture: prepareEndpointPicture,
      onProgress: (message) => { task.update({ message }); options.onProgress?.(message); },
      // Shown in the Activity drawer (Recent messages), so a missing start frame is visible without developer tools.
      onRequest: (summary) => { console.info(`[endpoint request] ${summary}`); notify(`Sent: ${summary}`, { tone: 'info' }); },
    });
    // One row per finished call (APP-830): the run used to leave nothing on the cost screen. Priced only if the user typed a rate for the model.
    recordUsage(endpointUsageEntry({ endpointId: endpoint.id, modelId: choice.modelId, label: choice.label, media, durationSeconds: input.durationSeconds, tag: options.usage }));
    // A picture is kept as a data address, so it is still there after the project is saved and opened again, like the other image routes.
    const url = media === 'image'
      ? `data:${result.mimeType};base64,${result.base64}`
      : URL.createObjectURL(new Blob([Uint8Array.from(atob(result.base64), (character) => character.charCodeAt(0))], { type: result.mimeType }));
    const stamp = Date.now();
    return {
      id: `endpoint-${media}-${stamp}-${Math.random().toString(36).slice(2, 6)}`,
      name: `${endpoint.id.replace(/^ep-/, '')}_${stamp}.${EXTENSIONS[result.mimeType] || result.mimeType.split('/')[1] || 'bin'}`,
      type: media,
      source: 'generated' as const,
      generatedBy: choice.label,
      prompt: input.prompt,
      ...(media === 'video' ? { duration: input.durationSeconds } : {}),
      url,
    };
  });
};
