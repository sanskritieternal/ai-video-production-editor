// The upstream video-prompt guide as agent tools (UP-007): the guide with per-shot context, and saving prompts with the checklist.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createProjectAgentExecutor, type ProjectAgentState } from './projectAgentTools.ts';
import type { ShotPrompt } from '../types';

const make = () => {
  const shot = (n: number, extra: Partial<ShotPrompt> = {}): ShotPrompt => ({ shot: n, prompt: `p${n}`, description: `Mira opens the door ${n}`, characters: ['Mira'], environment: 'Hall', sceneNumber: 1, sceneShotNumber: n, shotLabel: `1.${n}`, ...extra });
  const state: ProjectAgentState = {
    storyBible: { logline: '', characters: [], plotBeats: '', script: '', productionGuidelines: '' },
    references: [{ id: 'c1', type: 'character', name: 'Mira', description: 'woman, 30s, grey coat', prompt: '', imageUrl: null, isGenerating: false, personalityNotes: 'guarded', gestureNotes: 'twists her ring' } as never],
    shotPrompts: [shot(1), shot(2, { voiceoverText: 'Stay here.' }), shot(3)], sceneWall: null, projectPath: null, projectName: 'Test', activePhase: 'script', activeWorkspace: 'PROJECT',
  };
  const executor = createProjectAgentExecutor({
    getState: () => state, setStoryBible: () => undefined,
    setReferences: (update) => { state.references = update(state.references); },
    setShotPrompts: (update) => { state.shotPrompts = update(state.shotPrompts); },
    setSceneWall: () => undefined, openPhase: async () => undefined, automation: async () => ({} as any), settle: async () => undefined,
    saveProject: async () => ({ folderPath: '/tmp/x', savedAt: 'now', name: 'Test' }), saveProjectAs: async () => ({ folderPath: '/tmp/y', savedAt: 'now', name: 'Test' }),
    newProject: async () => undefined, openProject: async () => undefined, loadImage: async () => ({ base64: '', mimeType: 'image/jpeg' }),
  });
  return { state, executor };
};

test('the guide returns the method and, per shot, the context with the character notes, the whole scene and the neighbours', async () => {
  const { executor } = make();
  const guideOnly = await executor.project_video_prompt_guide({}) as any;
  assert.match(guideOnly.guide, /ACTING TASK/);
  assert.equal(guideOnly.shots, undefined);
  const result = await executor.project_video_prompt_guide({ shots: [2, 99] }) as any;
  assert.match(result.shots[0].request, /Write the video prompt for shot 2/);
  assert.match(result.shots[0].request, /Mira: woman, 30s, grey coat/);
  assert.match(result.shots[0].request, /personality: guarded/);
  assert.match(result.shots[0].request, /physical habits: twists her ring/);
  assert.match(result.shots[0].request, /Dialogue in this shot:\n"Stay here\."/);
  assert.match(result.shots[0].request, /Previous shot \(continuity only\):\nMira opens the door 1/);
  assert.match(result.shots[0].request, /Next shot \(continuity only\):\nMira opens the door 3/);
  assert.match(result.shots[0].request, /1\.1: Mira opens the door 1\n1\.2: .*\n1\.3:/);
  assert.equal(result.shots[1].error, 'No such shot.');
});

test('saving video prompts stores them and returns the checklist issues; unknown shots are skipped', async () => {
  const { state, executor } = make();
  const saved = await executor.project_set_video_prompts({ prompts: [
    { shot: 2, motionPrompt: 'A stunning, cinematic masterpiece shot on ARRI Alexa. See previous shot.' },
    { shot: 3, motionPrompt: 'SCENE CONTEXT: Mira in the hall.\nACTION: she opens the door.\nACTING TASK — MIRA: gaze engaged in the task, natural blink.\nFinal frame: the door open, held 1 s.' },
    { shot: 42, motionPrompt: 'x' },
  ] }) as any;
  assert.equal(state.shotPrompts[1].motionPrompt?.startsWith('A stunning'), true);
  const first = saved.saved.find((entry: any) => entry.shot === 2);
  assert.ok(first.issues.some((issue: any) => issue.rule === 'wording'));
  assert.ok(first.issues.some((issue: any) => issue.rule === 'sealed'));
  assert.ok(first.issues.some((issue: any) => issue.rule === 'acting' && issue.severity === 'high'), 'a dialogue shot without an ACTING TASK');
  assert.equal(saved.saved.find((entry: any) => entry.shot === 3).structured, true);
  assert.deepEqual(saved.skipped, [42]);
  await assert.rejects(executor.project_set_video_prompts({ prompts: [{ shot: 99, motionPrompt: 'x' }] }), /None of those shot numbers/);
});
