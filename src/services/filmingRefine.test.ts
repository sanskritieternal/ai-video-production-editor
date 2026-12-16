import test from 'node:test';
import assert from 'node:assert/strict';
import { FILMING_SELF_REFINE_MAX_FILMS, selfRefineBatchWarning } from './filmingRefine.ts';

test('the batch dialog warns about extra films when self-refine is on', () => {
  const warning = selfRefineBatchWarning(true, 28);
  assert.match(warning, /Self-refine is on/);
  assert.match(warning, /up to 3 films per shot/);
  assert.match(warning, /up to 84 films for these 28/);
  assert.match(warning, /Gemini review/);
  assert.equal(FILMING_SELF_REFINE_MAX_FILMS, 3);
});

test('no warning when self-refine is off or there is nothing to film', () => {
  assert.equal(selfRefineBatchWarning(false, 28), '');
  assert.equal(selfRefineBatchWarning(true, 0), '');
});

import { createGeminiStepAnnouncer, filmingGeminiWarning, isGeminiCreditError, isGeminiLimitError } from './filmingRefine.ts';

test('the batch dialog names Gemini whenever the context memory is on, and adds self-refine when it is on', () => {
  const both = filmingGeminiWarning(true, true, 10);
  assert.match(both, /also uses Gemini/);
  assert.match(both, /whichever provider makes the clips/);
  assert.match(both, /reviews every finished clip/);
  assert.match(both, /Self-refine is on/);
  const memoryOnly = filmingGeminiWarning(true, false, 10);
  assert.match(memoryOnly, /also uses Gemini/);
  assert.ok(!/Self-refine is on/.test(memoryOnly));
  assert.equal(filmingGeminiWarning(false, false, 10), '');
  assert.equal(filmingGeminiWarning(true, true, 0), '');
});

test('a failing Gemini step is announced once, with the reason, then not again for half an hour', () => {
  let clock = 1_000_000;
  const announce = createGeminiStepAnnouncer(() => clock);
  const quota = new Error("Gemini's daily free-tier limit for gemini-3-flash is used up (20 requests a day). It comes back in about 21 h 54 min.");
  const first = announce('review', quota);
  assert.match(first!, /^The Gemini review of finished clips stopped: Gemini's daily free-tier limit/);
  assert.match(first!, /Clips are still filmed, without it\.$/);
  assert.equal(announce('review', quota), null);
  clock += 10 * 60 * 1000;
  assert.equal(announce('review', quota), null);
  // a different step is announced on its own
  assert.match(announce('context', new Error('400 Service agents are being provisioned'))!, /^The Gemini ranking of the references stopped: 400 Service agents/);
  clock += 31 * 60 * 1000;
  assert.ok(announce('review', quota));
  assert.match(announce('review', 'x') ?? 'again', /./);
});

test('depleted Gemini credits (HTTP 402) count as a limit: Gemini is paused, references fall back, and the notice says credits (APP-933 follow-up)', () => {
  const depleted = new Error('402 Your prepayment credits are depleted. Please go to AI Studio at https://aistudio.google.com/projects to manage your project and billing.');
  assert.equal(isGeminiCreditError(depleted), true);
  assert.equal(isGeminiLimitError(depleted), true);
  assert.equal(isGeminiCreditError(new Error('429 RESOURCE_EXHAUSTED')), false);
  assert.equal(isGeminiLimitError(new Error('429 RESOURCE_EXHAUSTED')), true);
  assert.equal(isGeminiLimitError(new Error('500 internal error')), false);
  const announce = createGeminiStepAnnouncer(() => 0);
  assert.match(announce('context', depleted) || '', /^Gemini has no credit left, so references are matched by name instead\. Filming carries on\./);
  assert.match(announce('review', depleted) || '', /^Gemini has no credit left, so finished clips are not reviewed/);
  const over = createGeminiStepAnnouncer(() => 0);
  assert.match(over('context', new Error('429 quota exceeded')) || '', /^Gemini is over its limit/);
});
