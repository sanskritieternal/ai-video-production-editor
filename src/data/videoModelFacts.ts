// What the video models that no typed catalog covers can take (tracker APP-899). The typed catalogs (fal, MachGen, BytePlus) cover
// their own models; the Replicate, Google and xAI routes in replicateService.ts / xaiService.ts did not, so the plain-words note about
// a changed shot length (APP-877) never showed for them while the app rounded the length. Pure data, no imports, nothing is sent anywhere.
//
// Rules for this table:
// - Keys are the ids the Make Video page and the Project hub use (VideoGenerationWorkspace.tsx, modelCatalogs.ts).
// - Every value was read from the provider's own public docs on 2026-12-15; the source URL is in `sources` and in a comment by the value.
//   Replicate: the model's page https://replicate.com/<owner>/<model>/api/schema (the input schema, enums and bounds).
// - `durations` is what the app really asks the model for. Where the app asks for less than the docs allow (it sends a fixed value or
//   clamps), the table follows the app and the comment says what the docs allow. Where the docs give a stricter limit than the
//   app's own page table, the docs win and the disagreement is listed in the tracker row.
// - A fact that is not known is left out. Left out means "say nothing about it", never "no".
// - `endFrame` is only set when the docs say yes AND the app sends the picture, or when the docs say no. A model whose docs allow an
//   end picture that the app route never sends keeps it out (so a shot with an end picture is not called impossible for the model).

export type VideoModelFact = {
  label: string;
  /** Public pages the values below were read from. */
  sources: readonly string[];
  /** Clip lengths in seconds the app can get from the model. An empty list means the endpoint takes no length. Left out = unknown. */
  durations?: readonly number[];
  aspectRatios?: readonly string[];
  resolutions?: readonly string[];
  textToVideo?: boolean;
  imageToVideo?: boolean;
  endFrame?: boolean;
  /** The model makes its own sound. */
  audio?: boolean;
};

const REPLICATE = 'https://replicate.com';

export const VIDEO_MODEL_FACTS: Readonly<Record<string, VideoModelFact>> = {
  // Veo 3.1 on Replicate: duration integer enum 4, 6, 8 (default 8); aspect 16:9 and 9:16; resolution 720p and 1080p; image, last_frame, reference_images,
  // generate_audio (default true). generateVideoWithVeoReplicate sends the chosen length (nearest of 4, 6, 8; read 2026-12-15).
  // The route never sends last_frame, so the end frame is left out.
  veo: {
    label: 'Veo 3.1 (Replicate)',
    sources: [`${REPLICATE}/google/veo-3.1/api/schema`, `${REPLICATE}/google/veo-3.1`],
    durations: [4, 6, 8], aspectRatios: ['16:9', '9:16'], resolutions: ['720p', '1080p'], textToVideo: true, imageToVideo: true, audio: true,
  },
  'veo-fast': {
    label: 'Veo 3.1 Fast (Replicate)',
    sources: [`${REPLICATE}/google/veo-3.1-fast/api/schema`],
    durations: [4, 6, 8], aspectRatios: ['16:9', '9:16'], resolutions: ['720p', '1080p'], textToVideo: true, imageToVideo: true, audio: true,
  },
  // Kling 2.6 on Replicate: duration enum 5 and 10 (default 5); aspect 16:9, 9:16, 1:1; start_image is optional (only `prompt` is required);
  // generate_audio (default true); no end image field.
  'kling-26': {
    label: 'Kling 2.6',
    sources: [`${REPLICATE}/kwaivgi/kling-v2.6/api/schema`],
    durations: [5, 10], aspectRatios: ['16:9', '9:16', '1:1'], textToVideo: true, imageToVideo: true, endFrame: false, audio: true,
  },
  // Kling 2.5 Turbo Pro on Replicate: duration integer enum 5 and 10 (default 5); generateVideoWithKling sends the chosen one
  // (read 2026-12-15 from https://replicate.com/kwaivgi/kling-v2.5-turbo-pro). The schema marks generate_audio and resolution "not used". `end_image` exists; the route never sends it (left out).
  'kling-25': {
    label: 'Kling 2.5 Turbo',
    sources: [`${REPLICATE}/kwaivgi/kling-v2.5-turbo-pro/api/schema`, `${REPLICATE}/kwaivgi/kling-v2.5-turbo-pro`],
    durations: [5, 10], textToVideo: true, imageToVideo: true, audio: false,
  },
  // Kling 2.6 Motion Control on Replicate: image and video are required; the schema has no duration, aspect or resolution field.
  'kling-motion': {
    label: 'Kling 2.6 Motion Control',
    sources: [`${REPLICATE}/kwaivgi/kling-v2.6-motion-control/api/schema`],
    durations: [], textToVideo: false, imageToVideo: true, endFrame: false,
  },
  // Wan 2.2 I2V Fast on Replicate: image and prompt required; num_frames 81 to 121; frames_per_second 5 to 30; resolution 480p and 720p;
  // last_image exists (the route never sends it). The route sends fps 16 and numFrames = seconds * 16 + 1, so the lengths that stay inside
  // 81..121 frames are 5 s (81), 6 s (97) and 7 s (113); the route clamps the frame count into 81..121 (clampWanI2VFrames) and the page offers 5, 6, 7 s.
  // Derived from the schema bounds, not run.
  'wan-i2v': {
    label: 'Wan 2.2 I2V Fast',
    sources: [`${REPLICATE}/wan-video/wan-2.2-i2v-fast/api/schema`],
    durations: [5, 6, 7], resolutions: ['480p', '720p'], textToVideo: false, imageToVideo: true,
  },
  // LTX 2 Fast on Replicate: duration enum 6, 8, 10, 12, 14, 16, 18, 20 (over 10 s only at 1080p); resolution 1080p, 2k, 4k; image optional;
  // generate_audio (default true); no aspect ratio and no end frame field.
  ltx: {
    label: 'LTX 2 Fast',
    sources: [`${REPLICATE}/lightricks/ltx-2-fast/api/schema`],
    durations: [6, 8, 10, 12, 14, 16, 18, 20], resolutions: ['1080p', '2k', '4k'], textToVideo: true, imageToVideo: true, endFrame: false, audio: true,
  },
  // LTX 2.3 Fast on Replicate: same duration enum (over 10 s only at 1080p and 24 or 25 fps); aspect 16:9 and 9:16; last_frame_image; generate_audio.
  'ltx-23-fast': {
    label: 'LTX 2.3 Fast',
    sources: [`${REPLICATE}/lightricks/ltx-2.3-fast/api/schema`],
    durations: [6, 8, 10, 12, 14, 16, 18, 20], aspectRatios: ['16:9', '9:16'], resolutions: ['1080p', '2k', '4k'],
    textToVideo: true, imageToVideo: true, endFrame: true, audio: true,
  },
  // LTX 2.3 Pro on Replicate: duration enum 6, 8, 10; aspect 16:9 and 9:16; last_frame_image; generate_audio.
  'ltx-23-pro': {
    label: 'LTX 2.3 Pro',
    sources: [`${REPLICATE}/lightricks/ltx-2.3-pro/api/schema`],
    durations: [6, 8, 10], aspectRatios: ['16:9', '9:16'], resolutions: ['1080p', '2k', '4k'],
    textToVideo: true, imageToVideo: true, endFrame: true, audio: true,
  },
  // Lightricks Audio-to-Video on Replicate: audio is required; the schema has audio, image, prompt and guidance_scale only, so no duration
  // (the length follows the audio) and no resolution. The route sends only those fields (buildLtxAudioInput) and the page hides the length and size.
  'ltx-audio': {
    label: 'LTX Audio-to-Video',
    sources: [`${REPLICATE}/lightricks/audio-to-video/api/schema`],
    durations: [], textToVideo: false, imageToVideo: true,
  },
  // P-Video on Replicate: duration 1 to 20 (ignored when audio is given); aspect 16:9, 9:16, 4:3, 3:4, 3:2, 2:3, 1:1; resolution 720p and 1080p;
  // last_frame_image exists (the route never sends it). generateVideoWithPVideo clamps the length to 1..20 (the docs: integer 1 to 20,
  // default 5, ignored when audio is given; read 2026-12-15 from https://replicate.com/prunaai/p-video) and the page offers 1 to 20.
  'p-video': {
    label: 'P-Video',
    sources: [`${REPLICATE}/prunaai/p-video/api/schema`, `${REPLICATE}/prunaai/p-video`],
    durations: Array.from({ length: 20 }, (_, index) => index + 1), aspectRatios: ['16:9', '9:16', '4:3', '3:4', '3:2', '2:3', '1:1'], resolutions: ['720p', '1080p'],
    textToVideo: true, imageToVideo: true,
  },
  // Grok Imagine Video (xAI): the docs list "text, image -> video" for grok-imagine-video-1.5 and "up to 15s". They give no minimum, no
  // allowed lengths, aspect ratios or resolutions, so those stay unknown and the note stays silent about them.
  'grok-video': {
    label: 'Grok Imagine Video',
    sources: ['https://docs.grok.com/docs/guides/video-generations', 'https://docs.grok.com/docs/models/grok-imagine-video-1.5'],
    textToVideo: true, imageToVideo: true,
  },
};

export const getVideoModelFact = (id: string): VideoModelFact | null => VIDEO_MODEL_FACTS[id] ?? null;
