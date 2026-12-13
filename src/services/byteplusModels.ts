/**
 * BytePlus ModelArk video (Seedance), APP-711: model list, request builder, answer readers and a
 * task runner that takes its network call as a parameter, so it can be unit-tested with fake answers.
 *
 * NOTHING HERE HAS EVER BEEN RUN AGAINST BYTEPLUS. No key was available and no real call was made.
 * What is taken from BytePlus's public docs (read 2026-12-13, see tracker APP-711):
 *   base https://ark.ap-southeast.bytepluses.com/api/v3, POST /contents/generations/tasks with a Bearer key,
 *   model ids dreamina-seedance-2-5-260628 and dreamina-seedance-2-5-flash-261115, an asynchronous task
 *   whose result is content.video_url.
 * Everything else is marked UNVERIFIED below (and in BYTEPLUS_UNVERIFIED). Check each against a real
 * answer before the provider is offered on Make Video.
 *
 * No page runs this yet: it is not in the Defaults lists (L-22) and not in aiReadiness.
 */

export const BYTEPLUS_API_KEY_STORAGE_KEY = 'byteplus_api_key';
export const BYTEPLUS_BASE_URL = 'https://ark.ap-southeast.bytepluses.com/api/v3';
export const BYTEPLUS_HOST = 'ark.ap-southeast.bytepluses.com';

/** Every fact below that was not confirmed from BytePlus's docs or a real answer. Shown in the tracker too. */
export const BYTEPLUS_UNVERIFIED: readonly string[] = [
  'GET status address /contents/generations/tasks/{id} (taken from the Volcano Ark sibling API, not from the BytePlus page)',
  'status words queued / running / succeeded / failed / cancelled / expired',
  'top-level request fields ratio, duration, resolution, generate_audio, watermark, seed, and content roles first_frame / last_frame',
  'allowed durations, aspect ratios and resolutions per model',
  'price per second (BytePlus price list not confirmed)',
  'error body shape error.code / error.message',
  'Seedream (image) model ids on ModelArk',
];

export type ByteplusVideoModelId = 'dreamina-seedance-2-5-260628' | 'dreamina-seedance-2-5-flash-261115';

export type ByteplusVideoSpec = {
  id: ByteplusVideoModelId;
  label: string;
  /** UNVERIFIED: ranges are a cautious guess; the builder clamps to them. */
  durations: number[];
  aspectRatios: string[];
  resolutions: string[];
  /** UNVERIFIED. */
  audio: boolean;
  /** UNVERIFIED: second image as the last frame. */
  endFrame: boolean;
  /** USD per second. null = not known; the app must not show a price. UNVERIFIED anyway. */
  usdPerSecond: number | null;
};

export const BYTEPLUS_VIDEO_MODELS: Record<ByteplusVideoModelId, ByteplusVideoSpec> = {
  'dreamina-seedance-2-5-260628': {
    id: 'dreamina-seedance-2-5-260628', label: 'Seedance 2.5 (BytePlus)',
    durations: [4, 5, 6, 8, 10, 12], aspectRatios: ['16:9', '9:16', '1:1', '4:3', '3:4', '21:9'], resolutions: ['480p', '720p', '1080p'],
    audio: true, endFrame: true, usdPerSecond: null,
  },
  'dreamina-seedance-2-5-flash-261115': {
    id: 'dreamina-seedance-2-5-flash-261115', label: 'Seedance 2.5 Flash (BytePlus)',
    durations: [4, 5, 6, 8, 10, 12], aspectRatios: ['16:9', '9:16', '1:1', '4:3', '3:4', '21:9'], resolutions: ['480p', '720p', '1080p'],
    audio: true, endFrame: true, usdPerSecond: null,
  },
};

export const isByteplusVideoModelId = (id: string): id is ByteplusVideoModelId => Object.prototype.hasOwnProperty.call(BYTEPLUS_VIDEO_MODELS, id);

const nearest = (value: number, options: number[]) =>
  options.reduce((best, option) => (Math.abs(option - value) < Math.abs(best - value) ? option : best), options[0]);

export type ByteplusVideoOptions = {
  duration?: number;
  aspectRatio?: string;
  resolution?: string;
  audio?: boolean;
  seed?: number;
  /** Data URL or https address of the start frame. */
  imageUri?: string;
  /** Data URL or https address of the end frame (only models with endFrame). */
  endImageUri?: string;
};

/** The JSON body of POST /contents/generations/tasks. Only fields listed in this file are sent. */
export const buildByteplusVideoRequest = (model: ByteplusVideoModelId, prompt: string, opts: ByteplusVideoOptions = {}): Record<string, unknown> => {
  const spec = BYTEPLUS_VIDEO_MODELS[model];
  const content: Array<Record<string, unknown>> = [{ type: 'text', text: prompt }];
  if (opts.imageUri) content.push({ type: 'image_url', image_url: { url: opts.imageUri }, role: 'first_frame' });
  if (opts.imageUri && opts.endImageUri && spec.endFrame) content.push({ type: 'image_url', image_url: { url: opts.endImageUri }, role: 'last_frame' });
  const body: Record<string, unknown> = {
    model,
    content,
    ratio: opts.aspectRatio && spec.aspectRatios.includes(opts.aspectRatio) ? opts.aspectRatio : spec.aspectRatios[0],
    duration: nearest(opts.duration || spec.durations[0], spec.durations),
    resolution: opts.resolution && spec.resolutions.includes(opts.resolution) ? opts.resolution : '720p',
    watermark: false,
  };
  if (spec.audio) body.generate_audio = opts.audio !== false;
  if (typeof opts.seed === 'number') body.seed = opts.seed;
  return body;
};

export const byteplusSubmitUrl = (base = BYTEPLUS_BASE_URL) => `${base.replace(/\/+$/, '')}/contents/generations/tasks`;
/** UNVERIFIED address. */
export const byteplusStatusUrl = (taskId: string, base = BYTEPLUS_BASE_URL) => `${byteplusSubmitUrl(base)}/${encodeURIComponent(taskId)}`;

export type ByteplusTaskState =
  | { state: 'pending'; status: string }
  | { state: 'done'; videoUrl: string }
  | { state: 'failed'; message: string };

const asRecord = (value: unknown): Record<string, unknown> => (value && typeof value === 'object' ? (value as Record<string, unknown>) : {});

/** Reads the id out of the submit answer. Throws when there is none. */
export const readByteplusTaskId = (answer: unknown): string => {
  const id = asRecord(answer).id;
  if (typeof id !== 'string' || !id) throw new Error('BytePlus returned no task id.');
  return id;
};

/** Reads a status answer. A succeeded task with no video address counts as failed, never as done. */
export const readByteplusTask = (answer: unknown): ByteplusTaskState => {
  const data = asRecord(answer);
  const status = String(data.status || '').toLowerCase();
  if (status === 'succeeded') {
    const url = asRecord(data.content).video_url;
    return typeof url === 'string' && url ? { state: 'done', videoUrl: url } : { state: 'failed', message: 'BytePlus finished the task but returned no video address.' };
  }
  if (status === 'failed' || status === 'cancelled' || status === 'canceled' || status === 'expired') {
    const error = asRecord(data.error);
    const message = typeof error.message === 'string' && error.message ? error.message : `BytePlus task ${status}.`;
    return { state: 'failed', message };
  }
  return { state: 'pending', status: status || 'unknown' };
};

export type ByteplusFetch = (url: string, init: { method: 'GET' | 'POST'; headers: Record<string, string>; body?: string }) => Promise<{ ok: boolean; status: number; text: () => Promise<string> }>;

const readJson = async (response: { text: () => Promise<string> }): Promise<unknown> => {
  const text = await response.text().catch(() => '');
  try { return JSON.parse(text); } catch { return { raw: text }; }
};

export type RunByteplusVideoOptions = {
  apiKey: string;
  model: ByteplusVideoModelId;
  prompt: string;
  options?: ByteplusVideoOptions;
  fetchImpl: ByteplusFetch;
  /** Waits between status checks; tests pass a function that returns at once. */
  sleep?: (ms: number) => Promise<void>;
  pollIntervalMs?: number;
  maxPolls?: number;
  baseUrl?: string;
};

/** Submits a task and waits for it. Returns the address of the finished video. Makes calls only through `fetchImpl`. */
export const runByteplusVideo = async (run: RunByteplusVideoOptions): Promise<string> => {
  const key = run.apiKey.trim();
  if (!key) throw new Error('BytePlus API key is missing. Add it in Settings → AI providers.');
  const headers = { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' };
  const submit = await run.fetchImpl(byteplusSubmitUrl(run.baseUrl), { method: 'POST', headers, body: JSON.stringify(buildByteplusVideoRequest(run.model, run.prompt, run.options)) });
  const submitted = await readJson(submit);
  if (!submit.ok) throw new Error(`BytePlus submit failed (${submit.status}): ${byteplusErrorText(submitted)}`);
  const taskId = readByteplusTaskId(submitted);
  const sleep = run.sleep || ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));
  const maxPolls = run.maxPolls ?? 120;
  for (let poll = 0; poll < maxPolls; poll += 1) {
    const response = await run.fetchImpl(byteplusStatusUrl(taskId, run.baseUrl), { method: 'GET', headers: { Authorization: headers.Authorization } });
    const answer = await readJson(response);
    if (!response.ok) throw new Error(`BytePlus status check failed (${response.status}): ${byteplusErrorText(answer)}`);
    const task = readByteplusTask(answer);
    if (task.state === 'done') return task.videoUrl;
    if (task.state === 'failed') throw new Error(task.message);
    await sleep(run.pollIntervalMs ?? 5000);
  }
  throw new Error('BytePlus task did not finish in time.');
};

const byteplusErrorText = (answer: unknown): string => {
  const data = asRecord(answer);
  const error = asRecord(data.error);
  if (typeof error.message === 'string' && error.message) return error.message;
  if (typeof data.message === 'string' && data.message) return data.message;
  return typeof data.raw === 'string' && data.raw ? data.raw.slice(0, 200) : 'no details';
};
