// Step 5, check and package: the five files of a run, the generator's checker on all of them, and what the app's own package importer reads
// back from them (the proof that the package can be imported). Plain functions only (they run under node's test runner).

import { checkProject, summaryLine, type CheckContext } from './checker/index.ts';
import { customFiles } from './extraBuilder.ts';
import { chapterRuleLevel, packageWithExtras, youtubeWanted } from './extras.ts';
import { aliasRun } from './shots.ts';
import { parseProjectPackage, summarizeProjectPackage, type ProjectPackageSummary } from '../services/projectPackage.ts';
import type { ExtraDefinition, Run } from './types.ts';

export type PackageFile = { name: string; text: string };

export const FILE_NAMES = ['1_Brief.md', '2_Research.md', '3_Production_Bible.md', '4_Script.txt', '5_Shots.md'] as const;

export const YOUTUBE_NAME = 'Extras/YouTube_Metadata.md';

/**
 * The files of the package, in the generator's names; the YouTube file is there when the brief asks for it and it is written. Given the Library's extras,
 * the files of the extras made from the builder are added (for Export as folder and the file list); the importer is never given them.
 */
export const packageFiles = (run: Run, aliases?: Record<string, string>, extras: readonly ExtraDefinition[] = []): PackageFile[] => {
  const files = packageWithExtras(aliasRun(run, aliases));
  const texts = [files.brief, files.research, files.bible, files.script, files.shots];
  const out = FILE_NAMES.map((name, index) => ({ name: name as string, text: texts[index] ?? '' }));
  if (youtubeWanted(run) && files.youtube) out.push({ name: YOUTUBE_NAME, text: files.youtube });
  out.push(...customFiles(run, extras));
  return out;
};

export type PackageIssue = { level: 'error' | 'warning'; file: string; text: string };

const fileOf = (text: string): string => {
  const named = /^(1_Brief\.md|2_Research\.md|3_Production_Bible\.md|4_Script\.txt|5_Shots\.md|Extras\/YouTube_Metadata\.md)/.exec(text);
  if (named) return named[1];
  // Everything the checker says about one shot, the sound lines, the locks, the planned length and the beats belongs to the shots.
  return '5_Shots.md';
};

export type PackageReport = {
  summary: string;
  errors: PackageIssue[];
  warnings: PackageIssue[];
  /** What the app's importer reads from the files, or null when it read nothing. */
  imported: ProjectPackageSummary | null;
  importWarnings: string[];
};

/** The checker on the whole package, and the importer's read-back. */
export const packageReport = (run: Run, ctx: CheckContext): PackageReport => {
  const result = checkProject(packageWithExtras(run), ctx);
  const tag = (level: PackageIssue['level']) => (text: string): PackageIssue => ({ level, file: fileOf(text), text });
  const parsed = parseProjectPackage(packageFiles(run, ctx.presetAliases));
  const read = Object.keys(parsed.files).length > 0;
  const minLines = ctx.youtubeLimits?.chaptersMin;
  const errors = result.errors.filter((text) => chapterRuleLevel(run, text, minLines) === 'error');
  const warnings = [...result.warnings, ...result.errors.filter((text) => chapterRuleLevel(run, text, minLines) === 'warning')];
  return {
    summary: summaryLine(run.name, { ...result, errors, warnings }),
    errors: errors.map(tag('error')),
    warnings: warnings.map(tag('warning')),
    imported: read ? summarizeProjectPackage(parsed) : null,
    importWarnings: parsed.warnings,
  };
};

/** Step 5 is approved after step 4 and with no error left. */
export const approveCheck = (run: Run, ctx: CheckContext, now: string = new Date().toISOString()): Run => {
  if (![1, 2, 3, 4].every((step) => run.approved.includes(step))) throw new Error('Approve steps 1 to 4 first.');
  if (packageReport(run, ctx).errors.length) throw new Error('The package still has errors.');
  return { ...run, approved: [...new Set([...run.approved, 5])].sort((a, b) => a - b), step: Math.max(run.step, 5), updatedAt: now };
};

export const reopenCheck = (run: Run, now: string = new Date().toISOString()): Run => ({ ...run, approved: run.approved.filter((step) => step < 5), updatedAt: now });
