/**
 * The recent-projects list is kept in the page's localStorage and, as a second copy, in the editor's data folder
 * (audit A-015, electron/recent-projects-store.js). When the page's own copy is missing or unreadable, the second copy is used.
 */
import type { RecentProject } from '../types';

type ProjectApi = {
  readRecentProjects?: () => Promise<RecentProject[]>;
  writeRecentProjects?: (payload: { projects: RecentProject[] }) => Promise<unknown>;
};
const api = (): ProjectApi | undefined => (typeof window !== 'undefined' ? (window as unknown as { electron?: { project?: ProjectApi } }).electron?.project : undefined);

/** Which list to use at start: the page's own copy when it has one, otherwise the saved copy. */
export const chooseRecentProjects = (localText: string | null, saved: RecentProject[]): { list: RecentProject[] | null; source: 'page' | 'saved' | 'none' } => {
  if (localText) {
    try {
      const parsed = JSON.parse(localText);
      if (Array.isArray(parsed)) return { list: parsed as RecentProject[], source: 'page' };
    } catch { /* unreadable: fall through to the saved copy */ }
  }
  return saved.length > 0 ? { list: saved, source: 'saved' } : { list: null, source: 'none' };
};

export const readSavedRecentProjects = async (): Promise<RecentProject[]> => {
  try { const list = await api()?.readRecentProjects?.(); return Array.isArray(list) ? list : []; } catch { return []; }
};

/** Best effort: the list on screen is what counts, so a failed write only means the second copy is a little old. */
export const writeSavedRecentProjects = (projects: RecentProject[]): void => {
  try { void api()?.writeRecentProjects?.({ projects })?.catch?.(() => undefined); } catch { /* no desktop app, nothing to save to */ }
};
