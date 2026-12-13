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
  const result = await write({
    folderPath,
    folder,
    files: files.map((file) => ({ name: file.relativePath.slice(folder.length + 1), text: file.text })),
    ...(input.videoPath ? { video: { sourcePath: input.videoPath, name: resolveVideoName(input.videoPath) } } : {}),
  });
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
