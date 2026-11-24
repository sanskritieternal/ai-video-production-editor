// The one switch for everything the Voice page keeps between sessions (the lines the voices said, and the answers of the transcription and
// translation services): on unless the user turned it off. Kept in its own file so the services can read it without loading the voices.
const REMEMBER_KEY = 'voice_remember_lines_v1';

/** Whether what the voices said, and what was heard and translated, is kept between sessions. */
export const loadRememberLines = (): boolean => {
  try { return window.localStorage.getItem(REMEMBER_KEY) !== '0'; } catch { return true; }
};

export const saveRememberLines = (on: boolean) => {
  try { window.localStorage.setItem(REMEMBER_KEY, on ? '1' : '0'); } catch { /* storage blocked */ }
};
