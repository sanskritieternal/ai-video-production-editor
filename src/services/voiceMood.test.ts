import test from 'node:test';
import assert from 'node:assert/strict';
import { MOODS, deliveryExpression, deliveryProsody, describeDelivery, describeExpression, describeProsody, isMoodPhrase, mergeDelivery, moodProblem, readMood, withDelivery } from './voiceMood.ts';

const edge = { engine: 'edge', voice: 'hi-IN-SwaraNeural', rate: 0, pitch: 0, volume: 0 };

test('moods are read from words, with modifiers for the next mood word', () => {
  assert.deepEqual(readMood('worried'), { used: ['worried'], unknown: [], delta: { rate: 4, pitch: 3, volume: -8 }, expression: { stability: -0.1, style: 0.1 } });
  assert.deepEqual(readMood('Whispering').used, ['whisper']);
  assert.equal(readMood('very angry').delta.rate, 12, 'very: one and a half times');
  assert.equal(readMood('a bit tired').delta.rate, -10, 'a bit: half');
  assert.equal(readMood('very angry, a bit tired').delta.rate, 12 + -10);
  assert.deepEqual(readMood('sad and tired').used, ['sad', 'tired']);
  assert.deepEqual(readMood('sad, sad'), readMood('sad'), 'a mood named twice counts once');
  const unknown = readMood('mysterious but angry');
  assert.deepEqual([unknown.used, unknown.unknown], [['angry'], ['mysterious']]);
  assert.deepEqual(readMood('').used, []);
  assert.deepEqual(readMood('very').used, []);
});

test('a bare tag is a mood only when every word is a mood or a modifier', () => {
  assert.equal(isMoodPhrase('whispering'), true);
  assert.equal(isMoodPhrase('very angry'), true);
  assert.equal(isMoodPhrase('voice'), false);
  assert.equal(isMoodPhrase('angry dragon'), false);
  assert.equal(isMoodPhrase('very'), false);
  assert.equal(isMoodPhrase(''), false);
});

test('a mood the editor does not know is said in a sentence', () => {
  assert.equal(moodProblem('angry'), null);
  assert.match(String(moodProblem('mysterious')), /"mysterious" is not a mood the editor knows, so it changes nothing\. Known: whispering, shouting, angry/);
  assert.match(String(moodProblem('angry, mysterious')), /\(the rest is used\)/);
});

test('delivery adds speed, pitch and volume to the voice, within the engine\'s range', () => {
  assert.deepEqual(withDelivery(edge, { mood: 'whispering' }), { ...edge, rate: -10, pitch: -2, volume: -40 });
  assert.deepEqual(withDelivery({ ...edge, rate: 10, volume: -20 }, { mood: 'whispering' }), { ...edge, rate: 0, pitch: -2, volume: -50 }, 'volume stops at -50');
  assert.deepEqual(withDelivery(edge, { speed: 1.2 }), { ...edge, rate: 20 });
  assert.deepEqual(withDelivery(edge, { speed: 0.25 }), { ...edge, rate: -50 }, 'speed stops at -50%');
  assert.deepEqual(withDelivery(edge, { speed: 4 }), { ...edge, rate: 100 }, 'and at +100%');
  assert.deepEqual(withDelivery(edge, { mood: 'excited', speed: 1.1 }), { ...edge, rate: 25, pitch: 8, volume: 15 });
  assert.deepEqual(withDelivery({ ...edge, engine: 'azure' }, { mood: 'sad' }), { ...edge, engine: 'azure', rate: -15, pitch: -6, volume: -10 });
});

test('engines take only the controls they have, and the others get the settings back as they are', () => {
  const windows = { engine: 'windows', voice: 'Zira', rate: 0, pitch: 0, volume: 0 };
  assert.deepEqual(withDelivery(windows, { mood: 'whispering' }), { ...windows, rate: -10, volume: -40 }, 'no pitch on Windows');
  const minimax = { engine: 'minimax', voice: '', rate: 0, pitch: 0, volume: 0 };
  assert.deepEqual(withDelivery(minimax, { mood: 'whispering' }), { ...minimax, rate: -10 }, 'speed only');
  const gemini = { engine: 'gemini', voice: 'Kore', rate: 0, pitch: 0, volume: 0 };
  assert.equal(withDelivery(gemini, { mood: 'whispering' }), gemini);
  const eleven = { engine: 'elevenlabs', voice: 'abc', rate: 0, pitch: 0, volume: 0 };
  assert.deepEqual(withDelivery(eleven, { mood: 'angry', speed: 1.5 }), { ...eleven, expression: { rate: 20, stability: -0.2, style: 0.3 } }, 'ElevenLabs: its own speed, stability and style, and the speed stops at +20%');
  assert.equal(withDelivery(edge, undefined), edge);
  assert.equal(withDelivery(edge, {}), edge);
  assert.equal(withDelivery(edge, { mood: 'mysterious' }), edge, 'an unknown mood changes nothing');
  assert.equal(withDelivery(edge, { speed: 1 }), edge);
});

test('deliveries merge: moods add up, the later speed wins', () => {
  assert.deepEqual(mergeDelivery({ mood: 'sad' }, { mood: 'tired', speed: 0.9 }), { mood: 'sad, tired', speed: 0.9 });
  assert.deepEqual(mergeDelivery({ mood: 'sad', speed: 1.2 }, { speed: 0.9 }), { mood: 'sad', speed: 0.9 });
  assert.equal(mergeDelivery(undefined, undefined), undefined);
  assert.deepEqual(mergeDelivery({ mood: 'sad' }, undefined), { mood: 'sad' });
  assert.deepEqual(deliveryProsody({ mood: 'sad', speed: 1.1 }), { rate: -5, pitch: -6, volume: -10 });
  assert.deepEqual(deliveryProsody(undefined), { rate: 0, pitch: 0, volume: 0 });
});

test('a delivery is described for people, with what the engine does with it', () => {
  assert.equal(describeProsody({ rate: -10, pitch: -2, volume: -40 }), 'speed -10%, pitch -2 Hz, volume -40%');
  assert.equal(describeProsody({ rate: 0, pitch: 0, volume: 0 }), '');
  assert.equal(describeDelivery({ mood: 'whispering' }, 'edge'), 'whispering: speed -10%, pitch -2 Hz, volume -40%');
  assert.equal(describeDelivery({ mood: 'whispering' }, 'windows'), 'whispering: speed -10%, volume -40%');
  assert.match(describeDelivery({ mood: 'whispering' }, 'gemini'), /^whispering: this voice has no speed, pitch or volume to change/);
  assert.equal(describeDelivery({ mood: 'whispering' }, 'elevenlabs'), 'whispering: speed -10%, stability +0.15');
  assert.equal(describeDelivery({ mood: 'excited' }, 'elevenlabs'), 'excited: speed +15%, stability -0.25, style +0.35');
  assert.equal(describeDelivery({ mood: 'mysterious' }, 'elevenlabs'), 'mysterious: no change for this voice');
  assert.equal(describeDelivery({ speed: 1.2 }, 'edge'), 'speed 1.2×: speed +20%');
  assert.equal(describeDelivery({ mood: 'mysterious' }, 'edge'), 'mysterious: no change for this voice');
  assert.equal(describeDelivery(undefined, 'edge'), '');
});

test('every mood word belongs to one mood only', () => {
  const seen = new Map<string, string>();
  for (const [id, entry] of Object.entries(MOODS)) {
    for (const word of entry.words) {
      assert.equal(seen.get(word), undefined, `"${word}" is in ${seen.get(word)} and ${id}`);
      seen.set(word, id);
    }
  }
});

test('an ElevenLabs voice gets changes to its own speed, stability and style, never pitch or volume', () => {
  const eleven = { engine: 'elevenlabs', voice: 'abc', rate: 0, pitch: 0, volume: 0 };
  assert.deepEqual(withDelivery(eleven, { mood: 'excited' }), { ...eleven, expression: { rate: 15, stability: -0.25, style: 0.35 } });
  assert.deepEqual(withDelivery(eleven, { mood: 'very angry' }), { ...eleven, expression: { rate: 12, stability: -0.3, style: 0.45 } });
  assert.deepEqual((withDelivery(eleven, { mood: 'angry, excited, afraid, shouting' }) as typeof eleven & { expression: unknown }).expression, { rate: 20, stability: -0.85, style: 1 }, 'style stops at +1');
  assert.deepEqual(withDelivery(eleven, { mood: 'slowly' }), { ...eleven, expression: { rate: -25, stability: 0, style: 0 } });
  assert.deepEqual(withDelivery(eleven, { speed: 0.5 }), { ...eleven, expression: { rate: -30, stability: 0, style: 0 } }, 'speed stops at -30% (0.7)');
  assert.equal(withDelivery(eleven, { speed: 1 }), eleven, 'nothing asked, nothing changed');
  assert.equal(withDelivery(eleven, { mood: 'mysterious' }), eleven);
  assert.equal((withDelivery({ ...eleven, rate: 30 }, { mood: 'calm' }) as { rate: number }).rate, 30, 'the page\'s own speed setting is left alone: only the change is carried');
  assert.deepEqual(deliveryExpression({ mood: 'sad', speed: 1.1 }), { rate: -5, stability: -0.1, style: 0.1 });
  assert.deepEqual(deliveryExpression(undefined), { rate: 0, stability: 0, style: 0 });
  assert.equal(describeExpression({ rate: 0, stability: 0, style: 0 }), '');
});
