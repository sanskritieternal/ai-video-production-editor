/** Applies a style from config/designStyles.ts to the running app. "classic" removes every trace again. */
import { DEFAULT_DESIGN_STYLE, DESIGN_STYLE_STORAGE_KEY, findDesignStyle, styleSheet, type DesignStyleId } from '../config/designStyles';

const SHEET_ID = 'design-style-sheet';
const FONT_ID = 'design-style-fonts';

export const readDesignStyle = (): DesignStyleId => {
  try { return findDesignStyle(localStorage.getItem(DESIGN_STYLE_STORAGE_KEY))?.id ?? DEFAULT_DESIGN_STYLE; } catch { return DEFAULT_DESIGN_STYLE; }
};

export const saveDesignStyle = (id: DesignStyleId): void => {
  try { localStorage.setItem(DESIGN_STYLE_STORAGE_KEY, id); } catch { /* private window: the choice lasts until the app closes */ }
};

export function applyDesignStyle(id: DesignStyleId): void {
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
