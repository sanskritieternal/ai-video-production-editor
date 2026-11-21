import test from 'node:test';
import assert from 'node:assert/strict';
import { COMMERCIAL_LABELS, CORE_LANGUAGE_LABELS, VOICE_MODELS, VOICE_MODEL_TASK_LABELS, filterVoiceModels } from './voiceModels.ts';

test('every model has the fields the list shows, and an id of its own', () => {
  const ids = new Set<string>();
  for (const model of VOICE_MODELS) {
    assert.ok(!ids.has(model.id), `duplicate id ${model.id}`);
    ids.add(model.id);
    assert.ok(model.name && model.languages && model.licence && model.hardware, model.id);
    assert.ok(model.tasks.length > 0 && model.tasks.every((task) => task in VOICE_MODEL_TASK_LABELS), model.id);
    assert.ok(model.commercial in COMMERCIAL_LABELS, model.id);
    assert.ok(Array.isArray(model.covers) && model.covers.every((language) => language in CORE_LANGUAGE_LABELS), model.id);
  }
});

test('nothing is marked as run and heard here yet', () => {
  assert.ok(VOICE_MODELS.every((model) => model.verified === false));
});

test('a model that is not for commercial use says why in its licence or note', () => {
  for (const model of VOICE_MODELS.filter((entry) => entry.commercial === 'no')) {
    assert.match(`${model.licence} ${model.note || ''}`, /non-?commercial|NC|research/i, model.id);
  }
  // Conditions are spelled out too.
  for (const model of VOICE_MODELS.filter((entry) => entry.commercial === 'conditional')) assert.ok((model.note || '').length > 20, model.id);
});

test('the one open model that clones Gujarati is personal use only (the editor\'s Gujarati rule rests on this)', () => {
  const gujaratiCloners = filterVoiceModels({ language: 'gu', task: 'clone' });
  assert.deepEqual(gujaratiCloners.map((model) => model.id), ['omnivoice']);
  assert.equal(gujaratiCloners[0].commercial, 'no');
  // Speech to text and translation that cover Gujarati are commercial-friendly.
  const gujaratiOther = filterVoiceModels({ language: 'gu' }).filter((model) => !model.tasks.includes('clone'));
  assert.ok(gujaratiOther.some((model) => model.tasks.includes('transcribe') && model.commercial === 'yes'));
  assert.ok(gujaratiOther.some((model) => model.tasks.includes('translate') && model.commercial === 'yes'));
});

test('filters: task, commercial use, what fits a small computer, and a search word', () => {
  const clone = filterVoiceModels({ task: 'clone' });
  assert.ok(clone.length >= 6 && clone.every((model) => model.tasks.includes('clone')));
  const commercialClone = filterVoiceModels({ task: 'clone', use: 'commercial' });
  assert.ok(commercialClone.every((model) => model.commercial === 'yes'));
  assert.ok(!commercialClone.some((model) => model.id === 'omnivoice'));
  const allowedClone = filterVoiceModels({ task: 'clone', use: 'allowed' });
  assert.ok(allowedClone.some((model) => model.id === 'indextts2') && !allowedClone.some((model) => model.id === 'omnivoice'));
  // A processor-only run keeps models that can run on one; the 4 GB limit looks only at the video memory the projects name.
  assert.ok(filterVoiceModels({ cpuOnly: true }).every((model) => model.cpuOk));
  assert.ok(!filterVoiceModels({ cpuOnly: true }).some((model) => model.id === 'voxcpm2'));
  const fits4 = filterVoiceModels({ fitsGb: 4 });
  assert.ok(fits4.some((model) => model.id === 'kokoro-82m') && !fits4.some((model) => model.id === 'voxcpm2'));
  assert.ok(fits4.every((model) => (model.minVramGb ?? Infinity) <= 4));
  assert.ok(!fits4.some((model) => model.id === 'omnivoice'), 'a 6 GB model that merely can run slowly on a processor does not count as fitting 4 GB');
  assert.deepEqual(filterVoiceModels({ language: 'gu', task: 'transcribe' }).map((model) => model.id), ['faster-whisper-small']);
  assert.deepEqual(filterVoiceModels({ language: 'hi', task: 'transcribe' }).map((model) => model.id), ['faster-whisper-small', 'qwen3-asr']);
  assert.ok(filterVoiceModels({ query: 'gujarati' }).some((model) => model.id === 'omnivoice'));
  assert.equal(filterVoiceModels({ query: 'zzzz-nothing' }).length, 0);
  assert.equal(filterVoiceModels({}).length, VOICE_MODELS.length);
});
