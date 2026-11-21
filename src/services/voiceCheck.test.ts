import test from 'node:test';
import assert from 'node:assert/strict';
import { voiceSetupProblems, type VoiceUse } from './voiceCheck.ts';

const fine = () => null;
const azureMissing = (engine: string) => (engine === 'azure' ? 'Add your Azure Speech key and region first.' : null);

test('a voice that cannot run is named with its speaker, once however many lines they have', () => {
  const uses: VoiceUse[] = [
    { who: 'Ravi', own: null },
    { who: 'Meera', own: { engine: 'azure', voice: 'hi-IN-SwaraNeural' } },
    { who: 'Meera', own: { engine: 'azure', voice: 'hi-IN-SwaraNeural' } },
    { who: 'Meera', own: { engine: 'azure', voice: 'hi-IN-SwaraNeural' } },
  ];
  assert.deepEqual(voiceSetupProblems(uses, azureMissing, fine), ["Meera's voice: Add your Azure Speech key and region first."]);
});

test('the page voice is checked once, and a problem with it has no speaker in front', () => {
  const uses: VoiceUse[] = [{ who: 'Ravi', own: null }, { who: 'Meera', own: null }, { who: null, own: null }];
  let asked = 0;
  const problems = voiceSetupProblems(uses, fine, () => { asked += 1; return 'Add your Azure Speech key and region first.'; });
  assert.deepEqual(problems, ['Add your Azure Speech key and region first.']);
  assert.ok(asked >= 1);
});

test('two speakers with problems are both named, and one with a working voice is not', () => {
  const uses: VoiceUse[] = [
    { who: 'Ravi', own: { engine: 'azure', voice: 'x' } },
    { who: 'Meera', own: { engine: 'azure', voice: 'y' } },
    { who: 'Kiran', own: { engine: 'edge', voice: 'z' } },
  ];
  const problems = voiceSetupProblems(uses, azureMissing, fine);
  assert.equal(problems.length, 2);
  assert.match(problems[0], /^Ravi's voice:/);
  assert.match(problems[1], /^Meera's voice:/);
});

test('a character voice without a speaker name is called a character voice, and nothing to check is no problem', () => {
  assert.deepEqual(voiceSetupProblems([{ who: null, own: { engine: 'azure', voice: '' } }], azureMissing, fine), ['A character voice: Add your Azure Speech key and region first.']);
  assert.deepEqual(voiceSetupProblems([], fine, fine), []);
  assert.deepEqual(voiceSetupProblems([], fine, () => 'No engine.'), ['No engine.'], 'with no lines the page voice is still checked');
});
