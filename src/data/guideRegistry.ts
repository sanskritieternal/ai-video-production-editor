/**
 * Finds the documents the Guide page shows. Vite reads every docs/*.md and CHANGELOG.md at build
 * time (so each release carries the documents of that release); the files that carry the guide
 * marker become Guide pages, the rest stay internal. Vite-only: Node tests use guideDocs.ts.
 */
import { buildGuideDocs, parseChangelog } from '../services/guideDocs';
import { makeGuideBundle } from '../services/guideBundle';

const docFiles = import.meta.glob(['../../docs/*.md', '../../docs/pages/*.md', '../../docs/reference/*.md'], { eager: true, query: '?raw', import: 'default' }) as Record<string, string>;
const changelogFiles = import.meta.glob('../../CHANGELOG.md', { eager: true, query: '?raw', import: 'default' }) as Record<string, string>;

const changelogRaw = Object.values(changelogFiles)[0] || '';
export const GUIDE_DOCS = buildGuideDocs(docFiles);
export const GUIDE_CHANGELOG = parseChangelog(changelogRaw);
/** Version and content hash of the documents built into this version, to compare with a published bundle. */
const built = makeGuideBundle(docFiles, changelogRaw, '');
export const GUIDE_BUILT_IN = { version: built.version, hash: built.hash };
