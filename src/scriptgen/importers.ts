// Reads the generator folder's markdown files once and turns them into Library items. Everything here is a pure function of
// text, so it runs under node's test runner; the folder itself is read by folderImport.ts.

import type {
  Beat, CardKind, ExtraDefinition, ExtraLimit, ExtraSection, FrameRule, FrameRules, ImportCounts, Niche, NicheSectionKey,
  StyleVariation, Structure, VisualStyle,
} from './types.ts';
import { CARD_KINDS, DEFAULT_FRAME_RULES, NICHE_SECTIONS, slugify } from './types.ts';
import type { ScriptGenStore } from './store.ts';

const lines = (text: string): string[] => text.replace(/\r\n/g, '\n').split('\n');
const stripTicks = (cell: string): string => cell.replace(/`/g, '').trim();

/** Splits a markdown table row into its cells; null when the line is not a row. */
const cellsOf = (line: string): string[] | null => {
  const trimmed = line.trim();
  if (!trimmed.startsWith('|')) return null;
  const inner = trimmed.replace(/^\|/, '').replace(/\|$/, '');
  return inner.split('|').map((cell) => cell.trim());
};
const isDivider = (cells: string[]): boolean => cells.every((cell) => /^:?-{2,}:?$/.test(cell) || cell === '');

type Table = { header: string[]; rows: string[][] };

/** Every table in the text: a header row, a divider, then rows until the first line that is not a row. */
export const readTables = (text: string): Table[] => {
  const all = lines(text);
  const tables: Table[] = [];
  for (let i = 0; i < all.length; i += 1) {
    const header = cellsOf(all[i]);
    const divider = i + 1 < all.length ? cellsOf(all[i + 1]) : null;
    if (!header || !divider || !isDivider(divider) || header.every((cell) => cell === '' )) continue;
    const rows: string[][] = [];
    let j = i + 2;
    for (; j < all.length; j += 1) {
      const row = cellsOf(all[j]);
      if (!row) break;
      rows.push(row);
    }
    tables.push({ header, rows });
    i = j - 1;
  }
  return tables;
};

const tableWith = (tables: Table[], ...needles: string[]): Table | undefined =>
  tables.find((table) => needles.every((needle) => table.header.some((cell) => cell.toLowerCase().includes(needle.toLowerCase()))));

const columnOf = (table: Table, needle: string): number => table.header.findIndex((cell) => cell.toLowerCase().includes(needle.toLowerCase()));

/** Splits text on lines that start with the given heading marker, returning the heading text and the lines under it. */
const sectionsOf = (text: string, marker: '## ' | '### '): Array<{ heading: string; body: string[] }> => {
  const result: Array<{ heading: string; body: string[] }> = [];
  let current: { heading: string; body: string[] } | null = null;
  let inFence = false;
  for (const line of lines(text)) {
    if (line.trim().startsWith('```')) inFence = !inFence;
    if (!inFence && line.startsWith(marker)) {
      current = { heading: line.slice(marker.length).trim(), body: [] };
      result.push(current);
    } else if (current) current.body.push(line);
  }
  return result;
};

const titleOf = (text: string, fallback: string): string => {
  const match = lines(text).find((line) => /^#\s+/.test(line));
  if (!match) return fallback;
  const raw = match.replace(/^#\s+/, '').trim();
  const dash = raw.split(/\s[—–-]\s/);
  return (dash.length > 1 ? dash.slice(1).join(' - ') : raw).trim() || fallback;
};

/** The first paragraph under the document's title (its description). */
const firstParagraphAfterTitle = (text: string): string => {
  const all = lines(text);
  const title = all.findIndex((line) => /^#\s+/.test(line));
  const paragraph: string[] = [];
  for (let i = title + 1; i < all.length; i += 1) {
    const line = all[i].trim();
    if (!line) { if (paragraph.length) break; continue; }
    if (line.startsWith('#') || line.startsWith('|') || line.startsWith('```')) break;
    paragraph.push(line);
  }
  return paragraph.join(' ');
};

const now = (): string => new Date().toISOString();

const stamp = (id: string, name: string, sourceName: string) => ({
  id, name, origin: 'import' as const, edited: false, sourceName, createdAt: now(), updatedAt: now(),
});

// ---- niches ----------------------------------------------------------------------------------------------------------

/** A section body as a list of lines: one per bullet (a wrapped bullet is joined), or one per paragraph when there are no bullets. */
export const bulletsOf = (body: string[]): string[] => {
  const items: string[] = [];
  let paragraph: string[] = [];
  const flushParagraph = () => { if (paragraph.length) { items.push(paragraph.join(' ')); paragraph = []; } };
  let sawBullet = false;
  for (const raw of body) {
    const line = raw.replace(/\s+$/, '');
    const bullet = line.match(/^\s{0,3}[-*]\s+(?:\[[ xX]\]\s+)?(.*)$/);
    if (bullet) {
      flushParagraph();
      items.push(bullet[1].trim());
      sawBullet = true;
    } else if (!line.trim()) {
      flushParagraph();
    } else if (sawBullet && items.length) {
      items[items.length - 1] += ` ${line.trim()}`;
    } else {
      paragraph.push(line.trim());
    }
  }
  flushParagraph();
  return items.filter(Boolean);
};

const NICHE_SKIP = /^(_|HOW_TO_ADD)/i;

export const parseNicheFile = (fileName: string, text: string): Niche | null => {
  const base = fileName.replace(/\.md$/i, '');
  if (NICHE_SKIP.test(base)) return null;
  const sections = Object.fromEntries(NICHE_SECTIONS.map((info) => [info.key, [] as string[]])) as Record<NicheSectionKey, string[]>;
  let found = 0;
  for (const section of sectionsOf(text, '## ')) {
    const info = NICHE_SECTIONS.find((candidate) => section.heading.toLowerCase().startsWith(candidate.heading.toLowerCase()));
    if (!info) continue;
    sections[info.key] = bulletsOf(section.body);
    found += 1;
  }
  if (!found) return null;
  const defaultLine = sections.scriptAndShots.find((line) => /default structure/i.test(line)) || '';
  const defaultStructureId = defaultLine.match(/`([A-Za-z0-9_]+)(?:\.md)?`/)?.[1] || '';
  return { ...stamp(base, titleOf(text, base).replace(/^Niche notes\s*/i, '') || base, fileName), defaultStructureId, sections };
};

// ---- structures ------------------------------------------------------------------------------------------------------

const parseShare = (cell: string): { min: number; max: number } => {
  const range = cell.match(/(\d+(?:\.\d+)?)\s*[–—-]\s*(\d+(?:\.\d+)?)/);
  if (range) return { min: Number(range[1]), max: Number(range[2]) };
  const single = cell.match(/(\d+(?:\.\d+)?)/);
  return single ? { min: Number(single[1]), max: Number(single[1]) } : { min: 0, max: 0 };
};

const asCard = (cell: string): CardKind => {
  const value = stripTicks(cell).toLowerCase() as CardKind;
  return CARD_KINDS.includes(value) ? value : 'none';
};

export const parseStructureFile = (fileName: string, text: string): Structure | null => {
  const base = fileName.replace(/\.md$/i, '');
  if (/^(readme|_)/i.test(base)) return null;
  const table = tableWith(readTables(text), 'beat', 'share');
  if (!table) return null;
  const col = { beat: columnOf(table, 'beat'), share: columnOf(table, 'share'), chapters: columnOf(table, 'chapter'), card: columnOf(table, 'card'), must: columnOf(table, 'must') };
  const beats: Beat[] = table.rows
    .filter((row) => (row[col.beat] || '').trim())
    .map((row) => {
      const share = parseShare(row[col.share] || '');
      return {
        name: stripTicks(row[col.beat] || ''),
        shareMin: share.min,
        shareMax: share.max,
        chapters: /\+/.test(row[col.chapters] || '') ? '1+' : '1',
        card: asCard(row[col.card] || ''),
        mustDo: (row[col.must] || '').trim(),
      } as Beat;
    });
  if (!beats.length) return null;
  return { ...stamp(base, titleOf(text, base), fileName), description: firstParagraphAfterTitle(text), beats, alsoSuggestedFor: [] };
};

export type StructuresReadme = {
  /** Niche id to structure id, from the "Default structure for each niche" table. */
  defaults: Record<string, string>;
  /** Structure id to the niche ids named in "Use it for" (the fifteen that are not niche defaults). */
  suggested: Record<string, string[]>;
  frame: FrameRules;
};

export const parseStructuresReadme = (text: string): StructuresReadme => {
  const tables = readTables(text);
  const defaults: Record<string, string> = {};
  const defaultsTable = tableWith(tables, 'niche', 'default structure');
  for (const row of defaultsTable?.rows || []) if (row[0] && row[1]) defaults[stripTicks(row[0])] = stripTicks(row[1]).replace(/\.md$/i, '');

  const suggested: Record<string, string[]> = {};
  const listTable = tableWith(tables, 'file', 'use it for');
  const fileCol = listTable ? columnOf(listTable, 'file') : 0;
  const useCol = listTable ? columnOf(listTable, 'use it for') : 2;
  for (const row of listTable?.rows || []) {
    const id = stripTicks(row[fileCol] || '').replace(/\.md$/i, '');
    const use = row[useCol] || '';
    if (!id || /niche default/i.test(use)) continue;
    suggested[id] = use.split(',').map((part) => stripTicks(part)).filter(Boolean);
  }

  const frameTable = tableWith(tables, 'card value', 'what is added');
  const rules: FrameRule[] = [];
  for (const row of frameTable?.rows || []) {
    const card = asCard(row[0] || '');
    if (!CARD_KINDS.includes(stripTicks(row[0] || '').toLowerCase() as CardKind)) continue;
    rules.push({ card, added: (row[1] || '').trim(), where: (row[2] || '').trim() });
  }
  const minSeconds = Number(text.match(/(\d+)\s*seconds or more/i)?.[1]) || DEFAULT_FRAME_RULES.minSeconds;
  return { defaults, suggested, frame: { rules: rules.length ? rules : DEFAULT_FRAME_RULES.rules, minSeconds, shotsPerCard: DEFAULT_FRAME_RULES.shotsPerCard } };
};

// ---- visual styles ---------------------------------------------------------------------------------------------------

export const parseVariations = (text: string): StyleVariation[] => {
  const table = tableWith(readTables(text), 'variation', 'what it changes');
  if (!table) return [];
  const words = columnOf(table, 'words');
  return table.rows.filter((row) => row[0]).map((row) => ({ id: slugify(row[0]), name: row[0].trim(), changes: (row[1] || '').trim(), words: (row[words] || '').trim() }));
};

/** The group and one-line description of every base style, from the "Quick list" in the master file. */
const quickList = (text: string): Map<string, { group: string; oneLine: string }> => {
  const map = new Map<string, { group: string; oneLine: string }>();
  let group = '';
  for (const line of lines(text)) {
    const heading = line.match(/^\*\*(.+?)\*\*\s*$/);
    if (heading) { group = heading[1].trim(); continue; }
    const row = cellsOf(line);
    if (row && /^VS-\d+$/.test(row[0] || '')) map.set(row[0], { group, oneLine: (row[2] || '').trim() });
  }
  return map;
};

/** Which variations each base style offers, from the index: VS-n owns the nine ids from 101 + 9 * (n - 1). */
const variationsByBase = (indexText: string, variations: StyleVariation[]): Map<string, string[]> => {
  const byName = new Map(variations.map((variation) => [variation.name.toLowerCase(), variation.id]));
  const map = new Map<string, string[]>();
  for (const line of lines(indexText)) {
    const row = cellsOf(line);
    const number = Number((row?.[0] || '').match(/^VS-(\d+)$/)?.[1]);
    if (!row || !number || number <= 100) continue;
    const base = `VS-${String(Math.floor((number - 101) / 9) + 1).padStart(2, '0')}`;
    const variationName = (row[1] || '').split(/\s[—–]\s/).slice(1).join(' ').trim().toLowerCase();
    const id = byName.get(variationName);
    if (!id) continue;
    map.set(base, [...(map.get(base) || []), id]);
  }
  return map;
};

/**
 * The 900 written-out entries ("### VS-101 - Indian Miniature - Dawn Pastel", each with its own look line), grouped by
 * base style. The file has 20 variation types but 900 entries: every type is written once per base style.
 * Returns base style id to (variation id to look line).
 */
export const parseVariationEntries = (text: string, variations: StyleVariation[]): Map<string, Record<string, string>> => {
  const byName = new Map(variations.map((variation) => [variation.name.toLowerCase(), variation.id]));
  const map = new Map<string, Record<string, string>>();
  for (const section of sectionsOf(text, '### ')) {
    const heading = section.heading.match(/^VS-(\d+)\s*[—–-]\s*(.+)$/);
    if (!heading) continue;
    const number = Number(heading[1]);
    if (number <= 100) continue;
    const variationId = [...byName].find(([name]) => heading[2].toLowerCase().endsWith(` ${name}`))?.[1];
    if (!variationId) continue;
    const fenceStart = section.body.findIndex((line) => line.trim().startsWith('```'));
    const fenceEnd = fenceStart >= 0 ? section.body.findIndex((line, index) => index > fenceStart && line.trim().startsWith('```')) : -1;
    if (fenceStart < 0 || fenceEnd <= fenceStart) continue;
    const line = section.body.slice(fenceStart + 1, fenceEnd).join(' ').trim();
    const basedOn = section.body.map((row) => cellsOf(row)).find((cells) => cells && /^based on$/i.test(cells[0] || ''));
    const base = (basedOn?.[1] || '').match(/^VS-\d+/)?.[0] || `VS-${String(Math.floor((number - 101) / 9) + 1).padStart(2, '0')}`;
    map.set(base, { ...(map.get(base) || {}), [variationId]: line });
  }
  return map;
};

export const parseStyles = (masterText: string, indexText: string, variationsText: string): { styles: VisualStyle[]; variations: StyleVariation[] } => {
  const variations = parseVariations(variationsText);
  const groups = quickList(masterText);
  const owned = variationsByBase(indexText, variations);
  const entries = parseVariationEntries(variationsText, variations);
  const styles: VisualStyle[] = [];
  for (const section of sectionsOf(masterText, '### ')) {
    const heading = section.heading.match(/^(VS-\d+)\s*[—–-]\s*(.+)$/);
    if (!heading) continue;
    const [, id, name] = heading;
    const body = section.body;
    const summary = body.find((line) => line.trim() && !line.startsWith('`') && !line.startsWith('```') && !line.startsWith('|')) || '';
    const fenceStart = body.findIndex((line) => line.trim().startsWith('```'));
    const fenceEnd = fenceStart >= 0 ? body.findIndex((line, index) => index > fenceStart && line.trim().startsWith('```')) : -1;
    const line = fenceStart >= 0 && fenceEnd > fenceStart ? body.slice(fenceStart + 1, fenceEnd).join(' ').trim() : '';
    const details: Record<string, string> = {};
    for (const row of body) {
      const cells = cellsOf(row);
      if (!cells || cells.length < 2 || isDivider(cells) || !cells[0]) continue;
      details[cells[0].trim()] = cells[1].trim();
    }
    const quick = groups.get(id);
    styles.push({
      ...stamp(id, name.trim(), 'MASTER_VISUAL_STYLES.md'),
      group: quick?.group || 'Other',
      summary: summary.trim() || quick?.oneLine || '',
      line,
      avoid: '',
      details,
      suitsNiches: (details['Suits these niches'] || '').split(/[,;]/).map((part) => part.trim()).filter(Boolean),
      watchOut: details['Watch out for'] || '',
      variationIds: owned.get(id) || Object.keys(entries.get(id) || {}),
      ...(entries.has(id) ? { variationLines: entries.get(id) } : {}),
    });
  }
  return { styles, variations };
};

// ---- extras ----------------------------------------------------------------------------------------------------------

const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];

const parseDate = (text: string): string => {
  const match = text.match(/Checked on\s+(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})/i);
  if (!match) return '';
  const month = MONTHS.indexOf(match[2].toLowerCase());
  return month < 0 ? '' : `${match[3]}-${String(month + 1).padStart(2, '0')}-${String(Number(match[1])).padStart(2, '0')}`;
};

export const parseExtraFile = (fileName: string, text: string): ExtraDefinition | null => {
  const base = fileName.replace(/\.md$/i, '');
  if (/^(readme|_)/i.test(base)) return null;
  const all = sectionsOf(text, '## ');
  const limitsTable = tableWith(readTables(text), 'item', 'limit');
  if (!limitsTable && !all.length) return null;
  const limits: ExtraLimit[] = (limitsTable?.rows || []).map((row) => ({ item: row[0] || '', limit: row[1] || '', source: row[2] || '' })).filter((row) => row.item);
  const writeBody = all.find((section) => /how to write/i.test(section.heading))?.body || [];
  const sections: ExtraSection[] = [];
  let current: ExtraSection | null = null;
  for (const line of writeBody) {
    const start = line.match(/^\*\*(.+?)\.\*\*\s*(.*)$/);
    if (start) { current = { name: start[1].trim(), rules: start[2].trim() }; sections.push(current); }
    else if (current && line.trim()) current.rules = `${current.rules}\n${line.trim()}`.trim();
    else if (current && !line.trim() && current.rules && !current.rules.endsWith('\n')) current.rules += '\n';
  }
  for (const section of sections) section.rules = section.rules.replace(/\n{3,}/g, '\n\n').trim();
  const formBody = all.find((section) => /^the form/i.test(section.heading))?.body || [];
  const checksBody = all.find((section) => /what the checker tests/i.test(section.heading))?.body || [];
  const purpose = firstParagraphAfterTitle(text);
  const id = base.split('_')[0].toLowerCase();
  return {
    ...stamp(id, titleOf(text, base), fileName),
    purpose: purpose.trim(),
    checkedOn: parseDate(text),
    limits,
    sections,
    form: formBody.join('\n').trim(),
    checkNotes: checksBody.join('\n').trim(),
  };
};

// ---- the whole import ------------------------------------------------------------------------------------------------

export type FolderFiles = {
  niches: Array<{ name: string; text: string }>;
  structures: Array<{ name: string; text: string }>;
  structuresReadme?: string;
  stylesMaster?: string;
  stylesIndex?: string;
  stylesVariations?: string;
  extras: Array<{ name: string; text: string }>;
};

export type ImportBundle = {
  niches: Niche[];
  structures: Structure[];
  styles: VisualStyle[];
  variations: StyleVariation[];
  extras: ExtraDefinition[];
  frameRules: FrameRules | null;
  warnings: string[];
};

/** Turns the files read from the generator folder into Library items, linking niches to their default structure and structures to the niches they are suggested for. */
export const buildImportBundle = (files: FolderFiles): ImportBundle => {
  const warnings: string[] = [];
  const readme = files.structuresReadme ? parseStructuresReadme(files.structuresReadme) : null;

  const niches: Niche[] = [];
  for (const file of files.niches) {
    const niche = parseNicheFile(file.name, file.text);
    if (!niche) { if (!NICHE_SKIP.test(file.name.replace(/\.md$/i, ''))) warnings.push(`${file.name}: no niche sections were found, so it was skipped.`); continue; }
    const fromReadme = readme?.defaults[niche.id];
    if (!niche.defaultStructureId && fromReadme) niche.defaultStructureId = fromReadme;
    else if (fromReadme && niche.defaultStructureId !== fromReadme) warnings.push(`${niche.name}: the niche file names ${niche.defaultStructureId} but the structures list says ${fromReadme}. The niche file was used.`);
    if (!niche.defaultStructureId) warnings.push(`${niche.name}: no default structure was found.`);
    niches.push(niche);
  }

  const structures: Structure[] = [];
  for (const file of files.structures) {
    const structure = parseStructureFile(file.name, file.text);
    if (!structure) { if (!/^(readme|_)/i.test(file.name)) warnings.push(`${file.name}: no beats table was found, so it was skipped.`); continue; }
    structure.alsoSuggestedFor = readme?.suggested[structure.id] || [];
    const chapterGrowers = structure.beats.filter((beat) => beat.chapters === '1+').length;
    if (chapterGrowers > 1) warnings.push(`${structure.name}: more than one beat is marked 1+ (at most one is allowed).`);
    structures.push(structure);
  }
  const structureIds = new Set(structures.map((structure) => structure.id));
  for (const niche of niches) if (niche.defaultStructureId && structures.length && !structureIds.has(niche.defaultStructureId)) warnings.push(`${niche.name}: its default structure ${niche.defaultStructureId} was not found among the structures.`);

  let styles: VisualStyle[] = [];
  let variations: StyleVariation[] = [];
  if (files.stylesMaster) {
    const parsed = parseStyles(files.stylesMaster, files.stylesIndex || '', files.stylesVariations || '');
    styles = parsed.styles;
    variations = parsed.variations;
    if (!styles.length) warnings.push('MASTER_VISUAL_STYLES.md: no styles were found.');
    const noLine = styles.filter((style) => !style.line);
    if (noLine.length) warnings.push(`${noLine.length} style(s) have no look line: ${noLine.slice(0, 5).map((style) => style.id).join(', ')}${noLine.length > 5 ? ' ...' : ''}.`);
  }

  const extras: ExtraDefinition[] = [];
  for (const file of files.extras) {
    const extra = parseExtraFile(file.name, file.text);
    if (extra) extras.push(extra); else if (!/^(readme|_)/i.test(file.name)) warnings.push(`${file.name}: nothing was recognised as an extra, so it was skipped.`);
  }
  return { niches, structures, styles, variations, extras, frameRules: readme?.frame ?? null, warnings };
};

export type ApplyResult = { counts: ImportCounts; skipped: string[] };

/**
 * Writes an import bundle into the store. An item the user has edited (or created) in the app is left alone unless
 * `overwrite` is set, so importing again never undoes work done in the app.
 */
export const applyImportBundle = async (store: ScriptGenStore, bundle: ImportBundle, options: { overwrite?: boolean } = {}): Promise<ApplyResult> => {
  const counts: ImportCounts = { niches: 0, structures: 0, styles: 0, variations: 0, extras: 0 };
  const skipped: string[] = [];
  const keep = (existing: { edited: boolean; origin: string; name: string } | null): boolean => {
    if (!existing || options.overwrite) return false;
    if (existing.edited || existing.origin === 'user') { skipped.push(existing.name); return true; }
    return false;
  };
  for (const niche of bundle.niches) { if (keep(await store.niches.get(niche.id))) continue; await store.niches.put(niche); counts.niches += 1; }
  for (const structure of bundle.structures) { if (keep(await store.structures.get(structure.id))) continue; await store.structures.put(structure); counts.structures += 1; }
  for (const style of bundle.styles) { if (keep(await store.styles.get(style.id))) continue; await store.styles.put(style); counts.styles += 1; }
  for (const extra of bundle.extras) { if (keep(await store.extras.get(extra.id))) continue; await store.extras.put(extra); counts.extras += 1; }
  const settings = await store.getSettings();
  if (bundle.frameRules && (options.overwrite || settings.imports.length === 0)) settings.frameRules = bundle.frameRules;
  if (bundle.variations.length) {
    const known = new Set(settings.variations.map((variation) => variation.id));
    for (const variation of bundle.variations) {
      if (known.has(variation.id) && !options.overwrite) continue;
      settings.variations = [...settings.variations.filter((existing) => existing.id !== variation.id), variation];
      counts.variations += 1;
    }
  }
  await store.saveSettings(settings);
  return { counts, skipped };
};
