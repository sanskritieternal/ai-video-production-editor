// Stopping provider calls that are in flight (audit D-011).
//
// The fetch calls of the provider services (fal, Replicate, Higgsfield, MachGen, xAI, Runway) did not take an AbortSignal, so Stop could only
// refuse to start more work. A run (the bulk queue, a batch) now registers its signal here; providerFetch adds every registered signal
// to each request, so cancelling the run also cancels the requests it has open (a status poll, an upload, a download).
// A job that was already submitted can still finish at the provider and be billed there; only the waiting stops.

const active = new Set<AbortSignal>();

/** Registers a run's signal until the returned function is called. */
export const registerRunSignal = (signal: AbortSignal): (() => void) => { active.add(signal); return () => { active.delete(signal); }; };

export const activeRunSignalCount = () => active.size;

const combine = (own: AbortSignal | null | undefined): AbortSignal | undefined => {
  const signals = [...active, ...(own ? [own] : [])];
  if (signals.length === 0) return undefined;
  if (signals.length === 1) return signals[0];
  return typeof AbortSignal.any === 'function' ? AbortSignal.any(signals) : signals[0];
};

/** fetch that stops when a registered run is cancelled (or when the caller's own signal aborts). */
export const providerFetch = (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
  const signal = combine(init?.signal);
  return fetch(input, signal ? { ...init, signal } : init);
};

/**
 * True when an error means the person (or a run) cancelled the call, not that the provider failed. A fallback that sends the request
 * again with another payload must not do so after a cancel: it would start, and pay for, a second job after Stop (plan 99).
 */
export const isProviderCancel = (error: unknown): boolean => {
  const e = error as { name?: string; message?: string } | null;
  return Boolean(e && (e.name === 'AbortError' || e.name === 'ShotStoppedError' || /^cancell?ed\.?$|abort(ed)?/i.test(String(e.message || ''))));
};
