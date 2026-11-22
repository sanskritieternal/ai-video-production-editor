import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AccountError, accountNotes, adviceAccount, charactersAdvice, cloneAdvice, cloneQuestionNote, describeAccount, fetchAccount, parseSubscription, resetAccount, speakQuestionNote,
} from './elevenLabsAccount.ts';

// The shape of ExtendedSubscriptionResponseModel in ElevenLabs' API reference (only the fields this file reads).
const answer = (changes: Record<string, unknown> = {}) => ({
  tier: 'starter', character_count: 1_580, character_limit: 10_000, can_extend_character_limit: false, allowed_to_extend_character_limit: false,
  max_credit_limit_extension: 0, next_character_count_reset_unix: Date.UTC(2026, 11, 3) / 1000, voice_slots_used: 2, voice_limit: 10,
  can_extend_voice_limit: false, can_use_instant_voice_cloning: true, can_use_professional_voice_cloning: false, status: 'active',
  has_open_invoices: false, open_invoices: [], current_overage: 0, voice_add_edit_counter: 0, max_voice_add_edits: 25,
  character_refresh_period: 'monthly_period', billing_period: 'monthly_period', ...changes,
});

const reply = (body: unknown, status = 200) => new Response(typeof body === 'string' ? body : JSON.stringify(body), { status });

test('the subscription answer becomes the facts the editor needs', () => {
  const facts = parseSubscription(answer());
  assert.equal(facts.tier, 'starter');
  assert.equal(facts.status, 'active');
  assert.equal(facts.used, 1_580);
  assert.equal(facts.limit, 10_000);
  assert.equal(facts.left, 8_420);
  assert.equal(facts.resetAt, Date.UTC(2026, 11, 3) / 1000);
  assert.equal(facts.canOverage, false);
  assert.deepEqual([facts.voiceSlotsUsed, facts.voiceLimit, facts.voiceSlotsLeft], [2, 10, 8]);
  assert.equal(facts.canInstantClone, true);
  assert.equal(facts.canProfessionalClone, false);
});

test('an account that is over its limit has nothing left, never a negative number', () => {
  const facts = parseSubscription(answer({ character_count: 12_000 }));
  assert.equal(facts.left, 0);
  assert.equal(parseSubscription(answer({ voice_slots_used: 14 })).voiceSlotsLeft, 0);
});

test('overage counts only when the plan allows it and the extension is not zero', () => {
  assert.equal(parseSubscription(answer({ can_extend_character_limit: true, max_credit_limit_extension: 50_000 })).canOverage, true);
  assert.equal(parseSubscription(answer({ can_extend_character_limit: true, max_credit_limit_extension: '2000' })).canOverage, true);
  assert.equal(parseSubscription(answer({ can_extend_character_limit: true, max_credit_limit_extension: 0 })).canOverage, false);
  assert.equal(parseSubscription(answer({ can_extend_character_limit: true, max_credit_limit_extension: '0' })).canOverage, false);
  assert.equal(parseSubscription(answer({ can_extend_character_limit: false, max_credit_limit_extension: 50_000 })).canOverage, false);
  assert.equal(parseSubscription(answer({ can_extend_character_limit: true, max_credit_limit_extension: undefined })).canOverage, true);
});

test('an answer that is not an account is refused with a sentence, not guessed at', () => {
  for (const bad of [null, undefined, 'text', 4, [], {}, { character_count: 1 }, { character_limit: 1 }, answer({ character_count: 'many' }), answer({ character_limit: null }), answer({ character_count: -4 }), answer({ character_limit: Infinity })]) {
    assert.throws(() => parseSubscription(bad), (error: unknown) => error instanceof AccountError && /did not answer with an account/.test(error.message), JSON.stringify(bad));
  }
});

test('missing optional fields fall back to plain values', () => {
  const facts = parseSubscription({ character_count: 10, character_limit: 100 });
  assert.equal(facts.tier, 'unknown');
  assert.equal(facts.status, 'unknown');
  assert.equal(facts.resetAt, undefined);
  assert.deepEqual([facts.voiceSlotsUsed, facts.voiceLimit, facts.voiceSlotsLeft], [0, 0, 0]);
  assert.equal(facts.canInstantClone, false);
  assert.equal(facts.hasOpenInvoices, false);
  assert.equal(parseSubscription(answer({ next_character_count_reset_unix: null })).resetAt, undefined);
});

test('the account is described in one sentence with its numbers', () => {
  assert.equal(
    describeAccount(parseSubscription(answer())),
    'starter plan, active: 8,420 of 10,000 characters left in this period (resets 2026-12-03); 2 of 10 voice slots used; making a voice from samples is included.',
  );
  assert.match(describeAccount(parseSubscription(answer({ can_use_instant_voice_cloning: false, tier: 'free' }))), /free plan.*not included/);
});

test('a plan that is not in good standing is said so', () => {
  assert.deepEqual(accountNotes(parseSubscription(answer())), []);
  assert.match(accountNotes(parseSubscription(answer({ status: 'past_due', has_open_invoices: true })))[0], /past due/);
  assert.equal(accountNotes(parseSubscription(answer({ status: 'past_due', has_open_invoices: true }))).length, 1, 'past due already covers the open invoice');
  assert.match(accountNotes(parseSubscription(answer({ has_open_invoices: true })))[0], /open invoice/);
  assert.match(accountNotes(parseSubscription(answer({ status: 'free_disabled' })))[0], /disabled/);
  assert.match(describeAccount(parseSubscription(answer({ status: 'past_due' }))), /past due: ElevenLabs may refuse/);
});

test('sending fewer characters than are left is fine, and most of what is left is a warning', () => {
  const facts = parseSubscription(answer());
  assert.deepEqual(charactersAdvice(facts, 500), { level: 'ok', sentence: 'Your ElevenLabs plan has 8,420 characters left in this period.' });
  assert.equal(charactersAdvice(facts, 7_000).level, 'low');
  assert.match(charactersAdvice(facts, 7_000).sentence, /most of the 8,420/);
  assert.equal(charactersAdvice(facts, 8_420).level, 'low');
  assert.equal(charactersAdvice(facts, 0).level, 'ok');
});

test('sending more than is left says whether the plan may bill the rest or will refuse', () => {
  const closed = charactersAdvice(parseSubscription(answer()), 9_000);
  assert.equal(closed.level, 'over');
  assert.match(closed.sentence, /more than the 8,420 characters/);
  assert.match(closed.sentence, /probably refuse/);
  const open = charactersAdvice(parseSubscription(answer({ can_extend_character_limit: true, max_credit_limit_extension: 100_000 })), 9_000);
  assert.equal(open.level, 'overage');
  assert.match(open.sentence, /may bill the rest as overage/);
});

test('hostile character counts do not break the advice', () => {
  const facts = parseSubscription(answer());
  for (const needed of [NaN, Infinity, -Infinity, -5, 1e300]) assert.ok(['ok', 'low', 'over', 'overage'].includes(charactersAdvice(facts, needed).level));
  assert.equal(charactersAdvice(facts, NaN).level, 'ok');
  assert.equal(charactersAdvice(facts, 1e300).level, 'over');
});

test('making a voice from samples: nothing in the way, a plan without it, or no free slot', () => {
  assert.equal(cloneAdvice(parseSubscription(answer())), null);
  assert.match(cloneAdvice(parseSubscription(answer({ can_use_instant_voice_cloning: false, tier: 'free' }))) ?? '', /\(free\).*does not include making a voice from samples/);
  assert.match(cloneAdvice(parseSubscription(answer({ voice_slots_used: 10 }))) ?? '', /All 10 voice slots/);
  assert.equal(cloneAdvice(parseSubscription(answer({ voice_slots_used: 10, can_extend_voice_limit: true }))), null, 'a plan that may add slots is not blocked');
});

test('fetching asks the subscription call with the key and reads the answer', async () => {
  const seen: { url: string; key: string | null; method: string | undefined }[] = [];
  const fetchImpl = (async (url: string, init: RequestInit) => {
    seen.push({ url: String(url), key: new Headers(init.headers).get('xi-api-key'), method: init.method });
    return reply(answer());
  }) as unknown as typeof fetch;
  const facts = await fetchAccount({ apiKey: ' sk-test ', fetchImpl, base: 'https://example.test/v1/' });
  assert.equal(facts.left, 8_420);
  assert.deepEqual(seen, [{ url: 'https://example.test/v1/user/subscription', key: 'sk-test', method: 'GET' }]);
});

test('fetching says what went wrong in words', async () => {
  const failing = (response: () => Response | Promise<Response>) => ({ apiKey: 'k', fetchImpl: (async () => response()) as unknown as typeof fetch });
  await assert.rejects(fetchAccount({ apiKey: '', fetchImpl: (async () => reply(answer())) as unknown as typeof fetch }), /Add your ElevenLabs key in Settings/);
  await assert.rejects(fetchAccount(failing(() => reply({ detail: { message: 'Invalid API key' } }, 401))), /refused the key \(401\): Invalid API key/);
  await assert.rejects(fetchAccount(failing(() => reply('', 403))), /refused the key \(403\)\. Check it in Settings/);
  await assert.rejects(fetchAccount(failing(() => reply('Server down', 503))), /could not tell the account \(503\)/);
  await assert.rejects(fetchAccount(failing(() => reply('<html>', 200))), /reply was not JSON/);
  await assert.rejects(fetchAccount(failing(() => reply({ hello: 'world' }))), /did not answer with an account/);
  await assert.rejects(fetchAccount(failing(() => { throw new TypeError('fetch failed'); })), /could not be reached: fetch failed/);
});

test('fetching gives up when ElevenLabs does not answer', async () => {
  const hanging = ((_: string, init: RequestInit) => new Promise((_resolve, reject) => {
    init.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')));
  })) as unknown as typeof fetch;
  await assert.rejects(fetchAccount({ apiKey: 'k', fetchImpl: hanging, timeoutMs: 20 }), /did not answer in time/);
});

test('advice never throws and never blocks: no key, a refusal or no network is just nothing', async () => {
  resetAccount();
  assert.equal(await adviceAccount({ apiKey: '' }), null);
  assert.equal(await adviceAccount({ apiKey: 'k', fetchImpl: (async () => reply('no', 500)) as unknown as typeof fetch }), null);
  assert.equal(await adviceAccount({ apiKey: 'k', fetchImpl: (async () => { throw new Error('offline'); }) as unknown as typeof fetch }), null);
  assert.equal((await adviceAccount({ apiKey: 'k', fetchImpl: (async () => reply(answer())) as unknown as typeof fetch }))?.limit, 10_000);
});

test('the account is remembered for a minute, then asked again', async () => {
  resetAccount();
  const original = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = (async () => { calls++; return reply(answer({ character_count: calls * 100 })); }) as unknown as typeof fetch;
  try {
    let clock = 1_000_000;
    const now = () => clock;
    const first = await adviceAccount({ apiKey: 'k', now });
    assert.equal(first?.used, 100);
    clock += 30_000;
    assert.equal((await adviceAccount({ apiKey: 'k', now }))?.used, 100, 'the same minute: no new call');
    assert.equal(calls, 1);
    clock += 31_000;
    assert.equal((await adviceAccount({ apiKey: 'k', now }))?.used, 200, 'a minute later: asked again');
    assert.equal(calls, 2);
    assert.equal((await adviceAccount({ apiKey: 'another', now }))?.used, 300, 'another key is another account');
    resetAccount();
    assert.equal((await adviceAccount({ apiKey: 'k', now }))?.used, 400, 'forgotten after a key change');
  } finally {
    globalThis.fetch = original;
    resetAccount();
  }
});

test('the notes added to the questions say what the account says, and are empty when it cannot be read', async () => {
  resetAccount();
  const ok = (changes: Record<string, unknown> = {}) => ({ apiKey: 'k', fetchImpl: (async () => reply(answer(changes))) as unknown as typeof fetch });
  assert.equal(await speakQuestionNote(900, ok()), 'Your ElevenLabs plan has 8,420 characters left in this period.');
  assert.match(await speakQuestionNote(9_000, ok()), /more than the 8,420 characters.*probably refuse/);
  assert.match(await speakQuestionNote(100, ok({ status: 'past_due' })), /8,420 characters left.*past due/);
  assert.equal(await speakQuestionNote(900, { apiKey: '' }), '');
  assert.equal(await speakQuestionNote(900, { apiKey: 'k', fetchImpl: (async () => reply('no', 500)) as unknown as typeof fetch }), '');
  assert.equal(await cloneQuestionNote(ok()), 'Your ElevenLabs plan has 8 of 10 voice slots free.');
  assert.match(await cloneQuestionNote(ok({ can_use_instant_voice_cloning: false })), /does not include making a voice from samples/);
  assert.match(await cloneQuestionNote(ok({ voice_slots_used: 10 })), /All 10 voice slots/);
  assert.equal(await cloneQuestionNote({ apiKey: '' }), '');
});

test('a reset time that no date can hold is left out instead of breaking the sentence', () => {
  const facts = parseSubscription(answer({ next_character_count_reset_unix: 1e15 }));
  assert.equal(facts.resetAt, undefined);
  assert.doesNotThrow(() => describeAccount(facts));
  assert.doesNotMatch(describeAccount(facts), /resets/);
});
