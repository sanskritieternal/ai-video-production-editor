const test = require('node:test');
const assert = require('node:assert/strict');
const { readModelOption, matchModel } = require('./agent-models');

const configOptions = [
  { id: 'mode', category: 'mode', currentValue: 'default', options: [{ value: 'default', name: 'Default' }] },
  {
    id: 'model', category: 'model', currentValue: 'default',
    options: [
      { value: 'default', name: 'Default (recommended)' },
      { group: 'more', name: 'More', options: [{ value: 'opus', name: 'Opus 5' }, { value: 'claude-sonnet-5', name: 'Sonnet 5' }] },
    ],
  },
];

test('the model setting is read from a session, including grouped choices', () => {
  const option = readModelOption(configOptions);
  assert.equal(option.configId, 'model');
  assert.equal(option.current, 'default');
  assert.deepEqual(option.models.map((model) => model.value), ['default', 'opus', 'claude-sonnet-5']);
  assert.equal(readModelOption([{ id: 'mode', category: 'mode', options: [] }]), null);
  assert.equal(readModelOption(undefined), null);
});

test('a requested model is matched exactly, then loosely, else not at all', () => {
  const { models } = readModelOption(configOptions);
  assert.equal(matchModel(models, 'opus'), 'opus');
  assert.equal(matchModel(models, 'Sonnet 5'), 'claude-sonnet-5');
  assert.equal(matchModel(models, 'sonnet'), 'claude-sonnet-5');
  assert.equal(matchModel(models, 'haiku'), null);
  assert.equal(matchModel(models, ''), null);
});
