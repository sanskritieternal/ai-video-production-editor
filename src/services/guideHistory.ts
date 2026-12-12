/**
 * The Timeline of the guide sync (docs/history/index.json, written by scripts/docs-gen/sync.mjs).
 * Pure helpers for the Guide page: reading the index, ordering it, and saying in words what each entry did.
 * No Vite imports here, so the tests run in plain Node. The loader that finds the files is data/guideHistory.ts.
 */

export type GuideSyncCounts = { new: number; removed: number; changed: number; firstRun?: boolean };

export type GuideSyncEntry = {
  /** Folder name under docs/history/, local time: 2026-12-12_153045. */
  id: string;
  /** ISO time of the attempt. */
  time: string;
  /** App version (package.json) when it ran. */
  version: string;
  /** Who asked: cli, build, dev-button or source-tree. */
  trigger: string;
  status: 'ok' | 'failed';
  commit?: string;
  /** Items found new, removed or changed in the app source. Null for a failed attempt. */
  counts: GuideSyncCounts | null;
  /** Repo paths of the files this sync rewrote. */
  files: string[];
  warnings: number;
  /** Why a failed attempt failed. */
  error?: string;
};

const TRIGGER_LABELS: Record<string, string> = {
  cli: 'Command line',
  build: 'Release build',
  'dev-button': 'Run button',
  'source-tree': 'Source tree',
};

export const triggerLabel = (trigger: string): string => TRIGGER_LABELS[trigger] ?? trigger;

const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0);

/** Read docs/history/index.json. Anything that is not an entry is skipped, so a damaged file shows what it can. */
export function parseHistoryIndex(raw: unknown): GuideSyncEntry[] {
  const list = raw && typeof raw === 'object' ? (raw as { entries?: unknown }).entries : null;
  if (!Array.isArray(list)) return [];
  const out: GuideSyncEntry[] = [];
  for (const item of list) {
    if (!item || typeof item !== 'object') continue;
    const e = item as Record<string, unknown>;
    if (typeof e.id !== 'string' || typeof e.time !== 'string' || (e.status !== 'ok' && e.status !== 'failed')) continue;
    const c = e.counts && typeof e.counts === 'object' ? (e.counts as Record<string, unknown>) : null;
    out.push({
      id: e.id,
      time: e.time,
      version: typeof e.version === 'string' ? e.version : '',
      trigger: typeof e.trigger === 'string' ? e.trigger : 'cli',
      status: e.status,
      ...(typeof e.commit === 'string' && e.commit ? { commit: e.commit } : {}),
      counts: c ? { new: num(c.new), removed: num(c.removed), changed: num(c.changed), ...(c.firstRun ? { firstRun: true } : {}) } : null,
      files: Array.isArray(e.files) ? e.files.filter((f): f is string => typeof f === 'string') : [],
      warnings: num(e.warnings),
      ...(typeof e.error === 'string' ? { error: e.error } : {}),
    });
  }
  return out;
}

/** Newest first. */
export const timelineOrder = (entries: GuideSyncEntry[]): GuideSyncEntry[] => [...entries].sort((a, b) => (a.id < b.id ? 1 : a.id > b.id ? -1 : 0));

/** The last attempt that worked: what the Guide is showing. */
export const lastGoodSync = (entries: GuideSyncEntry[]): GuideSyncEntry | null => timelineOrder(entries).find((e) => e.status === 'ok') ?? null;

/** True when the newest attempt failed, so the Guide is showing an older good version. */
export const latestAttemptFailed = (entries: GuideSyncEntry[]): boolean => timelineOrder(entries)[0]?.status === 'failed';

export function describeEntry(e: GuideSyncEntry): string {
  if (e.status === 'failed') return `Failed: ${e.error || 'no reason recorded'}`;
  const c = e.counts;
  if (!c) return `${e.files.length} files updated`;
  if (c.firstRun) return `First sync: ${e.files.length} files written`;
  return `${c.new} new, ${c.removed} removed, ${c.changed} changed (${e.files.length} files updated)`;
}

/** Local time as the Timeline shows it: 2026-12-12 15:30. */
export function formatEntryTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

/** Repo path of an archived copy: side is "before" (what was overwritten) or "after" (what the sync wrote). */
export const snapshotPath = (id: string, side: 'before' | 'after', file: string): string => `docs/history/${id}/${side}/${file}`;
