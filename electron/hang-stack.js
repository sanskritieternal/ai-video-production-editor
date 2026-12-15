/**
 * When the window stops responding, ask the page where it is stuck.
 *
 * The debugger is asked to pause the page's main thread. If the page is running script, it stops at once and its top
 * call frames are written to the diagnostics log: that names the function that is busy. If it does not stop within a few
 * seconds the page is not running script (it is waiting on the system, on memory or on the graphics process), and the log says so.
 * Either answer tells the next reader which kind of hang it was. (APP-925)
 */

const formatFrames = (frames, limit = 8) =>
  (frames || [])
    .slice(0, limit)
    .map((frame) => {
      const url = String(frame.url || '').split('/').slice(-2).join('/');
      return `  at ${frame.functionName || '(anonymous)'} ${url}:${(frame.location?.lineNumber ?? frame.lineNumber ?? 0) + 1}`;
    })
    .join('\n');

const captureHangStack = (webContents, log, waitMs = 4000) =>
  new Promise((resolve) => {
    let finished = false;
    let attachedHere = false;
    const dbg = webContents && !webContents.isDestroyed() ? webContents.debugger : null;
    if (!dbg) return resolve();
    const done = (message) => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      try {
        dbg.removeListener('message', onMessage);
        if (attachedHere) dbg.detach();
      } catch {
        // already gone
      }
      if (message) log(message);
      resolve();
    };
    const onMessage = (_event, method, params) => {
      if (method !== 'Debugger.paused') return;
      const text = formatFrames(params?.callFrames);
      dbg.sendCommand('Debugger.resume').catch(() => {});
      done(`hang stack: the page was running script\n${text}`);
    };
    const timer = setTimeout(
      () => done(`hang stack: the page did not stop within ${waitMs} ms, so it is not running script (waiting on the system, memory or the graphics process)`),
      waitMs,
    );
    try {
      if (!dbg.isAttached()) {
        dbg.attach('1.3');
        attachedHere = true;
      }
      dbg.on('message', onMessage);
      dbg.sendCommand('Debugger.enable')
        .then(() => dbg.sendCommand('Debugger.pause'))
        .catch((error) => done(`hang stack: could not ask the page (${error && error.message})`));
    } catch (error) {
      done(`hang stack: could not attach (${error && error.message})`);
    }
  });

module.exports = { captureHangStack, formatFrames };
