// Browser side of the look drift hint (APP-150, part 4): loads a picture, draws it small on a canvas and measures it.
// The numbers and the comparison are in filmLookDrift.ts (pure, tested); this file only reads pixels, so it needs a browser.
import { frameStats, type FrameStats } from './filmLookDrift.ts';

const SAMPLE_WIDTH = 160;

/** Measures one picture (https, data or file URL). Rejects when the picture cannot be loaded or read. */
export const measureImageFrame = (url: string): Promise<FrameStats> => new Promise((resolve, reject) => {
  const image = new Image();
  image.crossOrigin = 'anonymous';
  image.onload = () => {
    try {
      const width = SAMPLE_WIDTH;
      const height = Math.max(1, Math.round(SAMPLE_WIDTH * image.naturalHeight / Math.max(1, image.naturalWidth)));
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext('2d', { willReadFrequently: true });
      if (!context) { reject(new Error('Canvas unavailable.')); return; }
      context.drawImage(image, 0, 0, width, height);
      resolve(frameStats(context.getImageData(0, 0, width, height).data, width, height));
    } catch (error) {
      reject(error instanceof Error ? error : new Error(String(error)));
    }
  };
  image.onerror = () => reject(new Error(`Could not load image: ${url.slice(0, 120)}`));
  image.src = url;
});
