import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeProjectAudioPolicies } from './audioPolicy.ts';
import { normalizeProjectMusicSources } from './musicSource.ts';
import { mayHaveModelMusic, musicConflicts } from './musicDetection.ts';

const none = normalizeProjectAudioPolicies(undefined, undefined);

test('a clip may have the model\'s music when it has sound and the policy lets the model make music', () => {
  assert.equal(mayHaveModelMusic({ videoUrl: 'a.mp4' }, none), true);
  assert.equal(mayHaveModelMusic({ videoUrl: 'a.mp4' }, normalizeProjectAudioPolicies('model-audio', undefined)), true);
});

test('no clip, a removed sound, or a prompt that asked for no music: no model music', () => {
  assert.equal(mayHaveModelMusic({ videoUrl: undefined }, none), false);
  assert.equal(mayHaveModelMusic({ videoUrl: 'a.mp4', audioRemoved: true }, none), false);
  assert.equal(mayHaveModelMusic({ videoUrl: 'a.mp4', filmedNoMusic: true }, none), false);
});

test('each Sound policy that allows no music, or no sound at all, means no model music', () => {
  for (const policy of ['narration-only', 'ambience-only', 'silent', 'dialogue-only', 'no-music']) {
    assert.equal(mayHaveModelMusic({ videoUrl: 'a.mp4' }, normalizeProjectAudioPolicies(policy, undefined)), false, policy);
  }
  // the shot's own policy and its scene's count too
  assert.equal(mayHaveModelMusic({ videoUrl: 'a.mp4', sceneNumber: 2 }, normalizeProjectAudioPolicies('model-audio', { '2': 'silent' })), false);
  assert.equal(mayHaveModelMusic({ videoUrl: 'a.mp4', audioPolicy: 'no-music' }, normalizeProjectAudioPolicies('model-audio', undefined)), false);
});

test('the list holds only shots that build from a music cue and may already have model music', () => {
  const sources = normalizeProjectMusicSources('cues', { '2': 'model' });
  const shots = [
    { shot: 1, videoUrl: 'a.mp4', sceneNumber: 1, musicCue: ' soft piano ' },
    { shot: 2, videoUrl: 'b.mp4', sceneNumber: 2, musicCue: 'drums' },
    { shot: 3, videoUrl: 'c.mp4', sceneNumber: 1, musicCue: '', sfxCue: 'wind' },
    { shot: 4, videoUrl: 'd.mp4', sceneNumber: 1, musicCue: 'strings', audioRemoved: true },
    { shot: 5, videoUrl: 'e.mp4', sceneNumber: 1, musicCue: 'choir', filmedNoMusic: true },
    { shot: 6, sceneNumber: 1, musicCue: 'not filmed' },
    { shot: 7, videoUrl: 'g.mp4', sceneNumber: 1, musicCue: 'bass', musicSource: 'none' as const },
  ];
  assert.deepEqual(musicConflicts(shots, none, sources), [{ shot: 1, cue: 'soft piano' }]);
  // with the film on "model's own", nothing is asked
  assert.deepEqual(musicConflicts(shots, none, normalizeProjectMusicSources('model', undefined)), []);
});
