// Request bodies for the Replicate video models whose schema is strict (tracker APP-899). Pure, so a test can check them without a network.

/** Replicate wan-video/wan-2.2-i2v-fast: num_frames must be 81 to 121 (read 2026-12-15). */
export const WAN_I2V_MIN_FRAMES = 81;
export const WAN_I2V_MAX_FRAMES = 121;

export const clampWanI2VFrames = (requested?: number): number => {
  if (!Number.isFinite(requested)) return WAN_I2V_MIN_FRAMES;
  return Math.min(WAN_I2V_MAX_FRAMES, Math.max(WAN_I2V_MIN_FRAMES, Math.round(Number(requested))));
};

export const buildWanI2VInput = (
  prompt: string,
  imageDataUri: string,
  opts?: { resolution?: '480p' | '720p'; numFrames?: number; fps?: number; interpolate?: boolean }
): Record<string, unknown> => ({
  prompt,
  image: imageDataUri,
  resolution: opts?.resolution || '720p',
  num_frames: clampWanI2VFrames(opts?.numFrames),
  frames_per_second: opts?.fps || 16,
  interpolate_output: opts?.interpolate || false,
});

/** Replicate lightricks/audio-to-video takes audio, image, prompt and guidance_scale only: no length, no size, no seed. */
export const buildLtxAudioInput = (
  audioDataUri: string,
  opts?: { imageDataUri?: string; prompt?: string; guidanceScale?: number }
): Record<string, unknown> => {
  const input: Record<string, unknown> = { audio: audioDataUri };
  if (opts?.imageDataUri) input.image = opts.imageDataUri;
  const prompt = opts?.prompt?.trim();
  if (prompt) input.prompt = prompt;
  if (Number.isFinite(opts?.guidanceScale)) input.guidance_scale = opts?.guidanceScale;
  return input;
};

const nearestOf = (options: readonly number[], requested: number | undefined, fallback: number): number => {
  if (!Number.isFinite(requested) || !requested) return fallback;
  return options.reduce((best, option) => (Math.abs(option - Number(requested)) < Math.abs(best - Number(requested)) ? option : best), options[0]);
};

/** Replicate google/veo-3.1 and -fast: duration is an integer enum 4, 6 or 8, default 8 (read 2026-12-15). */
export const VEO_REPLICATE_DURATIONS = [4, 6, 8] as const;
export const pickVeoDuration = (requested?: number): 4 | 6 | 8 => nearestOf(VEO_REPLICATE_DURATIONS, requested, 8) as 4 | 6 | 8;

export const buildVeoReplicateInput = (
  prompt: string,
  opts: { aspectRatio: string; resolution: '720p' | '1080p'; durationSeconds?: number; imageDataUri?: string; generateAudio?: boolean }
): Record<string, unknown> => {
  const input: Record<string, unknown> = { prompt, aspect_ratio: opts.aspectRatio, resolution: opts.resolution, duration: pickVeoDuration(opts.durationSeconds) };
  if (opts.generateAudio === false) input.generate_audio = false;
  if (opts.imageDataUri) input.image = opts.imageDataUri;
  return input;
};

/** Replicate kwaivgi/kling-v2.5-turbo-pro: duration is an integer enum 5 or 10, default 5 (read 2026-12-15). */
export const KLING_TURBO_DURATIONS = [5, 10] as const;
export const pickKlingTurboDuration = (requested?: number): 5 | 10 => nearestOf(KLING_TURBO_DURATIONS, requested, 5) as 5 | 10;

export const buildKlingTurboInput = (prompt: string, imageDataUri: string, durationSeconds?: number): Record<string, unknown> => ({
  prompt,
  image: imageDataUri,
  duration: pickKlingTurboDuration(durationSeconds),
});

/** Replicate prunaai/p-video: duration is an integer 1 to 20, default 5, ignored when audio is given (read 2026-12-15). */
export const P_VIDEO_MIN_SECONDS = 1;
export const P_VIDEO_MAX_SECONDS = 20;
export const clampPVideoDuration = (requested?: number): number =>
  Number.isFinite(requested) ? Math.max(P_VIDEO_MIN_SECONDS, Math.min(P_VIDEO_MAX_SECONDS, Math.round(Number(requested)))) : 5;

export const buildPVideoInput = (
  prompt: string,
  opts?: {
    imageDataUri?: string; audioDataUri?: string; durationSeconds?: number; aspectRatio?: string; resolution?: '720p' | '1080p';
    fps?: 24 | 48; draftMode?: boolean; promptUpsampling?: boolean; seed?: number;
  }
): Record<string, unknown> => ({
  prompt,
  image: opts?.imageDataUri,
  audio: opts?.audioDataUri,
  duration: opts?.audioDataUri ? undefined : clampPVideoDuration(opts?.durationSeconds),
  aspect_ratio: opts?.aspectRatio || '16:9',
  resolution: opts?.resolution || '720p',
  fps: opts?.fps || 24,
  draft_mode: opts?.draftMode ?? false,
  prompt_upsampling: opts?.promptUpsampling ?? true,
  seed: opts?.seed,
});
