/**
 * Ready-made starting points for the Custom endpoints form: a known service's
 * address, request format and response fields, filled in with one click. The
 * user still adds the key. Pure data, so it runs under node's test runner.
 */
import type { EndpointFormat, EndpointMapping, EndpointMedia } from './endpointMapping.ts';

export type EndpointPreset = {
  id: string;
  /** The button text. */
  buttonLabel: string;
  label: string;
  baseUrl: string;
  media: EndpointMedia;
  format: EndpointFormat;
  /** Left empty when the form's Fetch models button should fill it. */
  modelsText: string;
  /** Custom JSON only. */
  mapping?: EndpointMapping;
  /** Voice presets: the voice sent when the page picks none. */
  voice?: string;
  /** Shown under the form when the preset is used. */
  hint: string;
};

/** From https://gullautoboot.store/openapi.json: POST /api/v1/generate, then GET /api/v1/status/{id}, then GET /api/v1/download/{id}. The key is an external-app key sent as X-API-Key. */
const gullMapping = (generationType: 'text_to_video' | 'text_to_image', aspectRatio: boolean): EndpointMapping => ({
  submitPath: 'api/v1/generate',
  requestBody: `{"generation_type":"${generationType}","prompt":"{{prompt}}"${aspectRatio ? ',"aspect_ratio":"{{aspectRatio}}"' : ''}}`,
  jobIdField: 'tracking_id',
  statusField: 'status',
  statusPath: 'api/v1/status/{{jobId}}',
  downloadPath: 'api/v1/download/{{jobId}}',
  errorField: 'error',
  completeValues: ['completed'],
  failureValues: ['failed'],
  authHeader: 'X-API-Key',
  pollIntervalMs: 5000,
  maxPolls: 240,
  requestTimeoutSec: 300,
});

const GULL_HINT = 'Gull Auto Boot takes an app key that starts with apk_ (sent as X-API-Key). Its docs list no model names, so the request sends none and the service picks its default. To choose a model, add "model_name":"{{model}}" to the request body and list the model ids here. Not run against the real service yet.';

/** Addresses from each service's OpenAI-compatibility page, read 2026-12-10. None was run with a real key. */
const fastText = (id: string, label: string, baseUrl: string): EndpointPreset => ({
  id, buttonLabel: label, label, baseUrl, media: 'text', format: 'openai', modelsText: '',
  hint: `Paste your ${label} key, press Fetch models, remove the lines you do not want, then save. If no list comes back, type the model ids from ${label}’s docs. Not run against the real service yet.`,
});

/** From https://docs.together.ai/reference/post-images-generations: it takes width and height, not size. */
const TOGETHER_IMAGE: EndpointMapping = {
  submitPath: 'images/generations',
  requestBody: '{"model":"{{model}}","prompt":"{{prompt}}","width":"{{width}}","height":"{{height}}","n":1}',
  resultUrlField: 'data.0.url',
  base64Field: 'data.0.b64_json',
  errorField: 'error.message',
};

export const ENDPOINT_PRESETS: readonly EndpointPreset[] = [
  fastText('groq', 'Groq', 'https://api.groq.com/openai/v1'),
  fastText('together', 'Together AI', 'https://api.together.ai/v1'),
  fastText('fireworks', 'Fireworks AI', 'https://api.fireworks.ai/inference/v1'),
  fastText('cerebras', 'Cerebras', 'https://api.cerebras.ai/v1'),
  {
    id: 'openai-image', buttonLabel: 'OpenAI image', label: 'OpenAI image', baseUrl: 'https://api.openai.com/v1', media: 'image', format: 'openai',
    modelsText: 'gpt-image-2 | GPT Image 2\ngpt-image-1.5 | GPT Image 1.5',
    hint: 'Paste your OpenAI key. Not run against the real service yet.',
  },
  {
    id: 'together-image', buttonLabel: 'Together AI image', label: 'Together AI image', baseUrl: 'https://api.together.ai/v1', media: 'image', format: 'json',
    modelsText: 'black-forest-labs/FLUX.1-schnell | FLUX.1 schnell\nblack-forest-labs/FLUX.2-dev | FLUX.2 dev', mapping: TOGETHER_IMAGE,
    hint: 'Paste your Together AI key. It takes a prompt only (no reference pictures). Not run against the real service yet.',
  },
  {
    id: 'openai-voice', buttonLabel: 'OpenAI voice', label: 'OpenAI voice', baseUrl: 'https://api.openai.com/v1', media: 'audio', format: 'openai',
    modelsText: 'gpt-4o-mini-tts | GPT-4o mini TTS\ntts-1 | TTS-1\ntts-1-hd | TTS-1 HD', voice: 'alloy',
    hint: 'Paste your OpenAI key. OpenAI’s guide says these three speech models shut down on January 6, 2027. Not run against the real service yet.',
  },
  {
    id: 'kokoro-voice', buttonLabel: 'Local Kokoro voice', label: 'Local Kokoro voice', baseUrl: 'http://127.0.0.1:8880/v1', media: 'audio', format: 'openai',
    modelsText: 'kokoro | Kokoro', voice: 'af_heart',
    hint: 'For Kokoro-FastAPI running on this computer on port 8880. No key needed. Not run against a real server yet.',
  },
  {
    id: 'gullautoboot-video', buttonLabel: 'Gull Auto Boot video', label: 'Gull Auto Boot video', baseUrl: 'https://gullautoboot.store',
    media: 'video', format: 'json', modelsText: 'default | Gull Auto Boot default', mapping: { ...gullMapping('text_to_video', true), durationOptions: [5] }, hint: GULL_HINT,
  },
  {
    id: 'gullautoboot-image', buttonLabel: 'Gull Auto Boot image', label: 'Gull Auto Boot image', baseUrl: 'https://gullautoboot.store',
    media: 'image', format: 'json', modelsText: 'default | Gull Auto Boot default', mapping: gullMapping('text_to_image', true), hint: GULL_HINT,
  },
];
