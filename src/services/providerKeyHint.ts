/**
 * When a provider answers 401, 402 or 403 the raw text ("API key not valid", "prepayment credits are depleted")
 * does not say which of the user's keys was used, so a stale or empty-balance key in Settings is easy to miss.
 * This adds the provider's name and the key's last four characters (never the key itself) and points to the
 * Test key button.
 */

const KEY_STATUSES = new Set([401, 402, 403]);

const keyTail = (key: string | null | undefined): string => (key || '').trim().slice(-4);

/** The sentence to append to a provider error, or '' when the status is not about the key. */
export const providerKeyHint = (provider: string, key: string | null | undefined, status: number | null | undefined): string => {
  if (!status || !KEY_STATUSES.has(status)) return '';
  const tail = keyTail(key);
  const which = tail ? `${provider} key ending …${tail}` : `The ${provider} key`;
  return ` [${which} was used. Settings → AI providers → Test key shows whether it is accepted and has credit.]`;
};

/** The HTTP status an SDK error carries, from its fields or from the JSON text the Google SDK puts in the message. */
export const statusOfError = (error: unknown): number | null => {
  const direct = (error as { status?: unknown; code?: unknown } | null)?.status ?? (error as { code?: unknown } | null)?.code;
  if (typeof direct === 'number' && direct >= 100 && direct < 600) return direct;
  const message = error instanceof Error ? error.message : typeof error === 'string' ? error : '';
  // Google answers 400 "API key not valid" for a key it does not know: that is a key problem.
  if (/API key not valid|API_KEY_INVALID/i.test(message)) return 401;
  const code = message.match(/"code"\s*:\s*(\d{3})/);
  if (code) return Number(code[1]);
  return null;
};

const MARK = 'key was used.';

/** Returns the same error with the hint added to its message once; other errors pass through unchanged. */
export const withProviderKeyHint = <T>(error: T, provider: string, key: string | null | undefined): T => {
  if (!(error instanceof Error)) return error;
  if (error.message.includes(MARK) || error.message.includes('key ending …')) return error;
  const hint = providerKeyHint(provider, key, statusOfError(error));
  if (!hint) return error;
  error.message = `${error.message}${hint}`;
  return error;
};
