// In-page addresses (blob: and data:, and local file: ones) that the page's own Content Security Policy will not let it fetch().
//
// studio.html allows fetch() only to the page itself and to localhost (connect-src), so fetch(blobUrl) and fetch(dataUrl) are refused
// with "Failed to fetch" / "Refused to connect", although the bytes are already in the page. The desktop app's request bridge sends only
// https addresses through the main process and hands every other address to the browser, so nothing rescued them there either. The
// symptom was a clip or an image that an engine returned as a Blob that the app's own services could not read back (found by the voice
// self-test: Gemini speech). Many places do fetch(media.url).
//
// The fix is in one place: installInPageUrlFetch() remembers every Blob that URL.createObjectURL is given (forgetting it when the URL is
// revoked: the registry holds the very Blob the URL points at, so it keeps nothing the page was not keeping already), and answers
// fetch() of such an address, and of any data: address, itself. Every other request goes on to the real fetch unchanged, and the
// policy is not loosened. registerBlobUrl() does the same for one Blob without the patch (tests, and code that runs before it).

const blobs = new Map<string, Blob>();

/** Makes a blob: URL for the Blob and remembers the Blob, so the app can read it back later. */
export const registerBlobUrl = (blob: Blob): string => {
  const url = URL.createObjectURL(blob);
  blobs.set(url, blob);
  return url;
};

/** The Blob behind a blob: URL that was registered, or undefined. */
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

/** The answer to fetch() of a data: address, made from the address itself, or null when it is not a data address that can be read. */
export const dataUrlResponse = (url: string): Response | null => {
  const match = /^data:([^,]*?)(;base64)?,([\s\S]*)$/i.exec(url);
  if (!match) return null;
  const type = match[1].split(';')[0].trim() || 'text/plain';
  try {
    if (match[2]) {
      const binary = atob(decodeURIComponent(match[3]));
      return new Response(Uint8Array.from(binary, (char) => char.charCodeAt(0)), { status: 200, headers: { 'content-type': type } });
    }
    return new Response(new TextEncoder().encode(decodeURIComponent(match[3])), { status: 200, headers: { 'content-type': type } });
  } catch {
    return null;
  }
};

const FILE_TYPES: Record<string, string> = {
  png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif', bmp: 'image/bmp', svg: 'image/svg+xml',
  mp4: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm',
  mp3: 'audio/mpeg', wav: 'audio/wav', m4a: 'audio/mp4', aac: 'audio/aac', ogg: 'audio/ogg', flac: 'audio/flac',
};

type ReadFile = (payload: { filePath: string }) => Promise<Uint8Array>;

/** The answer to fetch() of a file: address, read through the desktop app's file bridge (which refuses sensitive paths). */
const fileUrlResponse = async (url: string, readFile: ReadFile): Promise<Response> => {
  const parsed = new URL(url);
  let filePath = decodeURIComponent(parsed.pathname);
  if (/^\/[A-Za-z]:/.test(filePath)) filePath = filePath.slice(1);
  if (parsed.host) filePath = `//${parsed.host}${filePath}`;
  const data = await readFile({ filePath });
  const type = FILE_TYPES[filePath.split('.').pop()?.toLowerCase() || ''] || 'application/octet-stream';
  return new Response(new Uint8Array(data), { status: 200, headers: { 'content-type': type } });
};

type Target = {
  electron?: { project?: { readFile?: ReadFile } };
  URL: Pick<typeof URL, 'createObjectURL' | 'revokeObjectURL'>;
  fetch: typeof fetch;
};

const INSTALLED = Symbol.for('studio.inPageUrlFetch');

const addressOf = (input: RequestInfo | URL): string => (typeof input === 'string' ? input : input instanceof URL ? input.href : input.url);
const isRead = (input: RequestInfo | URL, init?: RequestInit): boolean => {
  const method = String(init?.method || (typeof input === 'object' && 'method' in input ? input.method : '') || 'GET').toUpperCase();
  return method === 'GET' || method === 'HEAD';
};

/**
 * Makes fetch() work for blob: addresses the page made and for data: addresses, on the given window (once). A file: address that the
 * page's own fetch refuses (always so in a development build, whose page comes from the dev server) is read through the desktop app's
 * file bridge. Everything else goes to the fetch that was there before, with the same arguments.
 */
export const installInPageUrlFetch = (target: Target): void => {
  const marked = target as Target & { [INSTALLED]?: boolean };
  if (marked[INSTALLED]) return;
  marked[INSTALLED] = true;
  const create = target.URL.createObjectURL.bind(target.URL);
  const revoke = target.URL.revokeObjectURL.bind(target.URL);
  target.URL.createObjectURL = (object: Blob | MediaSource): string => {
    const url = create(object);
    if (typeof Blob !== 'undefined' && object instanceof Blob) blobs.set(url, object);
    return url;
  };
  target.URL.revokeObjectURL = (url: string): void => {
    blobs.delete(url);
    revoke(url);
  };
  const nativeFetch = target.fetch.bind(target);
  target.fetch = ((input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    if (isRead(input, init)) {
      const address = addressOf(input);
      if (address.startsWith('blob:')) {
        const blob = blobs.get(address);
        if (blob) return Promise.resolve(new Response(blob, { status: 200, headers: { 'content-type': blob.type || 'application/octet-stream' } }));
      } else if (address.slice(0, 5).toLowerCase() === 'data:') {
        const response = dataUrlResponse(address);
        if (response) return Promise.resolve(response);
      } else if (address.slice(0, 5).toLowerCase() === 'file:') {
        return nativeFetch(input, init).catch((error) => {
          const readFile = target.electron?.project?.readFile;
          if (!readFile) throw error;
          return fileUrlResponse(address, readFile);
        });
      }
    }
    return nativeFetch(input, init);
  }) as typeof fetch;
};
