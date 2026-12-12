/**
 * Pure helpers for the Guide page: they read the project's own documents (docs/*.md, CHANGELOG.md)
 * and turn them into pages, tables, release notes and search hits. No asset or Vite imports here,
 * so the tests run in plain Node. The loader that finds the files (guideRegistry.ts) is separate.
 *
 * A document appears in the Guide only when it opts in with a marker on its first lines:
 *   <!-- guide: writers | title: Production Bible Format | order: 1 | summary: One line. -->
 * "writers" is the Writing a package section, "users" is the Using the app section, "pages" holds one
 * document per sidebar page (docs/pages/, with `page: VOICE` naming it), "reference" holds the pages the guide sync
 * generates from the source (docs/reference/, see docs/GUIDE_SYNC.md). The marker is an
 * HTML comment so GitHub shows the file as before.
 */

export type GuideSection = 'writers' | 'users' | 'tutorials' | 'pages' | 'reference';

export type GuideDocMeta = {
  section: GuideSection;
  title: string;
  order: number;
  summary: string;
  /** Sidebar page ids this document explains (marker field `page:`), checked by pageGuides.test.ts. */
  pages?: string[];
};

export type GuideDoc = GuideDocMeta & {
  id: string;
  file: string;
  body: string;
};

const MARKER = /<!--\s*guide:\s*([^>]*?)-->/i;

/** Read the opt-in marker. Returns null when the file has none (an internal document). */
export function parseGuideMarker(raw: string, file: string): { meta: GuideDocMeta; body: string } | null {
  const text = raw.replace(/\r\n/g, '\n');
  const head = text.slice(0, 600);
  const m = MARKER.exec(head);
  if (!m) return null;
  const parts = m[1].split('|').map((p) => p.trim()).filter(Boolean);
  const section = (['writers', 'users', 'tutorials', 'pages', 'reference'] as const).find((name) => name === parts[0]) ?? null;
  if (!section) return null;
  const fields: Record<string, string> = {};
  for (const part of parts.slice(1)) {
    const i = part.indexOf(':');
    if (i > 0) fields[part.slice(0, i).trim().toLowerCase()] = part.slice(i + 1).trim();
  }
  const body = (text.slice(0, m.index) + text.slice(m.index + m[0].length)).replace(/^\s*\n/, '');
  const firstHeading = /^#\s+(.+)$/m.exec(body)?.[1]?.trim();
  const order = Number(fields.order);
  return {
    meta: {
      section,
      title: fields.title || firstHeading || file.replace(/\.md$/i, '').replace(/[_-]+/g, ' '),
      order: Number.isFinite(order) ? order : 100,
      summary: fields.summary || '',
      ...(fields.page ? { pages: fields.page.split(',').map((id) => id.trim().toUpperCase()).filter(Boolean) } : {}),
    },
    body,
  };
}

/** Turn a map of file path -> raw text into Guide documents, sorted by order then title. */
export function buildGuideDocs(files: Record<string, string>): GuideDoc[] {
  const docs: GuideDoc[] = [];
  for (const [path, raw] of Object.entries(files)) {
    const file = path.split('/').pop() || path;
    const parsed = parseGuideMarker(raw, file);
    if (!parsed) continue;
    docs.push({ ...parsed.meta, id: file.replace(/\.md$/i, '').toLowerCase().replace(/[^a-z0-9]+/g, '-'), file, body: parsed.body });
  }
  return docs.sort((a, b) => a.order - b.order || a.title.localeCompare(b.title));
}

// ------------------------------------------------------------------ markdown blocks

export type MarkdownBlock =
  | { kind: 'markdown'; text: string }
  | { kind: 'table'; header: string[]; rows: string[][] }
  /** A line "<!-- diagram: name -->" asks the page to draw a built-in diagram here. */
  | { kind: 'diagram'; name: string };

function splitRow(line: string): string[] {
  let s = line.trim();
  if (s.startsWith('|')) s = s.slice(1);
  if (s.endsWith('|') && !s.endsWith('\\|')) s = s.slice(0, -1);
  const cells: string[] = [];
  let cur = '';
  for (let i = 0; i < s.length; i++) {
    if (s[i] === '\\' && s[i + 1] === '|') { cur += '|'; i++; continue; }
    if (s[i] === '|') { cells.push(cur.trim()); cur = ''; continue; }
    cur += s[i];
  }
  cells.push(cur.trim());
  return cells;
}

const SEPARATOR = /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/;

/** Split markdown into plain text blocks and GFM tables (react-markdown here has no table support). */
export function splitMarkdownBlocks(markdown: string): MarkdownBlock[] {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  const blocks: MarkdownBlock[] = [];
  let buf: string[] = [];
  let fence = false;
  const flush = () => {
    const text = buf.join('\n');
    if (text.trim()) blocks.push({ kind: 'markdown', text });
    buf = [];
  };
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (/^\s*```/.test(line)) fence = !fence;
    const diagram = !fence && /^\s*<!--\s*diagram:\s*([a-z0-9-]+)\s*-->\s*$/i.exec(line);
    if (diagram) { flush(); blocks.push({ kind: 'diagram', name: diagram[1].toLowerCase() }); continue; }
    if (!fence && line.includes('|') && i + 1 < lines.length && SEPARATOR.test(lines[i + 1]) && lines[i + 1].includes('-')) {
      flush();
      const header = splitRow(line);
      const rows: string[][] = [];
      i += 2;
      while (i < lines.length && lines[i].includes('|') && lines[i].trim() !== '') {
        const row = splitRow(lines[i]);
        while (row.length < header.length) row.push('');
        rows.push(row.slice(0, Math.max(header.length, row.length)));
        i++;
      }
      i--;
      blocks.push({ kind: 'table', header, rows });
      continue;
    }
    buf.push(line);
  }
  flush();
  return blocks;
}

// ------------------------------------------------------------------ changelog

export type ChangelogEntry = {
  version: string;
  date: string;
  /** "Added", "Changed", "Fixed", "Removed" with their bullet lines (the placeholder line is dropped). */
  groups: Array<{ heading: string; items: string[] }>;
};

/** Newest first, as the file is written. "Unreleased" is not a release, so it is left out. */
export function parseChangelog(raw: string): ChangelogEntry[] {
  const entries: ChangelogEntry[] = [];
  let cur: ChangelogEntry | null = null;
  let group: { heading: string; items: string[] } | null = null;
  for (const line of raw.replace(/\r\n/g, '\n').split('\n')) {
    const rel = /^##\s+\[(\d+\.\d+\.\d+)\](?:\s*-\s*(\S+))?/.exec(line);
    if (rel) {
      cur = { version: rel[1], date: rel[2] || '', groups: [] };
      entries.push(cur);
      group = null;
      continue;
    }
    if (/^##\s/.test(line)) { cur = null; group = null; continue; }
    if (!cur) continue;
    const g = /^###\s+(.+)$/.exec(line);
    if (g) { group = { heading: g[1].trim(), items: [] }; cur.groups.push(group); continue; }
    const item = /^[-*]\s+(.*)$/.exec(line);
    if (item && group && !/^nothing recorded yet/i.test(item[1])) { group.items.push(item[1].trim()); continue; }
    if (group && group.items.length && /^\s{2,}\S/.test(line)) group.items[group.items.length - 1] += ' ' + line.trim();
  }
  for (const e of entries) e.groups = e.groups.filter((x) => x.items.length > 0);
  return entries;
}

export function compareVersions(a: string, b: string): number {
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
  for (let i = 0; i < 3; i++) {
    const d = (pa[i] || 0) - (pb[i] || 0);
    if (d) return d;
  }
  return 0;
}

/** Releases newer than the version the reader last saw. With no recorded version nothing is "new". */
export function entriesSince(entries: ChangelogEntry[], lastSeen: string | null): ChangelogEntry[] {
  if (!lastSeen) return [];
  return entries.filter((e) => compareVersions(e.version, lastSeen) > 0);
}

/** Plain text of a markdown line (for search snippets). */
export function stripMarkdown(text: string): string {
  return text.replace(/\*\*(.+?)\*\*/g, '$1').replace(/`([^`]+)`/g, '$1').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1');
}

// ------------------------------------------------------------------ search

export type GuideHit = { docId: string; title: string; heading: string; snippet: string; score: number };

/** Search the documents by headings and lines. Every word must appear in the same section. */
export function searchGuide(docs: GuideDoc[], query: string, limit = 20): GuideHit[] {
  const words = query.toLowerCase().split(/\s+/).filter((w) => w.length > 1);
  if (!words.length) return [];
  const hits: GuideHit[] = [];
  for (const doc of docs) {
    let heading = doc.title;
    let section: string[] = [];
    const close = () => {
      const text = section.join('\n');
      const lower = (heading + '\n' + text).toLowerCase();
      if (words.every((w) => lower.includes(w))) {
        const lines = text.split('\n');
        const line = lines.find((l) => words.some((w) => l.toLowerCase().includes(w))) || lines.find((l) => l.trim()) || '';
        const inHeading = words.filter((w) => heading.toLowerCase().includes(w)).length;
        hits.push({
          docId: doc.id,
          title: doc.title,
          heading,
          snippet: stripMarkdown(line.trim()).slice(0, 160),
          score: inHeading * 3 + words.reduce((n, w) => n + (lower.split(w).length - 1), 0),
        });
      }
    };
    let fence = false;
    for (const line of doc.body.split('\n')) {
      if (/^\s*```/.test(line)) fence = !fence;
      const h = !fence && /^#{1,4}\s+(.+)$/.exec(line);
      if (h) { close(); heading = h[1].trim(); section = []; } else section.push(line);
    }
    close();
  }
  return hits.sort((a, b) => b.score - a.score).slice(0, limit);
}

export function slugify(heading: string): string {
  return heading.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}
