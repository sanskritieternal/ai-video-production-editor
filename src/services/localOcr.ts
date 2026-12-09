// The offline OCR in the page (3.2.123): what the desktop app reports about its language files, and a page picture turned into lines of text. The page is read by
// Tesseract in a worker process of the desktop app (electron/local-ocr.js). Free, offline, no key.
import type { OcrLine } from './ocrText';

export type LocalOcrStatus = {
  ok: true;
  supported: boolean;
  modelsDir: string;
  folderChosen: boolean;
  installed: boolean;
  missing: string[];
  installing: boolean;
  workerRunning: boolean;
  freeBytes: number | null;
  languages: string;
  pack: { id: string; label: string; bytes: number; licence: string; needBytes: number; items: Array<{ name: string; bytes: number; url: string }> };
};

export const isLocalOcrBridgeAvailable = (): boolean => typeof window !== 'undefined' && Boolean(window.electron?.localOcr);

const bridgeOrThrow = () => {
  const bridge = typeof window !== 'undefined' ? window.electron?.localOcr : undefined;
  if (!bridge) throw new Error('The offline OCR runs in the desktop app.');
  return bridge;
};

/** What the desktop app says about the OCR languages, or null where there is no desktop app. */
export const fetchLocalOcrStatus = async (): Promise<LocalOcrStatus | null> => {
  const bridge = typeof window !== 'undefined' ? window.electron?.localOcr : undefined;
  return bridge ? bridge.status() : null;
};

/** Installs the three language files (checked against their pinned checksums); progress comes on the shared model channel. */
export const installLocalOcr = async (): Promise<{ ok: boolean; error?: string; canceled?: boolean; status?: LocalOcrStatus }> => bridgeOrThrow().install();

/** The lines of one page picture (a PNG), with where they sit in it. */
export const recognizeLocalOcrPage = async (png: Uint8Array, languages?: string): Promise<{ lines: OcrLine[]; confidence: number }> => {
  const result = await bridgeOrThrow().recognize({ png, ...(languages ? { languages } : {}) });
  if (!result.ok) throw new Error(result.error || 'The page could not be read.');
  return { lines: (result.lines || []) as OcrLine[], confidence: result.confidence || 0 };
};
