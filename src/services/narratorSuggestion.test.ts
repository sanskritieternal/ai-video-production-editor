import test from 'node:test';
import assert from 'node:assert/strict';
import { describeSuggestion, detectScriptLanguage, suggestNarratorVoice, type SuggestVoice, shouldApplySuggestion } from './narratorSuggestion.ts';

const voices: SuggestVoice[] = [
  { name: 'en-US-AriaNeural', locale: 'en-US', gender: 'Female' }, { name: 'en-US-GuyNeural', locale: 'en-US', gender: 'Male' }, { name: 'en-US-AnaNeural', locale: 'en-US', gender: 'Female' },
  { name: 'hi-IN-SwaraNeural', locale: 'hi-IN', gender: 'Female' }, { name: 'hi-IN-MadhurNeural', locale: 'hi-IN', gender: 'Male' },
  { name: 'gu-IN-DhwaniNeural', locale: 'gu-IN', gender: 'Female' }, { name: 'gu-IN-NiranjanNeural', locale: 'gu-IN', gender: 'Male' },
  { name: 'ta-IN-PallaviNeural', locale: 'ta-IN', gender: 'Female' },
  { name: 'bn-BD-NabanitaNeural', locale: 'bn-BD', gender: 'Female' }, { name: 'bn-IN-TanishaaNeural', locale: 'bn-IN', gender: 'Female' },
];

test('the language is read from the writing of the lines', () => {
  assert.equal(detectScriptLanguage(['सुबह की पहली किरण नदी पर पड़ी।'])?.code, 'hi');
  assert.equal(detectScriptLanguage(['સવારનો પહેલો કિરણ નદી પર પડ્યો.'])?.label, 'Gujarati');
  assert.equal(detectScriptLanguage(['காலை முதல் ஒளி ஆற்றின் மேல் விழுந்தது.'])?.locale, 'ta-IN');
  assert.equal(detectScriptLanguage(['The first light touched the water.'])?.code, 'en');
  assert.equal(detectScriptLanguage(['Subah ki pehli kiran nadi par padi.'])?.code, 'en', 'Hindi written in Latin letters is read as English: the script says nothing else');
});

test('mixed writing follows the script with the most letters, and gives no answer when it does not know', () => {
  assert.equal(detectScriptLanguage(['यह एक पंक्ति है। This is a line.', 'फिर एक और पंक्ति आती है।'])?.code, 'hi');
  assert.equal(detectScriptLanguage(['A few English words and one हिंदी word in a long English sentence about the river and the morning.'])?.code, 'en');
  assert.equal(detectScriptLanguage([])?.code, undefined);
  assert.equal(detectScriptLanguage(['', '   ', '123 !!!']), null, 'no letters');
  assert.equal(detectScriptLanguage(['这是一个测试句子。']), null, 'a script it does not know');
});

test('the voice is in the language, of the narrator\'s type, and a named favourite wins over the first in the list', () => {
  const man = suggestNarratorVoice({ language: detectScriptLanguage(['सुबह की किरण']), type: 'man', voices })!;
  assert.equal(man.name, 'hi-IN-MadhurNeural');
  assert.deepEqual([man.type, man.assumed, man.adultInstead], ['man', false, false]);
  assert.equal(suggestNarratorVoice({ language: detectScriptLanguage(['સવારનો કિરણ']), type: 'woman', voices })!.name, 'gu-IN-DhwaniNeural');
  assert.equal(suggestNarratorVoice({ language: detectScriptLanguage(['The light']), type: 'woman', voices })!.name, 'en-US-AriaNeural', 'Aria is named before Ana, who is a child voice');
  assert.equal(suggestNarratorVoice({ language: detectScriptLanguage(['The light']), type: 'man', voices })!.name, 'en-US-GuyNeural');
});

test('with no type set a man\'s voice is taken and said to be assumed; a boy or a girl gets the adult voice and says so', () => {
  const none = suggestNarratorVoice({ language: detectScriptLanguage(['The light']), type: null, voices })!;
  assert.deepEqual([none.name, none.type, none.assumed], ['en-US-GuyNeural', 'man', true]);
  const girl = suggestNarratorVoice({ language: detectScriptLanguage(['The light']), type: 'girl', voices })!;
  assert.deepEqual([girl.name, girl.type, girl.adultInstead], ['en-US-AriaNeural', 'woman', true]);
  assert.match(describeSuggestion(girl, 'Aria'), /Aria \(English, woman, no free child voice\)/);
  assert.match(describeSuggestion(none, 'Guy'), /assumed: the narrator has no type set/);
  assert.equal(describeSuggestion(suggestNarratorVoice({ language: detectScriptLanguage(['सुबह']), type: 'man', voices })!, 'Madhur'), 'Madhur (Hindi, man)');
});

test('when the list has no voice of that gender the language still gets a voice, and a language with none gets no suggestion', () => {
  const tamilMan = suggestNarratorVoice({ language: detectScriptLanguage(['காலை']), type: 'man', voices })!;
  assert.equal(tamilMan.name, 'ta-IN-PallaviNeural', 'only a woman\'s Tamil voice is listed');
  assert.equal(suggestNarratorVoice({ language: detectScriptLanguage(['কাল সকালে']), type: 'woman', voices })!.name, 'bn-IN-TanishaaNeural', 'the Indian locale before the Bangladeshi one');
  assert.equal(suggestNarratorVoice({ language: detectScriptLanguage(['സുപ്രഭാതം']), type: 'man', voices }), null);
  assert.equal(suggestNarratorVoice({ language: null, type: 'man', voices }), null);
  assert.equal(suggestNarratorVoice({ language: detectScriptLanguage(['The light']), type: 'man', voices: [] }), null);
});

test('the suggestion is applied once for each film, not once for the open panel (APP-573)', () => {
  const fresh = { narratorUnset: true, noRecordingsYet: true };
  assert.equal(shouldApplySuggestion({ ...fresh, film: 'F:/one', appliedFor: null }), true);
  assert.equal(shouldApplySuggestion({ ...fresh, film: 'F:/one', appliedFor: 'F:/one' }), false, 'not twice for the same film');
  assert.equal(shouldApplySuggestion({ ...fresh, film: 'F:/two', appliedFor: 'F:/one' }), true, 'the next film gets it too');
  assert.equal(shouldApplySuggestion({ narratorUnset: false, noRecordingsYet: true, film: 'F:/two', appliedFor: null }), false);
  assert.equal(shouldApplySuggestion({ narratorUnset: true, noRecordingsYet: false, film: 'F:/two', appliedFor: null }), false);
});
