import test from 'node:test';
import assert from 'node:assert/strict';
import type { ReferenceItem } from '../types';
import { dialogueSequences, speechTurnsOf } from './dialogueSequences.ts';

const voice = (engine: string) => ({ engine, voice: 'v', rate: 0, pitch: 0, volume: 0, lockedAt: '2026-01-01T00:00:00.000Z' });
const aarav = { id: 'a', type: 'character', name: 'Aarav', voiceProfile: voice('elevenlabs') } as unknown as ReferenceItem;
const meera = { id: 'm', type: 'character', name: 'Meera', voiceProfile: voice('elevenlabs') } as unknown as ReferenceItem;
const ravi = { id: 'r', type: 'character', name: 'Ravi' } as unknown as ReferenceItem;
const line = (shot: number, who: ReferenceItem | null, text = 'Hello there.', over: Record<string, unknown> = {}) =>
  ({ shot, sceneNumber: 1, speakerType: who ? 'character' : 'narrator', voiceoverText: text, voiceCharacterId: who?.id, characters: who ? [who.name] : [], ...over }) as never;

test('speechTurnsOf: one turn from the shot\'s character, none for a narrator or a silent shot', () => {
  assert.deepEqual(speechTurnsOf(line(1, aarav), [aarav, meera]).turns, [{ characterId: 'a', characterName: 'Aarav', text: 'Hello there.' }]);
  assert.deepEqual(speechTurnsOf(line(1, null), [aarav]).turns, []);
  assert.deepEqual(speechTurnsOf(line(1, aarav, ''), [aarav]).turns, []);
});

test('speechTurnsOf: two speakers in one shot are refused with a message, one speaker with a label is fine', () => {
  const two = speechTurnsOf(line(1, aarav, 'Aarav: Are you ready?\nMeera: Always.'), [aarav, meera]);
  assert.equal(two.turns.length, 2);
  assert.match(two.problem || '', /2 speakers \(Aarav, Meera\).*one shot for each speaker/);
  const one = speechTurnsOf(line(1, aarav, 'Aarav: Are you ready?'), [aarav]);
  assert.equal(one.problem, undefined);
  assert.equal(one.turns.length, 1);
});

test('two speakers alternating make one sequence, in shot order, with sides and looks that face each other', () => {
  const shots = [line(3, aarav, 'Third.'), line(1, aarav, 'First.'), line(2, meera, 'Second.')];
  const { sequences } = dialogueSequences({ shots, references: [aarav, meera], modelId: 'veo-3.1-generate-preview' });
  assert.equal(sequences.length, 1);
  assert.deepEqual(sequences[0].shots.map((s) => [s.shot, s.speakerName]), [[1, 'Aarav'], [2, 'Meera'], [3, 'Aarav']]);
  assert.deepEqual(sequences[0].shots[0].patch, { screenSideId: 'left', eyelinePresetId: 'off_right' });
  assert.deepEqual(sequences[0].shots[1].patch, { screenSideId: 'right', eyelinePresetId: 'off_left', usePreviousShotContext: true });
  assert.match(sequences[0].shots[1].hint, /Over Aarav's shoulder, Meera on the right/);
});

test('settings the user already made are not overwritten by the patch', () => {
  const shots = [line(1, aarav, 'A', { screenSideId: 'center', eyelinePresetId: 'direct' }), line(2, meera, 'B', { usePreviousShotContext: false })];
  const { sequences } = dialogueSequences({ shots, references: [aarav, meera], modelId: 'veo-3.1-generate-preview' });
  assert.deepEqual(sequences[0].shots[0].patch, {});
  assert.deepEqual(sequences[0].shots[1].patch, { screenSideId: 'right', eyelinePresetId: 'off_left' });
});

test('three speakers: one sequence, no side patch, a general hint', () => {
  const shots = [line(1, aarav), line(2, meera), line(3, ravi)];
  const { sequences } = dialogueSequences({ shots, references: [aarav, meera, ravi], modelId: 'veo-3.1-generate-preview' });
  assert.equal(sequences[0].speakers.length, 3);
  assert.equal(sequences[0].shots[0].patch.screenSideId, undefined);
  assert.equal(sequences[0].shots[0].patch.eyelinePresetId, 'at_subject');
});

test('a narrator line inside the scene does not break it; another scene does; one speaker is no conversation', () => {
  const inside = [line(1, aarav), line(2, null, 'Meanwhile...'), line(3, meera)];
  assert.equal(dialogueSequences({ shots: inside, references: [aarav, meera], modelId: 'veo-3.1-generate-preview' }).sequences.length, 1);
  const split = [line(1, aarav), line(2, meera, 'x', { sceneNumber: 2 })];
  assert.equal(dialogueSequences({ shots: split, references: [aarav, meera], modelId: 'veo-3.1-generate-preview' }).sequences.length, 0);
  assert.equal(dialogueSequences({ shots: [line(1, aarav), line(2, aarav)], references: [aarav], modelId: 'veo-3.1-generate-preview' }).sequences.length, 0);
});

test('a speaker with no usable voice is marked, on the shots too; a silent model makes everyone unusable', () => {
  const shots = [line(1, aarav), line(2, ravi), line(3, aarav)];
  const { sequences } = dialogueSequences({ shots, references: [aarav, ravi], modelId: 'ltx-23-pro' });
  const rav = sequences[0].speakers.find((s) => s.name === 'Ravi')!;
  assert.equal(rav.usable, false);
  assert.match(rav.reason, /no voice chosen/);
  assert.match(sequences[0].shots[1].problem, /no voice chosen/);
  assert.equal(sequences[0].shots[0].problem, '');
  const silent = dialogueSequences({ shots, references: [aarav, ravi], modelId: 'wan-22-fal' });
  assert.ok(silent.sequences[0].speakers.every((s) => !s.usable));
});

test('a shot with two speakers in it is refused by name and left out of the sequence', () => {
  const shots = [line(1, aarav), line(2, meera, 'Meera: Hi.\nAarav: Hello.'), line(3, meera, 'Back.')];
  const result = dialogueSequences({ shots, references: [aarav, meera], modelId: 'veo-3.1-generate-preview' });
  assert.equal(result.refused[0].shot, 2);
  assert.deepEqual(result.sequences[0].shots.map((s) => s.shot), [1, 3]);
});
