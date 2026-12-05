/**
 * Fits a picture to what a service accepts before it is sent (APP-417, APP-399): a
 * frame is cut to the clip's shape (the middle is kept), and a picture of another
 * type or over the size limit is redrawn as JPEG, smaller if it has to be.
 * A picture that already fits is sent as it is.
 */
import type { EndpointPicture } from './veoStudioOnline.ts';

export type CropRect = { x: number; y: number; width: number; height: number };

/** The centred part of a picture with the wanted shape, or null when it already has it (within one percent). */
export const cropToShape = (width: number, height: number, aspect: string): CropRect | null => {
  const [w, h] = aspect.split(':').map(Number);
  if (!w || !h || !width || !height) return null;
  const wanted = w / h;
  if (Math.abs(width / height / wanted - 1) < 0.01) return null;
  if (width / height > wanted) {
    const cut = Math.round(height * wanted);
    return { x: Math.round((width - cut) / 2), y: 0, width: cut, height };
  }
  const cut = Math.round(width / wanted);
  return { x: 0, y: Math.round((height - cut) / 2), width, height: cut };
};

const bytesOf = (base64: string) => Math.floor((base64.length * 3) / 4);

export const prepareEndpointPicture = async (picture: EndpointPicture, wanted: { fitAspect?: string; exactSize?: string; maxBytes: number; types: readonly string[] }): Promise<EndpointPicture> => {
  const data = picture.base64.replace(/^data:[^;,]+;base64,/i, '');
  const fits = wanted.types.includes(picture.mimeType) && bytesOf(data) <= wanted.maxBytes;
  const [exactWidth, exactHeight] = (wanted.exactSize || '').split('x').map(Number);
  const exact = exactWidth > 0 && exactHeight > 0 ? { width: exactWidth, height: exactHeight } : null;
  const shape = exact ? `${exact.width}:${exact.height}` : wanted.fitAspect;
  if (fits && !shape) return { ...picture, base64: data };
  const bitmap = await createImageBitmap(new Blob([Uint8Array.from(atob(data), (character) => character.charCodeAt(0))], { type: picture.mimeType }));
  try {
    const crop = shape ? cropToShape(bitmap.width, bitmap.height, shape) : null;
    if (fits && !crop && (!exact || (bitmap.width === exact.width && bitmap.height === exact.height))) return { ...picture, base64: data };
    const source = crop || { x: 0, y: 0, width: bitmap.width, height: bitmap.height };
    let scale = Math.min(1, 4096 / Math.max(source.width, source.height));
    for (let attempt = 0; attempt < 4; attempt += 1, scale *= 0.7) {
      const canvas = document.createElement('canvas');
      // A size the service insists on is kept; only the JPEG quality drops if the file is still too big.
      canvas.width = exact ? exact.width : Math.max(1, Math.round(source.width * scale));
      canvas.height = exact ? exact.height : Math.max(1, Math.round(source.height * scale));
      const context = canvas.getContext('2d');
      if (!context) break;
      // JPEG has no see-through parts: they are drawn on white rather than black.
      context.fillStyle = 'white';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(bitmap, source.x, source.y, source.width, source.height, 0, 0, canvas.width, canvas.height);
      const result = canvas.toDataURL('image/jpeg', 0.92 - (exact ? attempt * 0.15 : 0)).replace(/^data:image\/jpeg;base64,/, '');
      if (bytesOf(result) <= wanted.maxBytes) return { ...picture, base64: result, mimeType: 'image/jpeg' };
    }
    throw new Error('The picture could not be made small enough to upload.');
  } finally {
    bitmap.close();
  }
};
