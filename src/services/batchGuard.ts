// Renderer side of the batch guard: keeps the machine awake while batches run, warns if the
// window is hidden meanwhile, and reads free disk space for the start dialog.

type Bridge = NonNullable<NonNullable<Window['electron']>['batch']>;

const bridge = (): Bridge | null => {
  try { return (typeof window !== 'undefined' && window.electron?.batch) || null; } catch { return null; }
};

let holders = 0;
let listening = false;
let warnedHidden = false;

const onVisibility = () => {
  if (holders === 0) return;
  if (document.visibilityState === 'hidden') {
    // The machine is held awake, so the batch keeps going; this only explains why the page looks frozen.
    if (!warnedHidden) {
      warnedHidden = true;
      // Loaded on demand: the dialogs module needs the browser, and this one is also used by tool code.
      void import('./appDialogs').then(({ notify }) => notify('The window is hidden. The batch keeps running and the computer is held awake, but progress is easier to follow with the window open.', { tone: 'info' })).catch(() => undefined);
    }
  } else {
    warnedHidden = false;
  }
};

/** Call when a batch starts. Returns the function to call when it ends. Safe to call without Electron. */
export const beginBatchGuard = (): (() => void) => {
  holders += 1;
  void bridge()?.begin().catch(() => undefined);
  if (!listening && typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', onVisibility);
    listening = true;
  }
  let ended = false;
  return () => {
    if (ended) return;
    ended = true;
    holders = Math.max(0, holders - 1);
    void bridge()?.end().catch(() => undefined);
    if (holders === 0 && listening && typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', onVisibility);
      listening = false;
      warnedHidden = false;
    }
  };
};

/** Free bytes on the drive that holds the folder, or null when it cannot be read. */
export const freeBytesFor = async (folderPath: string | null | undefined): Promise<number | null> => {
  if (!folderPath) return null;
  try {
    const result = await bridge()?.freeSpace({ folderPath });
    return result && result.ok && typeof result.freeBytes === 'number' ? result.freeBytes : null;
  } catch { return null; }
};

export const activeBatchHolders = () => holders;
