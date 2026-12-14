/**
 * MAGI-2 reference-to-video on fal (APP-711). Request builder only: no page offers reference video yet and no paid call was made.
 *
 * Fields read 2026-12-14 from fal's public schema text for the endpoint:
 *   https://fal.ai/models/sand-ai/magi-2/reference-to-video/llms.txt  (endpoint id sand-ai/magi-2/reference-to-video)
 * Input: prompt (optional when at least one reference is given), duration 4-30 (default 5), generate_audio (default true),
 * enable_prompt_expansion, seed 0-4294967295, enable_safety_checker, reference_image_urls (up to 10),
 * reference_video_urls (up to 5; MP4/MOV, 2-30 s each, 30 s combined), reference_audio_urls (up to 5; WAV/MP3, 2-30 s each,
 * 30 s combined), aspect_ratio (21:9 16:9 4:3 1:1 3:4 9:16, default 16:9). Output: video (file) and seed.
 * Not published there, so not sent: resolution, and the price (still UNVERIFIED, O-220).
 */

export const MAGI2_REFERENCE_ENDPOINT = 'sand-ai/magi-2/reference-to-video';
export const MAGI2_REFERENCE_LIMITS = { images: 10, videos: 5, audios: 5, minSeconds: 4, maxSeconds: 30 } as const;
const ASPECTS = ['21:9', '16:9', '4:3', '1:1', '3:4', '9:16'];

export type Magi2ReferenceOptions = {
  imageUrls?: string[];
  videoUrls?: string[];
  audioUrls?: string[];
  duration?: number;
  aspectRatio?: string;
  audio?: boolean;
  seed?: number;
};

/** The JSON body. Throws when there is neither a prompt nor a reference, or when a reference list is over fal's limit. */
export const buildMagi2ReferenceInput = (prompt: string, opts: Magi2ReferenceOptions = {}): Record<string, unknown> => {
  const images = (opts.imageUrls || []).filter(Boolean);
  const videos = (opts.videoUrls || []).filter(Boolean);
  const audios = (opts.audioUrls || []).filter(Boolean);
  const text = (prompt || '').trim();
  if (!text && !images.length && !videos.length && !audios.length) throw new Error('MAGI-2 reference-to-video needs a prompt or at least one reference.');
  if (images.length > MAGI2_REFERENCE_LIMITS.images) throw new Error(`MAGI-2 accepts at most ${MAGI2_REFERENCE_LIMITS.images} reference images.`);
  if (videos.length > MAGI2_REFERENCE_LIMITS.videos) throw new Error(`MAGI-2 accepts at most ${MAGI2_REFERENCE_LIMITS.videos} reference videos.`);
  if (audios.length > MAGI2_REFERENCE_LIMITS.audios) throw new Error(`MAGI-2 accepts at most ${MAGI2_REFERENCE_LIMITS.audios} reference audio clips.`);
  const input: Record<string, unknown> = {};
  if (text) input.prompt = text;
  if (images.length) input.reference_image_urls = images;
  if (videos.length) input.reference_video_urls = videos;
  if (audios.length) input.reference_audio_urls = audios;
  input.aspect_ratio = opts.aspectRatio && ASPECTS.includes(opts.aspectRatio) ? opts.aspectRatio : '16:9';
  const seconds = Number.isFinite(opts.duration) ? Math.round(opts.duration as number) : 5;
  input.duration = Math.min(MAGI2_REFERENCE_LIMITS.maxSeconds, Math.max(MAGI2_REFERENCE_LIMITS.minSeconds, seconds));
  input.generate_audio = opts.audio !== false;
  if (typeof opts.seed === 'number' && Number.isInteger(opts.seed) && opts.seed >= 0 && opts.seed <= 4294967295) input.seed = opts.seed;
  return input;
};
