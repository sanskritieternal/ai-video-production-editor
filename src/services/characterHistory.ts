/**
 * The change history of a character (APP-149, part 4; Character Sheet Master Framework, section 20.4).
 * A short log of what changed on the sheet, why, how long it holds (scope) and from which scene. You add entries by hand; the editor also
 * adds one by itself when a lock is added, removed or changes state, and when another picture version is chosen as the primary.
 * Entries are kept oldest first and the log is capped, so an old project never grows without bound.
 */
import { LOCK_STATES, lockStateOf, type LockStates } from './characterLocks.ts';

export type ChangeScope = 'permanent' | 'arc' | 'episode' | 'scene' | 'temporary';

export const CHANGE_SCOPES: ReadonlyArray<{ id: ChangeScope; label: string }> = [
  { id: 'permanent', label: 'Permanent' },
  { id: 'arc', label: 'Story arc' },
  { id: 'episode', label: 'Episode' },
  { id: 'scene', label: 'Scene' },
  { id: 'temporary', label: 'Temporary' },
];

export type CharacterChange = {
  id: string;
  /** When it was written, as an ISO date and time. */
  at: string;
  /** What changed, in a few words ("Lock added: red scarf", "Hair colour"). */
  what: string;
  from?: string;
  to?: string;
  reason?: string;
  scope: ChangeScope;
  /** The scene the change comes from or applies to, as the person writes it ("Scene 4", "the fire"). */
  scene?: string;
  /** True for an entry the editor wrote by itself. */
  auto?: boolean;
};

export const MAX_CHANGES = 200;

const clip = (value: string | undefined, max: number) => (value || '').replace(/\s+/g, ' ').trim().slice(0, max);

/** The scope a word names: its id or label in any case, a few common spellings; undefined when it names none. */
export const resolveChangeScope = (word: string | undefined): ChangeScope | undefined => {
  const folded = String(word || '').toLowerCase().replace(/[^a-z]+/g, '');
  if (!folded) return undefined;
  const aliases: Record<string, ChangeScope> = { storyarc: 'arc', arc: 'arc', season: 'arc', ep: 'episode', temp: 'temporary', forever: 'permanent' };
  return CHANGE_SCOPES.find((scope) => scope.id === folded || scope.label.toLowerCase().replace(/[^a-z]+/g, '') === folded)?.id ?? aliases[folded];
};

export const makeChange = (
  input: { what: string; from?: string; to?: string; reason?: string; scope?: ChangeScope; scene?: string; auto?: boolean },
  now: () => Date | number,
  makeId: () => string,
): CharacterChange => {
  const what = clip(input.what, 160);
  const stamp = now();
  return {
    id: makeId(),
    at: new Date(stamp).toISOString(),
    what,
    ...(clip(input.from, 160) ? { from: clip(input.from, 160) } : {}),
    ...(clip(input.to, 160) ? { to: clip(input.to, 160) } : {}),
    ...(clip(input.reason, 400) ? { reason: clip(input.reason, 400) } : {}),
    scope: input.scope && CHANGE_SCOPES.some((scope) => scope.id === input.scope) ? input.scope : 'permanent',
    ...(clip(input.scene, 80) ? { scene: clip(input.scene, 80) } : {}),
    ...(input.auto ? { auto: true } : {}),
  };
};

/** The history with entries added at the end; the oldest are dropped past the cap. An entry with no "what" is not added. */
export const appendChanges = (history: ReadonlyArray<CharacterChange> | undefined, entries: ReadonlyArray<CharacterChange>): CharacterChange[] =>
  [...(history || []), ...entries.filter((entry) => entry.what)].slice(-MAX_CHANGES);

/** One entry as a line: "Lock state: red scarf (Locked → Scene-dependent) — the scarf changes per scene [Scene, Scene 4]". */
export const describeChange = (change: CharacterChange): string => {
  const scopeLabel = CHANGE_SCOPES.find((scope) => scope.id === change.scope)?.label || 'Permanent';
  const move = change.from || change.to ? ` (${change.from || '—'} → ${change.to || '—'})` : '';
  const why = change.reason ? ` — ${change.reason}` : '';
  return `${change.what}${move}${why} [${scopeLabel}${change.scene ? `, ${change.scene}` : ''}]`;
};

const stateLabel = (states: LockStates | undefined, lock: string) => LOCK_STATES.find((entry) => entry.id === lockStateOf(states, lock))!.label;
const sameLock = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** The automatic entries for a change of the lock list or of a lock's state (nothing when nothing changed). */
export const lockChangeEntries = (
  before: { locks?: ReadonlyArray<string>; states?: LockStates },
  after: { locks?: ReadonlyArray<string>; states?: LockStates },
  make: (input: { what: string; from?: string; to?: string; auto: true }) => CharacterChange,
): CharacterChange[] => {
  const was = (before.locks || []).map((lock) => lock.trim()).filter(Boolean);
  const now = (after.locks || []).map((lock) => lock.trim()).filter(Boolean);
  const entries: CharacterChange[] = [];
  for (const lock of now) {
    if (!was.some((old) => sameLock(old, lock))) entries.push(make({ what: `Lock added: ${lock}`, to: stateLabel(after.states, lock), auto: true }));
  }
  for (const lock of was) {
    if (!now.some((next) => sameLock(next, lock))) entries.push(make({ what: `Lock removed: ${lock}`, from: stateLabel(before.states, lock), auto: true }));
  }
  for (const lock of now) {
    if (!was.some((old) => sameLock(old, lock))) continue;
    const from = stateLabel(before.states, lock);
    const to = stateLabel(after.states, lock);
    if (from !== to) entries.push(make({ what: `Lock state: ${lock}`, from, to, auto: true }));
  }
  return entries;
};

/** The automatic entry for choosing another picture version as the primary; undefined when it is the same one. */
export const pictureVersionEntry = (
  fromIndex: number | undefined,
  toIndex: number,
  make: (input: { what: string; from?: string; to?: string; auto: true }) => CharacterChange,
): CharacterChange | undefined =>
  fromIndex === toIndex ? undefined : make({ what: 'Primary picture changed', ...(fromIndex === undefined ? {} : { from: `Version ${fromIndex + 1}` }), to: `Version ${toIndex + 1}`, auto: true });

/**
 * A note as text: "what | why | scope | scene", only the first part needed ("Cut her hair | after the fire | arc | Scene 4").
 * An unknown scope word is an error, never guessed.
 */
export const parseChangeNote = (text: string): { what: string; reason?: string; scope?: ChangeScope; scene?: string } | { error: string } => {
  const parts = String(text || '').split('|').map((part) => part.trim());
  const what = parts[0];
  if (!what) return { error: 'A change note needs at least what changed: "what | why | scope | scene".' };
  let scope: ChangeScope | undefined;
  if (parts[2]) {
    scope = resolveChangeScope(parts[2]);
    if (!scope) return { error: `"${parts[2]}" is not a scope. Use one of: ${CHANGE_SCOPES.map((entry) => entry.id).join(', ')}.` };
  }
  return { what, ...(parts[1] ? { reason: parts[1] } : {}), ...(scope ? { scope } : {}), ...(parts[3] ? { scene: parts[3] } : {}) };
};
