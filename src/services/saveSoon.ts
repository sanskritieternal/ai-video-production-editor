// A bulk action the user asked for (importing a package of 38 shots) should be on disk at once. The autosave waits at least
// 60 seconds after the previous save, so in the Agni live test the header said "Saved" while the imported shots were still
// only in memory. The action asks for a save with this event; the app saves after the next render, so the new state is what
// gets written.
export const SAVE_SOON_EVENT = 'studio:save-soon';

export const requestSaveSoon = (): void => {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(SAVE_SOON_EVENT));
};
