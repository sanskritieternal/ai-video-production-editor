import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AUDIO_POLICIES, applyAudioPolicyToPrompt, audioPolicyEffects, changeProjectAudioPolicy, changeSceneAudioPolicy, getProjectAudioPolicies, normalizeProjectAudioPolicies,
  resolveAudioPolicy, setProjectAudioPolicies, subscribeAudioPolicies,
} from './audioPolicy.ts';

test('the most specific audio policy wins: shot, then scene, then project', () => {
  const project = normalizeProjectAudioPolicies('no-music', { '2': 'silent' });
  assert.deepEqual(resolveAudioPolicy({ sceneNumber: 1 }, project), { policy: 'no-music', source: 'project' });
  assert.deepEqual(resolveAudioPolicy({ sceneNumber: 2 }, project), { policy: 'silent', source: 'scene' });
  assert.deepEqual(resolveAudioPolicy({ sceneNumber: 2, audioPolicy: 'dialogue-only' }, project), { policy: 'dialogue-only', source: 'shot' });
  // a shot set to auto does not override: it follows its scene
  assert.deepEqual(resolveAudioPolicy({ sceneNumber: 2, audioPolicy: 'auto' }, project), { policy: 'silent', source: 'scene' });
  assert.deepEqual(resolveAudioPolicy({}, normalizeProjectAudioPolicies(undefined, undefined)), { policy: 'auto', source: 'default' });
  assert.deepEqual(resolveAudioPolicy(null, project), { policy: 'no-music', source: 'project' });
});

test('saved values are cleaned: unknown policies are dropped', () => {
  const project = normalizeProjectAudioPolicies('loud', { '1': 'silent', '2': 'wobble', '3': 'auto', '4': 5 });
  assert.equal(project.global, 'auto');
  assert.deepEqual(project.scenes, { '1': 'silent' });
  assert.deepEqual(normalizeProjectAudioPolicies('silent', [1]).scenes, {});
});

test('Ambience only lets the model make room sound and effects, with no voice and no music', () => {
  const fx = audioPolicyEffects('ambience-only');
  assert.equal(fx.allowModelAudio, true);
  assert.equal(fx.music, false);
  assert.match(fx.promptSuffix, /no speech, no voice-over, no music/);
  assert.ok(AUDIO_POLICIES.some((entry) => entry.id === 'ambience-only' && /may still contain some music/.test(entry.label)), 'the dropdown says it cannot be forced');
  assert.deepEqual(normalizeProjectAudioPolicies('ambience-only', { '2': 'ambience-only', '3': 'loud' }), { global: 'ambience-only', scenes: { '2': 'ambience-only' } });
});

test('only the policies that leave music to the model say so', () => {
  const withMusic = AUDIO_POLICIES.filter((entry) => audioPolicyEffects(entry.id).music).map((entry) => entry.id);
  assert.deepEqual(withMusic, ['auto', 'model-audio']);
});

test('each policy says whether the model may make sound and what the prompt adds', () => {
  assert.equal(audioPolicyEffects('silent').allowModelAudio, false);
  assert.equal(audioPolicyEffects('narration-only').allowModelAudio, false);
  assert.equal(audioPolicyEffects('dialogue-only').allowModelAudio, true);
  assert.match(audioPolicyEffects('no-music').promptSuffix, /No music/);
  assert.equal(audioPolicyEffects('auto').promptSuffix, '');
  assert.equal(audioPolicyEffects('auto').allowModelAudio, true);
});

test('the prompt gets the policy sentence once', () => {
  const effects = audioPolicyEffects('no-music');
  const once = applyAudioPolicyToPrompt('A man walks.', effects);
  assert.equal(once, 'A man walks. No music, no score.');
  assert.equal(applyAudioPolicyToPrompt(once, effects), once);
  assert.equal(applyAudioPolicyToPrompt('A man walks.', audioPolicyEffects('auto')), 'A man walks.');
  assert.equal(applyAudioPolicyToPrompt('', effects), 'No music, no score.');
});

test('the store tells listeners only about real changes and who made them', () => {
  setProjectAudioPolicies(undefined, undefined);
  const seen: string[] = [];
  const stop = subscribeAudioPolicies((value, source) => seen.push(`${source}:${value.global}:${Object.keys(value.scenes).join(',')}`));
  setProjectAudioPolicies('silent', { '1': 'no-music' });
  setProjectAudioPolicies('silent', { '1': 'no-music' });
  changeProjectAudioPolicy('dialogue-only');
  changeSceneAudioPolicy(3, 'silent');
  changeSceneAudioPolicy(1, 'auto');
  stop();
  assert.deepEqual(seen, ['project:silent:1', 'user:dialogue-only:1', 'user:dialogue-only:1,3', 'user:dialogue-only:3']);
  assert.equal(getProjectAudioPolicies().global, 'dialogue-only');
  setProjectAudioPolicies(undefined, undefined);
});
