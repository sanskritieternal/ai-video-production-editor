import { useEffect, useState } from 'react';

// Which run the Wizard has open. Kept in memory and, when the browser allows, in local storage so that a reload opens the same run.
const KEY = 'script_generator_current_run_v1';
let current: string | null = null;
try { current = localStorage.getItem(KEY); } catch { current = null; }
const listeners = new Set<() => void>();

export const getCurrentRunId = (): string | null => current;

export const setCurrentRunId = (id: string | null): void => {
  current = id;
  try { if (id) localStorage.setItem(KEY, id); else localStorage.removeItem(KEY); } catch { /* local storage may be blocked */ }
  listeners.forEach((listener) => listener());
};

export const useCurrentRunId = (): string | null => {
  const [id, setId] = useState<string | null>(current);
  useEffect(() => {
    const listener = () => setId(current);
    listeners.add(listener);
    listener();
    return () => { listeners.delete(listener); };
  }, []);
  return id;
};
