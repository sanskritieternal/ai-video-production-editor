// Bulk queue: many prompts in a table, each row filmed or drawn through one of the app's routes.
// Pure logic and the shared store only. The routes (bulkQueueRoutes.ts) and the runner
// (bulkQueueRunner.ts) call providers; the page and the agent tools both read this store.

import { BULK_QUEUE_FILE, type ProjectFileIo } from './projectQueueFiles.ts';

export type BulkKind = 'video' | 'image';
export type BulkRowStatus = 'queued' | 'running' | 'done' | 'error';

export type BulkRow = {
  id: string;
  /** Stable row number, used in the file name (001_…). */
  number: number;
  prompt: string;
  kind: BulkKind;
  /** Route id from bulkQueueRoutes (for example "custom-video", "fal:wan-3.0-fal", "nano-banana-2"). */
  route: string;
  aspectRatio: string;
  /** Clip length in seconds (video only). */
  seconds: number;
  status: BulkRowStatus;
  error?: string;
  attempts: number;
  /** The scene and shot the row is for, when the imported file said so (columns "scene" and "shot"). They go on the row's cost entries. */
  sceneNumber?: number;
  shot?: number;
  resultUrl?: string;
  mediaId?: string;
  mediaType?: 'video' | 'image';
  fileName?: string;
  finishedAt?: number;
};

export type BulkSettings = {
  concurrency: number;
  kind: BulkKind;
  videoRoute: string;
  imageRoute: string;
  aspectRatio: string;
  seconds: number;
  placeOnTimeline: boolean;
  /** Extra tries for a row that failed in a way that may pass by itself (busy server, rate limit). 0 = none; each try can be billed again. */
  retries: number;
};

export type BulkQueueState = { rows: BulkRow[]; settings: BulkSettings };

export const DEFAULT_BULK_SETTINGS: BulkSettings = {
  concurrency: 2, kind: 'video', videoRoute: 'custom-video', imageRoute: 'veo-studio-image', aspectRatio: '16:9', seconds: 8, placeOnTimeline: false, retries: 0,
};
export const MAX_CONCURRENCY = 6;
export const MAX_RETRIES = 3;
/** With no project open the queue lives in localStorage and is kept small; inside a project folder it can be much larger. */
export const MAX_ROWS_UNBOUND = 1000;
export const MAX_ROWS = 5000;
const maxRows = () => (binding ? MAX_ROWS : MAX_ROWS_UNBOUND);
export const BULK_QUEUE_STORAGE_KEY = 'bulk_queue_v1';

/** One prompt read from a file or a paste, with optional per-row overrides. */
export type ImportedPrompt = { prompt: string; aspectRatio?: string; seconds?: number; kind?: BulkKind; route?: string; sceneNumber?: number; shot?: number };
export type ImportFormat = 'auto' | 'lines' | 'csv' | 'json';

const ASPECTS = ['16:9', '9:16', '1:1', '4:3', '3:4', '21:9'];
const normalizeAspect = (value: unknown): string | undefined => {
  const text = String(value ?? '').trim().replace(/\s+/g, '').replace(/x/i, ':');
  if (ASPECTS.includes(text)) return text;
  const lower = text.toLowerCase();
  if (lower === 'landscape' || lower === 'horizontal') return '16:9';
  if (lower === 'portrait' || lower === 'vertical') return '9:16';
  if (lower === 'square') return '1:1';
  return undefined;
};
const normalizeSeconds = (value: unknown): number | undefined => {
  const n = typeof value === 'number' ? value : parseFloat(String(value ?? '').replace(/s(ec(onds?)?)?$/i, ''));
  return Number.isFinite(n) && n > 0 && n <= 60 ? Math.round(n) : undefined;
};
/** A scene or shot number written in a file: a whole number from 1 up. Anything else (empty, text, 0, 2.5) is not a number to trust. */
const normalizeSceneOrShot = (value: unknown): number | undefined => {
  const text = String(value ?? '').trim();
  if (!/^\d{1,5}$/.test(text)) return undefined;
  const n = Number(text);
  return n >= 1 ? n : undefined;
};
const normalizeKind = (value: unknown): BulkKind | undefined => {
  const text = String(value ?? '').trim().toLowerCase();
  if (['video', 'clip', 't2v', 'text-to-video'].includes(text)) return 'video';
  if (['image', 'picture', 'still', 't2i', 'text-to-image'].includes(text)) return 'image';
  return undefined;
};

/** One line of a text paste: drops "Scene 3:" / "1." numbering and ScriptFlow's "(no prompt yet)". */
const cleanLine = (line: string) => {
  const text = line.trim()
    .replace(/^scene\s+\d+\s*[:：.-]\s*/i, '')
    .replace(/^\d{1,4}\s*[.)]\s+/, '')
    .trim();
  return text === '(no prompt yet)' ? '' : text;
};

/** RFC 4180 CSV: quoted cells may hold commas, quotes ("") and new lines. */
export const parseCsv = (text: string): string[][] => {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  const src = text.replace(/^﻿/, '');
  for (let i = 0; i < src.length; i += 1) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') { cell += '"'; i += 1; }
      else if (ch === '"') quoted = false;
      else cell += ch;
      continue;
    }
    if (ch === '"' && cell === '') quoted = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i += 1;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += ch;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((entry) => entry.some((value) => value.trim()));
};

const fromRecord = (entry: Record<string, unknown>): ImportedPrompt | null => {
  const lower: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(entry)) lower[key.toLowerCase().replace(/[\s_-]/g, '')] = value;
  const prompt = String(lower.prompt ?? lower.videoprompt ?? lower.imageprompt ?? lower.text ?? '').replace(/\s*\n\s*/g, ' ').trim();
  if (!prompt) return null;
  const route = typeof lower.route === 'string' && lower.route.trim() ? lower.route.trim() : (typeof lower.model === 'string' && lower.model.trim() ? lower.model.trim() : undefined);
  const result: ImportedPrompt = { prompt };
  const aspect = normalizeAspect(lower.aspectratio ?? lower.aspect ?? lower.ratio);
  const seconds = normalizeSeconds(lower.seconds ?? lower.duration ?? lower.length);
  const kind = normalizeKind(lower.kind ?? lower.type);
  if (aspect) result.aspectRatio = aspect;
  if (seconds) result.seconds = seconds;
  if (kind) result.kind = kind;
  if (route) result.route = route;
  const sceneNumber = normalizeSceneOrShot(lower.scene ?? lower.scenenumber);
  const shot = normalizeSceneOrShot(lower.shot ?? lower.shotnumber);
  if (sceneNumber !== undefined) result.sceneNumber = sceneNumber;
  if (shot !== undefined) result.shot = shot;
  return result;
};

const parseJsonPrompts = (text: string): ImportedPrompt[] => {
  let data: unknown;
  try { data = JSON.parse(text); } catch { throw new Error('The file is not valid JSON.'); }
  const list = Array.isArray(data) ? data
    : data && typeof data === 'object' ? ((data as Record<string, unknown>).prompts ?? (data as Record<string, unknown>).scenes ?? (data as Record<string, unknown>).rows) : null;
  if (!Array.isArray(list)) throw new Error('The JSON has no list of prompts (expected an array, or { "prompts": [...] }).');
  return list.map((entry) => {
    if (typeof entry === 'string') return entry.trim() ? { prompt: entry.replace(/\s*\n\s*/g, ' ').trim() } : null;
    return entry && typeof entry === 'object' ? fromRecord(entry as Record<string, unknown>) : null;
  }).filter((entry): entry is ImportedPrompt => Boolean(entry));
};

const parseCsvPrompts = (text: string): ImportedPrompt[] => {
  const rows = parseCsv(text);
  if (!rows.length) return [];
  const header = rows[0].map((cell) => cell.trim().toLowerCase());
  const hasHeader = header.some((cell) => ['prompt', 'video prompt', 'image prompt', 'video_prompt', 'image_prompt', 'text'].includes(cell));
  if (!hasHeader) return rows.map((row) => cleanLine(row[0] || '')).filter(Boolean).map((prompt) => ({ prompt }));
  return rows.slice(1).map((row) => {
    const record: Record<string, unknown> = {};
    rows[0].forEach((key, index) => { record[key.trim()] = row[index] ?? ''; });
    return fromRecord(record);
  }).filter((entry): entry is ImportedPrompt => Boolean(entry));
};

const looksLikeCsv = (text: string) => {
  const first = text.split(/\r?\n/, 1)[0].toLowerCase();
  return first.includes(',') && /(^|,)\s*"?(video[ _])?prompt"?\s*(,|$)/.test(first);
};

/**
 * Reads prompts from a paste or a file: one per line, CSV with a "prompt" column (ScriptFlow's
 * scene,slugline,narration,prompt export included), or JSON (ScriptFlow's export, a list of
 * strings, or { prompts: [...] }). Optional columns: aspect_ratio, duration/seconds, kind, model/route.
 */
export const parsePromptImport = (text: string, format: ImportFormat = 'auto', fileName = ''): ImportedPrompt[] => {
  const source = String(text || '').replace(/^﻿/, '');
  if (!source.trim()) return [];
  const ext = fileName.toLowerCase().split('.').pop() || '';
  const resolved: ImportFormat = format !== 'auto' ? format
    : ext === 'json' ? 'json'
      : ext === 'csv' ? 'csv'
        : /^\s*[[{]/.test(source) ? 'json'
          : looksLikeCsv(source) ? 'csv' : 'lines';
  if (resolved === 'json') return parseJsonPrompts(source);
  if (resolved === 'csv') return parseCsvPrompts(source);
  return source.split(/\r?\n/).map(cleanLine).filter(Boolean).map((prompt) => ({ prompt }));
};

/** First words of a prompt for a file name: letters and digits in any script, dashes between. */
export const promptSlug = (prompt: string, maxLength = 40): string => {
  const slug = String(prompt || '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\p{M}]+/gu, '-')
    .replace(/^-+|-+$/g, '');
  if (!slug) return 'prompt';
  if (slug.length <= maxLength) return slug;
  const cut = slug.slice(0, maxLength);
  const lastDash = cut.lastIndexOf('-');
  return (lastDash > maxLength / 2 ? cut.slice(0, lastDash) : cut).replace(/-+$/g, '');
};

/** "001_slow-aerial-push-in-over-a-misty.mp4" — numbers pad to three digits (or more past 999). */
export const bulkFileName = (number: number, prompt: string, extension: string) => {
  const ext = String(extension || '').replace(/^\./, '').toLowerCase() || 'mp4';
  return `${String(Math.max(1, Math.round(number))).padStart(3, '0')}_${promptSlug(prompt)}.${ext}`;
};

/** The extension a result should get from its name, its data URL or its type. */
export const resultExtension = (item: { name?: string; url?: string; type?: string }) => {
  const fromName = /\.([a-z0-9]{2,5})$/i.exec(item.name || '')?.[1];
  if (fromName) return fromName.toLowerCase();
  const mime = /^data:([a-z]+)\/([a-z0-9.+-]+)[;,]/i.exec(item.url || '');
  if (mime) return mime[2] === 'jpeg' ? 'jpg' : mime[2] === 'quicktime' ? 'mov' : mime[2].replace(/\+.*/, '');
  const fromUrl = /\.([a-z0-9]{2,5})(?:[?#]|$)/i.exec(item.url || '')?.[1];
  if (fromUrl && !/^(com|net|org|io|app|html?)$/i.test(fromUrl)) return fromUrl.toLowerCase();
  return item.type === 'image' ? 'png' : 'mp4';
};

const rowId = () => `bulk-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

/** Rows for new prompts: numbers continue after the highest one in the queue. */
export const makeRows = (prompts: ImportedPrompt[], settings: BulkSettings, existing: BulkRow[] = []): BulkRow[] => {
  let next = existing.reduce((max, row) => Math.max(max, row.number), 0) + 1;
  return prompts.filter((entry) => entry.prompt.trim()).map((entry) => {
    const kind = entry.kind ?? settings.kind;
    return {
      id: rowId(),
      number: next++,
      prompt: entry.prompt.trim(),
      kind,
      route: entry.route ?? (kind === 'video' ? settings.videoRoute : settings.imageRoute),
      aspectRatio: entry.aspectRatio ?? settings.aspectRatio,
      seconds: entry.seconds ?? settings.seconds,
      status: 'queued',
      attempts: 0,
      ...(entry.sceneNumber !== undefined ? { sceneNumber: entry.sceneNumber } : {}),
      ...(entry.shot !== undefined ? { shot: entry.shot } : {}),
    };
  });
};

/** Puts failed (or all unfinished) rows back in the queue. */
export const requeueRows = (rows: BulkRow[], ids?: string[]): BulkRow[] =>
  rows.map((row) => ((ids ? ids.includes(row.id) : row.status === 'error') && row.status !== 'running'
    ? { ...row, status: 'queued', error: undefined }
    : row));

/** Gives every row a fresh number 1…n in table order (after reordering or deleting). */
export const renumberRows = (rows: BulkRow[]): BulkRow[] => rows.map((row, index) => ({ ...row, number: index + 1 }));

export const summarizeRows = (rows: BulkRow[]) => ({
  total: rows.length,
  queued: rows.filter((row) => row.status === 'queued').length,
  running: rows.filter((row) => row.status === 'running').length,
  done: rows.filter((row) => row.status === 'done').length,
  error: rows.filter((row) => row.status === 'error').length,
});

const clamp = (value: unknown, min: number, max: number, fallback: number) => {
  const n = typeof value === 'number' && Number.isFinite(value) ? Math.round(value) : fallback;
  return Math.min(max, Math.max(min, n));
};

/** Serialized queue. Data URLs are not stored (they can be many MB); the Media item keeps the result. */
export const serializeQueue = (state: BulkQueueState): string => JSON.stringify({
  version: 1,
  settings: state.settings,
  rows: state.rows.map((row) => ({ ...row, resultUrl: row.resultUrl?.startsWith('data:') ? undefined : row.resultUrl })),
});

/**
 * Said on a row that was running when the app closed. The provider may already have charged for it, so it is NOT started
 * again by itself: the user decides with Retry.
 */
export const INTERRUPTED_MESSAGE = 'The editor closed while this row was running, so the provider may already have charged for it. Check your provider account, then use Retry to run it again.';

/** Reads a stored queue. A row that was running when the app closed becomes an error row (see INTERRUPTED_MESSAGE), not a queued one. */
export const deserializeQueue = (raw: string | null | undefined): BulkQueueState => {
  const empty: BulkQueueState = { rows: [], settings: { ...DEFAULT_BULK_SETTINGS } };
  if (!raw) return empty;
  let data: { settings?: Partial<BulkSettings>; rows?: unknown[] };
  try { data = JSON.parse(raw); } catch { return empty; }
  const settings: BulkSettings = { ...DEFAULT_BULK_SETTINGS, ...(data.settings && typeof data.settings === 'object' ? data.settings : {}) };
  settings.concurrency = clamp(settings.concurrency, 1, MAX_CONCURRENCY, DEFAULT_BULK_SETTINGS.concurrency);
  settings.retries = clamp(settings.retries, 0, MAX_RETRIES, 0);
  const rows = (Array.isArray(data.rows) ? data.rows : [])
    .filter((row): row is BulkRow => Boolean(row) && typeof row === 'object' && typeof (row as BulkRow).prompt === 'string' && typeof (row as BulkRow).id === 'string')
    .map((row, index) => ({
      ...row,
      number: typeof row.number === 'number' ? row.number : index + 1,
      kind: row.kind === 'image' ? 'image' as const : 'video' as const,
      attempts: typeof row.attempts === 'number' ? row.attempts : 0,
      status: row.status === 'running' ? 'error' as const : (['queued', 'done', 'error'].includes(row.status) ? row.status : 'queued' as const),
      error: row.status === 'running' ? INTERRUPTED_MESSAGE : row.error,
    }));
  return { rows, settings };
};

// ---------------------------------------------------------------------------
// Shared store (page + agent tools + runner). localStorage when there is one, memory otherwise.

type Storage = { getItem: (key: string) => string | null; setItem: (key: string, value: string) => void };
const memory = new Map<string, string>();
const memoryStorage: Storage = { getItem: (key) => memory.get(key) ?? null, setItem: (key, value) => { memory.set(key, value); } };
let storageOverride: Storage | null = null;
const storage = (): Storage => {
  if (storageOverride) return storageOverride;
  try {
    const ls = (globalThis as { localStorage?: Storage }).localStorage;
    if (ls && typeof ls.getItem === 'function') return ls;
  } catch { /* blocked */ }
  return memoryStorage;
};

let state: BulkQueueState | null = null;
const listeners = new Set<() => void>();
let saveTimer: ReturnType<typeof setTimeout> | null = null;

/** Where the queue is kept while a project is open: a file in the project folder. */
type Binding = { folder: string; io: ProjectFileIo };
let binding: Binding | null = null;
let writing: Promise<void> = Promise.resolve();

const writeToProject = (target: Binding, text: string): Promise<void> => {
  // One write at a time per queue, in order, so an older write never lands after a newer one.
  writing = writing.then(() => target.io.write(BULK_QUEUE_FILE, text)).catch((error) => { console.warn('[bulk queue] could not write the project file:', error instanceof Error ? error.message : error); });
  return writing;
};

const persistNow = (): Promise<void> => {
  const text = serializeQueue(getBulkQueue());
  if (binding) return writeToProject(binding, text);
  try { storage().setItem(BULK_QUEUE_STORAGE_KEY, text); } catch { /* full */ }
  return Promise.resolve();
};

const persist = () => {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => { saveTimer = null; void persistNow(); }, 250);
};

export const flushBulkQueue = (): Promise<void> => {
  if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; }
  return persistNow();
};

/**
 * Makes the queue belong to the project in `folder` (or to nothing, with null). The queue that was in use is written first. The new
 * project's own file is read; when it has none, a queue left in the old global storage is moved in once (and removed from there).
 */
export const bindBulkQueueToProject = async (folder: string | null, io?: ProjectFileIo): Promise<void> => {
  if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; }
  if (state) await persistNow();
  const previous = binding;
  binding = folder && io ? { folder, io } : null;
  if (!binding) {
    state = null;
    if (previous) listeners.forEach((listener) => listener());
    return;
  }
  let text: string | null = null;
  try { text = await binding.io.read(BULK_QUEUE_FILE); } catch { text = null; }
  if (text === null) {
    let legacy: string | null = null;
    try { legacy = storage().getItem(BULK_QUEUE_STORAGE_KEY); } catch { legacy = null; }
    if (legacy && deserializeQueue(legacy).rows.length > 0) {
      text = legacy;
      await writeToProject(binding, legacy);
      try { (storage() as Storage & { removeItem?: (k: string) => void }).removeItem?.(BULK_QUEUE_STORAGE_KEY); } catch { /* ignore */ }
    }
  }
  state = deserializeQueue(text);
  listeners.forEach((listener) => listener());
};

export const getBoundBulkQueueFolder = (): string | null => (binding ? binding.folder : null);

export const getBulkQueue = (): BulkQueueState => {
  if (!state) state = deserializeQueue((() => { try { return storage().getItem(BULK_QUEUE_STORAGE_KEY); } catch { return null; } })());
  return state;
};

export const setBulkQueue = (update: (previous: BulkQueueState) => BulkQueueState) => {
  const next = update(getBulkQueue());
  if (next === state) return;
  state = { rows: next.rows.slice(0, maxRows()), settings: { ...next.settings, concurrency: clamp(next.settings.concurrency, 1, MAX_CONCURRENCY, 2), retries: clamp(next.settings.retries, 0, MAX_RETRIES, 0) } };
  persist();
  listeners.forEach((listener) => listener());
};

export const subscribeBulkQueue = (listener: () => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};

export const patchBulkRow = (id: string, patch: Partial<BulkRow>) =>
  setBulkQueue((previous) => ({ ...previous, rows: previous.rows.map((row) => (row.id === id ? { ...row, ...patch } : row)) }));

export const addBulkPrompts = (prompts: ImportedPrompt[], overrides: Partial<BulkSettings> = {}): BulkRow[] => {
  const current = getBulkQueue();
  const room = maxRows() - current.rows.length;
  const rows = makeRows(prompts.slice(0, Math.max(0, room)), { ...current.settings, ...overrides }, current.rows);
  setBulkQueue((previous) => ({ ...previous, rows: [...previous.rows, ...rows] }));
  return rows;
};

/** Tests only: use this storage and forget the loaded queue. */
export const resetBulkQueueForTests = (custom: Storage | null = null) => {
  binding = null;
  writing = Promise.resolve();
  storageOverride = custom;
  state = null;
  memory.clear();
  if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; }
};
