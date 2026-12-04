// Step 2 of a run, bringing in what the open project's Research page already holds (APP-250, mockup 03: "You can import notes from the
// app's existing Research page into the sources list"). Plain functions only (they run under node's test runner).
//
// The Research page keeps two things in the project: saved source links (researchSources: a link, a title, notes and tags) and reports
// (researchReports: a query, an overview, key findings and the search hits it found). The wizard's research is a different shape: sources with
// ids (S1, S2 ...), a reason each is trusted and a tick "I opened it", with facts that rest on them. So:
//  - a saved source and a web or news hit of a report become SOURCES (the next free S id, never ticked: a person opens the link and ticks it);
//  - a report's overview and key findings become a NOTE: text that steers the research draft as leads, never a fact and never written into
//    2_Research.md (a fact needs a source a person checked).
// Image hits are not sources of a fact and are left out.

import { isRealLookingUrl, nextId, normalizeTags, sameLinkKey, sourceTypeOfUrl } from './research.ts';
import type { Research, ResearchSource } from './types.ts';
import type { ProjectResearchReport, ResearchHit, ResearchSourceLink } from '../types.ts';

/** What the open project holds on its Research page (the parts of its story bible this reads). */
export type ProjectResearchData = { reports?: ProjectResearchReport[]; sources?: ResearchSourceLink[] };

/** A report's note is cut at this many characters (a long report would crowd the research draft); the screen says when it was cut. */
export const NOTE_MAX_CHARS = 1200;
/** Most notes a run keeps. */
export const NOTES_MAX = 12;
/** Most web hits and most news hits taken from one report (the Research page asks the search for about this many). */
export const HITS_PER_KIND = 8;
/** Most source rows offered at once. */
export const OFFER_MAX_SOURCES = 80;

export type ImportSourceOffer = {
  /** The link written one way, so the same page is one row. */
  key: string;
  origin: 'saved' | 'web' | 'news';
  url: string;
  title: string;
  why: string;
  tags: string;
  /** Where it comes from, in words: "Saved on the Research page" or `Report "moon phases", web result`. */
  from: string;
  /** The wizard already has a source with this link. */
  already: boolean;
};

export type ImportNoteOffer = {
  /** The report's id. */
  key: string;
  from: string;
  text: string;
  findings: number;
  /** The text was cut at NOTE_MAX_CHARS. */
  shortened: boolean;
  already: boolean;
};

export type ImportOffer = {
  sources: ImportSourceOffer[];
  notes: ImportNoteOffer[];
  reports: number;
  savedSources: number;
  /** Search results and saved sources whose link is not a usable web address (left out). */
  unusableLinks: number;
  /** Source rows beyond OFFER_MAX_SOURCES that are not shown. */
  notShown: number;
};

const clean = (value: unknown, max: number): string => (typeof value === 'string' ? value.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max) : '');
const day = (value: string | undefined): string => (value || '').slice(0, 10);

/** The report as one note, or null when it holds neither an overview nor a finding. */
export const noteOfReport = (report: ProjectResearchReport): { text: string; findings: number; shortened: boolean } | null => {
  const query = clean(report.query, 120) || 'untitled';
  const date = day(report.createdAt);
  const overview = (report.overview ?? []).map((line) => clean(line, 600)).filter(Boolean).slice(0, 3).join(' ');
  const findings = (report.keyFindings ?? []).map((line) => clean(line, 300)).filter(Boolean);
  if (!overview && !findings.length) return null;
  const body = [overview ? `Overview: ${overview}` : '', findings.length ? `Key findings: ${findings.map((line, index) => `${index + 1}. ${line}`).join(' ')}` : ''].filter(Boolean).join(' ');
  const full = `Research page report "${query}"${date ? ` (${date})` : ''}: ${body}`;
  if (full.length <= NOTE_MAX_CHARS) return { text: full, findings: findings.length, shortened: false };
  const cut = full.slice(0, NOTE_MAX_CHARS - 1);
  const atWord = cut.lastIndexOf(' ');
  return { text: `${(atWord > NOTE_MAX_CHARS * 0.6 ? cut.slice(0, atWord) : cut).trimEnd()}…`, findings: findings.length, shortened: true };
};

/** What the project's Research page can give the run: source rows and notes, each marked when the run already has it. */
export const offerFromProject = (research: Research, data: ProjectResearchData | null | undefined): ImportOffer => {
  const reports = [...(data?.reports ?? [])].sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  const saved = data?.sources ?? [];
  const have = new Set(research.sources.filter((source) => source.url.trim()).map((source) => sameLinkKey(source.url)));
  const seen = new Set<string>();
  const sources: ImportSourceOffer[] = [];
  let unusableLinks = 0;
  const add = (offer: Omit<ImportSourceOffer, 'key' | 'already'>): void => {
    if (!isRealLookingUrl(offer.url)) { unusableLinks += 1; return; }
    const key = sameLinkKey(offer.url);
    if (seen.has(key)) return;
    seen.add(key);
    sources.push({ ...offer, key, already: have.has(key) });
  };
  for (const link of saved) {
    add({
      origin: 'saved', url: (link.url || '').trim(), title: clean(link.title, 160), why: clean(link.notes, 240) || "Saved on the project's Research page; say why it can be trusted.",
      tags: normalizeTags((link.tags ?? []).join(', ')), from: 'Saved on the Research page',
    });
  }
  for (const report of reports) {
    const label = `Report "${clean(report.query, 60) || 'untitled'}"`;
    const take = (hits: ResearchHit[] | undefined, origin: 'web' | 'news'): void => {
      for (const hit of (hits ?? []).slice(0, HITS_PER_KIND)) {
        add({ origin, url: (hit.url || '').trim(), title: clean(hit.title, 160), why: clean(hit.snippet, 240) || (hit.source ? `Found by the Research page's search (${clean(hit.source, 60)}).` : `Found by the Research page's search; say why it can be trusted.`), tags: '', from: `${label}, ${origin} result` });
      }
    };
    take(report.webHits, 'web');
    take(report.newsHits, 'news');
  }
  const notes: ImportNoteOffer[] = [];
  const kept = new Set((research.notes ?? []).map((note) => note.trim()));
  for (const report of reports) {
    const note = noteOfReport(report);
    if (note) notes.push({ key: report.id, from: `Report "${clean(report.query, 60) || 'untitled'}"${day(report.createdAt) ? ` (${day(report.createdAt)})` : ''}`, text: note.text, findings: note.findings, shortened: note.shortened, already: kept.has(note.text.trim()) });
  }
  const shown = sources.slice(0, OFFER_MAX_SOURCES);
  return { sources: shown, notes, reports: reports.length, savedSources: saved.length, unusableLinks, notShown: sources.length - shown.length };
};

export type ImportResult = {
  research: Research;
  /** The ids given to the new sources, in order. */
  addedSources: string[];
  /** Picked sources that turned out to be in the run already (the link was added meanwhile) or whose link is not usable. */
  skippedSources: number;
  addedNotes: number;
  /** Picked notes the run already had, or that did not fit once the run holds NOTES_MAX. */
  skippedNotes: number;
  /** Added notes that were cut at NOTE_MAX_CHARS. */
  shortenedNotes: number;
};

/**
 * Adds the picked rows of an offer to the research. A source gets the next free id (the ids of the facts count too), starts unchecked,
 * and is not added twice; a note is added once. The research given is not changed.
 */
export const importFromProject = (research: Research, offer: ImportOffer, pickedSources: string[], pickedNotes: string[]): ImportResult => {
  const sources = [...research.sources];
  const notes = [...(research.notes ?? [])];
  const addedSources: string[] = [];
  let skippedSources = 0;
  let addedNotes = 0;
  let skippedNotes = 0;
  let shortenedNotes = 0;
  for (const row of offer.sources.filter((candidate) => pickedSources.includes(candidate.key))) {
    if (!isRealLookingUrl(row.url) || sources.some((source) => source.url.trim() && sameLinkKey(source.url) === row.key)) { skippedSources += 1; continue; }
    const id = nextId('S', [...sources.map((source) => source.id), ...research.facts.map((fact) => fact.id)]);
    const added: ResearchSource = { id, url: row.url, title: row.title || row.url, type: sourceTypeOfUrl(row.url), why: row.why, tags: row.tags, checked: false };
    sources.push(added);
    addedSources.push(id);
  }
  for (const row of offer.notes.filter((candidate) => pickedNotes.includes(candidate.key))) {
    if (notes.some((note) => note.trim() === row.text.trim()) || notes.length >= NOTES_MAX) { skippedNotes += 1; continue; }
    notes.push(row.text);
    addedNotes += 1;
    if (row.shortened) shortenedNotes += 1;
  }
  return { research: { ...research, sources, ...(notes.length ? { notes } : {}) }, addedSources, skippedSources, addedNotes, skippedNotes, shortenedNotes };
};

/** One plain sentence about what an import did. */
export const describeImport = (result: ImportResult): string => {
  const parts: string[] = [];
  if (result.addedSources.length) parts.push(`${result.addedSources.length} source${result.addedSources.length === 1 ? '' : 's'} (${result.addedSources.length === 1 ? result.addedSources[0] : `${result.addedSources[0]} to ${result.addedSources[result.addedSources.length - 1]}`}), none ticked as opened`);
  if (result.addedNotes) parts.push(`${result.addedNotes} note${result.addedNotes === 1 ? '' : 's'} for the research draft${result.shortenedNotes ? ` (${result.shortenedNotes} cut to ${NOTE_MAX_CHARS} characters)` : ''}`);
  const skipped = result.skippedSources + result.skippedNotes;
  const head = parts.length ? `Added ${parts.join(' and ')}.` : 'Nothing was added.';
  return skipped ? `${head} ${skipped} already there or not usable.` : head;
};
