/**
 * Getting pictures and videos into the analysis tools from the page: files the user drops or picks (and folders), checking them,
 * and the small thumbnails the tables show. In the desktop app the check is electron/picture-check.js in the main process
 * (analysisTools.checkPictures); in a plain browser the page can only look at the first bytes and try to decode.
 */
import { LIMITS } from './guards';
import { IMAGE_EXTENSIONS, mimeFromName } from './imageToPrompt';

export type LoadedPicture = {
  id: string;
  name: string;
  size: number;
  ok: boolean;
  reason?: string;
  mimeType?: string;
  base64?: string;
};

const bridge = () => (typeof window === 'undefined' ? undefined : window.electron?.analysisTools);

export const hasDesktopTools = () => Boolean(bridge());

let counter = 0;
export const nextPictureId = (name: string) => `pic-${Date.now().toString(36)}-${(counter += 1)}-${name.length}`;

export const bytesToBase64 = (bytes: Uint8Array): string => {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  return btoa(binary);
};

const sniff = (bytes: Uint8Array): 'image/png' | 'image/jpeg' | 'image/webp' | null => {
  if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return 'image/png';
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8) return 'image/jpeg';
  if (bytes.length >= 12 && String.fromCharCode(...bytes.subarray(0, 4)) === 'RIFF' && String.fromCharCode(...bytes.subarray(8, 12)) === 'WEBP') return 'image/webp';
  return null;
};

/** The browser-only check: a type from the first bytes, then a real decode. */
const checkInBrowser = async (name: string, bytes: Uint8Array): Promise<{ ok: boolean; reason?: string; mimeType?: string }> => {
  const mimeType = sniff(bytes);
  if (!mimeType) return { ok: false, reason: 'it is not a PNG, JPEG or WebP picture' };
  try {
    const bitmap = await createImageBitmap(new Blob([bytes as BlobPart], { type: mimeType }));
    bitmap.close();
    return { ok: true, mimeType };
  } catch {
    return { ok: false, reason: 'it is damaged or cut short' };
  }
};

/** Reads dropped or picked files, checks each and returns them in order. Files that are clearly not pictures are not listed; the count is returned. */
export const loadPictureFiles = async (files: File[]): Promise<{ pictures: LoadedPicture[]; ignored: number }> => {
  const candidates = files.filter((file) => IMAGE_EXTENSIONS.test(file.name) || /^image\//.test(file.type));
  const ignored = files.length - candidates.length;
  const pictures: LoadedPicture[] = [];
  const tools = bridge();
  for (const file of candidates) {
    const id = nextPictureId(file.name);
    if (file.size > LIMITS.maxImageBytes) {
      pictures.push({ id, name: file.name, size: file.size, ok: false, reason: `larger than ${Math.round(LIMITS.maxImageBytes / 1048576)} MB` });
      continue;
    }
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const verdict = tools
        ? (await tools.checkPictures({ items: [{ name: file.name, bytes }] }))[0]
        : { ...(await checkInBrowser(file.name, bytes)), size: bytes.length, name: file.name };
      pictures.push(verdict.ok
        ? { id, name: file.name, size: bytes.length, ok: true, mimeType: verdict.mimeType || mimeFromName(file.name) || 'image/png', base64: bytesToBase64(bytes) }
        : { id, name: file.name, size: bytes.length, ok: false, reason: verdict.reason });
    } catch (error) {
      pictures.push({ id, name: file.name, size: file.size, ok: false, reason: error instanceof Error ? error.message : 'it could not be read' });
    }
  }
  return { pictures, ignored };
};

/** The files in a drop, including those inside a dropped folder (one level of folders is walked). */
export const filesFromDrop = async (transfer: DataTransfer): Promise<File[]> => {
  const out: File[] = [];
  const entries = Array.from(transfer.items || []).map((item) => (typeof item.webkitGetAsEntry === 'function' ? item.webkitGetAsEntry() : null));
  if (entries.some(Boolean)) {
    const readAll = (reader: FileSystemDirectoryReader) => new Promise<FileSystemEntry[]>((resolve) => {
      const all: FileSystemEntry[] = [];
      const next = () => reader.readEntries((batch) => { if (batch.length === 0) resolve(all); else { all.push(...batch); next(); } }, () => resolve(all));
      next();
    });
    const toFile = (entry: FileSystemFileEntry) => new Promise<File | null>((resolve) => entry.file((file) => resolve(file), () => resolve(null)));
    const walk = async (entry: FileSystemEntry, depth: number) => {
      if (entry.isFile) { const file = await toFile(entry as FileSystemFileEntry); if (file) out.push(file); return; }
      if (entry.isDirectory && depth < 2) for (const child of await readAll((entry as FileSystemDirectoryEntry).createReader())) await walk(child, depth + 1);
    };
    for (const entry of entries) if (entry) await walk(entry, 0);
    if (out.length > 0) return out;
  }
  return Array.from(transfer.files || []);
};

/** What the desktop dialog returned, as the same shape. */
export const fromDialogFiles = (files: Array<{ name: string; size: number; ok: boolean; reason?: string; mimeType?: string; base64?: string }>): LoadedPicture[] =>
  files.map((file) => ({ id: nextPictureId(file.name), name: file.name, size: file.size, ok: file.ok, reason: file.reason, mimeType: file.mimeType, base64: file.base64 }));

/** A small JPEG data URL of a picture (for a table cell or a look thumbnail), or null when it cannot be made. */
export const makeThumbnail = async (base64: string, mimeType: string, maxSide = 96, quality = 0.7): Promise<string | null> => {
  try {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
    const full = await createImageBitmap(new Blob([bytes], { type: mimeType }));
    const scale = Math.min(1, maxSide / Math.max(full.width, full.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(full.width * scale));
    canvas.height = Math.max(1, Math.round(full.height * scale));
    canvas.getContext('2d')?.drawImage(full, 0, 0, canvas.width, canvas.height);
    full.close();
    return canvas.toDataURL('image/jpeg', quality);
  } catch {
    return null;
  }
};

export const copyToClipboard = async (text: string): Promise<boolean> => {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const area = document.createElement('textarea');
      area.value = text;
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(area);
      return ok;
    } catch {
      return false;
    }
  }
};
