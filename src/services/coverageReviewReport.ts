// The in-app Coverage review (audit B-010, B-011): the Director's scene-by-scene coverage review, the camera direction notes between
// neighbouring shots, and the choices of each shot that work against each other, in one report. The same checks the agent tools run; nothing
// is sent to a model and nothing is changed.
import type { ReferenceItem, ShotPrompt } from '../types';
import { reviewStoryboard } from '../utils/directorAgent.ts';
import { cameraDirectionWarnings } from './cameraLint.ts';
import { knowledgeConflicts } from '../knowledge/registry.ts';
import { findContinuityDefects, withoutOverrides, type ContinuityDefect } from './continuityDefects.ts';

export type CoverageReviewReport = {
  scenes: Array<{ sceneNumber: number; slugline: string; shotCount: number; targetShots: number; issues: string[] }>;
  orphanShots: number[];
  cameraNotes: string[];
  shotConflicts: Array<{ shot: number; severity: 'avoid' | 'check'; message: string }>;
  /** Specific things that went wrong between shots (a costume change, a missing reference picture ...), without the ones marked as intended. */
  continuity: ContinuityDefect[];
  /** Number of things to look at, all kinds together. */
  total: number;
};

export const buildCoverageReview = (script: string, shots: ShotPrompt[], references: ReferenceItem[], format?: string, overrides: readonly string[] = []): CoverageReviewReport => {
  const review = script.trim() ? reviewStoryboard(script, shots, references, format) : { scenes: [], orphanShots: [] as number[] };
  const scenes = review.scenes.filter((scene) => !scene.ok).map(({ sceneNumber, slugline, shotCount, targetShots, issues }) => ({ sceneNumber, slugline, shotCount, targetShots, issues }));
  const cameraNotes = cameraDirectionWarnings(shots.map((shot) => ({
    id: shot.shot, sceneNumber: shot.sceneNumber, sceneShotNumber: shot.sceneShotNumber, shotNumber: shot.shot,
    cameraMovementPreset: shot.cameraMovementPreset, shotTypePresetId: shot.shotTypePresetId,
    screenSideId: shot.screenSideId, eyelinePresetId: shot.eyelinePresetId, characters: shot.characters, cameraAngle: shot.cameraAngle,
  }))).map((warning) => warning.text);
  const shotConflicts = shots.flatMap((shot) => knowledgeConflicts({
    shotType: shot.shotTypePresetId, lighting: shot.lightingPresetId, lens: shot.lensPresetId, movement: shot.cameraMovementPreset,
    composition: shot.compositionPresetId, weather: shot.weatherPresetId, eyeline: shot.eyelinePresetId, screenSide: shot.screenSideId,
  }).map((conflict) => ({ shot: shot.shot, severity: conflict.severity, message: conflict.message })));
  const continuity = withoutOverrides(findContinuityDefects(shots, references), overrides);
  const total = scenes.reduce((sum, scene) => sum + scene.issues.length, 0) + review.orphanShots.length + cameraNotes.length + shotConflicts.length + continuity.length;
  return { scenes, orphanShots: review.orphanShots, cameraNotes, shotConflicts, continuity, total };
};
