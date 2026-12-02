import { blobToBase64, registeredBlob } from './blobRegistry.ts';

/** window.open(url, '_blank') just hands a download off to the system browser — the desktop
 * app's own window-open handler always denies in-app popups and routes external URLs there
 * instead (see electron/main.js), so a "Download" click done that way looks like it does
 * nothing: no progress, no file the app itself can see. A real anchor with `download` goes
 * through Electron's own download manager in place, with its usual visible progress. */
/** Blob URLs from URL.createObjectURL are never freed by the browser on their own — replacing a
 * project's media list (closing a project, loading a different one, starting fresh) drops every
 * JS reference to the old items' blobs, but their underlying memory stays pinned for the life of
 * the renderer process unless each URL is explicitly revoked first. */
export const revokeMediaItemObjectUrls = (items: Array<{ url?: string; sourceUrl?: string; videoVersions?: string[]; imageVersions?: string[] }>) => {
  const seen = new Set<string>();
  const tryRevoke = (url?: string) => {
    if (!url || !url.startsWith('blob:') || seen.has(url)) return;
    seen.add(url);
    try { URL.revokeObjectURL(url); } catch { /* already revoked or invalid */ }
  };
  for (const item of items) {
    tryRevoke(item.url);
    tryRevoke(item.sourceUrl);
    item.videoVersions?.forEach(tryRevoke);
    item.imageVersions?.forEach(tryRevoke);
  }
};

export const triggerDownload = (url: string, filename?: string) => {
  const link = document.createElement('a');
  link.href = url;
  link.download = filename || '';
  link.rel = 'noopener noreferrer';
  document.body.appendChild(link);
  link.click();
  link.remove();
};

/** window.open('', '_blank') followed by document.write()+print() is silently denied in this
 * Electron app: the window-open handler (electron/main.js) always returns {action: 'deny'} for
 * ANY window.open call, popup included, so `popup` is always null and the caller's print never
 * happens. A hidden iframe + its own print() avoids window.open entirely.
 *
 * `html` is usually built from user-entered text (invoice notes, custom labels) interpolated
 * into a template — if a caller ever forgets to escape one of those, an unsandboxed iframe
 * would run whatever script got injected with this (Electron, API-key-holding) window's full
 * privileges. `sandbox="allow-same-origin"` (no allow-scripts) keeps print() working from here
 * while making the iframe unable to run any script of its own, escaped or not. */
export const printHtml = (html: string): void => {
  const blob = new Blob([html], { type: 'text/html' });
  const iframeUrl = URL.createObjectURL(blob);
  const iframe = document.createElement('iframe');
  iframe.sandbox.add('allow-same-origin');
  iframe.style.position = 'fixed';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.opacity = '0';
  iframe.style.pointerEvents = 'none';
  iframe.style.border = '0';

  const cleanup = () => {
    window.setTimeout(() => {
      URL.revokeObjectURL(iframeUrl);
      iframe.remove();
    }, 1000);
  };

  iframe.onload = () => {
    const frameWindow = iframe.contentWindow;
    if (!frameWindow) {
      cleanup();
      return;
    }

    const handleAfterPrint = () => {
      frameWindow.removeEventListener('afterprint', handleAfterPrint);
      cleanup();
    };

    frameWindow.addEventListener('afterprint', handleAfterPrint);
    window.setTimeout(() => {
      try {
        frameWindow.focus();
        frameWindow.print();
      } catch {
        cleanup();
      }
    }, 300);
  };

  iframe.src = iframeUrl;
  document.body.appendChild(iframe);
};

export const fileToBase64 = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        const parts = reader.result.split(',');
        if (parts.length === 2) {
          resolve(parts[1]);
        } else {
          resolve(""); // Resolve empty if no comma found, let caller handle
        }
      } else {
        reject(new Error('Failed to read file as Base64 string.Result was not a string.'));
      }
    };
    reader.onerror = (error) => reject(error);
  });
};

export const getVideoDuration = (fileOrUrl: File | string): Promise<number> => {
  return new Promise((resolve, reject) => {
    const isFile = fileOrUrl instanceof File;
    const url = isFile ? URL.createObjectURL(fileOrUrl) : (fileOrUrl as string);

    const video = document.createElement('video');
    video.preload = 'metadata';

    video.onloadedmetadata = () => {
      if (isFile) {
        window.URL.revokeObjectURL(url);
      }
      resolve(video.duration);
    };

    video.onerror = () => {
      if (isFile) {
        window.URL.revokeObjectURL(url);
      }
      reject(new Error("Failed to load video metadata. The file may be invalid or unsupported."));
    };

    video.src = url;
  });
};

// Audio helpers for Live API
export const decode = (base64: string): Uint8Array => {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
};

export async function decodeAudioData(
  data: Uint8Array,
  ctx: AudioContext,
  sampleRate: number,
  numChannels: number,
): Promise<AudioBuffer> {
  const dataInt16 = new Int16Array(data.buffer);
  const frameCount = dataInt16.length / numChannels;
  const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);

  for (let channel = 0; channel < numChannels; channel++) {
    const channelData = buffer.getChannelData(channel);
    for (let i = 0; i < frameCount; i++) {
      channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
    }
  }
  return buffer;
}

export const encode = (bytes: Uint8Array): string => {
  let binary = '';
  const len = bytes.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

const EXTENSION_MIME: Record<string, string> = {
  png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif',
  mp4: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm',
  mp3: 'audio/mpeg', wav: 'audio/wav', ogg: 'audio/ogg',
};

const mimeFromFilePath = (filePath: string): string => {
  const ext = filePath.split('.').pop()?.toLowerCase() || '';
  return EXTENSION_MIME[ext] || 'application/octet-stream';
};

const fileUrlToFilePath = (url: string): string => {
  const parsed = new URL(url);
  let filePath = decodeURIComponent(parsed.pathname);
  if (/^\/[A-Za-z]:/.test(filePath)) filePath = filePath.slice(1);
  return filePath;
};

export const getBase64FromUrl = async (url: string): Promise<{ base64: string; mimeType: string; }> => {
  // A data: URL already carries its payload inline - fetching it goes through the same
  // CSP connect-src check as a real network request, and this app's CSP only allows
  // self/localhost, so every call here on a still-inline (not yet persisted to disk)
  // generated image was silently failing with "Refused to connect" instead of just
  // reading the base64 that's already sitting in the URL.
  const dataUrlMatch = /^data:([^;,]+)(?:;charset=[^;,]+)?;base64,([\s\S]*)$/.exec(url);
  if (dataUrlMatch) return { mimeType: dataUrlMatch[1], base64: dataUrlMatch[2] };
  // A blob: URL cannot be fetched either (same policy); a Blob the app made and registered is read straight from memory.
  const known = registeredBlob(url);
  if (known) return { base64: await blobToBase64(known), mimeType: known.type };
  try {
    const response = await fetch(url);
    const blob = await response.blob();
    // Use the existing fileToBase64 helper
    const base64 = await fileToBase64(new File([blob], "reference", { type: blob.type }));
    return { base64, mimeType: blob.type };
  } catch (error) {
    // Electron's file:// fetch can fail (e.g. after a renderer/session recovery) even
    // though the file itself is fine; fall back to reading it through the main process
    // instead of surfacing a bare "Failed to fetch" for an asset that's actually present.
    const readFile = (typeof window !== 'undefined' ? (window as any).electron?.project?.readFile : undefined) as
      ((payload: { filePath: string }) => Promise<Uint8Array>) | undefined;
    if (!url.startsWith('file://') || !readFile) throw error;
    const data = await readFile({ filePath: fileUrlToFilePath(url) });
    let binary = '';
    for (let i = 0; i < data.length; i += 1) binary += String.fromCharCode(data[i]);
    return { base64: btoa(binary), mimeType: mimeFromFilePath(url) };
  }
};

export const generateWaveformData = async (audioUrl: string): Promise<number[]> => {
  try {
    const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
    const response = await fetch(audioUrl);
    const arrayBuffer = await response.arrayBuffer();
    const audioBuffer = await audioContext.decodeAudioData(arrayBuffer);

    const rawData = audioBuffer.getChannelData(0); // Get data from the first channel
    // ~10 points per second (200–6000) so long songs still show their structure.
    const samples = Math.max(200, Math.min(6000, Math.round(audioBuffer.duration * 10)));
    const blockSize = Math.floor(rawData.length / samples);
    const filteredData = [];
    for (let i = 0; i < samples; i++) {
      const blockStart = blockSize * i;
      let sum = 0;
      for (let j = 0; j < blockSize; j++) {
        sum += Math.abs(rawData[blockStart + j]);
      }
      filteredData.push(sum / blockSize);
    }

    // Normalize the data
    const multiplier = Math.pow(Math.max(...filteredData), -1);
    return filteredData.map(n => n * multiplier);
  } catch (e) {
    console.error("Error generating waveform data:", e);
    return []; // Return empty array on error
  }
};

export const extractFrameFromVideo = (
  videoUrl: string,
  time: number,
  options?: { maxWidth?: number; quality?: number }
): Promise<string> => {
  return new Promise((resolve, reject) => {
    const video = document.createElement('video');
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');

    if (!ctx) {
      return reject(new Error('Canvas 2D context is not available.'));
    }

    // Configure video element for frame extraction
    video.crossOrigin = 'anonymous';
    video.muted = true;

    // Timeout to prevent hanging indefinetely
    const timeoutId = setTimeout(() => {
      reject(new Error('Frame extraction timed out'));
    }, 10000);

    const cleanup = () => {
      clearTimeout(timeoutId);
      video.removeEventListener('seeked', onSeeked);
      video.removeEventListener('loadedmetadata', onLoadedMetadata);
      video.removeEventListener('error', onError);
      if (video.src.startsWith('blob:') && video.src !== videoUrl) {
        URL.revokeObjectURL(video.src);
      }
      video.removeAttribute('src'); // Stop loading
      video.load();
    };

    const onSeeked = () => {
      try {
        const rawWidth = video.videoWidth;
        const rawHeight = video.videoHeight;
        let targetWidth = rawWidth;
        let targetHeight = rawHeight;
        if (options?.maxWidth && rawWidth > options.maxWidth) {
          const ratio = options.maxWidth / rawWidth;
          targetWidth = options.maxWidth;
          targetHeight = Math.max(1, Math.round(rawHeight * ratio));
        }
        canvas.width = targetWidth;
        canvas.height = targetHeight;
        ctx.drawImage(video, 0, 0, targetWidth, targetHeight);
        const quality = options?.quality ?? 0.85;
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        cleanup();
        resolve(dataUrl);
      } catch (e) {
        cleanup();
        reject(e);
      }
    };

    const onLoadedMetadata = () => {
      // Ensure seek time is within video duration
      let seekTime = time;
      if (Number.isFinite(video.duration)) {
        seekTime = Math.min(time, video.duration);
      }
      video.currentTime = seekTime;
    };

    const onError = (e: Event) => {
      cleanup();
      const err = (e.target as HTMLVideoElement).error;
      reject(new Error(`Failed to load video for frame extraction: ${err?.message || 'Unknown error'} (Code: ${err?.code})`));
    };

    video.addEventListener('seeked', onSeeked);
    video.addEventListener('loadedmetadata', onLoadedMetadata);
    video.addEventListener('error', onError);

    // Directly set src.
    // Previous version used fetch() which causes issues with blob URLs and unnecessary network requests.
    video.src = videoUrl;
  });
};
