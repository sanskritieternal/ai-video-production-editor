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
