/**
 * Finds the documents the Guide page shows. Vite reads every docs/*.md and CHANGELOG.md at build
 * time (so each release carries the documents of that release); the files that carry the guide
 * marker become Guide pages, the rest stay internal. Vite-only: Node tests use guideDocs.ts.
 */
import { buildGuideDocs, parseChangelog } from '../services/guideDocs';

const docFiles = import.meta.glob('../../docs/*.md', { eager: true, query: '?raw', import: 'default' }) as Record<string, string>;
const changelogFiles = import.meta.glob('../../CHANGELOG.md', { eager: true, query: '?raw', import: 'default' }) as Record<string, string>;

export const GUIDE_DOCS = buildGuideDocs(docFiles);
export const GUIDE_CHANGELOG = parseChangelog(Object.values(changelogFiles)[0] || '');
