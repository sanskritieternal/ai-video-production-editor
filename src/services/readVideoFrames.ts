// Reads grey frames of a video at given times, for the point tracker (audit L-17). Needs a browser: it plays the video in a hidden element
// and copies each frame to a small canvas.

import type { GrayFrame } from '../utils/pointTracker';

/** Grey values (0 to 255) from RGBA pixels, by the usual luma weights. Pure. */
export const grayFromRgba = (rgba: Uint8ClampedArray | Uint8Array, width: number, height: number): GrayFrame => {
  const data = new Uint8Array(width * height);
  for (let i = 0; i < data.length; i += 1) {
    const p = i * 4;
    data[i] = Math.round(rgba[p] * 0.299 + rgba[p + 1] * 0.587 + rgba[p + 2] * 0.114);
  }
  return { width, height, data };
};

export type ReadFramesOptions = {
  /** Frames are shrunk to at most this width (the tracker works on this size). */
  maxWidth?: number;
  onProgress?: (done: number, total: number) => void;
  shouldStop?: () => boolean;
};

const loadVideo = (source: string): Promise<HTMLVideoElement> => new Promise((resolve, reject) => {
  const video = document.createElement('video');
  video.crossOrigin = 'anonymous';
  video.muted = true;
  video.preload = 'auto';
  video.onloadedmetadata = () => resolve(video);
  video.onerror = () => reject(new Error('The video could not be opened for tracking.'));
  video.src = source;
});

const seek = (video: HTMLVideoElement, time: number): Promise<void> => new Promise((resolve) => {
  const done = () => { video.removeEventListener('seeked', done); resolve(); };
  video.addEventListener('seeked', done);
  video.currentTime = Math.max(0, Math.min(Math.max(0, (video.duration || time) - 0.01), time));
});

/** One grey frame per time (seconds of the video). Returns the frames and the size they were shrunk to. */
export const readGrayFrames = async (source: string, times: number[], options: ReadFramesOptions = {}): Promise<GrayFrame[]> => {
  const { maxWidth = 320, onProgress, shouldStop } = options;
  const video = await loadVideo(source);
  const scale = Math.min(1, maxWidth / Math.max(1, video.videoWidth));
  const width = Math.max(16, Math.round(video.videoWidth * scale));
  const height = Math.max(16, Math.round(video.videoHeight * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Canvas unavailable.');
  const frames: GrayFrame[] = [];
  for (let i = 0; i < times.length; i += 1) {
    if (shouldStop?.()) break;
    await seek(video, times[i]);
    ctx.drawImage(video, 0, 0, width, height);
    frames.push(grayFromRgba(ctx.getImageData(0, 0, width, height).data, width, height));
    onProgress?.(i + 1, times.length);
  }
  video.removeAttribute('src');
  video.load();
  return frames;
};

/** One colour picture of the video at a time, as a data address, for choosing the point to follow. */
export const readColorStill = async (source: string, time: number, maxWidth = 640): Promise<{ url: string; width: number; height: number }> => {
  const video = await loadVideo(source);
  const scale = Math.min(1, maxWidth / Math.max(1, video.videoWidth));
  const width = Math.max(16, Math.round(video.videoWidth * scale));
  const height = Math.max(16, Math.round(video.videoHeight * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable.');
  await seek(video, time);
  ctx.drawImage(video, 0, 0, width, height);
  video.removeAttribute('src');
  video.load();
  return { url: canvas.toDataURL('image/jpeg', 0.85), width, height };
};
