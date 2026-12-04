// Reads the old generator folder through the desktop app (the same folder calls the script package import uses), then hands
// the text to importers.ts. Nothing here writes to the folder.
import { buildImportBundle, type FolderFiles, type ImportBundle } from './importers.ts';

type Entry = { name: string; path: string; isDir: boolean; size: number };
type Bridge = {
  selectFolder: () => Promise<string | null>;
  listDir: (payload: { dirPath: string }) => Promise<{ ok: boolean; entries?: Entry[]; error?: string }>;
  readFile: (payload: { filePath: string }) => Promise<Uint8Array>;
};

const bridge = (): Bridge | null => {
  const electron = (typeof window !== 'undefined' ? (window as any).electron : null) as any;
  const listDir = electron?.mediaBrowse?.listDir;
  const readFile = electron?.project?.readFile;
  const selectFolder = electron?.project?.selectFolder;
  return listDir && readFile && selectFolder ? { listDir, readFile, selectFolder } : null;
};

export const folderImportAvailable = (): boolean => bridge() !== null;

/** Where the generator folder lived when the Library was first filled; "Import from D:" on a Library tab looks here unless an earlier import used another folder. */
export const DEFAULT_GENERATOR_FOLDER = 'D:\\AI Video Production Editor Script Generator Main Files';

/** The folder could not be listed: it is not there, or the drive is not. The Library is untouched. */
export class GeneratorFolderMissing extends Error {
  folder: string;
  constructor(folder: string, detail?: string) {
    super(`The folder ${folder} is not there or cannot be read${detail ? ` (${detail})` : ''}.`);
    this.name = 'GeneratorFolderMissing';
    this.folder = folder;
  }
}

export const chooseGeneratorFolder = async (): Promise<string | null> => {
  const api = bridge();
  if (!api) throw new Error('Importing the old folder needs the desktop app.');
  return api.selectFolder();
};

const MAX_FILE = 5_000_000;
const MARKDOWN = /\.(md|markdown)$/i;

export type FolderRead = { folder: string; bundle: ImportBundle; found: string[]; missing: string[] };

/** Reads Niches, Structures, Visual_Styles and Extras from the chosen folder and builds the import bundle (nothing is saved yet). */
export const readGeneratorFolder = async (folder: string): Promise<FolderRead> => {
  const api = bridge();
  if (!api) throw new Error('Importing the old folder needs the desktop app.');
  const decode = async (path: string) => new TextDecoder('utf-8').decode(await api.readFile({ filePath: path }));
  const top = await api.listDir({ dirPath: folder });
  if (!top.ok) throw new GeneratorFolderMissing(folder, top.error);
  const entries = top.entries || [];
  const sub = (name: string) => entries.find((entry) => entry.isDir && entry.name.toLowerCase() === name.toLowerCase());

  const readMarkdown = async (dir: Entry | undefined): Promise<Array<{ name: string; text: string }>> => {
    if (!dir) return [];
    const listing = await api.listDir({ dirPath: dir.path });
    if (!listing.ok) return [];
    const out: Array<{ name: string; text: string }> = [];
    for (const entry of listing.entries || []) {
      if (entry.isDir || !MARKDOWN.test(entry.name) || entry.size > MAX_FILE) continue;
      out.push({ name: entry.name, text: await decode(entry.path) });
    }
    return out;
  };

  const found: string[] = [];
  const missing: string[] = [];
  const note = (name: string, present: boolean) => { (present ? found : missing).push(name); };

  const nichesDir = sub('Niches');
  const structuresDir = sub('Structures');
  const stylesDir = sub('Visual_Styles');
  const extrasDir = sub('Extras');
  note('Niches', Boolean(nichesDir)); note('Structures', Boolean(structuresDir)); note('Visual_Styles', Boolean(stylesDir)); note('Extras', Boolean(extrasDir));
  if (found.length === 0) throw new Error('None of the folders Niches, Structures, Visual_Styles or Extras were found here. Choose the generator folder itself.');

  const niches = await readMarkdown(nichesDir);
  const structuresAll = await readMarkdown(structuresDir);
  const styleFiles = await readMarkdown(stylesDir);
  const extras = await readMarkdown(extrasDir);
  const pick = (name: string) => styleFiles.find((file) => file.name.toLowerCase() === name.toLowerCase())?.text;
  const files: FolderFiles = {
    niches,
    structures: structuresAll,
    structuresReadme: structuresAll.find((file) => /^readme\.md$/i.test(file.name))?.text,
    stylesMaster: pick('MASTER_VISUAL_STYLES.md'),
    stylesIndex: pick('STYLE_INDEX_1000.md'),
    stylesVariations: pick('STYLES_101_to_1000.md'),
    extras,
  };
  const bundle = buildImportBundle(files);
  if (stylesDir && !files.stylesMaster) bundle.warnings.push('Visual_Styles has no MASTER_VISUAL_STYLES.md, so no styles were read.');
  return { folder, bundle, found, missing };
};

export type ProjectFolderRead = { folder: string; name: string; files: import('./checker/core.ts').ProjectFiles; found: string[]; missing: string[] };

const PROJECT_FILES: Array<[keyof import('./checker/core.ts').ProjectFiles, string]> = [
  ['brief', '1_Brief.md'], ['research', '2_Research.md'], ['bible', '3_Production_Bible.md'], ['script', '4_Script.txt'], ['shots', '5_Shots.md'],
];

/** Reads the five project files (and Extras/YouTube_Metadata.md when there) from a project folder, for the checker. Nothing is written. */
export const readProjectFolder = async (folder: string): Promise<ProjectFolderRead> => {
  const api = bridge();
  if (!api) throw new Error('Checking a folder needs the desktop app.');
  const decode = async (path: string) => new TextDecoder('utf-8').decode(await api.readFile({ filePath: path }));
  const top = await api.listDir({ dirPath: folder });
  if (!top.ok) throw new Error(top.error || `Could not read ${folder}.`);
  const entries = top.entries || [];
  const files: import('./checker/core.ts').ProjectFiles = {};
  const found: string[] = [];
  const missing: string[] = [];
  for (const [key, name] of PROJECT_FILES) {
    const entry = entries.find((candidate) => !candidate.isDir && candidate.name.toLowerCase() === name.toLowerCase());
    if (entry && entry.size <= MAX_FILE) { files[key] = await decode(entry.path); found.push(name); } else missing.push(name);
  }
  const extras = entries.find((entry) => entry.isDir && entry.name.toLowerCase() === 'extras');
  if (extras) {
    const inner = await api.listDir({ dirPath: extras.path });
    const sheet = (inner.entries || []).find((entry) => !entry.isDir && entry.name.toLowerCase() === 'youtube_metadata.md' && entry.size <= MAX_FILE);
    if (sheet) { files.youtube = await decode(sheet.path); found.push('Extras/YouTube_Metadata.md'); }
  }
  if (found.length === 0) throw new Error('None of 1_Brief.md, 2_Research.md, 3_Production_Bible.md, 4_Script.txt or 5_Shots.md were found here. Choose the project folder itself.');
  const name = folder.split(/[\/]/).filter(Boolean).pop() || folder;
  return { folder, name, files, found, missing };
};
