// The finished extras of the Script Generator's builder (APP-263, mockup 10e): each is a file Extras/<Name>.md (a heading with the extra's name and the
// film's, then one section per form field in a fenced block). A project keeps them as documents next to its YouTube details and shows them on the
// Publishing tab with a Copy button for each field. Plain functions only (they run under node's test runner).

export type ExtraDocumentSection = {
  name: string;
  /** What was written: the text, the lines of a list, or the numbered options. */
  body: string;
  /** For a section of several options: the option that was picked (1 to N). */
  picked?: number;
};

export type ExtraDocument = {
  /** The file's name without the folder and the ending, lower case ("instagram_caption"). A later import of the same file replaces it. */
  id: string;
  /** The extra's name, from the heading ("Instagram caption"). */
  name: string;
  /** "Extras/Instagram_caption.md". */
  fileName: string;
  /** The film's title in the heading. */
  film?: string;
  sections: ExtraDocumentSection[];
  /** The file as it was written, so it can be copied out whole. */
  text: string;
  /** When it was imported (ISO). */
  madeAt: string;
  /** The run it came from, when it came through step 7 of the Script Generator. */
  fromRun?: string;
};

export type ParsedExtraDocument = Omit<ExtraDocument, 'madeAt' | 'fromRun'>;

const stripBom = (text: string): string => text.replace(/^﻿/, '');

/** True for a file inside an Extras folder (the YouTube sheet is told apart by its own reader before this is asked). */
export const isExtrasFolderFile = (name: string): boolean => /^extras[\\/]/i.test(name.trim());

/** "Extras/Instagram_caption.md" gives "instagram_caption". */
export const extraDocumentId = (fileName: string): string => {
  const base = fileName.trim().split(/[\\/]/).pop() ?? '';
  return base.replace(/\.[A-Za-z0-9]+$/, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
};

/** The text inside the first fenced block of some lines, or null when there is none. */
const fencedText = (lines: string[]): string | null => {
  const start = lines.findIndex((line) => /^```/.test(line.trim()));
  if (start < 0) return null;
  const end = lines.findIndex((line, index) => index > start && /^```/.test(line.trim()));
  return lines.slice(start + 1, end < 0 ? lines.length : end).join('\n').trim();
};

/** Reads the file of an extra: its name and the film's from the heading, each `##` section with its fenced block (and the `picked:` line of several options). Null when no section has any text. */
export const parseExtraDocument = (fileName: string, rawText: string): ParsedExtraDocument | null => {
  const text = stripBom(rawText).replace(/\r\n?/g, '\n');
  const heading = /^#\s+(.+?)\s*$/m.exec(text)?.[1] ?? '';
  const [namePart, ...rest] = heading.split(/\s+[—–-]\s+/);
  const name = namePart.trim() || (extraDocumentId(fileName).replace(/_/g, ' ') || 'Extra');
  const film = rest.join(' — ').trim() || undefined;
  const sections: ExtraDocumentSection[] = [];
  let current: { name: string; lines: string[] } | null = null;
  const close = () => {
    if (!current) return;
    const body = fencedText(current.lines) ?? current.lines.filter((line) => !/^picked:/i.test(line.trim())).join('\n').trim();
    const picked = Number.parseInt(/^picked:\s*(\d+)\s*$/im.exec(current.lines.join('\n'))?.[1] ?? '', 10);
    if (body) sections.push({ name: current.name, body, ...(Number.isInteger(picked) && picked >= 1 ? { picked } : {}) });
    current = null;
  };
  for (const line of text.split('\n')) {
    const next = /^##\s+(.+?)\s*$/.exec(line);
    if (next) { close(); current = { name: next[1].trim(), lines: [] }; continue; }
    if (current) current.lines.push(line);
  }
  close();
  if (sections.length === 0) return null;
  return { id: extraDocumentId(fileName), name, fileName: fileName.trim().replace(/\\/g, '/'), ...(film ? { film } : {}), sections, text };
};

const NUMBERED = /^\s*\d+[.)]\s*/;

/** What to paste for one section: the picked option's text, a list without its dashes, or the text as it is. */
export const sectionCopyText = (section: ExtraDocumentSection): string => {
  const lines = section.body.split('\n').map((line) => line.trimEnd());
  if (section.picked !== undefined && lines.every((line) => !line.trim() || NUMBERED.test(line))) {
    const chosen = lines.filter((line) => line.trim())[section.picked - 1];
    if (chosen !== undefined) return chosen.replace(NUMBERED, '').trim();
  }
  const filled = lines.filter((line) => line.trim());
  if (filled.length > 0 && filled.every((line) => /^\s*-\s+/.test(line))) return filled.map((line) => line.replace(/^\s*-\s+/, '')).join('\n');
  return section.body;
};

/** Everything of one extra as plain text to paste: each section under its name. */
export const extraDocumentAsText = (doc: Pick<ExtraDocument, 'name' | 'sections'>): string =>
  [doc.name, ...doc.sections.map((section) => `${section.name.toUpperCase()}\n${sectionCopyText(section)}`)].join('\n\n');

/** The documents of a project after an import: one with the same id is replaced where it stood, a new one goes last. */
export const mergeExtraDocuments = (existing: readonly ExtraDocument[] | undefined, incoming: readonly ExtraDocument[]): ExtraDocument[] => {
  const out = [...(existing ?? [])];
  for (const doc of incoming) {
    const at = out.findIndex((entry) => entry.id === doc.id);
    if (at >= 0) out[at] = doc; else out.push(doc);
  }
  return out;
};

/** True when there is something to show on the Publishing tab. */
export const hasExtraDocuments = (docs: readonly ExtraDocument[] | undefined): boolean => Boolean(docs && docs.length > 0);

export type ExtraDocumentRow = { id: string; label: string; value: string; /** What the Copy button puts on the clipboard. */ copy: string; note?: string };

/** The rows the Publishing tab shows for one extra: each section with the text to copy and, for several options, which one was picked. */
export const extraDocumentRows = (doc: Pick<ExtraDocument, 'sections'>): ExtraDocumentRow[] =>
  doc.sections.map((section, index) => ({
    id: `section-${index + 1}`,
    label: section.name,
    value: section.body,
    copy: sectionCopyText(section),
    ...(section.picked !== undefined ? { note: `Option ${section.picked} is the one picked; Copy takes it.` } : {}),
  }));

/** The project's finished extras without the one with this id. */
export const withoutExtraDocument = (docs: readonly ExtraDocument[] | undefined, id: string): ExtraDocument[] => (docs ?? []).filter((doc) => doc.id !== id);
