import test from 'node:test';
import assert from 'node:assert/strict';
import { audioPolicyEffects } from './audioPolicy.ts';
import {
  MUSIC_SOURCES, NO_MODEL_MUSIC_SENTENCE, applyMusicSourceToEffects, changeProjectMusicSource, changeSceneMusicSource, getProjectMusicSources,
  normalizeProjectMusicSources, resolveMusicSource, setProjectMusicSources, subscribeMusicSources,
} from './musicSource.ts';

test('the most specific music source wins: shot, then scene, then the whole film', () => {
  const project = normalizeProjectMusicSources('none', { '2': 'cues' });
  assert.deepEqual(resolveMusicSource({ sceneNumber: 1 }, project), { source: 'none', from: 'project' });
  assert.deepEqual(resolveMusicSource({ sceneNumber: 2 }, project), { source: 'cues', from: 'scene' });
  assert.deepEqual(resolveMusicSource({ sceneNumber: 2, musicSource: 'model' }, project), { source: 'model', from: 'shot' });
  // a shot set to auto does not override: it follows its scene
  assert.deepEqual(resolveMusicSource({ sceneNumber: 2, musicSource: 'auto' }, project), { source: 'cues', from: 'scene' });
  assert.deepEqual(resolveMusicSource(null, project), { source: 'none', from: 'project' });
});

test('with nothing chosen the music is the model\'s own, as before this setting', () => {
  const empty = normalizeProjectMusicSources(undefined, undefined);
  assert.deepEqual(empty, { global: 'model', scenes: {}, placeClips: false, approved: false });
  assert.deepEqual(resolveMusicSource({ sceneNumber: 3 }, empty), { source: 'model', from: 'default' });
  assert.deepEqual(normalizeProjectMusicSources('auto', { '1': 'auto', '2': 'bogus', '3': 'cues' }), { global: 'model', scenes: { '3': 'cues' }, placeClips: false, approved: false });
  assert.deepEqual(normalizeProjectMusicSources('cues', {}, { placeClips: true, approved: 'yes' }), { global: 'cues', scenes: {}, placeClips: true, approved: false });
  assert.deepEqual(normalizeProjectMusicSources('cues', ['cues']), { global: 'cues', scenes: {}, placeClips: false, approved: false });
});

test('the dropdown lists every choice once, each with a hint', () => {
  assert.deepEqual(MUSIC_SOURCES.map((entry) => entry.id), ['auto', 'model', 'cues', 'none']);
  assert.ok(MUSIC_SOURCES.every((entry) => entry.label.length > 0 && entry.hint.length > 0));
});

test('the model\'s own music changes nothing in the prompt', () => {
  for (const policy of ['auto', 'model-audio', 'no-music', 'silent'] as const) {
    const effects = audioPolicyEffects(policy);
    assert.deepEqual(applyMusicSourceToEffects(effects, 'model'), effects);
    assert.deepEqual(applyMusicSourceToEffects(effects, 'auto'), effects);
  }
});

test('building from cues asks the model for no music, once, and only where the model makes sound', () => {
  const open = applyMusicSourceToEffects(audioPolicyEffects('auto'), 'cues');
  assert.equal(open.promptSuffix, NO_MODEL_MUSIC_SENTENCE);
  assert.equal(open.music, false);
  assert.equal(open.allowModelAudio, true);
  // a policy that already says it is not repeated
  assert.equal(applyMusicSourceToEffects(audioPolicyEffects('no-music'), 'none').promptSuffix, audioPolicyEffects('no-music').promptSuffix);
  assert.equal(applyMusicSourceToEffects(audioPolicyEffects('ambience-only'), 'cues').promptSuffix, audioPolicyEffects('ambience-only').promptSuffix);
  // a policy with other words gets the sentence added after them
  const dialogue = applyMusicSourceToEffects(audioPolicyEffects('model-audio'), 'none');
  assert.equal(dialogue.promptSuffix, NO_MODEL_MUSIC_SENTENCE);
  // a silent clip has nothing to add
  const silent = applyMusicSourceToEffects(audioPolicyEffects('silent'), 'cues');
  assert.equal(silent.promptSuffix, audioPolicyEffects('silent').promptSuffix);
  assert.equal(silent.allowModelAudio, false);
});

test('the store tells listeners about a person\'s change, and not about a project load', () => {
  setProjectMusicSources(undefined, undefined);
  const seen: string[] = [];
  const off = subscribeMusicSources((value, source) => seen.push(`${source}:${value.global}:${Object.keys(value.scenes).join(',')}`));
  changeProjectMusicSource('cues');
  changeSceneMusicSource(2, 'none');
  changeSceneMusicSource(2, 'auto');
  changeProjectMusicSource('cues'); // same value: no event
  setProjectMusicSources('model', { '4': 'cues' });
  off();
  assert.deepEqual(seen, ['user:cues:', 'user:cues:2', 'user:cues:', 'project:model:4']);
  assert.deepEqual(getProjectMusicSources(), { global: 'model', scenes: { '4': 'cues' }, placeClips: false, approved: false });
  setProjectMusicSources(undefined, undefined);
});
