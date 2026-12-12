// Explainer videos, the stickman path: the last picture of a made clip, to start the next clip from so the figure and the ground carry on.
// It needs a browser (a video element and a canvas), so the page gives it to makeClips as frameOf; the tests give makeClips a stand-in.
import type { StartImage } from './stickman.ts';

/**
 * Levels a picture whose plain ground has drifted off the style's white (APP-761): the video model paints the ground a little grey, the next clip starts from that
 * grey and drifts on. The ground is taken to be the commonest bright shade (the mode of the lowest channel among pixels above 200); when it is between 200 and 253
 * every channel is scaled so that shade becomes pure white. Black lines stay black. Returns how much it scaled by (1 when it left the picture alone). RGBA, in place.
 */
/** True when a style's background is pure white, so a chained clip's start frame can be levelled back to it (APP-761). */
export const isPureWhiteBackground = (color: string): boolean => color.trim().toUpperCase() === '#FFFFFF';

export const levelGroundToWhite = (rgba: Uint8ClampedArray | Uint8Array): number => {
  const histogram = new Array<number>(256).fill(0);
  let bright = 0;
  for (let i = 0; i + 3 < rgba.length; i += 4) {
    const low = Math.min(rgba[i], rgba[i + 1], rgba[i + 2]);
    if (low >= 200) { histogram[low] += 1; bright += 1; }
  }
  // Only a picture that is mostly plain ground is levelled (a picture with little bright area is left as the model drew it).
  if (bright < (rgba.length / 4) * 0.4) return 1;
  let ground = 255;
  let best = 0;
  for (let v = 200; v < 256; v++) if (histogram[v] > best) { best = histogram[v]; ground = v; }
  if (ground >= 254) return 1;
  const gain = 255 / ground;
  for (let i = 0; i + 3 < rgba.length; i += 4) {
    rgba[i] = Math.min(255, Math.round(rgba[i] * gain));
    rgba[i + 1] = Math.min(255, Math.round(rgba[i + 1] * gain));
    rgba[i + 2] = Math.min(255, Math.round(rgba[i + 2] * gain));
  }
  return gain;
};

/** The last frame of a clip as a PNG, or null when the clip cannot be read in this browser. With `levelWhite` a ground that drifted grey is levelled back to white first. */
export const lastFrameOf = (bytes: Uint8Array, mime = 'video/mp4', levelWhite = false): Promise<StartImage | null> =>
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
        const context = canvas.getContext('2d');
        context?.drawImage(video, 0, 0, canvas.width, canvas.height);
        if (levelWhite && context) {
          const picture = context.getImageData(0, 0, canvas.width, canvas.height);
          if (levelGroundToWhite(picture.data) !== 1) context.putImageData(picture, 0, 0);
        }
        const data = canvas.toDataURL('image/png').split(',')[1] ?? '';
        clearTimeout(timer);
        finish(data ? { base64: data, mimeType: 'image/png' } : null);
      } catch { clearTimeout(timer); finish(null); }
    };
    video.src = url;
  });
