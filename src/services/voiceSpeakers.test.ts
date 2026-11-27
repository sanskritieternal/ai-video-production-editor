import test from 'node:test';
import assert from 'node:assert/strict';
import {
  assignBackupSpeakerVoices, assignSpeakerVoices, groupBySpeaker, hasSpeakerLines, lineWithMood, listSpeakers, parseSpeakerLines, speakerPrefix, voiceForLine,
  type VoiceOption,
} from './voiceSpeakers.ts';

test('speaker prefixes: 1 to 3 words in Latin or Devanagari, then a colon', () => {
  assert.deepEqual(speakerPrefix('Narrator: Once upon a time.'), { speaker: 'Narrator', rest: 'Once upon a time.' });
  assert.deepEqual(speakerPrefix('राधा: नमस्ते'), { speaker: 'राधा', rest: 'नमस्ते' });
  assert.deepEqual(speakerPrefix('  Dr. Ravi Kumar : Hello'), { speaker: 'Dr. Ravi Kumar', rest: 'Hello' });
  assert.equal(speakerPrefix('The old man said: hello'), null, 'four words is not a name');
  assert.equal(speakerPrefix('10:30 is the time'), null);
  assert.equal(speakerPrefix('https://example.com'), null);
  assert.equal(speakerPrefix('No colon here'), null);
  assert.ok(hasSpeakerLines('Hello\nRavi: hi'));
  assert.ok(!hasSpeakerLines('Just a plain line.\nAnother one.'));
});

test('lines: one per line, names removed, unnamed lines continue the previous speaker', () => {
  const lines = parseSpeakerLines('Intro line.\nNarrator: It was late.\nRavi: Who is there?\nIt is me.\n\nराधा: मैं हूँ।\nRavi:\nCome in.');
  assert.deepEqual(lines, [
    { speaker: null, text: 'Intro line.' },
    { speaker: 'Narrator', text: 'It was late.' },
    { speaker: 'Ravi', text: 'Who is there?' },
    { speaker: 'Ravi', text: 'It is me.' },
    { speaker: 'राधा', text: 'मैं हूँ।' },
    { speaker: 'Ravi', text: 'Come in.' },
  ]);
  assert.deepEqual(listSpeakers(lines), ['Narrator', 'Ravi', 'राधा']);
  assert.deepEqual(groupBySpeaker(lines).map((group) => [group.speaker, group.lines, group.words]), [[null, 1, 2], ['Narrator', 1, 3], ['Ravi', 3, 8], ['राधा', 1, 2]]);
});

const hindi: VoiceOption[] = [
  { id: 'hi-IN-SwaraNeural', locale: 'hi-IN', gender: 'Female' },
  { id: 'hi-IN-MadhurNeural', locale: 'hi-IN', gender: 'Male' },
  { id: 'hi-IN-AaravNeural', locale: 'hi-IN', gender: 'Male' },
  { id: 'hi-IN-AnanyaNeural', locale: 'hi-IN', gender: 'Female' },
  { id: 'en-US-AriaNeural', locale: 'en-US', gender: 'Female' },
];

test('default voices: main voice first, then alternating gender in the same language', () => {
  const voices = assignSpeakerVoices(['Narrator', 'Ravi', 'Radha', 'Mohan', 'Five'], 'hi-IN-SwaraNeural', hindi);
  assert.equal(voices.Narrator, 'hi-IN-SwaraNeural');
  assert.equal(voices.Ravi, 'hi-IN-MadhurNeural');
  assert.equal(voices.Radha, 'hi-IN-AnanyaNeural');
  assert.equal(voices.Mohan, 'hi-IN-AaravNeural');
  assert.equal(voices.Five, 'hi-IN-SwaraNeural', 'no unused Hindi voice left: share the main voice, never another language');
});

test('saved choices win when the voice exists; unknown ones are ignored', () => {
  const voices = assignSpeakerVoices(['A', 'B'], 'hi-IN-SwaraNeural', hindi, { B: 'hi-IN-AnanyaNeural', A: 'xx-Gone' });
  assert.deepEqual(voices, { A: 'hi-IN-SwaraNeural', B: 'hi-IN-AnanyaNeural' });
  // No voice list (MiniMax): everyone shares the main voice unless chosen.
  assert.deepEqual(assignSpeakerVoices(['A', 'B'], 'Wise_Woman', [], { B: 'Calm_Man' }), { A: 'Wise_Woman', B: 'Calm_Man' });
});

test('gender-less lists (Gemini) still give distinct voices', () => {
  const gemini = ['Kore', 'Puck', 'Leda'].map((id) => ({ id }));
  assert.deepEqual(assignSpeakerVoices(['A', 'B', 'C'], 'Kore', gemini), { A: 'Kore', B: 'Puck', C: 'Leda' });
});

test('backup voices keep speakers distinct', () => {
  const primary = { A: 'hi-IN-SwaraNeural', B: 'hi-IN-MadhurNeural' };
  assert.deepEqual(assignBackupSpeakerVoices('azure', ['A', 'B'], primary, '', []), primary);
  const gemini = ['Kore', 'Puck', 'Leda'].map((id) => ({ id }));
  assert.deepEqual(assignBackupSpeakerVoices('gemini', ['A', 'B'], primary, 'Leda', gemini), { A: 'Leda', B: 'Kore' });
  const windows: VoiceOption[] = [
    { id: 'Microsoft Kalpana', locale: 'hi-IN', gender: 'Female' },
    { id: 'Microsoft Hemant', locale: 'hi-IN', gender: 'Male' },
    { id: 'Microsoft Zira Desktop', locale: 'en-US', gender: 'Female' },
  ];
  assert.deepEqual(assignBackupSpeakerVoices('windows', ['A', 'B', 'C'], primary, 'Microsoft Kalpana', windows), { A: 'Microsoft Kalpana', B: 'Microsoft Hemant', C: 'Microsoft Kalpana' });
  assert.deepEqual(assignBackupSpeakerVoices('elevenlabs', ['A', 'B'], primary, 'voice-1', []), { A: 'voice-1', B: 'voice-1' });
});

test('voiceForLine falls back to the main voice for lines before any name', () => {
  assert.equal(voiceForLine({ speaker: null, text: 'x' }, { A: 'v1' }, 'main'), 'main');
  assert.equal(voiceForLine({ speaker: 'A', text: 'x' }, { A: 'v1' }, 'main'), 'v1');
});

import { fountainToSpeakerLines, scriptFileToText } from './voiceSpeakers.ts';

test('a Fountain screenplay becomes speaker lines (dialogue only)', () => {
  const script = 'INT. HUT - DAY\n\nThe sage sits by the fire.\n\nRAVI\n(softly)\nWhy do you wait?\nThe night is long.\n\nSAGE (V.O.)\nFor the first light.\n\nCUT TO:\n';
  assert.equal(fountainToSpeakerLines(script), 'Ravi: Why do you wait? The night is long.\nSage: For the first light.');
  assert.equal(scriptFileToText('scene.fountain', script), 'Ravi: Why do you wait? The night is long.\nSage: For the first light.');
});

test('plain and Name: scripts are loaded as they are, minus BOM and Windows line ends', () => {
  assert.equal(scriptFileToText('a.txt', '﻿Ravi: Hello.\r\nSage: Hi.\r\n'), 'Ravi: Hello.\nSage: Hi.');
  assert.equal(scriptFileToText('b.txt', 'Just one line.'), 'Just one line.');
});

test('speaker lines also come as "[Name]:", "**Name:**", "- Name:" and with a mood', () => {
  assert.deepEqual(speakerPrefix('[Ravi]: Who is there?'), { speaker: 'Ravi', rest: 'Who is there?' });
  assert.deepEqual(speakerPrefix('**Meera:** I am here.'), { speaker: 'Meera', rest: 'I am here.' });
  assert.deepEqual(speakerPrefix('**Meera**: I am here.'), { speaker: 'Meera', rest: 'I am here.' });
  assert.deepEqual(speakerPrefix('- Ravi: Come in.'), { speaker: 'Ravi', rest: 'Come in.' });
  assert.deepEqual(speakerPrefix('* Dr. Ravi Kumar: Come in.'), { speaker: 'Dr. Ravi Kumar', rest: 'Come in.' });
  assert.deepEqual(speakerPrefix('Meera (whispering): Be quiet.'), { speaker: 'Meera', rest: 'Be quiet.', mood: 'whispering' });
  assert.deepEqual(speakerPrefix('Meera [very angry]: Get out.'), { speaker: 'Meera', rest: 'Get out.', mood: 'very angry' });
  assert.deepEqual(speakerPrefix('**Meera (tired):** Not now.'), { speaker: 'Meera', rest: 'Not now.', mood: 'tired' });
  assert.deepEqual(speakerPrefix('राधा (धीरे से): नमस्ते'), { speaker: 'राधा', rest: 'नमस्ते', mood: 'धीरे से' });
  assert.deepEqual(speakerPrefix('Ravi (sad):'), { speaker: 'Ravi', rest: '', mood: 'sad' });
});

test('directives, times, links and numbers in brackets are not speakers', () => {
  assert.equal(speakerPrefix('[emotion: sad] I am here.'), null);
  assert.equal(speakerPrefix('[pause 1s]'), null);
  assert.equal(speakerPrefix('[[NPX|N P X]]: now'), null);
  assert.equal(speakerPrefix('Meera (page 3): see below'), null, 'a number is not a mood');
  assert.equal(speakerPrefix('- 10:30 is the time'), null);
  assert.equal(speakerPrefix('https://example.com'), null);
  assert.equal(speakerPrefix('**Bold text** without a colon'), null);
});

test('a mood belongs to the whole turn and a new name without one clears it', () => {
  const lines = parseSpeakerLines('Meera (worried): Where is he?\nHe should be back.\nRavi: Do not worry.\nMeera:\nI will wait.');
  assert.deepEqual(lines, [
    { speaker: 'Meera', text: 'Where is he?', mood: 'worried' },
    { speaker: 'Meera', text: 'He should be back.', mood: 'worried' },
    { speaker: 'Ravi', text: 'Do not worry.' },
    { speaker: 'Meera', text: 'I will wait.' },
  ]);
  assert.deepEqual(listSpeakers(lines), ['Meera', 'Ravi']);
});

test('a mood after the name travels with the text as a tag, and a line without one is left as it is', () => {
  assert.equal(lineWithMood({ text: 'Where is he?', mood: 'worried' }), '[mood: worried] Where is he?');
  assert.equal(lineWithMood({ text: 'Where is he?' }), 'Where is he?');
  assert.deepEqual(parseSpeakerLines('Meera (very worried): Where is he?\nHe is late.').map((line) => lineWithMood(line)), ['[mood: very worried] Where is he?', '[mood: very worried] He is late.']);
});

test('a comment line is nobody\'s line, and does not carry the speaker on', async () => {
  const { parseSpeakerLines } = await import('./voiceSpeakers.ts');
  const lines = parseSpeakerLines(['Ravi: Hello.', '// Meera should hurry here', 'Meera: Hi.', '   // another note', 'And more.'].join('\n'));
  assert.deepEqual(lines.map((line) => [line.speaker, line.text]), [['Ravi', 'Hello.'], ['Meera', 'Hi.'], ['Meera', 'And more.']]);
});

test('the offline backup gives each speaker a different local voice of the language, women and men alternating', () => {
  const primary = { A: 'hi-IN-SwaraNeural', B: 'hi-IN-MadhurNeural', C: 'hi-IN-SwaraNeural' };
  const local: VoiceOption[] = [
    { id: 'af_heart', locale: 'en-US', gender: 'Female' }, { id: 'am_michael', locale: 'en-US', gender: 'Male' },
    { id: 'hf_alpha', locale: 'hi-IN', gender: 'Female' }, { id: 'hf_beta', locale: 'hi-IN', gender: 'Female' }, { id: 'hm_omega', locale: 'hi-IN', gender: 'Male' }, { id: 'hm_psi', locale: 'hi-IN', gender: 'Male' },
  ];
  const voices = assignBackupSpeakerVoices('local', ['A', 'B', 'C'], primary, 'hf_alpha', local);
  assert.equal(voices.A, 'hf_alpha', 'the first speaker gets the backup voice');
  assert.ok(['hm_omega', 'hm_psi'].includes(voices.B), `B is a Hindi man: ${voices.B}`);
  assert.ok(['hf_beta', 'hf_alpha'].includes(voices.C) && voices.C !== voices.B);
  assert.ok(Object.values(voices).every((voice) => voice.startsWith('h')), 'every speaker keeps to Hindi');
});
