// The clip lengths the Make Video page offers for the models that videoModelFacts.ts covers (tracker APP-899). They live here, as pure
// data, so a test can compare them with the provider facts and the page can never offer a length the provider rejects.
// `supported: false` means the page shows one fixed length (or none) and the control is switched off.

export type VideoDurationConfig = { supported: boolean; options: number[]; fallback: number };

const lengths = (supported: boolean, options: number[], fallback: number): VideoDurationConfig => ({ supported, options, fallback });

export const FACT_COVERED_DURATION_OPTIONS = {
  // Replicate google/veo-3.1 and -fast take 4, 6 or 8 s (default 8); generateVideoWithVeoReplicate sends the chosen one.
  'veo-fast': lengths(true, [4, 6, 8], 8),
  veo: lengths(true, [4, 6, 8], 8),
  // Kling 2.6 and Kling 2.5 Turbo Pro take 5 or 10 s (default 5); generateVideoWithKling sends the chosen one.
  'kling-26': lengths(true, [5, 10], 5),
  'kling-25': lengths(true, [5, 10], 5),
  'kling-motion': lengths(false, [5], 5),
  // Wan 2.2 I2V Fast: num_frames 81 to 121 at 16 fps (frames = seconds * 16 + 1) is 5, 6 or 7 s.
  'wan-i2v': lengths(true, [5, 6, 7], 5),
  ltx: lengths(true, [6, 8, 10, 12, 14, 16, 18, 20], 6),
  'ltx-23-fast': lengths(true, [6, 8, 10, 12, 14, 16, 18, 20], 6),
  'ltx-23-pro': lengths(true, [6, 8, 10], 6),
  // Lightricks audio-to-video has no length field: the clip follows the audio. No choices are shown; 6 s is only the cost estimate.
  'ltx-audio': lengths(false, [], 6),
  // P-Video takes 1 to 20 s (ignored when audio is given); generateVideoWithPVideo clamps to 1..20.
  'p-video': lengths(true, Array.from({ length: 20 }, (_, index) => index + 1), 5),
};
