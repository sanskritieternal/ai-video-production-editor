// Runs one project from its script folder to finished media, for the autonomous queue.
//
// It drives the same project tools an external agent uses (project_open, project_import_package,
// project_generate*), so the editor behaves exactly as it does for the MCP push. Every step only
// does what is still missing, so a retry or a later run picks up where the last one stopped.

import type { AutonomousProjectResult } from './autonomousQueue.ts';

type Tools = Record<string, (args: any) => Promise<unknown>>;

export type AutonomousShot = { shot: number; imageUrl?: string; startFrameUrl?: string; videoUrl?: string };
export type AutonomousReference = { id: string; name?: string; imageUrl?: string };

export type AutonomousDeps = {
  tools: Tools;
  /** The open project's current data (read fresh each call). */
  getState: () => { projectPath: string | null; shotPrompts: AutonomousShot[]; references: AutonomousReference[] };
  /** Folder with 1_Brief.md … 5_Shots.md for this project, or null when none is linked. */
  scriptFolderFor: (projectPath: string) => string | null;
  /** Saves the generated files and a report into the output folder. */
  exportOutput: (info: { projectPath: string; scriptFolder: string; shots: AutonomousShot[]; references: AutonomousReference[]; log: string[] }) => Promise<void>;
  /** Resolves when the run may continue (waits while paused) and rejects when it was stopped. */
  checkpoint?: () => Promise<void>;
  /** Called before each step that still has work to do (Project Setup's "Pause for my OK": the caller may pause the run here, then the checkpoint waits). */
  beforeStep?: (step: { id: string; label: string; paid: boolean }) => Promise<void> | void;
  /** Shots per generation call; a failure then costs at most one chunk of progress. */
  chunkSize?: number;
  onProgress?: (message: string) => void;
};

/** Errors that would hit every project the same way, so the whole queue should hold. */
export const isFatalGenerationError = (message: string): boolean =>
  /insufficient (credits?|funds|balance)|out of credits|quota|billing|api[ -]?key|unauthori[sz]ed|forbidden|\b40[123]\b|payment required/i.test(message);

const errorText = (error: unknown) => (error instanceof Error ? error.message : String(error));
const hasFrame = (shot: AutonomousShot) => Boolean(shot.imageUrl || shot.startFrameUrl);

const failure = (error: string): AutonomousProjectResult => ({ ok: false, error, fatal: isFatalGenerationError(error) });

type ShotResult = { shot?: number; ok?: boolean; error?: string };
const failedShotMessages = (result: unknown): string[] => {
  const results = (result as { results?: ShotResult[] } | null)?.results;
  return Array.isArray(results) ? results.filter((entry) => entry && entry.ok === false).map((entry) => `shot ${entry.shot}: ${entry.error || 'failed'}`) : [];
};

const chunks = <T,>(items: T[], size: number): T[][] => {
  const out: T[][] = [];
  for (let index = 0; index < items.length; index += size) out.push(items.slice(index, index + size));
  return out;
};

export const runAutonomousProject = async (projectPath: string, deps: AutonomousDeps): Promise<AutonomousProjectResult> => {
  const { tools, getState } = deps;
  const size = Math.max(1, deps.chunkSize ?? 8);
  const log: string[] = [];
  const say = (message: string) => { log.push(message); deps.onProgress?.(message); };
  const checkpoint = async () => { await deps.checkpoint?.(); };
  const gate = async (id: string, label: string, paid: boolean) => { await deps.beforeStep?.({ id, label, paid }); await checkpoint(); };

  try {
    const scriptFolder = deps.scriptFolderFor(projectPath);
    if (!scriptFolder) return { ok: false, error: 'No script folder is linked to this project. Choose one for it and retry.' };

    say('Opening the project');
    await tools.project_open({ folderPath: projectPath });
    await checkpoint();

    if (getState().shotPrompts.length === 0) {
      await gate('script', 'Script: read the script folder', false);
      say('Importing the script folder');
      await tools.project_import_package({ folderPath: scriptFolder, apply: true });
      await tools.project_save({});
      if (getState().shotPrompts.length === 0) return { ok: false, error: `Nothing was imported from ${scriptFolder}. It needs the numbered script files (4_Script.txt, 5_Shots.md …).` };
    }
    await checkpoint();

    // 1. Reference images for the cast, locations and props.
    if (getState().references.some((ref) => !ref.imageUrl)) {
      await gate('concept', 'Concept: reference pictures', true);
      say('Generating reference images');
      await tools.project_generate({ task: 'concepts', wait: true });
      await tools.project_save({});
      const missing = getState().references.filter((ref) => !ref.imageUrl);
      if (missing.length) return failure(`${missing.length} reference image${missing.length === 1 ? '' : 's'} could not be made (${missing.slice(0, 3).map((ref) => ref.name || ref.id).join(', ')}).`);
    }
    await checkpoint();

    // 2. Storyboard frames, a few shots at a time.
    const needFrames = getState().shotPrompts.filter((shot) => !hasFrame(shot)).map((shot) => shot.shot);
    const frameErrors: string[] = [];
    if (needFrames.length > 0) await gate('storyboard', 'Storyboard: frames', true);
    for (const group of chunks(needFrames, size)) {
      await checkpoint();
      say(`Storyboard frames: shots ${group[0]}–${group[group.length - 1]}`);
      const result = await tools.project_generate_shot_images({ shots: group, wait: true });
      frameErrors.push(...failedShotMessages(result));
      await tools.project_save({});
      const fatal = frameErrors.find(isFatalGenerationError);
      if (fatal) return failure(fatal);
    }
    const noFrame = getState().shotPrompts.filter((shot) => !hasFrame(shot));
    if (noFrame.length) return failure(`${noFrame.length} shot${noFrame.length === 1 ? '' : 's'} have no storyboard frame. ${frameErrors.slice(0, 2).join('; ')}`.trim());

    // 3. Videos.
    const needVideo = getState().shotPrompts.filter((shot) => !shot.videoUrl).map((shot) => shot.shot);
    const videoErrors: string[] = [];
    if (needVideo.length > 0) await gate('filming', 'Filming: clips', true);
    for (const group of chunks(needVideo, size)) {
      await checkpoint();
      say(`Videos: shots ${group[0]}–${group[group.length - 1]}`);
      const result = await tools.project_generate_shot_videos({ shots: group, wait: true });
      videoErrors.push(...failedShotMessages(result));
      await tools.project_save({});
      const fatal = videoErrors.find(isFatalGenerationError);
      if (fatal) return failure(fatal);
    }
    const noVideo = getState().shotPrompts.filter((shot) => !shot.videoUrl);
    if (noVideo.length) return failure(`${noVideo.length} shot${noVideo.length === 1 ? '' : 's'} have no video. ${videoErrors.slice(0, 2).join('; ')}`.trim());

    // 4. Save the results next to the script.
    await gate('output', 'Save the output', false);
    say('Saving the output');
    const state = getState();
    await deps.exportOutput({ projectPath, scriptFolder, shots: state.shotPrompts, references: state.references, log });
    return true;
  } catch (error) {
    return failure(errorText(error));
  }
};
