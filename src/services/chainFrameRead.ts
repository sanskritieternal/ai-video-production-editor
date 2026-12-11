// Reads the frame that starts the next clip from a finished one (plan 58). Needs a browser (hidden video element and canvas).

import { grayFromRgba } from './readVideoFrames';
import { CHAIN_CHOICE_PROMPT, bestFrame, candidateTimes, parseFrameChoice, scoreFrame, usableFrames, type FrameScore } from './chainFramePick';

type Choose = (prompt: string, images: Array<{ base64: string; mimeType: string }>) => Promise<string>;

const STEP_TIMEOUT_MS = 20_000;

const once = (video: HTMLVideoElement, event: string, start: () => void): Promise<void> => new Promise((resolve, reject) => {
  const finish = (error?: Error) => {
    clearTimeout(timer);
    video.removeEventListener(event, ok);
    video.removeEventListener('error', failed);
    if (error) reject(error); else resolve();
  };
  const ok = () => finish();
  const failed = () => finish(new Error('The clip could not be opened.'));
  const timer = setTimeout(() => finish(new Error('Reading the clip took too long.')), STEP_TIMEOUT_MS);
  video.addEventListener(event, ok);
  video.addEventListener('error', failed);
  start();
});

const draw = (video: HTMLVideoElement, width: number, height: number): CanvasRenderingContext2D => {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Canvas unavailable.');
  ctx.drawImage(video, 0, 0, width, height);
  return ctx;
};

/**
 * The chosen frame as a picture at the clip's own size, or null when the end of the clip has no usable frame.
 * With `choose` (a vision model) the usable frames are shown to it; if it cannot answer, the local score decides.
 */
export const pickChainFrame = async (videoUrl: string, choose?: Choose): Promise<{ frame: string | null; chosenBy: 'model' | 'sharpness' }> => {
  const video = document.createElement('video');
  video.crossOrigin = 'anonymous';
  video.muted = true;
  video.preload = 'auto';
  try {
    await once(video, 'loadeddata', () => { video.src = videoUrl; });
    const times = candidateTimes(video.duration);
    const width = video.videoWidth;
    const height = video.videoHeight;
    if (!times.length || !width || !height) throw new Error('The clip has no readable picture.');
    const smallWidth = Math.min(320, width);
    const smallHeight = Math.max(8, Math.round((height * smallWidth) / width));
    const seek = (time: number) => once(video, 'seeked', () => { video.currentTime = time; });

    const scores: FrameScore[] = [];
    const previews: string[] = [];
    for (const time of times) {
      await seek(time);
      const ctx = draw(video, smallWidth, smallHeight);
      scores.push(scoreFrame(grayFromRgba(ctx.getImageData(0, 0, smallWidth, smallHeight).data, smallWidth, smallHeight)));
      previews.push(ctx.canvas.toDataURL('image/jpeg', 0.85));
    }

    let index = bestFrame(scores);
    let chosenBy: 'model' | 'sharpness' = 'sharpness';
    const usable = usableFrames(scores).slice(-5);
    if (choose && usable.length > 1) {
      try {
        const images = usable.map((i) => ({ base64: previews[i].split(',')[1], mimeType: 'image/jpeg' }));
        const answer = parseFrameChoice(await choose(CHAIN_CHOICE_PROMPT(images.length), images), images.length);
        if (answer !== null) {
          index = answer < 0 ? -1 : usable[answer];
          chosenBy = 'model';
        }
      } catch (error) {
        console.warn('The model could not choose a chain frame; the sharpest one is used.', error);
      }
    }
    if (index < 0) return { frame: null, chosenBy };
    await seek(times[index]);
    // PNG: a JPEG at every link would add its own loss on top of the model's drift.
    return { frame: draw(video, width, height).canvas.toDataURL('image/png'), chosenBy };
  } finally {
    video.removeAttribute('src');
    video.load();
  }
};
