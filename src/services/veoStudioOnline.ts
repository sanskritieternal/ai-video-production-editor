/**
 * VEO Studio's online API (https://veostudio.net/docs/api), used through a custom
 * endpoint (APP-415). Its address answers an OpenAI-style model list but not
 * OpenAI-style generation requests, so an endpoint saved as "OpenAI-compatible"
 * with that address is sent VEO Studio's own requests instead, and offers only the
 * models of its kind. Nothing saved is rewritten, and a Custom JSON endpoint is
 * left exactly as typed.
 *
 * Pictures (start and end frames, reference pictures) are uploaded first with
 * `POST /uploads`, and the request then carries their ids (APP-417).
 *
 * This is not the VEO Studio desktop app's local API Engine (veoStudioVideo.ts).
 *
 * Pure code (no browser, no app state), so it runs under node's test runner.
 */
import type { CustomEndpoint, CustomEndpointModel } from './customEndpoints.ts';
import type { EndpointMapping, EndpointMedia } from './endpointMapping.ts';

export const VEO_STUDIO_ONLINE_HOST = 'api.veostudio.net';

export const isVeoStudioOnline = (endpoint: Pick<CustomEndpoint, 'baseUrl' | 'format'>): boolean => {
  if ((endpoint.format || 'openai') !== 'openai') return false;
  try { return new URL(endpoint.baseUrl).hostname.toLowerCase() === VEO_STUDIO_ONLINE_HOST; } catch { return false; }
};

/**
 * An endpoint on the VEO Studio host in any format. A custom JSON endpoint on that host keeps its own request, but the lengths
 * a model takes are the service's (Omni 10 makes 10 second clips only), whatever lengths the mapping lists (APP-493).
 */
export const isVeoStudioHost = (endpoint: Pick<CustomEndpoint, 'baseUrl'>): boolean => {
  try { return new URL(endpoint.baseUrl).hostname.toLowerCase() === VEO_STUDIO_ONLINE_HOST; } catch { return false; }
};

type FileMedia = Exclude<EndpointMedia, 'text'>;

/** The first model of a kind is the one used when a picker holds a model of another kind. */
const MODELS: Record<FileMedia, CustomEndpointModel[]> = {
  image: [
    { id: 'nano-banana-pro', label: 'Nano Banana Pro' },
    { id: 'nano-banana-2.1', label: 'Nano Banana 2.1' },
    { id: 'nano-banana-lite', label: 'Nano Banana Lite' },
  ],
  video: [
    { id: 'veo-3.1-lite', label: 'Veo 3.1 Lite' },
    { id: 'omni-10', label: 'Omni 10' },
  ],
  // The voice API has no models; the voice is a setting of the request.
  audio: [{ id: 'voiceover', label: 'Voiceover' }],
};

/** The saved models that fit the endpoint's kind, or the documented ones when none of them does. VEO Studio has no text API. */
export const veoStudioModels = (media: EndpointMedia, saved: readonly CustomEndpointModel[]): CustomEndpointModel[] => {
  if (media === 'text') return [];
  const fitting = MODELS[media].filter((model) => saved.some((item) => item.id === model.id));
  return fitting.length ? fitting : MODELS[media];
};

const REPLY_KEY: Record<FileMedia, string> = { image: 'image', video: 'video', audio: 'voiceover' };
const PATH: Record<FileMedia, string> = { image: 'images', video: 'videos', audio: 'voiceovers' };
const BODY: Record<FileMedia, string> = {
  image: '{"prompt":"{{prompt}}","model":"{{model}}","aspect_ratio":"{{aspectRatio}}"}',
  video: '{"prompt":"{{prompt}}","model":"{{model}}","aspect_ratio":"{{aspectRatio}}","duration":"{{durationSeconds}}"}',
  audio: '{"text":"{{prompt}}","voice":"{{voice}}"}',
};
const POLLING: Record<FileMedia, { pollIntervalMs: number; maxPolls: number }> = {
  image: { pollIntervalMs: 3000, maxPolls: 100 },
  video: { pollIntervalMs: 5000, maxPolls: 180 },
  audio: { pollIntervalMs: 3000, maxPolls: 200 },
};

export const veoStudioMapping = (media: FileMedia): EndpointMapping => {
  const key = REPLY_KEY[media];
  return {
    submitPath: PATH[media],
    requestBody: BODY[media],
    jobIdField: `${key}.id`,
    statusField: `${key}.status`,
    statusPath: `${PATH[media]}/{{jobId}}`,
    resultUrlField: `${key}.download_url`,
    errorField: `${key}.error`,
    completeValues: ['completed'],
    failureValues: ['failed', 'canceled', 'expired'],
    ...POLLING[media],
  };
};

/** The docs show no reply for creating an image or a voiceover, so a reply without the wrapper is read as the item itself. */
export const veoStudioReply = (media: FileMedia, payload: unknown): unknown => {
  const key = REPLY_KEY[media];
  const reply = payload as Record<string, unknown> | null;
  return reply && typeof reply === 'object' && !reply[key] && typeof reply.id === 'string' ? { [key]: reply } : payload;
};

/** Clip lengths of a video model. Veo 3.1 Lite renders reference pictures at 8 seconds only. */
export const veoStudioDurations = (modelId: string | undefined, withReferences = false): number[] => (modelId === 'omni-10' ? [10] : withReferences ? [8] : [4, 6, 8]);

export type PictureSupport = { startFrame: boolean; endFrame: boolean; references: number };

/** Which pictures a model takes. */
export const veoStudioPictureSupport = (media: EndpointMedia, modelId: string | undefined): PictureSupport => {
  if (media === 'image') return { startFrame: false, endFrame: false, references: 5 };
  if (media !== 'video') return { startFrame: false, endFrame: false, references: 0 };
  return modelId === 'omni-10' ? { startFrame: true, endFrame: false, references: 10 } : { startFrame: true, endFrame: true, references: 3 };
};

export type EndpointPicture = { base64: string; mimeType: string; name?: string };
export type VeoPictureInput = { imageBase64?: string; imageMimeType?: string; endImage?: EndpointPicture; references?: readonly EndpointPicture[] };
export type VeoPicturePlan = {
  /** In upload order. `fitAspect` is set for frames: the API wants them in the clip's own shape. */
  uploads: Array<{ picture: EndpointPicture; fitAspect?: string }>;
  /** The fields of the request, from the ids the uploads answered with. */
  fields: (ids: readonly string[]) => Record<string, unknown>;
};

/** Decides which pictures go with a request, and refuses a combination the API has no mode for, before anything is uploaded. */
export const veoStudioPicturePlan = (media: FileMedia, model: string, aspectRatio: string, input: VeoPictureInput): VeoPicturePlan => {
  const support = veoStudioPictureSupport(media, model);
  const label = MODELS[media].find((item) => item.id === model)?.label || model;
  const first = input.imageBase64 ? { base64: input.imageBase64, mimeType: input.imageMimeType || 'image/png' } : undefined;
  const references = (input.references || []).filter((picture) => picture.base64);
  const tooMany = (count: number) => { if (count > support.references) throw new Error(`${label} takes at most ${support.references} reference pictures. Remove ${count - support.references}.`); };
  if (media === 'audio') {
    if (first || input.endImage || references.length) throw new Error('A voiceover takes no pictures.');
    return { uploads: [], fields: () => ({}) };
  }
  if (media === 'image') {
    const pictures = references.length ? references : first ? [first] : [];
    tooMany(pictures.length);
    return { uploads: pictures.map((picture) => ({ picture })), fields: (ids) => (ids.length ? { images: [...ids] } : {}) };
  }
  const end = input.endImage?.base64 ? input.endImage : undefined;
  if (references.length && (first || end)) throw new Error('VEO Studio takes a start and end frame, or reference pictures, not both. Remove one kind.');
  if (end && !first) throw new Error('VEO Studio needs a start frame when you give an end frame.');
  if (end && !support.endFrame) throw new Error(`${label} takes no end frame. Use Veo 3.1 Lite, or remove the end frame.`);
  if (references.length) {
    tooMany(references.length);
    const names = references.map((picture, index) => picture.name?.trim() || `Reference ${index + 1}`);
    return { uploads: references.map((picture) => ({ picture })), fields: (ids) => ({ images: [...ids], ...(references.some((picture) => picture.name?.trim()) ? { image_names: names } : {}) }) };
  }
  if (!first) return { uploads: [], fields: () => ({}) };
  const frames = end ? [first, end] : [first];
  return { uploads: frames.map((picture) => ({ picture, fitAspect: aspectRatio })), fields: (ids) => (end ? { first_frame: ids[0], last_frame: ids[1] } : { image: ids[0] }) };
};

export const VEO_STUDIO_UPLOAD_PATH = 'uploads';
export const VEO_STUDIO_UPLOAD_LIMIT = 8 * 1024 * 1024;
export const VEO_STUDIO_UPLOAD_TYPES: readonly string[] = ['image/png', 'image/jpeg', 'image/webp'];

const nearest = (values: readonly number[], wanted: number) => values.reduce((best, value) => (Math.abs(value - wanted) < Math.abs(best - wanted) ? value : best), values[0]);

const ASPECTS: Record<'image' | 'video', string[]> = { image: ['16:9', '9:16', '1:1', '4:3', '3:4'], video: ['16:9', '9:16'] };

export const veoStudioAspectRatios = (media: 'image' | 'video'): string[] => [...ASPECTS[media]];

const ratio = (aspect: string) => { const [w, h] = aspect.split(':').map(Number); return w && h ? w / h : 16 / 9; };

const aspectFor = (media: 'image' | 'video', wanted: string): string => (ASPECTS[media].includes(wanted) ? wanted
  : ASPECTS[media].reduce((best, value) => (Math.abs(Math.log(ratio(value) / ratio(wanted))) < Math.abs(Math.log(ratio(best) / ratio(wanted))) ? value : best), ASPECTS[media][0]));

export const VEO_STUDIO_DEFAULT_VOICE = 'en-us-andrew';

/** VEO Studio voice ids look like en-us-andrew; another engine's voice name (en-US-AriaNeural, alloy) is not sent to it. */
const isVoiceId = (voice: string) => /^[a-z]{2,3}-[a-z]{2}-[a-z0-9]+$/.test(voice);

/** Fits what a page asks for to what the API accepts. */
export const veoStudioInput = <T extends { prompt: string; model: string; aspectRatio?: string; durationSeconds?: number; voice?: string; references?: readonly EndpointPicture[] }>(endpoint: Pick<CustomEndpoint, 'voice'>, media: FileMedia, input: T): T => {
  const model = MODELS[media].some((item) => item.id === input.model) ? input.model : MODELS[media][0].id;
  if (media === 'audio') {
    if (input.prompt.trim().length < 20) throw new Error('VEO Studio needs at least 20 characters of text for a voiceover.');
    const asked = (input.voice || '').trim();
    return { ...input, model, voice: isVoiceId(asked) ? asked : endpoint.voice?.trim() || VEO_STUDIO_DEFAULT_VOICE };
  }
  return {
    ...input,
    model,
    aspectRatio: aspectFor(media, input.aspectRatio || '16:9'),
    ...(media === 'video' ? { durationSeconds: nearest(veoStudioDurations(model, Boolean(input.references?.length)), input.durationSeconds ?? 8) } : {}),
  };
};
