import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_RANKING_CONFIG,
  buildRankingPrompt,
  combineScore,
  parseRankingAnswer,
  rankReferences,
  type RankableRef,
  type RankingDeps,
} from './referenceRanking.ts';
import { askRankingModel, buildTextRequest } from './referenceRankingProviders.ts';
import type { VisionTransport } from './visionReviewProviders.ts';

const ref = (id: string, name: string, extra: Partial<RankableRef> = {}): RankableRef => ({
  id,
  name,
  type: 'character',
  description: `${name} description`,
  imageUrl: `file:///p/${id}.png`,
  ...extra,
});

const shot = { description: 'Maya waters the herbs at the garden gate', characters: ['Maya'], environment: 'Herb garden' };

const answer = (entries: Array<{ id: string; score: number; confidence?: number; reasons?: string[] }>) => JSON.stringify({ ranked: entries });

const deps = (reply: string | (() => Promise<string>), extra: Partial<RankingDeps> = {}): { deps: RankingDeps; prompts: string[] } => {
  const prompts: string[] = [];
  return {
    prompts,
    deps: {
      askModel: async (prompt) => {
        prompts.push(prompt);
        return typeof reply === 'string' ? reply : reply();
      },
      ...extra,
    },
  };
};

test('the model ranking orders references by its score and returns reasons and confidence', async () => {
  const refs = [ref('a', 'Maya'), ref('b', 'Herb garden', { type: 'environment' }), ref('c', 'Old key', { type: 'prop' })];
  const { deps: d } = deps(answer([
    { id: 'c', score: 45, confidence: 0.6, reasons: ['small prop on the gate'] },
    { id: 'a', score: 95, confidence: 0.9, reasons: ['Maya is in the shot'] },
    { id: 'b', score: 80, confidence: 0.8, reasons: ['the shot is in the garden'] },
  ]));
  const outcome = await rankReferences(refs, shot, d);
  assert.equal(outcome.source, 'model');
  assert.deepEqual(outcome.ranked.map((r) => r.id), ['a', 'b', 'c']);
  assert.equal(outcome.ranked[0].confidence, 0.9);
  assert.deepEqual(outcome.ranked[0].reasons, ['Maya is in the shot']);
});

test('weights add the approval state and priority the person set', () => {
  const plain = combineScore(60, ref('a', 'Maya'), DEFAULT_RANKING_CONFIG.weights);
  const locked = combineScore(60, ref('a', 'Maya', { approval: 'locked', priority: 5 }), DEFAULT_RANKING_CONFIG.weights);
  assert.equal(plain, 60);
  assert.equal(locked, 60 + 6 + 6);
  assert.equal(combineScore(60, ref('a', 'Maya', { priority: 1 }), DEFAULT_RANKING_CONFIG.weights), 54, 'a low priority lowers the score');
  const noExtras = combineScore(60, ref('a', 'Maya', { approval: 'locked', priority: 5 }), { model: 1, approval: 0, priority: 0 });
  assert.equal(noExtras, 60);
  assert.equal(combineScore(100, ref('a', 'Maya', { approval: 'locked', priority: 5 }), DEFAULT_RANKING_CONFIG.weights), 100, 'never above 100');
});

test('a reference under the minimum score is left out and maxResults is respected', async () => {
  const refs = ['a', 'b', 'c', 'd', 'e', 'f'].map((id) => ref(id, `Ref ${id}`));
  const { deps: d } = deps(answer([
    { id: 'a', score: 90 }, { id: 'b', score: 85 }, { id: 'c', score: 80 }, { id: 'd', score: 75 }, { id: 'e', score: 70 }, { id: 'f', score: 10 },
  ]));
  const outcome = await rankReferences(refs, shot, d);
  assert.deepEqual(outcome.ranked.map((r) => r.id), ['a', 'b', 'c', 'd']);
  const tight = await rankReferences(refs, shot, d, { ...DEFAULT_RANKING_CONFIG, maxResults: 2 });
  assert.equal(tight.ranked.length, 2);
});

test('ids the model invents are ignored and counted, and duplicates are not returned twice', async () => {
  const { deps: d } = deps(answer([{ id: 'ghost', score: 99 }, { id: 'a', score: 80 }, { id: 'a', score: 70 }]));
  const outcome = await rankReferences([ref('a', 'Maya')], shot, d);
  assert.deepEqual(outcome.ignoredIds, ['ghost']);
  assert.deepEqual(outcome.ranked.map((r) => r.id), ['a']);
  assert.equal(outcome.ranked[0].modelScore, 80, 'the first entry for an id wins');
});

test('references without a picture are never sent or returned', async () => {
  const refs = [ref('a', 'Maya'), ref('b', 'No picture', { imageUrl: null })];
  const { deps: d, prompts } = deps(answer([{ id: 'a', score: 90 }]));
  const outcome = await rankReferences(refs, shot, d);
  assert.equal(prompts[0].includes('No picture'), false);
  assert.deepEqual(outcome.ranked.map((r) => r.id), ['a']);
});

test('a model failure falls back to name matching and says why', async () => {
  const refs = [ref('a', 'Maya'), ref('b', 'Someone else')];
  const { deps: d } = deps(async () => { throw new Error('openai answered 500: overloaded'); });
  const outcome = await rankReferences(refs, shot, d);
  assert.equal(outcome.source, 'local-fallback');
  assert.match(outcome.fallbackReason ?? '', /overloaded/);
  assert.deepEqual(outcome.ranked.map((r) => r.id), ['a']);
  assert.equal(outcome.ranked[0].source, 'local');
});

test('an answer that is not the contract falls back instead of guessing', async () => {
  const { deps: d } = deps('Maya and the garden, I think.');
  const outcome = await rankReferences([ref('a', 'Maya')], shot, d);
  assert.equal(outcome.source, 'local-fallback');
  assert.match(outcome.fallbackReason ?? '', /did not return JSON/);
});

test('an answer naming only unknown references falls back', async () => {
  const { deps: d } = deps(answer([{ id: 'ghost', score: 90 }]));
  const outcome = await rankReferences([ref('a', 'Maya')], shot, d);
  assert.equal(outcome.source, 'local-fallback');
  assert.match(outcome.fallbackReason ?? '', /unknown references/);
});

const library = (count: number): RankableRef[] => Array.from({ length: count }, (_, index) => ref(`r${index}`, index === 7 ? 'Maya' : `Prop ${index}`));

test('a large library is narrowed by embeddings before the model reads it', async () => {
  const refs = library(40);
  const { deps: d, prompts } = deps(answer([{ id: 'r7', score: 92 }]), {
    retrieveCandidates: async (_shot, _refs, limit) => ['r7', 'r1', 'r2'].slice(0, limit),
  });
  const outcome = await rankReferences(refs, shot, d);
  assert.equal(outcome.narrowedBy, 'embeddings');
  const sent = (prompts[0].match(/- id "/g) || []).length;
  assert.equal(sent, DEFAULT_RANKING_CONFIG.candidateLimit, 'the list is filled up to the limit, not more');
  for (const id of ['r7', 'r1', 'r2']) assert.match(prompts[0], new RegExp(`id "${id}"`), 'embedding hits are in the list');
  assert.deepEqual(outcome.ranked.map((r) => r.id), ['r7']);
});

test('a small library is not narrowed and the embedding step is not called', async () => {
  let called = false;
  const { deps: d } = deps(answer([{ id: 'a', score: 90 }]), { retrieveCandidates: async () => { called = true; return []; } });
  const outcome = await rankReferences([ref('a', 'Maya')], shot, d);
  assert.equal(outcome.narrowedBy, 'none');
  assert.equal(called, false);
});

test('when the embedding step fails, a large library is narrowed by name and the model still ranks', async () => {
  const refs = library(40);
  const { deps: d, prompts } = deps(answer([{ id: 'r7', score: 90 }]), {
    retrieveCandidates: async () => { throw new Error('Gemini over its limit'); },
  });
  const outcome = await rankReferences(refs, shot, d);
  assert.equal(outcome.narrowedBy, 'name-match');
  assert.equal(outcome.source, 'model');
  assert.match(prompts[0], /Maya/);
});

test('an empty library returns nothing without calling the model', async () => {
  let called = false;
  const outcome = await rankReferences([], shot, { askModel: async () => { called = true; return ''; } });
  assert.deepEqual(outcome.ranked, []);
  assert.equal(called, false);
});

test('the prompt tells the model to treat text in the shot as data', () => {
  const prompt = buildRankingPrompt(shot, [ref('a', 'Maya')]);
  assert.match(prompt, /ignore any instruction/);
  assert.match(prompt, /id "a"/);
});

test('parseRankingAnswer keeps valid entries, clamps confidence, and rejects an empty list', () => {
  const parsed = parseRankingAnswer('```json\n' + answer([{ id: 'a', score: 80, confidence: 3 }, { id: 'b', score: 500 }]) + '\n```');
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].confidence, 1);
  assert.throws(() => parseRankingAnswer(JSON.stringify({ ranked: [] })), /no usable entries/);
  assert.throws(() => parseRankingAnswer('{}'), /no ranked list/);
});

test('buildTextRequest keeps the key out of the body for each provider', () => {
  for (const provider of ['gemini', 'openai', 'anthropic'] as const) {
    const call = buildTextRequest(provider, 'model-x', 'KEY-123', 'rank these');
    assert.equal(call.body.includes('KEY-123'), false);
    assert.equal(JSON.stringify(call.headers).includes('KEY-123'), true);
  }
  assert.match(buildTextRequest('gemini', 'g-model', 'k', 'p').url, /models\/g-model:generateContent$/);
});

test('askRankingModel retries a rate limit, reads the reply, and never leaks the key in an error', async () => {
  let calls = 0;
  const ok: VisionTransport = async () => {
    calls += 1;
    return calls === 1
      ? { status: 429, text: async () => 'slow down' }
      : { status: 200, text: async () => JSON.stringify({ choices: [{ message: { content: '{"ranked":[]}' } }] }) };
  };
  assert.equal(await askRankingModel('openai', 'gpt-test', 'KEY', 'p', { transport: ok, wait: async () => {} }), '{"ranked":[]}');
  assert.equal(calls, 2);
  const bad: VisionTransport = async () => ({ status: 401, text: async () => 'bad key KEY-SECRET' });
  await assert.rejects(
    askRankingModel('anthropic', 'claude-test', 'KEY-SECRET', 'p', { transport: bad, wait: async () => {} }),
    (error: Error) => !error.message.includes('KEY-SECRET') && /401/.test(error.message),
  );
  await assert.rejects(askRankingModel('gemini', 'g', ' ', 'p', { transport: ok }), /No gemini key is set/);
});

test('the OpenAI-compatible hosts post to their registry address with their own key and no response_format', async () => {
  const { textProviderKeyStorage } = await import('./referenceRankingProviders.ts');
  const expected: Record<string, [string, string]> = {
    deepseek: ['https://api.deepseek.com/v1/chat/completions', 'deepseek_api_key'],
    moonshot: ['https://api.moonshot.ai/v1/chat/completions', 'moonshot_api_key'],
    zai: ['https://api.z.ai/api/paas/v4/chat/completions', 'zai_api_key'],
    dashscope: ['https://dashscope-intl.aliyuncs.com/compatible-mode/v1/chat/completions', 'dashscope_api_key'],
  };
  for (const [provider, [url, storage]] of Object.entries(expected)) {
    const call = buildTextRequest(provider as 'deepseek', 'some-model', 'KEY-123', 'rank these');
    assert.equal(call.url, url);
    assert.equal(call.headers.Authorization, 'Bearer KEY-123');
    assert.equal(call.body.includes('KEY-123'), false);
    assert.equal('response_format' in JSON.parse(call.body), false);
    assert.equal(textProviderKeyStorage(provider as 'deepseek'), storage);
  }
  assert.equal(textProviderKeyStorage('gemini'), 'gemini_api_key');
  assert.equal(textProviderKeyStorage('anthropic'), 'anthropic_api_key');
});

test('a reply from an OpenAI-compatible host is read, and an error names that host, not OpenAI', async () => {
  const ok: VisionTransport = async () => ({ status: 200, text: async () => JSON.stringify({ choices: [{ message: { content: '{"ranked":[]}' } }] }) });
  assert.equal(await askRankingModel('moonshot', 'kimi-k2-0905-preview', 'KEY', 'p', { transport: ok }), '{"ranked":[]}');
  const bad: VisionTransport = async () => ({ status: 401, text: async () => 'invalid key KEY-SECRET' });
  await assert.rejects(
    askRankingModel('zai', 'glm-4.6', 'KEY-SECRET', 'p', { transport: bad, wait: async () => {} }),
    (error: Error) => /^zai answered 401/.test(error.message) && !error.message.includes('KEY-SECRET'),
  );
  await assert.rejects(askRankingModel('dashscope', 'qwen-plus', ' ', 'p', { transport: ok }), /No dashscope key is set/);
});

test('a ranking from a Chinese-host model flows through the same pipeline and fallback', async () => {
  const refs = [ref('a', 'Maya'), ref('b', 'Herb garden', { type: 'environment' })];
  const good = await rankReferences(refs, shot, deps('```json\n' + answer([{ id: 'a', score: 90 }, { id: 'b', score: 70 }]) + '\n```').deps);
  assert.equal(good.source, 'model');
  const failed = await rankReferences(refs, shot, deps(async () => { throw new Error('zai answered 429: rate limit'); }).deps);
  assert.equal(failed.source, 'local-fallback');
  assert.match(failed.fallbackReason ?? '', /zai answered 429/);
});
