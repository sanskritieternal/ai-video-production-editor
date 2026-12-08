import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_RANKING_CONFIG } from './referenceRanking.ts';
import { RANKING_CONFIG_KEY, normalizeRankingConfig, readRankingConfig, resetRankingConfig, writeRankingConfig } from './rankingConfig.ts';

const withStorage = (initial: Record<string, string> = {}) => {
  const data = new Map(Object.entries(initial));
  (globalThis as { localStorage?: unknown }).localStorage = {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => { data.set(key, value); },
    removeItem: (key: string) => { data.delete(key); },
  };
  return data;
};

test('nothing or garbage gives the defaults', () => {
  assert.deepEqual(normalizeRankingConfig(undefined), DEFAULT_RANKING_CONFIG);
  assert.deepEqual(normalizeRankingConfig('nope'), DEFAULT_RANKING_CONFIG);
  assert.deepEqual(normalizeRankingConfig({ weights: { model: 'abc' }, minScore: NaN, maxResults: null }), DEFAULT_RANKING_CONFIG);
});

test('values are clamped to their limits and whole numbers are rounded', () => {
  const config = normalizeRankingConfig({ weights: { model: 99, approval: -4, priority: 1.234 }, minScore: 250, maxResults: 0.2, candidateLimit: 1000.6 });
  assert.deepEqual(config.weights, { model: 3, approval: 0, priority: 1.23 });
  assert.equal(config.minScore, 100);
  assert.equal(config.maxResults, 1);
  assert.equal(config.candidateLimit, 60);
});

test('numbers typed into a form as text are accepted, empty text is the default', () => {
  const config = normalizeRankingConfig({ weights: { model: '1.5', approval: '', priority: ' ' }, minScore: '55' });
  assert.equal(config.weights.model, 1.5);
  assert.equal(config.weights.approval, DEFAULT_RANKING_CONFIG.weights.approval);
  assert.equal(config.minScore, 55);
});

test('save, read back and reset round-trip through storage', () => {
  const data = withStorage();
  assert.deepEqual(readRankingConfig(), DEFAULT_RANKING_CONFIG);
  const saved = writeRankingConfig({ weights: { model: 2, approval: 0.5, priority: 0 }, minScore: 60, maxResults: 3, candidateLimit: 20 });
  assert.equal(data.has(RANKING_CONFIG_KEY), true);
  assert.deepEqual(readRankingConfig(), saved);
  assert.equal(readRankingConfig().minScore, 60);
  assert.deepEqual(resetRankingConfig(), DEFAULT_RANKING_CONFIG);
  assert.equal(data.has(RANKING_CONFIG_KEY), false);
  assert.deepEqual(readRankingConfig(), DEFAULT_RANKING_CONFIG);
});

test('corrupt stored data is ignored', () => {
  withStorage({ [RANKING_CONFIG_KEY]: '{not json' });
  assert.deepEqual(readRankingConfig(), DEFAULT_RANKING_CONFIG);
});
