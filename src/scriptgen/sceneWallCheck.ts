// Step 7: is the Scene Wall switched on in the project? The app reads it from the project's own state; it never switches it on itself.
// The rule is the one the app uses for its Scene Wall page: a Scene Wall exists and is not marked off.
import type { ProjectPackageState } from '../services/projectPackage.ts';

export type SceneWallCheck = { on: boolean; text: string };

/** "Scene Wall: on", or "Scene Wall: off, turn it on in the project". */
export const sceneWallCheck = (state: Pick<ProjectPackageState, 'sceneWall'> | null | undefined): SceneWallCheck => {
  const wall = state?.sceneWall;
  const on = Boolean(wall && wall.enabled !== false);
  return { on, text: on ? 'Scene Wall: on' : 'Scene Wall: off, turn it on in the project' };
};
