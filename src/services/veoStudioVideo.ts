import type { MediaItem } from '../types';
import type { CustomVideoAdapterConfig, CustomVideoInput } from './customVideoAdapter.ts';
import { localAiBridge, localHttp } from './localLlmService.ts';
import { resolveCustomVideoUrl } from './customVideoEndpoint.ts';

export const createVeoStudioConfig = (baseUrl = 'http://127.0.0.1:51008/v1'): CustomVideoAdapterConfig => ({
  protocol: 'veo-studio', baseUrl, submitPath: 'video/text', requestBody: '{"prompt":"{{prompt}}"}',
  authHeader: 'X-API-Key', durationOptions: [4, 6, 8], pollIntervalMs: 15000, maxPolls: 120, quality: '1080',
});

type DownloadResult = { ok: boolean; base64?: string; contentType?: string; error?: string };
type VeoJob = {
  job_id?: string; status?: string; done?: boolean; success?: boolean; error?: string;
  results?: Array<{ status?: string; download_url?: string; error?: string }>;
};

export const generateVeoStudioVideo = async (
  config: CustomVideoAdapterConfig, input: CustomVideoInput,
  options: {
    http?: typeof localHttp; sleep?: (ms: number) => Promise<void>; onProgress?: (message: string) => void;
    download?: (url: string) => Promise<DownloadResult>; isCancelled?: () => boolean;
  } = {},
): Promise<MediaItem> => {
  const bridgeDownload = localAiBridge()?.downloadVeoVideo;
  if (!options.download && !bridgeDownload) throw new Error('VEO Studio video downloads require the updated desktop app.');
  if (!config.authValue?.trim()) throw new Error('Enter your VEO Studio API key in Settings.');
  const duration = input.durationSeconds ?? 8;
  const aspectRatio = input.aspectRatio || '16:9';
  if (![4, 6, 8].includes(duration)) throw new Error('VEO Studio supports 4, 6 or 8 second clips.');
  if (!['16:9', '9:16'].includes(aspectRatio)) throw new Error('VEO Studio supports 16:9 and 9:16 video.');
  if (input.imageBase64 && !/^image\/(png|jpeg|webp)$/.test(input.imageMimeType || '')) throw new Error('VEO Studio needs a PNG, JPEG or WEBP reference image.');
  const http = options.http || localHttp;
  const sleep = options.sleep || ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));
  const headers = { 'X-API-Key': config.authValue };
  const json = async (path: string, body?: unknown): Promise<VeoJob> => {
    const response = await http(resolveCustomVideoUrl(config.baseUrl, path), { headers, body, timeoutMs: 120000 });
    if (!response.ok) throw new Error(`VEO Studio returned HTTP ${response.status}. Check the API Engine and account availability.`);
    try { return JSON.parse(response.text); } catch { throw new Error('VEO Studio returned invalid JSON.'); }
  };
  if (input.resumeJobId && !/^job_[A-Za-z0-9_-]+$/.test(input.resumeJobId)) throw new Error('Enter a valid VEO Studio job ID.');
  options.onProgress?.(input.resumeJobId ? 'Resuming the existing VEO Studio job…' : 'Submitting to VEO Studio…');
  let job = input.resumeJobId ? await json(`jobs/${encodeURIComponent(input.resumeJobId)}`) : await json(input.imageBase64 ? 'video/image' : 'video/text', {
    prompt: input.prompt, aspect_ratio: aspectRatio, duration, quality: config.quality || '1080', num_videos: 1,
    ...(input.imageBase64 ? { image: `data:${input.imageMimeType};base64,${input.imageBase64}` } : {}),
  });
  const id = job.job_id || input.resumeJobId;
  if (!id || typeof id !== 'string') throw new Error('VEO Studio did not return a job ID.');
  for (let attempt = 0; job.done !== true && attempt < (config.maxPolls ?? 120); attempt++) {
    if (options.isCancelled?.()) throw new Error('Cancelled.');
    if (['failed', 'cancelled', 'partial'].includes(job.status || '')) throw new Error(job.error || `VEO Studio job ${job.status}.`);
    options.onProgress?.(`VEO Studio job ${id}: ${job.status || 'queued'} (${attempt + 1}/${config.maxPolls ?? 120})`);
    await sleep(config.pollIntervalMs ?? 15000);
    job = await json(`jobs/${encodeURIComponent(id)}`);
  }
  if (job.done !== true) throw new Error(`VEO Studio job ${id} is still running. The polling limit was reached; check it in VEO Studio before submitting again.`);
  if (job.success !== true) throw new Error(job.error || 'VEO Studio generation failed.');
  const result = job.results?.find((item) => item.download_url && (!item.status || item.status === 'completed'));
  if (!result?.download_url) throw new Error('VEO Studio completed without a downloadable video.');
  options.onProgress?.('Downloading VEO Studio video…');
  const downloaded = await (options.download ? options.download(result.download_url) : bridgeDownload!({ url: result.download_url }));
  if (!downloaded.ok || !downloaded.base64) throw new Error(downloaded.error || 'VEO Studio video download failed.');
  const contentType = downloaded.contentType?.split(';')[0].trim().toLowerCase() || 'video/mp4';
  if (!/^(video\/[a-z0-9.+-]+|application\/(octet-stream|mp4|x-mp4))$/.test(contentType)) throw new Error('VEO Studio did not return video data.');
  const mimeType = contentType.startsWith('video/') ? contentType : 'video/mp4';
  const bytes = Uint8Array.from(atob(downloaded.base64), (character) => character.charCodeAt(0));
  if (!bytes.length) throw new Error('VEO Studio returned an empty video.');
  const extension = mimeType === 'video/webm' ? 'webm' : mimeType === 'video/quicktime' ? 'mov' : 'mp4';
  return { id: `veo-studio-${id}`, name: `veo_studio_${id}.${extension}`, type: 'video', source: 'generated',
    generatedBy: 'VEO Studio', prompt: input.prompt, duration,
    // Keep the downloaded bytes fetchable until the project collector has copied them to disk.
    // A renderer blob URL can become unreachable across live-tool/isolated-world boundaries,
    // which made successful VEO jobs impossible to save after generation.
    url: `data:${mimeType};base64,${downloaded.base64}`,
  };
};
