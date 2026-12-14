import { useEffect, useRef, type RefObject } from 'react';
import { tabbableIn, trapTab } from '../utils/focusTrap';

/**
 * Keeps keyboard focus in a dialog (audit A-018): on open, focus moves into the dialog unless something inside already has it;
 * Tab and Shift+Tab wrap inside; on close, focus goes back to what had it before the dialog opened.
 * Put the ref on the dialog element (the one with role="dialog"). Pass `onEscape` for a dialog that has no Escape handling of its own; the backdrop click stays with each dialog.
 */
export const useDialogFocus = (ref: RefObject<HTMLElement | null>, active = true, onEscape?: () => void): void => {
  const escapeRef = useRef(onEscape);
  escapeRef.current = onEscape;
  useEffect(() => {
    const root = ref.current;
    if (!active || !root) return undefined;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (!root.contains(document.activeElement)) {
      if (!root.hasAttribute('tabindex')) root.setAttribute('tabindex', '-1');
      (tabbableIn(root)[0] ?? root).focus();
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (!root.contains(document.activeElement) && document.activeElement !== document.body) return;
      if (event.key === 'Escape' && escapeRef.current && !event.defaultPrevented) { event.preventDefault(); escapeRef.current(); return; }
      trapTab(root, event);
    };
    document.addEventListener('keydown', onKeyDown, true);
    return () => {
      document.removeEventListener('keydown', onKeyDown, true);
      if (opener && opener !== document.body && document.contains(opener)) opener.focus();
    };
  }, [ref, active]);
};
