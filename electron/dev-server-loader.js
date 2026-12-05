/**
 * Loads the Vite dev server into the editor window (development only). The server can answer later than the window
 * opens (the first start after a lockfile change re-optimises for a minute), so the addresses are tried round after
 * round until one loads. After `helpAfterMs` a help page is shown, and the tries go on behind it.
 */
const createDevServerLoader = ({
  win,
  urls,
  showHelp,
  retryMs = 600,
  helpAfterMs = 30_000,
  now = Date.now,
  wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  log = console.error,
}) => {
  let running = null;

  const run = async () => {
    const started = now();
    let helpShown = false;
    for (let attempt = 0; !win.isDestroyed(); attempt += 1) {
      const url = urls[attempt % urls.length];
      try {
        await win.loadURL(url);
        return url;
      } catch (error) {
        // One line per address, then quiet: a slow first start would otherwise fill the terminal.
        if (attempt < urls.length) log(`Failed to load dev server ${url}: ${error?.message || error}`);
      }
      const roundDone = (attempt + 1) % urls.length === 0;
      if (roundDone && !helpShown && now() - started >= helpAfterMs && !win.isDestroyed()) {
        helpShown = true;
        // The help page is only a notice; if it does not load, the next try still runs.
        await Promise.resolve(showHelp()).catch(() => {});
      }
      await wait(retryMs);
    }
    return null;
  };

  /** Starts trying, unless that is already going on. Resolves with the address that loaded, or null if the window closed. */
  const load = () => {
    if (!running) running = run().finally(() => { running = null; });
    return running;
  };

  return { load, isLoading: () => Boolean(running) };
};

module.exports = { createDevServerLoader };
