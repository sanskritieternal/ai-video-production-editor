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
  assert.equal(isOfferedRankingModel('deepseek', 'deepseek-reasoner'), false, 'a slow reasoning model is not offered for ranking');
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

test('the four OpenAI-compatible hosts are offered with their registry model ids', () => {
  for (const [provider, model] of [['deepseek', 'deepseek-chat'], ['moonshot', 'kimi-k2-0905-preview'], ['zai', 'glm-4.6'], ['dashscope', 'qwen-plus']] as const) {
    assert.equal(isOfferedRankingModel(provider, model), true, `${provider}:${model}`);
    assert.deepEqual(parseRankingSelection({ provider, model }), { provider, model });
  }
});

test('every offered ranking model is in the shared hosted text catalog', async () => {
  const { HOSTED_TEXT_MODELS } = await import('./hostedTextModels.ts');
  const providerKey: Record<string, string> = { openai: 'openai-api', anthropic: 'anthropic' };
  for (const option of RANKING_MODELS) {
    if (option.provider === 'gemini') continue; // Gemini models live in the Google catalog, not the hosted list
    const key = providerKey[option.provider] ?? option.provider;
    assert.ok((HOSTED_TEXT_MODELS[key] ?? []).some((entry) => entry.id === option.model), `${option.provider}:${option.model} is not in the catalog`);
  }
});
