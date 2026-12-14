/**
 * Keyboard focus inside a dialog (audit A-018): Tab and Shift+Tab stay inside, focus moves in when the dialog opens and
 * returns to the button that opened it when it closes. The decision is a plain function so a test can run it.
 */

/** What can take focus by keyboard. */
export const TABBABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
  '[contenteditable="true"]',
].join(',');

/**
 * Which tabbable element (by index) should get focus for this Tab press, or `null` when the browser's own move is right.
 * `activeIndex` is -1 when focus is outside the dialog. `-1` is returned when the dialog has nothing to focus: keep focus on the dialog.
 */
export const nextTabIndex = (count: number, activeIndex: number, shift: boolean): number | null => {
  if (count <= 0) return -1;
  if (activeIndex < 0 || activeIndex >= count) return shift ? count - 1 : 0;
  if (shift && activeIndex === 0) return count - 1;
  if (!shift && activeIndex === count - 1) return 0;
  return null;
};

/** The tabbable elements of `root` that are on screen, in tab order. */
export const tabbableIn = (root: HTMLElement): HTMLElement[] =>
  Array.from(root.querySelectorAll<HTMLElement>(TABBABLE_SELECTOR))
    .filter((el) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden');

/**
 * Handles one keydown for a dialog root: returns true when it moved focus (the caller need not do anything more).
 * Used by `useDialogFocus`; exported for the dialogs that already handle their own keys.
 */
export const trapTab = (root: HTMLElement, event: KeyboardEvent): boolean => {
  if (event.key !== 'Tab' || event.altKey || event.ctrlKey || event.metaKey) return false;
  const items = tabbableIn(root);
  const active = document.activeElement as HTMLElement | null;
  const target = nextTabIndex(items.length, active ? items.indexOf(active) : -1, event.shiftKey);
  if (target === null) return false;
  event.preventDefault();
  (target < 0 ? root : items[target]).focus();
  return true;
};
