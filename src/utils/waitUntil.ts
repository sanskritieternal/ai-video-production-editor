/** Polls `check` until it is true or the time is up. Returns whether it became true. */
export const waitUntil = async (check: () => boolean, timeoutMs = 3000, stepMs = 25): Promise<boolean> => {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    if (check()) return true;
    if (Date.now() >= deadline) return false;
    await new Promise((resolve) => setTimeout(resolve, stepMs));
  }
};
