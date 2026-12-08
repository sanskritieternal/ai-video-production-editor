import test from 'node:test';
import assert from 'node:assert/strict';
import {
  RANKING_MODELS,
  describeRankingSelection,
  isOfferedRankingModel,
  parseRankingSelection,
  rankingOptionValueToSelection,
  rankingSelectionToOptionValue,
  resolveRanking,
} from './rankingChoice.ts';

test('nothing set anywhere keeps ranking on Gemini embeddings, as today', () => {
  assert.deepEqual(resolveRanking(undefined, undefined), { mode: 'embeddings' });
  assert.deepEqual(resolveRanking('inherit', 'inherit'), { mode: 'embeddings' });
});

test('a project choice wins over the default, and inherit falls back to it', () => {
  const claude = { provider: 'anthropic' as const, model: 'claude-sonnet-5-5' };
  assert.deepEqual(resolveRanking(claude, { provider: 'gemini', model: 'gemini-2.5-flash' }), { mode: 'model', provider: 'anthropic', model: 'claude-sonnet-5-5' });
  assert.deepEqual(resolveRanking('inherit', claude), { mode: 'model', provider: 'anthropic', model: 'claude-sonnet-5-5' });
  assert.deepEqual(resolveRanking('embeddings', claude), { mode: 'embeddings' });
});

test('unknown or unoffered stored values become inherit', () => {
  assert.equal(parseRankingSelection('nonsense'), 'inherit');
  assert.equal(parseRankingSelection({ provider: 'openai', model: 'made-up' }), 'inherit');
  assert.deepEqual(parseRankingSelection({ provider: 'openai', model: 'gpt-5-nano' }), { provider: 'openai', model: 'gpt-5-nano' });
  assert.equal(isOfferedRankingModel('deepseek', 'deepseek-chat'), false);
});

test('the dropdown value round-trips and the label names the model', () => {
  for (const option of RANKING_MODELS) {
    const selection = { provider: option.provider, model: option.model };
    assert.deepEqual(rankingOptionValueToSelection(rankingSelectionToOptionValue(selection)), selection);
    assert.equal(describeRankingSelection(selection), option.label);
  }
  assert.equal(describeRankingSelection('embeddings'), 'Gemini embeddings only');
});

test('the batch warning names the model and the number of calls, and is empty for embeddings', async () => {
  const { rankingBatchWarning } = await import('./rankingChoice.ts');
  assert.equal(rankingBatchWarning({ mode: 'embeddings' }, 5), '');
  const text = rankingBatchWarning({ mode: 'model', provider: 'anthropic', model: 'claude-sonnet-5-5' }, 3);
  assert.match(text, /Claude Sonnet 5\.5/);
  assert.match(text, /3 shots/);
  assert.match(rankingBatchWarning({ mode: 'model', provider: 'gemini', model: 'gemini-2.5-flash' }, 1), /1 shot\./);
});
