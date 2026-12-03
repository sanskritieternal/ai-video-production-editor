import test from 'node:test';
import assert from 'node:assert/strict';

import {
  assertAnalysisRoute,
  guessLocalVision,
  normalizeNeurocinematicsResult,
  parseNeurocinematicsResult,
  planAnalysisRoute,
  planAnalysisRoutes,
  type AnalysisRouteState,
} from './analysisRouting.ts';

const state = (patch: Partial<AnalysisRouteState> = {}): AnalysisRouteState => ({
  hasGeminiKey: false,
  hasReplicateKey: false,
  googleViaReplicate: false,
  local: { ready: false, model: '', textProvider: 'gemini', vision: 'unknown' },
  text: { providerId: 'gemini-api', available: false, reason: 'Add a Gemini API key in Settings.' },
  ...patch,
});
const MODELS = { quick: 'flash', deep: 'pro', audio: 'flash', audience: 'flash' };
const localVision = (vision: 'yes' | 'no' | 'unknown', textProvider: 'gemini' | 'local' = 'gemini') =>
  ({ ready: true, model: 'qwen3.5:9b', textProvider, vision });

test('with nothing connected every pass is blocked and says what to add', () => {
  const routes = planAnalysisRoutes(state(), MODELS);
  for (const route of Object.values(routes)) {
    assert.equal(route.ready, false, route.pass);
    assert.equal(route.provider, null, route.pass);
    assert.match(route.reason, /Gemini API key|Local AI/, route.pass);
  }
  assert.throws(() => assertAnalysisRoute('deep', 'pro', state()), /only Gemini accepts video/);
});

test('with a Gemini key and the default text provider every pass runs on Gemini', () => {
  const routes = planAnalysisRoutes(state({ hasGeminiKey: true, text: { providerId: 'gemini-api', available: true, reason: '' } }), MODELS);
  assert.deepEqual(Object.values(routes).map((route) => route.provider), ['gemini', 'gemini', 'gemini', 'gemini']);
  assert.equal(routes.deep.label, 'Gemini · pro');
});

test('only a local vision model: Quick Scan runs locally, Deep and Audio stay blocked', () => {
  const only = state({ local: localVision('yes', 'local'), text: { providerId: 'local-server', modelId: 'qwen3.5:9b', available: true, reason: '' } });
  const routes = planAnalysisRoutes(only, MODELS);
  assert.equal(routes.quick.ready, true);
  assert.equal(routes.quick.provider, 'local');
  assert.equal(routes.quick.model, 'qwen3.5:9b');
  assert.equal(routes.quick.warning, undefined);
  assert.equal(routes.audience.provider, 'local');
  assert.equal(routes.deep.ready, false);
  assert.equal(routes.audio.ready, false);
});

test('a local model also takes Quick Scan when there is no Gemini key, whatever the text setting', () => {
  const route = planAnalysisRoute('quick', state({ local: localVision('yes', 'gemini') }), 'flash');
  assert.equal(route.provider, 'local');
});

test('a Gemini key keeps Quick Scan on Gemini unless local is the text provider', () => {
  assert.equal(planAnalysisRoute('quick', state({ hasGeminiKey: true, local: localVision('yes', 'gemini') }), 'flash').provider, 'gemini');
  assert.equal(planAnalysisRoute('quick', state({ hasGeminiKey: true, local: localVision('yes', 'local') }), 'flash').provider, 'local');
});

test('a local model known not to read images blocks Quick Scan and never falls back to Gemini', () => {
  const noKey = planAnalysisRoute('quick', state({ local: localVision('no') }), 'flash');
  assert.equal(noKey.ready, false);
  assert.match(noKey.reason, /does not read images/);
  assert.match(noKey.reason, /add a Gemini API key/);
  const withKey = planAnalysisRoute('quick', state({ hasGeminiKey: true, local: localVision('no', 'local') }), 'flash');
  assert.equal(withKey.ready, false, 'the user chose local for text; do not silently send frames to Gemini');
  assert.match(withKey.reason, /switch the text provider back to Gemini/);
});

test('an unconfirmed local model may run, with a warning', () => {
  const route = planAnalysisRoute('quick', state({ local: localVision('unknown') }), 'flash');
  assert.equal(route.ready, true);
  assert.match(route.warning || '', /Could not confirm/);
  assert.equal(guessLocalVision('llava:13b'), 'yes');
  assert.equal(guessLocalVision('my-custom-model'), 'unknown', 'a name alone never rules vision out');
});

test('Audience Fit follows the text provider, or Replicate when Google models are routed there', () => {
  const codex = planAnalysisRoute('audience', state({ text: { providerId: 'codex-agent', available: true, reason: '' } }), 'flash');
  assert.equal(codex.provider, 'codex');
  const unavailable = planAnalysisRoute('audience', state({ text: { providerId: 'codex-agent', available: false, reason: 'Install and sign in to Codex.' } }), 'flash');
  assert.equal(unavailable.reason, 'Install and sign in to Codex.');
  assert.equal(planAnalysisRoute('audience', state({ googleViaReplicate: true, hasReplicateKey: true }), 'flash').provider, 'replicate');
  assert.match(planAnalysisRoute('audience', state({ googleViaReplicate: true, hasGeminiKey: true }), 'flash').reason, /Replicate API key/);
});

test('a complete result passes through with nothing marked missing', () => {
  const scene = {
    id: 's1', timestamp: '0:05', description: 'd', visualFeedback: 'v', soundFeedback: 's', scientificPrinciple: 'p', mirrorNeurons: 'm',
    eventSegmentation: 'e', kuleshovEffect: 'k', cognitivePsychology: 'c', psychoacoustics: 'a', deliberatePractice: 'dp', improvementSuggestion: 'i',
  };
  const result = normalizeNeurocinematicsResult({
    analysisProcess: 'how',
    overallFeedback: { neurocinematics: 'a', kuleshovEffect: 'b', cognitivePsychology: 'c', soundDesign: 'd', deliberatePractice: 'e' },
    scenes: [scene],
  });
  assert.equal(result.missingFields, undefined);
  assert.deepEqual(result.scenes[0], scene);
});

test('a partial result is kept, filled with empty text and labelled', () => {
  const result = parseNeurocinematicsResult('Here you go:\n```json\n{"overallFeedback":{"neurocinematics":"close framing"},"scenes":[{"timestamp":"0:05","description":"A door"},"junk",{}]}\n```');
  assert.equal(result.analysisProcess, '');
  assert.equal(result.overallFeedback.neurocinematics, 'close framing');
  assert.equal(result.overallFeedback.soundDesign, '');
  assert.equal(result.scenes.length, 1, 'non-objects and empty scenes are dropped');
  assert.equal(result.scenes[0].id, '1');
  assert.equal(result.scenes[0].improvementSuggestion, '');
  assert.deepEqual(result.missingFields, ['how the analysis was done', 'part of the overall feedback', 'some notes in 1 of 1 scenes']);
});

test('an answer with nothing usable is an error, not an empty result', () => {
  assert.throws(() => parseNeurocinematicsResult('I cannot see any images.'), /not in a form this page can read/);
  assert.throws(() => normalizeNeurocinematicsResult({ scenes: [], overallFeedback: {} }), /not in a form this page can read/);
  assert.throws(() => normalizeNeurocinematicsResult(null), /not in a form this page can read/);
});

test('Quick Scan follows Picture checks = Claude Code with no Gemini key (APP-255)', () => {
  const claude = state({ pictureCheck: { viaClaude: true, hasBridge: true } });
  const quick = planAnalysisRoute('quick', claude, 'flash');
  assert.equal(quick.ready, true);
  assert.equal(quick.provider, 'claude-code');
  assert.equal(quick.label, 'Claude Code');
  // The setting wins over a ready local model and over a Gemini key, as it does for Check frames.
  assert.equal(planAnalysisRoute('quick', state({ hasGeminiKey: true, local: localVision('yes', 'local'), pictureCheck: { viaClaude: true, hasBridge: true } }), 'flash').provider, 'claude-code');
  assert.doesNotThrow(() => assertAnalysisRoute('quick', 'flash', claude));
  // Passes that need video or sound still need Gemini; Audience Fit still follows the text provider.
  assert.equal(planAnalysisRoute('deep', claude, 'pro').ready, false);
  assert.equal(planAnalysisRoute('audio', claude, 'flash').ready, false);
  assert.equal(planAnalysisRoute('audience', claude, 'flash').ready, false);
});

test('Picture checks = Claude Code outside the desktop app blocks Quick Scan with a clear reason, with no fallback (APP-255)', () => {
  const route = planAnalysisRoute('quick', state({ hasGeminiKey: true, pictureCheck: { viaClaude: true, hasBridge: false } }), 'flash');
  assert.equal(route.ready, false);
  assert.match(route.reason, /desktop app only/);
});

test('Picture checks = Gemini leaves Quick Scan as before (APP-255)', () => {
  assert.equal(planAnalysisRoute('quick', state({ hasGeminiKey: true, pictureCheck: { viaClaude: false, hasBridge: true } }), 'flash').provider, 'gemini');
  assert.equal(planAnalysisRoute('quick', state({ pictureCheck: { viaClaude: false, hasBridge: true } }), 'flash').ready, false);
});
