import test from 'node:test';
import assert from 'node:assert/strict';
import { inferVoiceType, resolveVoiceType, applyVoicePlan, buildNarrationSentence, modelSpeaksFromPrompt, NO_SPEECH_NO_MUSIC_SENTENCE, NO_SPEECH_SENTENCE, planVoice, resolveVoiceSource, withNarration, withoutSpeech } from './videoNarrationPrompt.ts';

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
  assert.equal(modelSpeaksFromPrompt('ltx-audio'), false);
  assert.equal(modelSpeaksFromPrompt(null), false);
});

test('Kling and LTX speak only with their audio switch on; Seedance and Grok always do', () => {
  assert.equal(modelSpeaksFromPrompt('kling-v3-pro-i2v-fal', { klingAudio: true }), true);
  assert.equal(modelSpeaksFromPrompt('kling-v3-pro-i2v-fal', { klingAudio: false }), false);
  assert.equal(modelSpeaksFromPrompt('kling-o3-pro-fal', { klingAudio: true }), true);
  assert.equal(modelSpeaksFromPrompt('kling-v2.5-turbo-pro', { klingAudio: true }), false, 'this Kling has no audio');
  assert.equal(modelSpeaksFromPrompt('ltx-23-pro', { ltxAudio: true }), true);
  assert.equal(modelSpeaksFromPrompt('ltx-23-pro', {}), false);
  assert.equal(modelSpeaksFromPrompt('seedance-25-i2v-fal'), true);
  assert.equal(modelSpeaksFromPrompt('gemini-omni'), true);
  assert.equal(modelSpeaksFromPrompt('grok-video'), true);
  assert.equal(modelSpeaksFromPrompt('grok-imagine-i2v-fal'), true);
  // These take a recording as input instead of speaking the prompt.
  assert.equal(modelSpeaksFromPrompt('seedance-2.5-omni-fal'), false);
  assert.equal(modelSpeaksFromPrompt('wan-2.7-i2v-fal'), false);
  assert.equal(modelSpeaksFromPrompt('pixverse-c1-reference-fal'), false);
  assert.equal(modelSpeaksFromPrompt('some-catalogue-model', { catalogAudio: true }), true);
});

test('the shot\'s voice source wins over the project\'s, and automatic is the fallback', () => {
  assert.equal(resolveVoiceSource('none', 'model'), 'none');
  assert.equal(resolveVoiceSource(undefined, 'provider'), 'provider');
  assert.equal(resolveVoiceSource('', undefined), 'auto');
  assert.equal(resolveVoiceSource('nonsense', 'nonsense'), 'auto');
});

test('automatic keeps the earlier behaviour: a recording wins, else a speaking model says the line', () => {
  assert.deepEqual(planVoice({ source: 'auto', modelSpeaks: true, hasLine: true, hasRecording: false }), { mode: 'line' });
  assert.deepEqual(planVoice({ source: 'auto', modelSpeaks: true, hasLine: true, hasRecording: true }), { mode: 'unchanged' });
  assert.deepEqual(planVoice({ source: 'auto', modelSpeaks: false, hasLine: true, hasRecording: false }), { mode: 'unchanged' });
  assert.deepEqual(planVoice({ source: 'auto', modelSpeaks: true, hasLine: false, hasRecording: false }), { mode: 'unchanged' });
});

test('"video model speaks" says the line even with a recording, and says so when the model cannot speak', () => {
  assert.deepEqual(planVoice({ source: 'model', modelSpeaks: true, hasLine: true, hasRecording: true }), { mode: 'line' });
  assert.equal(planVoice({ source: 'model', modelSpeaks: false, hasLine: true, hasRecording: false }).mode, 'unchanged');
  assert.match(planVoice({ source: 'model', modelSpeaks: false, hasLine: true, hasRecording: false }).note || '', /does not speak/);
});

test('"recorded voiceover" and "no voice" tell a speaking model to stay silent', () => {
  assert.equal(planVoice({ source: 'provider', modelSpeaks: true, hasLine: true, hasRecording: true }).mode, 'silent');
  assert.match(planVoice({ source: 'provider', modelSpeaks: true, hasLine: true, hasRecording: false }).note || '', /No recorded voiceover/);
  assert.deepEqual(planVoice({ source: 'none', modelSpeaks: true, hasLine: true, hasRecording: true }), { mode: 'silent' });
  assert.deepEqual(planVoice({ source: 'none', modelSpeaks: false, hasLine: true, hasRecording: false }), { mode: 'unchanged' });
});

test('the prompt follows the plan and is not changed twice', () => {
  assert.ok(applyVoicePlan(MOTION, { mode: 'line' }, LINE, { type: 'narrator' }).includes(LINE));
  const silent = applyVoicePlan(MOTION, { mode: 'silent' }, LINE);
  assert.ok(silent.endsWith(NO_SPEECH_SENTENCE));
  assert.ok(!silent.includes(LINE));
  assert.equal(withoutSpeech(silent), silent);
  assert.equal(applyVoicePlan(MOTION, { mode: 'unchanged' }, LINE), MOTION);
});

test('a film that asks for no music is not also told "ambience and music"', () => {
  const quiet = applyVoicePlan(MOTION, { mode: 'silent' }, LINE, undefined, { music: false });
  assert.ok(quiet.endsWith(NO_SPEECH_NO_MUSIC_SENTENCE));
  assert.ok(!quiet.includes('ambience and music only'));
  assert.equal(withoutSpeech(quiet, { music: false }), quiet);
  assert.equal(withoutSpeech(quiet), quiet, 'either sentence counts as already said');
  assert.equal(withoutSpeech(applyVoicePlan(MOTION, { mode: 'silent' }, LINE)), applyVoicePlan(MOTION, { mode: 'silent' }, LINE));
  assert.ok(applyVoicePlan(MOTION, { mode: 'silent' }, LINE, undefined, { music: true }).endsWith(NO_SPEECH_SENTENCE), 'music allowed keeps the old sentence');
  assert.equal(applyVoicePlan(MOTION, { mode: 'unchanged' }, LINE, undefined, { music: false }), MOTION);
});

test('who speaks is read from what is written, and not guessed when it does not say', () => {
  assert.equal(inferVoiceType('Warm baritone, unhurried'), 'man');
  assert.equal(inferVoiceType('A calm woman in her fifties'), 'woman');
  assert.equal(inferVoiceType('A curious boy of about ten'), 'boy');
  assert.equal(inferVoiceType('A bright young girl'), 'girl');
  assert.equal(inferVoiceType('Adult male voice, calm and measured'), 'man');
  assert.equal(inferVoiceType('Adult voice, calm and measured, warm without sentimentality, clear diction for Sanskrit terms'), null);
  assert.equal(inferVoiceType('the theme of the humanities'), null, 'no match inside other words');
  assert.equal(inferVoiceType('a man or a woman, either works'), null, 'two named: undecided');
  assert.equal(inferVoiceType('An unseen narrator; she is never shown and reads his letters'), null, 'pronouns are not enough');
});

test('the choice on the card wins, then the voice notes, then the description', () => {
  assert.equal(resolveVoiceType({ voiceType: 'girl', voiceNotes: 'deep baritone', about: 'an old man' }), 'girl');
  assert.equal(resolveVoiceType({ voiceNotes: 'deep baritone', about: 'a young girl' }), 'man');
  assert.equal(resolveVoiceType({ voiceNotes: 'calm and measured', about: 'An unseen woman who narrates the film' }), 'woman');
  assert.equal(resolveVoiceType({ voiceNotes: 'calm and measured', about: 'An unseen narrator' }), null);
  assert.equal(resolveVoiceType({}), null);
});

test('a narrator with a voice type is described the same way in every clip', () => {
  const speaker = { type: 'narrator' as const, voiceOnly: true, voiceType: 'man' as const, voiceNotes: 'Calm and measured' };
  const first = buildNarrationSentence('Say the word Ayurveda.', speaker);
  const second = buildNarrationSentence('A root for this ailment.', speaker);
  assert.ok(first.startsWith('Audio: an off-screen narrator, an adult man, says in voice-over: "Say the word Ayurveda."'));
  const fixed = 'The voice is one adult man, the same adult man in every clip of this film: do not change the voice\'s gender, age, pitch or accent.';
  assert.ok(first.includes(fixed) && second.includes(fixed), 'the same sentence pins the voice in both clips');
  assert.equal(first.replace('Say the word Ayurveda.', ''), second.replace('A root for this ailment.', ''), 'everything but the line is identical');
});

test('a child narrator is asked for as a child, from the description alone', () => {
  const sentence = buildNarrationSentence(LINE, { type: 'narrator', voiceOnly: true, voiceNotes: 'Bright and curious', about: 'An unseen girl who tells the story of her village.' });
  assert.ok(sentence.startsWith('Audio: an off-screen narrator, a young girl, says in voice-over:'));
  assert.ok(sentence.includes('The voice is one young girl, the same young girl in every clip'));
});

test('without a voice type the model is still told to keep one speaker', () => {
  const sentence = buildNarrationSentence(LINE, { type: 'narrator', voiceNotes: 'Adult voice, calm and measured' });
  assert.ok(sentence.includes('an off-screen narrator says'));
  assert.ok(sentence.includes('The voice is one speaker, the same in every clip of this film'));
});

test('every clip carries the same fixed voice profile for the narrator', () => {
  const speaker = { type: 'narrator' as const, voiceOnly: true, voiceType: 'man' as const };
  const profile = 'Voice profile, identical in every clip: a middle-aged man, mid-register baritone, warm even timbre, neutral accent, unhurried documentary pace, steady medium volume, plain delivery with no acting and no change of mood between clips.';
  assert.ok(buildNarrationSentence('One line.', speaker).includes(profile));
  assert.ok(buildNarrationSentence('A different line.', speaker).includes(profile));
  assert.ok(buildNarrationSentence('Hello.', { ...speaker, voiceType: 'woman' }).includes('a middle-aged woman, mid-register alto'));
});

test('the profile does not argue with a named accent or give a seen character an age (APP-571)', () => {
  const seen = buildNarrationSentence('Hello.', { type: 'character', name: 'Meera', voiceType: 'woman', voiceNotes: 'English as spoken in India' });
  assert.ok(seen.includes('Voice: English as spoken in India.'));
  assert.ok(!seen.includes('neutral accent'), seen);
  assert.ok(!seen.includes('middle-aged'), seen);
  assert.ok(seen.includes('identical in every clip: an adult woman, mid-register alto, warm even timbre, unhurried'), seen);
  const labelled = buildNarrationSentence('Hello.', { type: 'narrator', voiceType: 'man', voiceNotes: 'british accent' });
  assert.ok(!labelled.includes('neutral accent'), 'a narrator with an accent too');
  assert.ok(labelled.includes('a middle-aged man'), 'the narrator keeps the age');
  const plain = buildNarrationSentence('Hello.', { type: 'character', voiceType: 'man', voiceNotes: 'calm and slow' });
  assert.ok(plain.includes('neutral accent'), 'with no accent named it is still asked for');
  assert.ok(!buildNarrationSentence('Hi.', { type: 'character', voiceType: 'girl', voiceNotes: 'indian accent' }).includes('neutral accent'));
});

test('the narrator question is skipped once a voice was chosen on the Filming page', async () => {
  const { shouldAskWhoSpeaks } = await import('./videoNarrationPrompt.ts');
  assert.equal(shouldAskWhoSpeaks({ voiceChoicePending: true }, true), true);
  assert.equal(shouldAskWhoSpeaks({ voiceChoicePending: true, voiceSource: 'none' }, true), false);
  assert.equal(shouldAskWhoSpeaks({ voiceChoicePending: true, voiceSource: 'auto' }, true), false);
  assert.equal(shouldAskWhoSpeaks({ voiceChoicePending: true }, false), false);
  assert.equal(shouldAskWhoSpeaks({ voiceChoicePending: false }, true), false);
  assert.equal(shouldAskWhoSpeaks(null, true), false);
});
