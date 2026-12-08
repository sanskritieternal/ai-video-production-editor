// Writes an export package into the open project's Export folder (plan 51, Phase 2A). The text files go through the project file
// call; the video is copied by the file step in the desktop app. Outside the desktop app there is no project folder, so the
// export says so instead of failing quietly.

import { buildPackage, videoTarget, type PackageInput } from './publishPackage.ts';

type ElectronBridge = {
  project?: {
    writeProjectFile?: (payload: { folderPath: string; relativePath: string; data: string; encoding: 'utf8' }) => Promise<unknown>;
  };
  publishFiles?: {
    copyIntoProject?: (payload: { folderPath: string; sourcePath: string; relativePath: string }) => Promise<{ ok: boolean; bytes: number }>;
  };
};

const bridge = (): ElectronBridge | undefined => (globalThis as { window?: { electron?: ElectronBridge } }).window?.electron;
const writer = () => bridge()?.project?.writeProjectFile;

export type WrittenPackage = { folder: string; files: string[]; video?: string; bytes?: number };

/** True when the desktop app can write into a project (a saved project folder and the file calls). */
export const canWritePackages = (): boolean => Boolean(writer() && bridge()?.publishFiles?.copyIntoProject);

/**
 * Writes the text files and copies the video into `<project>/Export/<platform>`. Throws with a plain reason on failure, and writes
 * nothing when the project folder is missing. The package is written again each time (it replaces the earlier files).
 */
export const writePackage = async (folderPath: string | undefined, input: PackageInput & { videoPath?: string }): Promise<WrittenPackage> => {
  if (!folderPath) throw new Error('Save the project first: a package is written into its folder.');
  const api = bridge();
  const write = writer();
  if (!write || !api?.publishFiles?.copyIntoProject) throw new Error('Packages can only be written in the desktop app.');
  const { folder, files } = buildPackage(input);
  for (const file of files) {
    await write({ folderPath, relativePath: file.relativePath, data: file.text, encoding: 'utf8' });
  }
  if (!input.videoPath) return { folder, files: files.map((file) => file.relativePath) };
  const target = videoTarget(input.platform, input.videoPath);
  const copied = await api.publishFiles.copyIntoProject({ folderPath, sourcePath: input.videoPath, relativePath: target });
  return { folder, files: files.map((file) => file.relativePath), video: target, bytes: copied.bytes };
};
