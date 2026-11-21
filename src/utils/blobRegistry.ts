// Blob URLs the page made, and the Blobs behind them. The page's Content Security Policy (connect-src in studio.html) does not let it
// fetch() a blob: URL, so a clip that an engine returns as a Blob (Gemini and ElevenLabs speech) could not be read back by the app's own
// services (word times, speech check, voice changer, the sound analysis): "Failed to fetch". Whoever makes such a Blob URL registers
// the Blob here, and getBase64FromUrl reads it from here instead of fetching. Nothing is loosened in the policy and nothing is copied:
// the registry holds the same Blob the URL points at, and only the latest ones.

const MAX_BLOBS = 48;
const blobs = new Map<string, Blob>();

/** Makes a blob: URL for the Blob and remembers the Blob, so the app can read it back later. */
export const registerBlobUrl = (blob: Blob): string => {
  const url = URL.createObjectURL(blob);
  blobs.set(url, blob);
  while (blobs.size > MAX_BLOBS) {
    const oldest = blobs.keys().next().value;
    if (oldest === undefined) break;
    blobs.delete(oldest);
  }
  return url;
};

/** The Blob behind a blob: URL made with registerBlobUrl, or undefined. */
export const registeredBlob = (url: string): Blob | undefined => blobs.get(url);

/** Forgets a Blob (when its URL is revoked). */
export const forgetBlobUrl = (url: string): void => { blobs.delete(url); };

/** The base64 of a Blob, read without FileReader or a network request. */
export const blobToBase64 = async (blob: Blob): Promise<string> => {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
};
