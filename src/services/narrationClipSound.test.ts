import test from 'node:test';
import assert from 'node:assert/strict';
import { audioPolicyEffects, resolveAudioPolicy, type ResolvedAudioPolicy } from './audioPolicy.ts';
import {
  DEFAULT_NARRATION_CLIP_SOUND, NARRATION_CLIP_SOUNDS, effectiveAudioPolicy, isNarratedByRecording, isNarrationClipSound, narrationClipPolicy,
} from './narrationClipSound.ts';

const none: ResolvedAudioPolicy = { policy: 'auto', source: 'default' };

test('Recorded voiceover with no Sound policy set films the clips with ambience only, by default', () => {
  assert.equal(DEFAULT_NARRATION_CLIP_SOUND, 'ambience-only');
  assert.deepEqual(effectiveAudioPolicy(none, { voiceSource: 'provider', hasRecording: false }), { policy: 'ambience-only', source: 'narration' });
  assert.deepEqual(effectiveAudioPolicy(none, { voiceSource: 'provider', hasRecording: true, choice: 'silent' }), { policy: 'silent', source: 'narration' });
});

test('"Leave as it is" keeps Automatic, and a policy set on purpose always wins', () => {
  assert.equal(effectiveAudioPolicy(none, { voiceSource: 'provider', hasRecording: true, choice: 'as-is' }), none);
  for (const source of ['shot', 'scene', 'project'] as const) {
    const set: ResolvedAudioPolicy = { policy: 'no-music', source };
    assert.equal(effectiveAudioPolicy(set, { voiceSource: 'provider', hasRecording: true, choice: 'silent' }), set, source);
  }
});

test('only a narration laid over the clip counts: Automatic needs a recording, the model speaking and no voice do not', () => {
  assert.equal(isNarratedByRecording('provider', false), true);
  assert.equal(isNarratedByRecording('auto', true), true);
  assert.equal(isNarratedByRecording('auto', false), false);
  assert.equal(isNarratedByRecording('model', true), false);
  assert.equal(isNarratedByRecording('none', true), false);
  assert.equal(effectiveAudioPolicy(none, { voiceSource: 'auto', hasRecording: false }), none);
  assert.equal(effectiveAudioPolicy(none, { voiceSource: 'model', hasRecording: true }), none);
});

test('an unknown or missing choice means the default, and every choice has a label', () => {
  assert.equal(narrationClipPolicy(undefined), 'ambience-only');
  assert.equal(narrationClipPolicy('loud'), 'ambience-only');
  assert.equal(narrationClipPolicy('silent'), 'silent');
  assert.equal(narrationClipPolicy('as-is'), 'auto');
  assert.equal(isNarrationClipSound('silent'), true);
  assert.equal(isNarrationClipSound('loud'), false);
  assert.ok(NARRATION_CLIP_SOUNDS.every((entry) => entry.label && entry.hint));
});

test('the film-level default works through the same lookup the filming uses (shot, scene, project, then the narration rule)', () => {
  const resolved = resolveAudioPolicy({ sceneNumber: 3 }, { global: 'auto', scenes: {} });
  const narrated = effectiveAudioPolicy(resolved, { voiceSource: 'provider', hasRecording: true });
  const fx = audioPolicyEffects(narrated.policy);
  assert.equal(fx.allowModelAudio, true, 'room sound is allowed');
  assert.equal(fx.music, false, 'music is not');
  assert.match(fx.promptSuffix, /no speech, no voice-over, no music/);
  const sceneSilent = resolveAudioPolicy({ sceneNumber: 3 }, { global: 'auto', scenes: { '3': 'silent' } });
  assert.equal(effectiveAudioPolicy(sceneSilent, { voiceSource: 'provider', hasRecording: true }).policy, 'silent', 'a scene switched to silent stays silent');
});

test('a character who speaks on screen with a recording is not told the clip has no voice (plan 57)', () => {
  assert.equal(effectiveAudioPolicy(none, { voiceSource: 'auto', hasRecording: true, onScreenSpeaker: true }), none);
  assert.equal(effectiveAudioPolicy(none, { voiceSource: 'provider', hasRecording: true, onScreenSpeaker: true }), none);
  // Without a recording nothing changes: the narrator rule still applies.
  assert.deepEqual(effectiveAudioPolicy(none, { voiceSource: 'provider', hasRecording: false, onScreenSpeaker: true }), { policy: 'ambience-only', source: 'narration' });
  const set: ResolvedAudioPolicy = { policy: 'silent', source: 'shot' };
  assert.equal(effectiveAudioPolicy(set, { voiceSource: 'provider', hasRecording: true, onScreenSpeaker: true }), set);
});

test('what is said about the clips follows Clip sound under the narration', async () => {
  const { describeNarratedClips } = await import('./narrationClipSound.ts');
  assert.equal(describeNarratedClips('silent'), 'Clips are filmed silent');
  assert.match(describeNarratedClips(undefined), /room sound and effects, but no voice/);
  assert.match(describeNarratedClips('as-is'), /without speech/);
});
