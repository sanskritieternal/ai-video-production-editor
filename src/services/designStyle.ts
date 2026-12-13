/** Applies a style from config/designStyles.ts to the running app. "classic" removes every trace again. */
import { useSyncExternalStore } from 'react';
import { DEFAULT_DESIGN_STYLE, DESIGN_STYLE_STORAGE_KEY, findDesignStyle, resolveDesignStyle, styleSheet, type DesignStyleId } from '../config/designStyles';

const SHEET_ID = 'design-style-sheet';
const FONT_ID = 'design-style-fonts';

export const readDesignStyle = (): DesignStyleId => {
  try { return resolveDesignStyle(localStorage.getItem(DESIGN_STYLE_STORAGE_KEY)); } catch { return DEFAULT_DESIGN_STYLE; }
};

export const saveDesignStyle = (id: DesignStyleId): void => {
  try { localStorage.setItem(DESIGN_STYLE_STORAGE_KEY, id); } catch { /* private window: the choice lasts until the app closes */ }
};

const listeners = new Set<() => void>();
// Read at once, so the first drawing already has the right layout.
let applied: DesignStyleId = readDesignStyle();

/** For useSyncExternalStore: the style on screen now, and a call whenever it changes. */
export const getAppliedDesignStyle = (): DesignStyleId => applied;
export const subscribeDesignStyle = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};

export const useDesignLayout = (): 'rail' | 'list' | 'single' =>
  findDesignStyle(useSyncExternalStore(subscribeDesignStyle, getAppliedDesignStyle, getAppliedDesignStyle))?.layout ?? 'list';

export function applyDesignStyle(id: DesignStyleId): void {
  const next = resolveDesignStyle(id);
  if (next !== applied) { applied = next; listeners.forEach((listener) => listener()); }
  const style = findDesignStyle(id);
  document.getElementById(SHEET_ID)?.remove();
  document.getElementById(FONT_ID)?.remove();
  if (!style) { delete document.body.dataset.style; return; }
  if (style.fontQuery) {
    // Without a network the fallback fonts in the style are used.
    const link = document.createElement('link');
    link.id = FONT_ID;
    link.rel = 'stylesheet';
    link.href = `https://fonts.googleapis.com/css2?${style.fontQuery}&display=swap`;
    document.head.appendChild(link);
  }
  const sheet = document.createElement('style');
  sheet.id = SHEET_ID;
  sheet.textContent = styleSheet(style);
  document.head.appendChild(sheet);
  document.body.dataset.style = style.id;
}
