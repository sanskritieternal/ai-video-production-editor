// Loading the editor's page in the packaged app (APP-567). A first start of a freshly copied build was once left on a blank window for
// minutes, with nothing in the log to say why: the page was loaded once and never looked at again. Here a load that fails is tried again,
// and the log says how long each step took, so a slow or stuck start can be told apart afterwards.

/** The waits before the second, third and fourth try. */
const RETRY_AFTER_MS = [1000, 5000, 15000];
/** When the page is still not there after this long, the log says so. */
const SLOW_AFTER_MS = [20000, 60000, 180000];

/**
 * `load` loads the page (it may return a promise). `log` takes one line. The timers can be stood in for by a test.
 * Returns a function that stops the watching (the window was closed).
 */
const watchPageLoad = ({ webContents, load, log, now = Date.now, setTimer = setTimeout, clearTimer = clearTimeout }) => {
  const startedAt = now();
  const since = () => `${((now() - startedAt) / 1000).toFixed(1)} s`;
  let tries = 0;
  let loaded = false;
  let stopped = false;
  const timers = [];
  const later = (run, ms) => { timers.push(setTimer(run, ms)); };
  const stop = () => { stopped = true; for (const timer of timers.splice(0)) clearTimer(timer); };

  const attempt = () => {
    if (stopped || loaded) return;
    tries += 1;
    // A failure is reported by did-fail-load too, which decides about another try.
    Promise.resolve().then(load).catch((error) => log(`page load ${tries} was refused: ${error && error.message ? error.message : String(error)}`));
  };

  webContents.on('dom-ready', () => { if (!loaded) log(`page structure ready after ${since()}`); });
  webContents.on('did-finish-load', () => {
    if (loaded) return;
    loaded = true;
    stop();
    log(`page loaded after ${since()}${tries > 1 ? ` on try ${tries}` : ''}`);
  });
  webContents.on('did-fail-load', (_event, errorCode, errorDescription, _url, isMainFrame) => {
    // -3 is a load that another one replaced, which is not a failure.
    if (stopped || loaded || !isMainFrame || errorCode === -3) return;
    const wait = RETRY_AFTER_MS[tries - 1];
    log(`page load ${tries} failed after ${since()}: ${errorDescription || 'unknown error'} (${errorCode})${wait ? `; trying again in ${wait / 1000} s` : '; no more tries'}`);
    if (wait) later(attempt, wait);
  });
  for (const ms of SLOW_AFTER_MS) later(() => { if (!loaded) log(`page not loaded after ${ms / 1000} s (try ${tries})`); }, ms);
  attempt();
  return stop;
};

module.exports = { watchPageLoad, RETRY_AFTER_MS, SLOW_AFTER_MS };
