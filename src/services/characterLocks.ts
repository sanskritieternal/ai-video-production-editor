/**
 * Lock states and the recognition signature of a character (APP-149, part 3; Character Sheet Master Framework, sections 7.1 and 7.2).
 * A consistency lock is a short literal detail that must not change ("red scarf", "face"). Each lock can now say how strict it is:
 * Locked (the default, as every old lock was), Flexible, Scene-dependent or Not applicable. The words stay free text; only the
 * state is added, kept in a map next to the list so old projects and the generator's semicolon list keep working.
 */

export type LockState = 'locked' | 'flexible' | 'scene' | 'na';
export type LockStates = Record<string, LockState>;

export const LOCK_STATES: ReadonlyArray<{ id: LockState; label: string; word: string }> = [
  { id: 'locked', label: 'Locked', word: 'locked' },
  { id: 'flexible', label: 'Flexible', word: 'flexible' },
  { id: 'scene', label: 'Scene-dependent', word: 'scene-dependent' },
  { id: 'na', label: 'Not applicable', word: 'not applicable' },
];

/** The framework's groups of things that can be locked (section 7.2), offered as quick-add chips. */
export const LOCK_GROUPS = ['Face', 'Hair', 'Eyes', 'Body', 'Skin', 'Costume', 'Signature colours', 'Accessories', 'Species features'] as const;

const STATE_WORDS: Record<string, LockState> = {
  locked: 'locked', lock: 'locked', fixed: 'locked',
  flexible: 'flexible', flex: 'flexible', loose: 'flexible',
  scene: 'scene', 'scene-dependent': 'scene', 'scene dependent': 'scene', 'scene-specific': 'scene', 'per scene': 'scene',
  na: 'na', 'n/a': 'na', 'not applicable': 'na', 'not-applicable': 'na', none: 'na',
};

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** The state of one lock; a lock with no entry is Locked. */
export const lockStateOf = (states: LockStates | undefined, lock: string): LockState => {
  if (!states) return 'locked';
  const key = Object.keys(states).find((candidate) => same(candidate, lock));
  return key ? states[key] : 'locked';
};

/** The map with one lock's state changed. Locked is the default, so it is stored as no entry; an empty map is undefined. */
export const withLockState = (states: LockStates | undefined, lock: string, state: LockState): LockStates | undefined => {
  const next: LockStates = {};
  for (const [key, value] of Object.entries(states || {})) if (!same(key, lock)) next[key] = value;
  if (state !== 'locked') next[lock.trim()] = state;
  return Object.keys(next).length ? next : undefined;
};

/** The map without entries for locks that are no longer in the list (a removed lock leaves nothing behind). */
export const cleanLockStates = (locks: ReadonlyArray<string> | undefined, states: LockStates | undefined): LockStates | undefined => {
  if (!states) return undefined;
  const next: LockStates = {};
  for (const [key, value] of Object.entries(states)) {
    const lock = (locks || []).find((candidate) => same(candidate, key));
    if (lock && value !== 'locked' && LOCK_STATES.some((entry) => entry.id === value)) next[lock] = value;
  }
  return Object.keys(next).length ? next : undefined;
};

/** The locks that belong in a picture or shot prompt, grouped by how they are said. Flexible and Not applicable locks are left out. */
export const lockPromptLines = (locks: ReadonlyArray<string> | undefined, states: LockStates | undefined): string[] => {
  const locked: string[] = [];
  const perScene: string[] = [];
  for (const lock of (locks || []).map((entry) => entry.trim()).filter(Boolean)) {
    const state = lockStateOf(states, lock);
    if (state === 'locked') locked.push(lock);
    else if (state === 'scene') perScene.push(lock);
  }
  return [
    ...(locked.length ? [`Must keep consistent: ${locked.join(', ')}`] : []),
    ...(perScene.length ? [`Keep the same within one scene: ${perScene.join(', ')}`] : []),
  ];
};

/** The locks that a prompt must repeat (Locked and Scene-dependent): what a checker looks for in a shot prompt. */
export const locksToRepeat = (locks: ReadonlyArray<string> | undefined, states: LockStates | undefined): string[] =>
  (locks || []).map((entry) => entry.trim()).filter((lock) => lock && ['locked', 'scene'].includes(lockStateOf(states, lock)));

/** One line for the recognition signature, put first among the identity details of a prompt. Empty when there is none. */
export const recognitionSignatureLine = (signature: string | undefined): string => {
  const text = (signature || '').replace(/\s+/g, ' ').trim().replace(/[.;]+$/, '');
  return text ? `Recognisable at a glance by: ${text}` : '';
};

/** The states as text for the production bible: "red scarf = scene-dependent; seven white horses = flexible" (Locked ones are left out). */
export const formatLockStates = (locks: ReadonlyArray<string> | undefined, states: LockStates | undefined): string =>
  (locks || []).map((lock) => lock.trim()).filter(Boolean)
    .map((lock) => [lock, lockStateOf(states, lock)] as const)
    .filter(([, state]) => state !== 'locked')
    .map(([lock, state]) => `${lock} = ${LOCK_STATES.find((entry) => entry.id === state)!.word}`)
    .join('; ');

/**
 * The text form back into a map, matched to the lock list. An entry with no "=", with a state word that is not one, or for a lock
 * that is not in the list is skipped and reported, never guessed.
 */
export const parseLockStates = (text: string | undefined | null, locks: ReadonlyArray<string> | undefined): { states: LockStates | undefined; skipped: string[] } => {
  const states: LockStates = {};
  const skipped: string[] = [];
  for (const raw of String(text || '').split(';')) {
    const entry = raw.trim();
    if (!entry) continue;
    const equals = entry.lastIndexOf('=');
    if (equals <= 0) { skipped.push(entry); continue; }
    const lock = entry.slice(0, equals).trim();
    const state = STATE_WORDS[entry.slice(equals + 1).trim().toLowerCase()];
    const known = (locks || []).find((candidate) => same(candidate, lock));
    if (!lock || !state || !known) { skipped.push(entry); continue; }
    if (state !== 'locked') states[known.trim()] = state;
  }
  return { states: Object.keys(states).length ? states : undefined, skipped };
};
