// While an autonomous run is going it drives the open project itself. The page's own Generate
// buttons are locked for that time so a stray click cannot start a second, paid batch on top of it.

let locked = false;
const listeners = new Set<() => void>();

export const AUTONOMOUS_LOCK_REASON = 'An autonomous run is working on this project. Pause or stop it on the Projects page first.';

export const isAutonomousLocked = () => locked;

export const setAutonomousLock = (next: boolean) => {
  if (locked === next) return;
  locked = next;
  listeners.forEach((listener) => listener());
};

export const subscribeAutonomousLock = (listener: () => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};
