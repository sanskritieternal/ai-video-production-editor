// A vision check for character locks (audit D-034 and D-037). Locks such as "red scarf" went into the reference-picture
// prompt, but nothing looked at a rendered shot to see whether the detail was there. This builds the question for a
// vision model, reads the answer and turns each lock that is missing into a flag on the shot. Pure functions: the
// request itself is made elsewhere (the same provider as "Check frames"), so nothing here costs anything.

import { locksToRepeat, type LockStates } from './characterLocks.ts';
import type { ShotFlag } from './shotChecks.ts';

export type LockSighting = 'present' | 'absent' | 'unclear';
export type LockCheckResult = { lock: string; sighting: LockSighting };

/** The locks a frame should be checked for: Locked and Scene-dependent ones. Flexible and Not applicable locks are not checked. */
export const locksToCheck = (locks: ReadonlyArray<string> | undefined, states: LockStates | undefined): string[] =>
  [...new Set(locksToRepeat(locks, states))];

/** What the vision model is asked about one frame, as strict JSON. Empty when there is nothing to check. */
export const buildLockQuestion = (locks: ReadonlyArray<string>): string => {
  const list = locks.map((lock) => lock.trim()).filter(Boolean);
  if (!list.length) return '';
  return `Look at this film frame. For each detail below, say whether it is visible on the character it belongs to. Details: ${list.map((lock, index) => `${index + 1}. ${lock}`).join('; ')}. `
    + 'Return only JSON like {"locks":[{"lock":"the detail, exactly as written above","visible":true or false or null}]}. Use null when the character or that part of the character is not in the frame, so it cannot be judged.';
};

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** The answer read against the locks that were asked about. A lock the answer skipped, or an answer that is not JSON, is "unclear": it is never read as absent. */
export const parseLockAnswer = (raw: string, locks: ReadonlyArray<string>): LockCheckResult[] => {
  const asked = locks.map((lock) => lock.trim()).filter(Boolean);
  const unclear = asked.map((lock): LockCheckResult => ({ lock, sighting: 'unclear' }));
  const match = /\{[\s\S]*\}/.exec(String(raw || ''));
  if (!match) return unclear;
  let entries: unknown;
  try { entries = (JSON.parse(match[0]) as { locks?: unknown }).locks; } catch { return unclear; }
  if (!Array.isArray(entries)) return unclear;
  return asked.map((lock) => {
    const found = entries.find((entry): entry is { lock: string; visible?: unknown } =>
      Boolean(entry) && typeof entry === 'object' && typeof (entry as { lock?: unknown }).lock === 'string' && same((entry as { lock: string }).lock, lock));
    const visible = found?.visible;
    return { lock, sighting: visible === true ? 'present' : visible === false ? 'absent' : 'unclear' };
  });
};

/** One flag for each lock the vision model says is missing. Present and unclear locks raise nothing. */
export const lockFlags = (results: ReadonlyArray<LockCheckResult>, name: string): ShotFlag[] =>
  results.filter((result) => result.sighting === 'absent')
    .map((result) => ({ code: 'lock-absent', message: `${name || 'The character'} should have "${result.lock}" (a locked detail), but it does not show in this frame.` }));
