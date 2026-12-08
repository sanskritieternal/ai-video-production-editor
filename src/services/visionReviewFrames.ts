/**
 * Frame sampling for the vision review (APP-502 stage 1b). Uses the frame extractor the app already has in the
 * desktop shell (window.electron.extractFrames, ffmpeg in the main process). The extractor is passed in, so the
 * sampling and the failure handling can be tested without ffmpeg.
 */
import { sampleFrameTimes, type VisionFrame, type VisionImage } from './visionReview.ts';

export type ExtractedFrame = { time: number; mimeType: string; base64: string };

export type ExtractFramesFn = (payload: { filePath: string; times: number[]; maxWidth?: number }) => Promise<{
  ok: boolean;
  frames: ExtractedFrame[];
  failed: Array<{ time: number; error: string }>;
  error?: string;
}>;

export type ClipFrameResult = {
  frames: VisionFrame[];
  /** Times that could not be read. Shown to the person; the review still runs on the frames that worked. */
  failed: Array<{ time: number; error: string }>;
};

const SUPPORTED: VisionImage['mimeType'][] = ['image/jpeg', 'image/png', 'image/webp'];

/** Sample frames across a clip and return only usable images. Throws when no frame could be read at all. */
export const extractClipFrames = async (
  options: { filePath: string; durationSec: number; maxFrames?: number; maxWidth?: number },
  extract: ExtractFramesFn,
): Promise<ClipFrameResult> => {
  const times = sampleFrameTimes(options.durationSec, options.maxFrames ?? 4);
  if (times.length === 0) throw new Error('The clip has no usable length, so no frames can be sampled.');
  const answer = await extract({ filePath: options.filePath, times, maxWidth: options.maxWidth ?? 768 });
  if (!answer.ok) throw new Error(answer.error || 'Frame extraction failed.');
  const frames: VisionFrame[] = [];
  const failed = [...answer.failed];
  for (const frame of answer.frames) {
    if (!SUPPORTED.includes(frame.mimeType as VisionImage['mimeType']) || !frame.base64) {
      failed.push({ time: frame.time, error: `Unsupported frame type ${frame.mimeType || 'unknown'}.` });
      continue;
    }
    frames.push({ timestampSec: frame.time, mimeType: frame.mimeType as VisionImage['mimeType'], base64: frame.base64 });
  }
  if (frames.length === 0) throw new Error(`No frame could be read from the clip${failed[0] ? `: ${failed[0].error}` : '.'}`);
  return { frames: frames.sort((a, b) => a.timestampSec - b.timestampSec), failed };
};
