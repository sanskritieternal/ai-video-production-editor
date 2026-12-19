import { shrunkSize } from './pictureSizing';

/**
 * Shrinks one picture (a data, blob or file address) to SD or HD in the browser. Returns the same address when the picture is
 * already small enough, so an unchanged picture is never re-saved.
 */
export const shrinkPicture = async (url: string, target: 'SD' | 'HD'): Promise<string> => {
  const image = new Image();
  image.crossOrigin = 'anonymous';
  await new Promise<void>((resolve, reject) => {
    image.onload = () => resolve();
    image.onerror = () => reject(new Error('The picture could not be read.'));
    image.src = url;
  });
  const source = { width: image.naturalWidth, height: image.naturalHeight };
  const size = shrunkSize(source, target);
  if (size.width >= source.width && size.height >= source.height) return url;
  const canvas = document.createElement('canvas');
  canvas.width = size.width;
  canvas.height = size.height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('No drawing surface.');
  context.imageSmoothingQuality = 'high';
  context.drawImage(image, 0, 0, size.width, size.height);
  return canvas.toDataURL('image/png');
};
