// What the ElevenLabs account says about itself: GET /v1/user/subscription (free, no credits) gives the plan, the characters used and the
// limit of this period, the voice slots, and whether the plan may make a voice from samples. It turns "how much will this cost me, and will
// it be refused?" from a surprise into a sentence before anything is sent: how many characters are left against how many a Speak sends, and
// whether cloning is allowed and a voice slot is free.
// The facts are advice, never a gate: a number can be stale or the plan can have changed, so every sentence says what the account reports and
// the request is still the user's to make. The field names are those of the API reference (ExtendedSubscriptionResponseModel).
import { ELEVENLABS_API_BASE, ELEVENLABS_KEY_STORAGE, extractElevenLabsMessage } from './elevenLabsClone.ts';

export class AccountError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AccountError';
  }
}

export type AccountFacts = {
  tier: string;
  status: string;
  /** Characters used in this period, the limit, and what is left (never below 0). */
  used: number;
  limit: number;
  left: number;
  /** Unix seconds of the next reset, when the account says. */
  resetAt?: number;
  /** True when the plan may go past its limit and be billed for it (usage-based billing). */
  canOverage: boolean;
  voiceSlotsUsed: number;
  voiceLimit: number;
  voiceSlotsLeft: number;
  canExtendVoices: boolean;
  canInstantClone: boolean;
  canProfessionalClone: boolean;
  hasOpenInvoices: boolean;
};

const number = (value: unknown): number | null => (typeof value === 'number' && Number.isFinite(value) ? value : null);

/** Reads the answer of GET /v1/user/subscription. Throws an AccountError when it is not that answer. */
export const parseSubscription = (json: unknown): AccountFacts => {
  const record = (json && typeof json === 'object' && !Array.isArray(json) ? json : null) as Record<string, unknown> | null;
  if (!record) throw new AccountError('ElevenLabs did not answer with an account: the reply was not what the subscription call returns.');
  const used = number(record.character_count);
  const limit = number(record.character_limit);
  if (used === null || limit === null || used < 0 || limit < 0) throw new AccountError('ElevenLabs did not answer with an account: the characters used and the limit are missing.');
  const slotsUsed = Math.max(0, number(record.voice_slots_used) ?? 0);
  const voiceLimit = Math.max(0, number(record.voice_limit) ?? 0);
  const extension = record.max_credit_limit_extension;
  const resetAt = number(record.next_character_count_reset_unix);
  return {
    tier: typeof record.tier === 'string' && record.tier.trim() ? record.tier.trim() : 'unknown',
    status: typeof record.status === 'string' && record.status.trim() ? record.status.trim() : 'unknown',
    used, limit, left: Math.max(0, limit - used),
    // A time too large for a date (a changed or hostile answer) is left out rather than thrown on when it is written.
    ...(resetAt !== null && resetAt > 0 && Number.isFinite(new Date(resetAt * 1000).getTime()) ? { resetAt } : {}),
    // The older field says whether overage is allowed at all; the newer one how far (0 = not at all). Either can say no.
    canOverage: record.can_extend_character_limit === true && !(extension === 0 || extension === '0'),
    voiceSlotsUsed: slotsUsed, voiceLimit, voiceSlotsLeft: Math.max(0, voiceLimit - slotsUsed),
    canExtendVoices: record.can_extend_voice_limit === true,
    canInstantClone: record.can_use_instant_voice_cloning === true,
    canProfessionalClone: record.can_use_professional_voice_cloning === true,
    hasOpenInvoices: record.has_open_invoices === true,
  };
};

const group = (value: number) => Math.round(value).toLocaleString('en-US');
const day = (unix: number) => new Date(unix * 1000).toISOString().slice(0, 10);

/** Things worth knowing about the account itself: a plan that is not in good standing. */
export const accountNotes = (facts: AccountFacts): string[] => {
  const notes: string[] = [];
  if (facts.status === 'past_due') notes.push('The subscription is past due: ElevenLabs may refuse requests until it is paid.');
  if (facts.status === 'free_disabled') notes.push('The free plan is disabled for this account: ElevenLabs will refuse requests.');
  if (facts.status === 'incomplete') notes.push('The subscription is not complete yet.');
  if (facts.hasOpenInvoices && facts.status !== 'past_due') notes.push('There is an open invoice on the account.');
  return notes;
};

/** One sentence for people: "starter plan, active: 8,420 of 10,000 characters left (resets 2026-12-03); 2 of 10 voice slots used; instant voice cloning is included." */
export const describeAccount = (facts: AccountFacts): string => {
  const parts = [
    `${facts.tier} plan, ${facts.status}: ${group(facts.left)} of ${group(facts.limit)} characters left in this period${facts.resetAt ? ` (resets ${day(facts.resetAt)})` : ''}`,
    `${facts.voiceSlotsUsed} of ${facts.voiceLimit} voice slots used`,
    facts.canInstantClone ? 'making a voice from samples is included' : 'making a voice from samples is not included',
  ];
  return `${parts.join('; ')}.${accountNotes(facts).map((note) => ` ${note}`).join('')}`;
};

export type CharactersAdvice = { level: 'ok' | 'low' | 'overage' | 'over'; sentence: string };

/** What the account says about sending this many characters now. A model can count a character as more or less than one, so it is a guide. */
export const charactersAdvice = (facts: AccountFacts, needed: number): CharactersAdvice => {
  const wanted = Math.max(0, Math.round(Number.isFinite(needed) ? needed : 0));
  const left = group(facts.left);
  if (wanted <= facts.left) {
    return wanted > facts.left * 0.8 && wanted > 0
      ? { level: 'low', sentence: `That is most of the ${left} characters your ElevenLabs plan has left in this period.` }
      : { level: 'ok', sentence: `Your ElevenLabs plan has ${left} characters left in this period.` };
  }
  return facts.canOverage
    ? { level: 'overage', sentence: `That is more than the ${left} characters your ElevenLabs plan has left; the plan may bill the rest as overage.` }
    : { level: 'over', sentence: `That is more than the ${left} characters your ElevenLabs plan has left in this period: ElevenLabs will probably refuse part of it.` };
};

/** A sentence when the account says a voice cannot be made from samples now (plan or slots), or null when nothing is in the way. */
export const cloneAdvice = (facts: AccountFacts): string | null => {
  if (!facts.canInstantClone) return `Your ElevenLabs plan (${facts.tier}) says it does not include making a voice from samples, so the request will probably be refused.`;
  if (facts.voiceSlotsLeft <= 0 && !facts.canExtendVoices) return `All ${facts.voiceLimit} voice slots of your ElevenLabs plan are used: delete a voice in your ElevenLabs account first, or the request will be refused.`;
  return null;
};

export type AccountOptions = { apiKey?: string; fetchImpl?: typeof fetch; base?: string; timeoutMs?: number };

const storedKey = (): string => {
  try { return typeof localStorage !== 'undefined' ? localStorage.getItem(ELEVENLABS_KEY_STORAGE) || '' : ''; } catch { return ''; }
};

/** Asks ElevenLabs about the account. Throws an AccountError with a sentence the user can act on. */
export const fetchAccount = async (options: AccountOptions = {}): Promise<AccountFacts> => {
  const key = String(options.apiKey ?? storedKey()).trim();
  if (!key) throw new AccountError('Add your ElevenLabs key in Settings first.');
  const base = (options.base ?? ELEVENLABS_API_BASE).replace(/\/+$/, '');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? 20_000);
  try {
    const response = await (options.fetchImpl ?? fetch)(`${base}/user/subscription`, { method: 'GET', headers: { 'xi-api-key': key }, signal: controller.signal });
    const body = await response.text().catch(() => '');
    if (response.status === 401 || response.status === 403) throw new AccountError(`ElevenLabs refused the key (${response.status})${extractElevenLabsMessage(body) ? `: ${extractElevenLabsMessage(body)}` : '. Check it in Settings.'}`);
    if (!response.ok) throw new AccountError(`ElevenLabs could not tell the account (${response.status})${extractElevenLabsMessage(body) ? `: ${extractElevenLabsMessage(body)}` : ''}.`);
    let json: unknown;
    try { json = JSON.parse(body); } catch { throw new AccountError('ElevenLabs did not answer with an account: the reply was not JSON.'); }
    return parseSubscription(json);
  } catch (error) {
    if (error instanceof AccountError) throw error;
    if (controller.signal.aborted) throw new AccountError('ElevenLabs did not answer in time.');
    throw new AccountError(`ElevenLabs could not be reached: ${error instanceof Error ? error.message : String(error)}`);
  } finally {
    clearTimeout(timer);
  }
};

const CACHE_SECONDS = 60;
const ADVICE_TIMEOUT_MS = 6_000;
const remembered = new Map<string, { at: number; facts: AccountFacts }>();

/** Forgets the remembered account (after a key change, and in tests). */
export const resetAccount = () => remembered.clear();

/**
 * The account for advice in a question: the facts of the last minute, or a fresh read, or null when it cannot be read (no key, no network,
 * a refusal). It never throws and never blocks anything: advice is optional.
 */
export const adviceAccount = async (options: AccountOptions & { now?: () => number } = {}): Promise<AccountFacts | null> => {
  const key = String(options.apiKey ?? storedKey()).trim();
  if (!key) return null;
  const now = (options.now ?? Date.now)();
  const memory = `${options.base ?? ''}|${key}`;
  const hit = !options.fetchImpl ? remembered.get(memory) : undefined;
  if (hit && now - hit.at < CACHE_SECONDS * 1000) return hit.facts;
  try {
    // A question waits for this, so it gives up sooner than a check the user asked for.
    const facts = await fetchAccount({ ...options, apiKey: key, timeoutMs: options.timeoutMs ?? ADVICE_TIMEOUT_MS });
    if (!options.fetchImpl) remembered.set(memory, { at: now, facts });
    return facts;
  } catch {
    return null;
  }
};

/** What to add to a question about sending this many characters to ElevenLabs: the account's sentence, or '' when the account cannot be read. */
export const speakQuestionNote = async (needed: number, options: AccountOptions & { now?: () => number } = {}): Promise<string> => {
  const facts = await adviceAccount(options);
  if (!facts) return '';
  return [charactersAdvice(facts, needed).sentence, ...accountNotes(facts)].join(' ');
};

/** What to add to the question about making a voice from samples: what stands in the way, or how many slots are free; '' when unreadable. */
export const cloneQuestionNote = async (options: AccountOptions & { now?: () => number } = {}): Promise<string> => {
  const facts = await adviceAccount(options);
  if (!facts) return '';
  const blocked = cloneAdvice(facts);
  return [blocked ?? `Your ElevenLabs plan has ${facts.voiceSlotsLeft} of ${facts.voiceLimit} voice slots free.`, ...accountNotes(facts)].join(' ');
};
