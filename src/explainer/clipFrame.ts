// Explainer videos, the stickman path: the last picture of a made clip, to start the next clip from so the figure and the ground carry on.
// It needs a browser (a video element and a canvas), so the page gives it to makeClips as frameOf; the tests give makeClips a stand-in.
import type { StartImage } from './stickman.ts';

/** The last frame of a clip as a PNG, or null when the clip cannot be read in this browser. */
export const lastFrameOf = (bytes: Uint8Array, mime = 'video/mp4'): Promise<StartImage | null> =>
  new Promise((resolve) => {
    const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: mime }));
    const video = document.createElement('video');
    let settled = false;
    const finish = (value: StartImage | null) => {
      if (settled) return;
      settled = true;
      URL.revokeObjectURL(url);
      video.removeAttribute('src');
      resolve(value);
    };
    const timer = setTimeout(() => finish(null), 20_000);
    video.muted = true;
    video.preload = 'auto';
    video.onerror = () => { clearTimeout(timer); finish(null); };
    video.onloadedmetadata = () => {
      const end = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 0;
      video.currentTime = Math.max(0, end - 0.1);
    };
    video.onseeked = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = video.videoWidth || 1280;
        canvas.height = video.videoHeight || 720;
        canvas.getContext('2d')?.drawImage(video, 0, 0, canvas.width, canvas.height);
        const data = canvas.toDataURL('image/png').split(',')[1] ?? '';
        clearTimeout(timer);
        finish(data ? { base64: data, mimeType: 'image/png' } : null);
      } catch { clearTimeout(timer); finish(null); }
    };
    video.src = url;
  });
