/**
 * Finds the sync history the Timeline shows. Vite reads docs/history/index.json and each run's report at build time;
 * the archived copies of the files (before and after each sync) are loaded only when one is opened.
 * Vite-only: Node tests use services/guideHistory.ts.
 */
import { parseHistoryIndex, snapshotPath, timelineOrder } from '../services/guideHistory';

const indexFiles = import.meta.glob('../../docs/history/index.json', { eager: true, import: 'default' }) as Record<string, unknown>;
const reportFiles = import.meta.glob('../../docs/history/*/report.md', { eager: true, query: '?raw', import: 'default' }) as Record<string, string>;
const archived = import.meta.glob('../../docs/history/*/*/docs/**/*.md', { query: '?raw', import: 'default' }) as Record<string, () => Promise<string>>;

export const GUIDE_HISTORY = timelineOrder(parseHistoryIndex(Object.values(indexFiles)[0] ?? null));

export const guideSyncReport = (id: string): string | null => reportFiles[`../../docs/history/${id}/report.md`] ?? null;

/** The text of one archived file, or null when this build does not carry it (for example a failed attempt). */
export const loadArchivedFile = async (id: string, side: 'before' | 'after', file: string): Promise<string | null> => {
  const load = archived[`../../${snapshotPath(id, side, file)}`];
  return load ? load() : null;
};
