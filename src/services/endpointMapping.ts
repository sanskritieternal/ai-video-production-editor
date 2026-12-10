/**
 * What a custom endpoint is for, which request format it speaks, and the
 * declarative request mapping of a "custom JSON" endpoint (APP-398).
 *
 * "OpenAI-compatible" endpoints use the built-in mapping below for their kind
 * (text uses the chat protocol and needs none). "Custom JSON" endpoints use the
 * mapping the user fills in. No user code is ever evaluated: a mapping is a path,
 * a JSON body with {{placeholders}} and the names of the fields in the answer.
 *
 * Pure code (no browser, no app state), so it runs under node's test runner.
 */

export type EndpointMedia = 'text' | 'image' | 'video' | 'audio';
export type EndpointFormat = 'openai' | 'json';

export const ENDPOINT_MEDIA: readonly EndpointMedia[] = ['text', 'image', 'video', 'audio'];

export const ENDPOINT_MEDIA_LABELS: Record<EndpointMedia, string> = {
  text: 'Text', image: 'Image', video: 'Video', audio: 'Voice & audio',
};

export const ENDPOINT_FORMAT_LABELS: Record<EndpointFormat, string> = {
  openai: 'OpenAI-compatible', json: 'Custom JSON',
};

export type EndpointMapping = {
  submitPath: string;
  requestBody: string;
  /** Text endpoints: where the answer text is. */
  textField?: string;
  /** Media endpoints: where a link to the result, or the result itself as base64, is. Both may be empty when the answer is the file. */
  resultUrlField?: string;
  base64Field?: string;
  /** Queued jobs. */
  jobIdField?: string;
  statusField?: string;
  statusPath?: string;
  downloadPath?: string;
  errorField?: string;
  completeValues?: string[];
  failureValues?: string[];
  pollIntervalMs?: number;
  maxPolls?: number;
  requestTimeoutSec?: number;
  /** Header the key is sent in; "Authorization" gets "Bearer " added when the key has no prefix of its own. */
  authHeader?: string;
  /** Video endpoints: lengths the server accepts. */
  durationOptions?: number[];
};

export const ENDPOINT_PLACEHOLDERS = [
  'prompt', 'model', 'system', 'aspectRatio', 'size', 'width', 'height', 'durationSeconds', 'seconds', 'voice', 'speed', 'imageBase64', 'imageMimeType', 'audioBase64', 'audioMimeType', 'jobId',
] as const;

/** The request shapes used for "OpenAI-compatible" image, voice and video endpoints. Built from the documented API; not run against a paid service. */
export const OPENAI_MAPPINGS: Record<Exclude<EndpointMedia, 'text'>, EndpointMapping> = {
  image: {
    submitPath: 'images/generations',
    requestBody: '{"model":"{{model}}","prompt":"{{prompt}}","n":1,"size":"{{size}}"}',
    base64Field: 'data.0.b64_json',
    resultUrlField: 'data.0.url',
    errorField: 'error.message',
  },
  audio: {
    submitPath: 'audio/speech',
    requestBody: '{"model":"{{model}}","input":"{{prompt}}","voice":"{{voice}}","response_format":"mp3"}',
    errorField: 'error.message',
  },
  video: {
    submitPath: 'videos',
    requestBody: '{"model":"{{model}}","prompt":"{{prompt}}","seconds":"{{seconds}}","size":"{{size}}"}',
    jobIdField: 'id',
    statusField: 'status',
    statusPath: 'videos/{{jobId}}',
    downloadPath: 'videos/{{jobId}}/content',
    completeValues: ['completed'],
    failureValues: ['failed'],
    errorField: 'error.message',
    pollIntervalMs: 10000,
    maxPolls: 180,
    durationOptions: [4, 8, 12],
  },
};

/** What the form starts with for a custom JSON endpoint. */
export const defaultJsonMapping = (media: EndpointMedia): EndpointMapping => ({
  submitPath: 'generate',
  requestBody: '{"prompt":"{{prompt}}"}',
  errorField: 'error',
  ...(media === 'text' ? { textField: 'text' } : { resultUrlField: 'url', base64Field: media }),
});

const cleanText = (value: unknown): string | undefined => (typeof value === 'string' && value.trim() ? value.trim() : undefined);
const cleanList = (value: unknown): string[] | undefined => {
  const list = Array.isArray(value) ? value.map((item) => String(item).trim()).filter(Boolean) : [];
  return list.length ? list : undefined;
};
const cleanNumber = (value: unknown): number | undefined => (typeof value === 'number' && Number.isFinite(value) ? value : undefined);

/** Keeps only the known, filled-in parts of a stored or typed mapping. */
export const sanitizeMapping = (raw: unknown, media: EndpointMedia): EndpointMapping => {
  const source = (raw && typeof raw === 'object' ? raw : {}) as Partial<EndpointMapping>;
  const mapping: EndpointMapping = {
    submitPath: cleanText(source.submitPath) || '',
    requestBody: cleanText(source.requestBody) || '',
  };
  for (const key of ['textField', 'resultUrlField', 'base64Field', 'jobIdField', 'statusField', 'statusPath', 'downloadPath', 'errorField', 'authHeader'] as const) {
    const value = cleanText(source[key]);
    if (value) mapping[key] = value;
  }
  for (const key of ['completeValues', 'failureValues'] as const) {
    const value = cleanList(source[key]);
    if (value) mapping[key] = value;
  }
  for (const key of ['pollIntervalMs', 'maxPolls', 'requestTimeoutSec'] as const) {
    const value = cleanNumber(source[key]);
    if (value !== undefined) mapping[key] = value;
  }
  if (media === 'video' && Array.isArray(source.durationOptions) && source.durationOptions.length) mapping.durationOptions = source.durationOptions.map(Number);
  return mapping;
};

export const renderTemplate = (template: string, values: Record<string, string | number>): string =>
  template.replace(/\{\{([a-zA-Z][a-zA-Z0-9]*)\}\}/g, (_match, key: string) => {
    if (!(key in values)) throw new Error(`Unknown placeholder: {{${key}}}.`);
    return String(values[key]);
  });

/** The JSON body with its placeholders filled. A value that is only a placeholder keeps its type (numbers stay numbers). */
export const renderBody = (template: string, values: Record<string, string | number>): unknown => {
  let body: unknown;
  try { body = JSON.parse(template); }
  catch { throw new Error('The request body must be valid JSON.'); }
  const render = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(render);
    if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, render(entry)]));
    if (typeof value !== 'string') return value;
    const exact = /^\{\{([a-zA-Z][a-zA-Z0-9]*)\}\}$/.exec(value);
    if (exact) {
      if (!(exact[1] in values)) throw new Error(`Unknown placeholder: {{${exact[1]}}}.`);
      return values[exact[1]];
    }
    return renderTemplate(value, values);
  };
  return render(body);
};

const SAMPLE_VALUES: Record<string, string | number> = Object.fromEntries(ENDPOINT_PLACEHOLDERS.map((name) => [name, name === 'durationSeconds' || name === 'speed' ? 1 : 'test']));

/** Why a custom JSON mapping cannot be saved, or null when it can. */
export const mappingProblem = (mapping: EndpointMapping, media: EndpointMedia): string | null => {
  if (!mapping.submitPath) return 'Enter the path the request is sent to, for example generate.';
  if (!mapping.requestBody) return 'Enter the JSON request body.';
  try {
    renderBody(mapping.requestBody, SAMPLE_VALUES);
    for (const path of [mapping.submitPath, mapping.statusPath, mapping.downloadPath]) {
      if (!path) continue;
      if (/^[a-z][a-z0-9+.-]*:|^\/\//i.test(path)) return 'Paths are relative to the base URL; do not put a full address in them.';
      renderTemplate(path, SAMPLE_VALUES);
    }
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
  if (media === 'text' && !mapping.textField) return 'Name the field of the answer that holds the text.';
  if (mapping.statusPath && !mapping.jobIdField) return 'Queued jobs need the job ID field as well as the status path.';
  if (mapping.authHeader && !/^[A-Za-z0-9-]+$/.test(mapping.authHeader)) return 'The key header name may only use letters, numbers and dashes.';
  if (mapping.requestTimeoutSec !== undefined && (mapping.requestTimeoutSec < 30 || mapping.requestTimeoutSec > 3600)) return 'Request timeout must be between 30 and 3600 seconds.';
  if (mapping.maxPolls !== undefined && (!Number.isInteger(mapping.maxPolls) || mapping.maxPolls < 1)) return 'Maximum status checks must be a whole number of 1 or more.';
  if (mapping.pollIntervalMs !== undefined && mapping.pollIntervalMs < 0) return 'The polling interval cannot be negative.';
  if (mapping.durationOptions && (mapping.durationOptions.length > 100 || mapping.durationOptions.some((seconds) => !Number.isInteger(seconds) || seconds < 1 || seconds > 3600))) return 'Durations must be whole seconds between 1 and 3600.';
  return null;
};
