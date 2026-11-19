import test from 'node:test';
import assert from 'node:assert/strict';
import { buildNarrationSentence, modelSpeaksFromPrompt, withNarration } from './videoNarrationPrompt.ts';

const MOTION = 'Dolly in slowly toward a row of glass jars on a sunlit wooden shelf. Camera movement: slow dolly in.';
const LINE = 'Most of us meet Ayurveda as a jar on a kitchen shelf.';

test('a narrated shot sends its line as an off-screen voice-over', () => {
  const prompt = withNarration(MOTION, LINE, { type: 'narrator', name: 'Narrator', voiceOnly: true, voiceNotes: 'Warm mid-range adult English voice, unhurried.' });
  assert.ok(prompt.startsWith(MOTION));
  assert.ok(prompt.includes(`says in voice-over: "${LINE}"`));
  assert.ok(prompt.includes('Voice: Warm mid-range adult English voice, unhurried.'));
  assert.ok(prompt.includes('nobody on screen speaks'));
  assert.ok(prompt.includes('No subtitles'));
});

test('a shot without a line is sent unchanged', () => {
  assert.equal(withNarration(MOTION, ''), MOTION);
  assert.equal(withNarration(MOTION, '   '), MOTION);
  assert.equal(withNarration(MOTION, undefined), MOTION);
});

test('a prompt that already carries the line is not given it twice', () => {
  const once = withNarration(MOTION, LINE, { type: 'narrator' });
  assert.equal(withNarration(once, LINE, { type: 'narrator' }), once);
  const handWritten = `${MOTION} The narrator says: “most of us meet Ayurveda as a jar on a kitchen shelf.”`;
  assert.equal(withNarration(handWritten, LINE), handWritten);
});

test('a character line names the speaker and is not called a voice-over', () => {
  const sentence = buildNarrationSentence('The text names three pursuits.', { type: 'character', name: 'The physician' });
  assert.ok(sentence.startsWith('Audio: The physician says: "The text names three pursuits."'));
  assert.ok(!sentence.includes('voice-over'));
});

test('a voice-only reference stays off screen even when the shot calls it a character', () => {
  assert.ok(buildNarrationSentence(LINE, { type: 'character', name: 'Narrator', voiceOnly: true }).includes('off-screen narrator'));
});

test('quotes inside the line cannot end the speech early', () => {
  const sentence = buildNarrationSentence('The text says "balance" is health.', { type: 'narrator' });
  assert.ok(sentence.includes(`"The text says 'balance' is health."`));
});

test('a prompt without a full stop gets one before the audio sentence', () => {
  assert.ok(withNarration('Hold the frame still', LINE).startsWith('Hold the frame still. Audio:'));
});

test('only models that write their own speech get the line', () => {
  assert.equal(modelSpeaksFromPrompt('custom-video', 'veo-studio'), true);
  assert.equal(modelSpeaksFromPrompt('custom-video', 'generic'), false);
  assert.equal(modelSpeaksFromPrompt('veo-3.1-fast'), true);
  assert.equal(modelSpeaksFromPrompt('kling-3-fal'), false);
  assert.equal(modelSpeaksFromPrompt('ltx-audio-to-video'), false);
  assert.equal(modelSpeaksFromPrompt(null), false);
});
