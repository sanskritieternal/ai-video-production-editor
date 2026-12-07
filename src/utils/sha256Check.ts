// Audit F-018: a plugin may list the SHA-256 of a file it offers. When it does, a file that does not match is refused.

/** A 64-digit hex hash in lower case, or null when the text is not one (a leading "sha256:" is allowed). */
export const normalizeSha256 = (value: unknown): string | null => {
  if (typeof value !== 'string') return null;
  const text = value.trim().replace(/^sha-?256[:=\s]+/i, '').toLowerCase();
  return /^[0-9a-f]{64}$/.test(text) ? text : null;
};

export const sha256Hex = async (bytes: ArrayBuffer | Uint8Array): Promise<string> => {
  const view = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', view as unknown as BufferSource);
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
};

export type Sha256Result = { ok: boolean; actual: string; expected: string | null };

/** With no expected hash there is nothing to compare: ok is true. With one, it must match exactly. */
export const checkSha256 = async (bytes: ArrayBuffer | Uint8Array, expected: unknown): Promise<Sha256Result> => {
  const wanted = normalizeSha256(expected);
  const actual = await sha256Hex(bytes);
  return { ok: wanted === null ? true : wanted === actual, actual, expected: wanted };
};
