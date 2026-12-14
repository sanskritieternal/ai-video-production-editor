/**
 * Settings "Test key" -> model evidence (APP-809 follow-up, owner row O-251).
 *
 * Only a check that is provably free writes evidence. These three tests make
 * read-only GET calls and send no prompt, so nothing is generated or billed:
 *   - Replicate: GET /v1/account
 *   - ElevenLabs: GET /v1/user (and GET /v1/models for a limited key)
 *   - xAI: GET /v1/api-key
 * Google Gemini: its test lists models (free) and then sends a one-token
 * generate request to see whether the account has credit (not free). Only the
 * free list call counts: the result carries listAccepted, and that flag alone
 * writes evidence, whatever the credit request answered (APP-815).
 *
 * The entry says "credentials checked" (the key was accepted), never a sample.
 * It holds no key, no key ending and no provider text.
 */
import { MODEL_CAPABILITY_RECORDS, type ModelCapabilityRecord } from './modelCapabilityRegistry.ts';
import { readModelEvidence, runModelCheck } from './modelEvidence.ts';
import type { KeyCheckProvider, KeyCheckResult } from './apiKeyCheck.ts';

type StorageLike = Pick<Storage, 'getItem' | 'setItem'>;

/** Key-test providers whose test makes only free calls, and the registry provider each one covers. */
export const FREE_KEY_CHECK_PROVIDERS: Partial<Record<KeyCheckProvider, string>> = {
  gemini: 'gemini',
  replicate: 'replicate',
  elevenlabs: 'elevenlabs',
  xai: 'xai',
};

const OPERATION = 'API key check';

/**
 * Records "credentials checked" (cost 0) for every model of the provider whose key was just accepted.
 * Returns how many models got a new entry. A model that already has a credentials check dated today is skipped,
 * so pressing Test key again does not push older samples out of the ten kept.
 */
export const recordKeyCheckEvidence = async (
  provider: KeyCheckProvider,
  result: Pick<KeyCheckResult, 'status' | 'listAccepted'>,
  options: { storage?: StorageLike | null; records?: readonly ModelCapabilityRecord[]} = {},
): Promise<number> => {
  const registryProvider = FREE_KEY_CHECK_PROVIDERS[provider];
  if (!registryProvider) return 0;
  // Gemini: the free list call is what counts. The others: the whole test is free, so it must have worked.
  const accepted = provider === 'gemini' ? result.listAccepted === true : result.status === 'works';
  if (!accepted) return 0;
  const records = (options.records || MODEL_CAPABILITY_RECORDS).filter((record) => record.provider === registryProvider);
  const today = new Date().toISOString().slice(0, 10);
  const storage = options.storage;
  const store = readModelEvidence(storage);
  let added = 0;
  for (const record of records) {
    const already = (store.byKey[record.key] || []).some((entry) => entry.kind === 'credentials-checked' && entry.at.slice(0, 10) === today);
    if (already) continue;
    const outcome = await runModelCheck({
      record, operation: OPERATION, estimatedCostUsd: 0, kind: 'credentials-checked', storage,
      run: async () => ({ outputType: 'none', costUsd: 0, note: 'Settings: Test key. The provider accepted the key. Nothing was generated.' }),
    });
    if (outcome.status === 'recorded') added += 1;
  }
  return added;
};
