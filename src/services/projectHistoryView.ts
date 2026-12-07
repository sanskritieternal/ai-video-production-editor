/** Text for the "restore an earlier version" list. Kept apart from the dialog so it can be tested. */
import type { ProjectHistoryEntry } from './projectService';

const REASON_LABELS: Record<string, string> = {
  auto: 'Saved copy',
  manual: 'Kept by you',
  'before-import': 'Before an import',
  'before-agent': 'Before an agent changed the project',
  'before-restore': 'Before a restore',
  'before-migration': 'Before the project format was updated',
};

/** The reason stored in the file name of a copy the owner keeps by name: "keep-" and the name as lower-case words (the file name holds 24 characters). */
export const keepReasonFor = (label: string): string => {
  const words = String(label || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  const cut = words.length > 19 ? (words.slice(0, 19).includes('-') ? words.slice(0, 19).replace(/-[^-]*$/, '') : words.slice(0, 19)) : words;
  return `keep-${cut || 'version'}`;
};

export const describeHistoryReason = (reason: string): string => {
  if (reason.startsWith('keep-')) return `Kept by you: ${reason.slice(5).replace(/-/g, ' ')}`;
  return REASON_LABELS[reason] || (reason ? reason.replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase()) : 'Saved copy');
};

export const describeHistorySize = (bytes: number): string => {
  if (!Number.isFinite(bytes) || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

export const describeHistoryEntry = (entry: ProjectHistoryEntry, locale?: string): { when: string; what: string; size: string } => {
  const date = new Date(entry.savedAt);
  const when = Number.isNaN(date.getTime()) ? entry.savedAt : date.toLocaleString(locale, { dateStyle: 'medium', timeStyle: 'short' });
  return { when, what: describeHistoryReason(entry.reason), size: describeHistorySize(entry.size) };
};
