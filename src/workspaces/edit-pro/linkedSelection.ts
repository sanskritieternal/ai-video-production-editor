/**
 * "Linked Selection" (Edit workspace toolbar toggle, on by default): keeps a clip's audio/video
 * partner moving with it. The toggle's own state lives in EditWorkspace.tsx's React state, but
 * App.tsx (the keyboard-shortcut ripple-delete path) and the MCP timeline tools have no access
 * to that component's state — so they read this same persisted value directly instead.
 */
export const LINKED_SELECTION_STORAGE_KEY = 'edit_pro_linked_selection_v1';

export const isLinkedSelectionEnabled = (): boolean => {
  if (typeof window === 'undefined') return true;
  try {
    const raw = window.localStorage.getItem(LINKED_SELECTION_STORAGE_KEY);
    return raw === null ? true : JSON.parse(raw) === true;
  } catch {
    return true;
  }
};
