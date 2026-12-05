// A bulk action the user asked for (importing a package of 38 shots) should be on disk at once. The autosave waits at least
// 60 seconds after the previous save, so in the Agni live test the header said "Saved" while the imported shots were still
// only in memory. The action asks for a save with this event; the app saves after the next render, so the new state is what
// gets written.
export const SAVE_SOON_EVENT = 'studio:save-soon';

export const requestSaveSoon = (): void => {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(SAVE_SOON_EVENT));
};

// Keep a copy of the saved project before a bulk change (an import, an agent's edits), so it can be restored. The app answers
// this event; at most one copy per reason every few minutes, so a run of small changes does not fill the history.
export const SNAPSHOT_EVENT = 'studio:snapshot-project';
export type SnapshotRequest = { reason: string };

export const requestProjectSnapshot = (reason: string): void => {
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent<SnapshotRequest>(SNAPSHOT_EVENT, { detail: { reason } }));
};
