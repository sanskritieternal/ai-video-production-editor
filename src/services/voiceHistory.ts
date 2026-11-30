import type { SubtitleWordTiming } from '../types.ts';

/**
 * Voice history: every voice-over the Voice page makes is remembered with its text, voice and settings, and its audio file is kept in the
 * app's data folder (electron/voice-history.js), so it can be played again, added to Media or spoken again without paying a provider twice.
 * This file is the list itself: adding, keeping it inside its limits, searching, grouping by day, and reading a saved index back safely.
 * Pure code (no storage, no screen), so it runs under node's test runner.
 */

export type VoiceHistoryEntry = {
  /** The id of the clip's media item. One entry per id: saving it again replaces it. */
  id: string;
  /** Milliseconds since 1970. */
  createdAt: number;
  /** The line as captions show it, and as it was written (the one "speak again" says). */
  text: string;
  raw?: string;
  engine: string;
  voice: string;
  speaker?: string | null;
  /** The voice settings that matter for making it again (speed, pitch, volume, model). Never a key or a secret. */
  rate?: number;
  pitch?: number;
  volume?: number;
  model?: string;
  /** The media item's file name and its audio type. */
  name: string;
  mime: string;
  /** Size of the audio file in bytes. */
  size: number;
  duration?: number;
  wordTimings?: SubtitleWordTiming[];
  wordTimingSource?: 'edge' | 'transcript' | 'sound';
  generatedBy?: string;
};

export const HISTORY_LIMITS = { maxEntries: 300, maxBytes: 300 * 1024 * 1024 } as const;

export type HistoryLimits = { maxEntries: number; maxBytes: number };

const EXTENSIONS: Record<string, string> = { 'audio/mpeg': 'mp3', 'audio/mp3': 'mp3', 'audio/wav': 'wav', 'audio/x-wav': 'wav', 'audio/ogg': 'ogg', 'audio/mp4': 'm4a', 'audio/aac': 'aac', 'audio/flac': 'flac', 'audio/webm': 'webm' };

/** The extension a stored file gets; the same mapping the desktop store uses. Unknown types are mp3. */
export const historyExtension = (mime: string): string => EXTENSIONS[String(mime || '').toLowerCase()] ?? 'mp3';

/** An id is safe to use as a file name: letters, digits, dot, dash and underscore only. */
export const isSafeHistoryId = (id: unknown): id is string => typeof id === 'string' && /^[A-Za-z0-9._-]{1,120}$/.test(id) && !/^\.+$/.test(id);

export type ClipLike = {
  text: string; raw?: string; engine?: string; speaker?: string | null;
  voice?: { engine?: string; voice?: string; rate?: number; pitch?: number; volume?: number; model?: string };
};
export type ItemLike = { id: string; name: string; duration?: number; wordTimings?: SubtitleWordTiming[]; wordTimingSource?: 'edge' | 'transcript' | 'sound'; generatedBy?: string };

/** An entry for a finished clip. `bytes` is the audio as it was saved; `mime` its type. */
export const entryFromClip = (clip: ClipLike, item: ItemLike, audio: { size: number; mime: string }, now: number): VoiceHistoryEntry => ({
  id: item.id,
  createdAt: now,
  text: clip.text,
  ...(clip.raw && clip.raw !== clip.text ? { raw: clip.raw } : {}),
  engine: clip.voice?.engine || clip.engine || 'unknown',
  voice: clip.voice?.voice || '',
  ...(clip.speaker ? { speaker: clip.speaker } : {}),
  ...(typeof clip.voice?.rate === 'number' ? { rate: clip.voice.rate } : {}),
  ...(typeof clip.voice?.pitch === 'number' ? { pitch: clip.voice.pitch } : {}),
  ...(typeof clip.voice?.volume === 'number' ? { volume: clip.voice.volume } : {}),
  ...(clip.voice?.model ? { model: clip.voice.model } : {}),
  name: item.name,
  mime: audio.mime,
  size: audio.size,
  ...(typeof item.duration === 'number' ? { duration: item.duration } : {}),
  ...(item.wordTimings?.length ? { wordTimings: item.wordTimings } : {}),
  ...(item.wordTimingSource ? { wordTimingSource: item.wordTimingSource } : {}),
  ...(item.generatedBy ? { generatedBy: item.generatedBy } : {}),
});

export const totalBytes = (index: VoiceHistoryEntry[]): number => index.reduce((sum, entry) => sum + entry.size, 0);

/**
 * The index with `entry` added at the front (newest first), then the oldest entries dropped until it is inside the limits.
 * Returns the ids that were dropped (their files are deleted by the store). The new entry is never the one dropped, even when it alone is
 * over the size limit: it is kept and everything older goes.
 */
export const addEntry = (index: VoiceHistoryEntry[], entry: VoiceHistoryEntry, limits: HistoryLimits = HISTORY_LIMITS): { index: VoiceHistoryEntry[]; dropped: string[] } => {
  const next = [entry, ...index.filter((existing) => existing.id !== entry.id)];
  const dropped: string[] = [];
  while (next.length > 1 && (next.length > limits.maxEntries || totalBytes(next) > limits.maxBytes)) {
    const oldest = next.pop()!;
    dropped.push(oldest.id);
  }
  return { index: next, dropped };
};

export const removeEntry = (index: VoiceHistoryEntry[], id: string): VoiceHistoryEntry[] => index.filter((entry) => entry.id !== id);

export type HistoryFilter = { query?: string; engine?: string };

/** Entries whose text, voice, speaker or file name contain every word of the query (any case), optionally from one engine. */
export const searchEntries = (index: VoiceHistoryEntry[], filter: HistoryFilter = {}): VoiceHistoryEntry[] => {
  const words = (filter.query ?? '').toLowerCase().split(/\s+/).filter(Boolean);
  return index.filter((entry) => {
    if (filter.engine && entry.engine !== filter.engine) return false;
    const hay = `${entry.text} ${entry.raw ?? ''} ${entry.voice} ${entry.speaker ?? ''} ${entry.name} ${entry.engine}`.toLowerCase();
    return words.every((word) => hay.includes(word));
  });
};

export const enginesIn = (index: VoiceHistoryEntry[]): string[] => Array.from(new Set(index.map((entry) => entry.engine))).sort();

const dayStart = (ms: number): number => { const d = new Date(ms); d.setHours(0, 0, 0, 0); return d.getTime(); };

/** "Today", "Yesterday" or the date, newest first, for the list's headings. */
export const dayLabel = (createdAt: number, now: number, locale?: string): string => {
  const days = Math.round((dayStart(now) - dayStart(createdAt)) / 86_400_000);
  if (days <= 0) return 'Today';
  if (days === 1) return 'Yesterday';
  return new Date(createdAt).toLocaleDateString(locale, { day: 'numeric', month: 'long', year: new Date(createdAt).getFullYear() === new Date(now).getFullYear() ? undefined : 'numeric' });
};

export const groupByDay = (index: VoiceHistoryEntry[], now: number, locale?: string): Array<{ label: string; entries: VoiceHistoryEntry[] }> => {
  const groups: Array<{ label: string; entries: VoiceHistoryEntry[] }> = [];
  for (const entry of index.slice().sort((a, b) => b.createdAt - a.createdAt)) {
    const label = dayLabel(entry.createdAt, now, locale);
    const last = groups[groups.length - 1];
    if (last && last.label === label) last.entries.push(entry); else groups.push({ label, entries: [entry] });
  }
  return groups;
};

const num = (value: unknown): number | undefined => (typeof value === 'number' && Number.isFinite(value) ? value : undefined);
const str = (value: unknown): string | undefined => (typeof value === 'string' && value ? value : undefined);

/**
 * Reads a saved index (JSON from disk) back into entries. Anything that is not an entry with a safe id, a text, a type and a size is dropped,
 * so a damaged or edited file cannot break the page or point at a path outside the store. Duplicate ids keep the first (newest).
 */
export const sanitiseIndex = (raw: unknown): VoiceHistoryEntry[] => {
  const list = Array.isArray(raw) ? raw : Array.isArray((raw as { entries?: unknown } | null)?.entries) ? (raw as { entries: unknown[] }).entries : [];
  const seen = new Set<string>();
  const out: VoiceHistoryEntry[] = [];
  for (const item of list) {
    const e = item as Record<string, unknown> | null;
    if (!e || typeof e !== 'object' || !isSafeHistoryId(e.id) || seen.has(e.id)) continue;
    const text = str(e.text); const mime = str(e.mime); const size = num(e.size); const createdAt = num(e.createdAt);
    if (!text || !mime || size === undefined || size < 0 || createdAt === undefined) continue;
    seen.add(e.id);
    out.push({
      id: e.id, createdAt, text, ...(str(e.raw) ? { raw: str(e.raw) } : {}),
      engine: str(e.engine) ?? 'unknown', voice: str(e.voice) ?? '', ...(str(e.speaker) ? { speaker: str(e.speaker) } : {}),
      ...(num(e.rate) !== undefined ? { rate: num(e.rate) } : {}), ...(num(e.pitch) !== undefined ? { pitch: num(e.pitch) } : {}), ...(num(e.volume) !== undefined ? { volume: num(e.volume) } : {}),
      ...(str(e.model) ? { model: str(e.model) } : {}),
      name: str(e.name) ?? `${e.id}.${historyExtension(mime)}`, mime, size,
      ...(num(e.duration) !== undefined ? { duration: num(e.duration) } : {}),
      ...(Array.isArray(e.wordTimings) ? { wordTimings: (e.wordTimings as SubtitleWordTiming[]).filter((w) => w && typeof w.text === 'string' && Number.isFinite(w.start) && Number.isFinite(w.end)) } : {}),
      ...(e.wordTimingSource === 'edge' || e.wordTimingSource === 'transcript' || e.wordTimingSource === 'sound' ? { wordTimingSource: e.wordTimingSource } : {}),
      ...(str(e.generatedBy) ? { generatedBy: str(e.generatedBy) } : {}),
    });
  }
  return out;
};

/** A short line for the list: "Edge · en-US-AriaNeural · 4.2 s · 62 KB". */
export const describeEntry = (entry: VoiceHistoryEntry): string => {
  const kb = entry.size >= 1024 * 1024 ? `${(entry.size / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(entry.size / 1024))} KB`;
  return [entry.engine, entry.voice, typeof entry.duration === 'number' ? `${entry.duration.toFixed(1)} s` : '', kb].filter(Boolean).join(' · ');
};
