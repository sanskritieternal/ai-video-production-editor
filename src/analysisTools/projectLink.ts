/**
 * What the breakdown needs from the open project to "Send to a project": the same four parts the package importer works on
 * (src/services/projectPackage.ts), and the setters App already has. Optional on the workspace: without it the tool still exports.
 */
import type React from 'react';
import type { ReferenceItem, SceneWallState, ShotPrompt, StoryBible } from '../types';

export type ProjectLink = {
  storyBible: StoryBible;
  setStoryBible: React.Dispatch<React.SetStateAction<StoryBible>>;
  references: ReferenceItem[];
  setReferences: React.Dispatch<React.SetStateAction<ReferenceItem[]>>;
  shotPrompts: ShotPrompt[];
  setShotPrompts: React.Dispatch<React.SetStateAction<ShotPrompt[]>>;
  sceneWall: SceneWallState | null;
  setSceneWall: (next: SceneWallState) => void;
};

/** Where the shots of a breakdown go in a project that already has shots: after the last shot, in a new scene, so nothing is replaced. */
export const nextNumbers = (shots: ReadonlyArray<{ shot?: number; sceneNumber?: number }>): { firstShotNumber: number; sceneNumber: number } => {
  const lastShot = shots.reduce((max, shot) => Math.max(max, Number.isFinite(shot.shot) ? Number(shot.shot) : 0), 0);
  const lastScene = shots.reduce((max, shot) => Math.max(max, Number.isFinite(shot.sceneNumber) ? Number(shot.sceneNumber) : 0), 0);
  return { firstShotNumber: lastShot + 1, sceneNumber: lastScene + 1 };
};
