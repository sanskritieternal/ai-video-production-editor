// Writes an export package into the open project's Export folder (plan 51, Phase 2A). The desktop app builds the package in a
// staging folder, checks every file, and only then swaps it in for the earlier package (electron/publish-files.js), so a failed
// export leaves the last good package untouched. Outside the desktop app there is no project folder, so the export says so
// instead of failing quietly.

import { buildPackage, resolveVideoName, type PackageInput } from './publishPackage.ts';

type PackageResult = {
  ok: boolean;
  folder: string;
  revision: number;
  files: Array<{ name: string; bytes: number; sha256: string }>;
  video: { name: string; bytes: number; mtimeMs: number; sha256: string } | null;
  kept: string[];
};

type ElectronBridge = {
  publishFiles?: {
    writePackage?: (payload: {
      folderPath: string;
      folder: string;
      files: Array<{ name: string; text: string }>;
      video?: { sourcePath: string; name: string };
    }) => Promise<PackageResult>;
  };
};

const bridge = (): ElectronBridge | undefined => (globalThis as { window?: { electron?: ElectronBridge } }).window?.electron;

export type WrittenPackage = {
  folder: string;
  /** Every file the package holds now (text files, the video, the manifest), as names inside the folder. */
  files: string[];
  video?: string;
  bytes?: number;
  /** The video's modified time when it was copied, for the receipt. */
  videoModifiedMs?: number;
  /** Which package revision the folder holds (counts up with each export). */
  revision: number;
  /** Files the owner added to the folder, which the export left alone. */
  kept: string[];
};

const REASONS: Array<[RegExp, string]> = [
  [/\b(EPERM|EACCES|EROFS)\b/, 'The app cannot write to this folder. Choose another folder or check its permissions.'],
  [/\bENOSPC\b/, 'The disk is full. Free some space, then export again.'],
  [/\bEBUSY\b/, 'A file in the package folder is open in another program. Close it, then export again.'],
  [/\b(ENAMETOOLONG)\b/, 'The folder path is too long. Move the project to a shorter path, then export again.'],
  [/\bENOENT\b/, 'The project folder or the chosen video is no longer there. Check it, then export again.'],
];

/**
 * Turns an error from the desktop app into a sentence an owner can act on. Electron wraps every failure as
 * "Error invoking remote method 'publish:...': Error: <message>", and file errors carry a system code and a temporary path
 * (".staging-youtube-XXXXXX"). The prefix is removed, a known system code becomes a plain sentence, and any other message
 * is kept as it is. The raw text is written to the console, so nothing is lost for a bug report.
 */
export const plainPublishError = (error: unknown, fallback = 'The package could not be written.'): string => {
  const raw = error instanceof Error ? error.message : typeof error === 'string' ? error : '';
  if (!raw.trim()) return fallback;
  const text = raw.replace(/^\s*(?:Uncaught\s+)?Error invoking remote method '[^']*':\s*(?:\w*Error:\s*)?/, '').trim();
  const known = REASONS.find(([pattern]) => pattern.test(text));
  if (!known) return text || fallback;
  // The earlier package is never touched by a failed export; say so when our own text did.
  return /unchanged/i.test(text) ? `${known[1]} The earlier package is unchanged.` : known[1];
};

/** True when the desktop app can write a package into a project folder. */
export const canWritePackages = (): boolean => Boolean(bridge()?.publishFiles?.writePackage);

/**
 * Writes the text files and copies the video into `<project>/Export/<platform>` as one step: the package is made aside, checked,
 * and swapped in. Throws with a plain reason on failure; the earlier package is then exactly as it was. Files the owner added
 * to the folder are kept; files an earlier export wrote and this one no longer has (a removed title, an older video) are removed.
 */
export const writePackage = async (folderPath: string | undefined, input: PackageInput & { videoPath?: string }): Promise<WrittenPackage> => {
  if (!folderPath) throw new Error('Save the project first: a package is written into its folder.');
  const write = bridge()?.publishFiles?.writePackage;
  if (!write) throw new Error('Packages can only be written in the desktop app.');
  const { folder, files } = buildPackage(input);
  let result: PackageResult;
  try {
    result = await write({
      folderPath,
      folder,
      files: files.map((file) => ({ name: file.relativePath.slice(folder.length + 1), text: file.text })),
      ...(input.videoPath ? { video: { sourcePath: input.videoPath, name: resolveVideoName(input.videoPath) } } : {}),
    });
  } catch (error) {
    console.warn('[publish] writePackage failed:', error);
    throw new Error(plainPublishError(error));
  }
  return {
    folder,
    files: [...result.files.map((file) => file.name), 'package-manifest.json'],
    video: result.video?.name,
    bytes: result.video?.bytes,
    videoModifiedMs: result.video?.mtimeMs,
    revision: result.revision,
    kept: result.kept,
  };
};
