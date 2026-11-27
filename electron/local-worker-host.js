// One worker process for the offline models (see local-voice-worker.js): started when a request comes, stopped when it has been idle a
// while, and asked one thing at a time. A request that is not answered in time stops the worker (a model call cannot be canceled from
// outside), and a worker that exits takes its waiting requests with it. Shared by the voices and the speaker tools; each gets its own process.

const friendlyWorkerError = (message) => {
  const text = String(message || 'The local model failed.');
  if (/Cannot find module '(@whisper\/)?sherpa-onnx-node'|MODULE_NOT_FOUND/.test(text)) return 'The local model library is missing from this build of the app.';
  if (/The local voice worker (stopped|did not answer)/.test(text)) return text;
  return `Local model failed: ${text.slice(0, 300)}`;
};

const createWorkerHost = ({ forkWorker, workerFile, idleMs, requestTimeoutMs, setTimer, clearTimer, onGone }) => {
  let child = null;
  let nextId = 1;
  let idleTimer = null;
  const pending = new Map();
  let chain = Promise.resolve();

  const failAll = (message) => {
    for (const { reject, timer } of pending.values()) { clearTimer(timer); reject(new Error(message)); }
    pending.clear();
  };
  const spawn = () => {
    child = forkWorker(workerFile);
    const mine = child;
    mine.on('message', (message) => {
      const entry = message && pending.get(message.id);
      if (!entry) return;
      pending.delete(message.id);
      clearTimer(entry.timer);
      entry.resolve(message);
    });
    mine.on('exit', (code) => {
      if (child === mine) { child = null; onGone(); }
      failAll(`The local voice worker stopped (exit code ${code}).`);
    });
    return mine;
  };
  const armIdle = () => {
    if (idleTimer) clearTimer(idleTimer);
    idleTimer = setTimer(() => { if (!pending.size) stop(); }, idleMs);
    if (idleTimer && typeof idleTimer.unref === 'function') idleTimer.unref();
  };
  const stop = () => {
    if (idleTimer) { clearTimer(idleTimer); idleTimer = null; }
    const mine = child;
    child = null;
    onGone();
    if (mine) { try { mine.kill(); } catch { /* already gone */ } }
    failAll('The local voice worker stopped.');
  };
  const send = (message, timeoutMs) => new Promise((resolve, reject) => {
    const id = nextId++;
    const active = child || spawn();
    const timer = setTimer(() => {
      pending.delete(id);
      reject(new Error('The local voice worker did not answer in time and was stopped.'));
      stop();
    }, timeoutMs || requestTimeoutMs);
    pending.set(id, { resolve, reject, timer });
    try { active.postMessage({ ...message, id }); } catch (error) { pending.delete(id); clearTimer(timer); reject(error); }
  });
  return {
    running: () => Boolean(child),
    stop,
    /** `timeoutMs` replaces the host's default for this request (a long recording needs longer than one sentence). */
    request: (message, timeoutMs) => {
      const run = chain.then(() => send(message, timeoutMs)).finally(armIdle);
      chain = run.catch(() => undefined);
      return run;
    },
  };
};

module.exports = { createWorkerHost, friendlyWorkerError };
