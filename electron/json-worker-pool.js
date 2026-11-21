// Lazily-started, single long-lived worker thread for project.json parse/stringify work
// (see json-worker.js). A worker that crashes or never responds is treated as a soft
// failure by callers - project-file-recovery.js falls back to parsing/stringifying on
// the main thread rather than letting a dead worker break project load/save.
const path = require('path');
const { Worker } = require('worker_threads');

const WORKER_PATH = path.join(__dirname, 'json-worker.js');
const CALL_TIMEOUT_MS = 30000;

let worker = null;
let nextId = 1;
const pending = new Map();

const rejectAllPending = (error) => {
  for (const entry of pending.values()) entry.reject(error);
  pending.clear();
};

const resetWorker = (error) => {
  const dead = worker;
  worker = null;
  if (dead) {
    dead.removeAllListeners();
    dead.terminate().catch(() => undefined);
  }
  rejectAllPending(error);
};

const ensureWorker = () => {
  if (worker) return worker;
  const created = new Worker(WORKER_PATH);
  created.on('message', (message) => {
    const entry = pending.get(message.id);
    if (!entry) return;
    pending.delete(message.id);
    if (message.ok) entry.resolve(message);
    else entry.reject(new Error(message.error));
  });
  created.on('error', (error) => resetWorker(error));
  created.on('exit', (code) => {
    if (worker === created) resetWorker(new Error(`JSON worker exited with code ${code}`));
  });
  worker = created;
  return created;
};

const callWorker = (message) => new Promise((resolve, reject) => {
  const id = nextId++;
  const target = ensureWorker();
  const timer = setTimeout(() => {
    pending.delete(id);
    reject(new Error('JSON worker timed out'));
  }, CALL_TIMEOUT_MS);
  pending.set(id, {
    resolve: (value) => { clearTimeout(timer); resolve(value); },
    reject: (error) => { clearTimeout(timer); reject(error); },
  });
  try {
    target.postMessage({ id, ...message });
  } catch (error) {
    clearTimeout(timer);
    pending.delete(id);
    reject(error);
  }
});

const parseInWorker = async (raw, label) => {
  const result = await callWorker({ type: 'parse', raw, label });
  return result.value;
};

const stringifyAndWriteInWorker = async (value, filePath) => {
  await callWorker({ type: 'stringifyAndWrite', value, filePath });
};

const shutdownJsonWorker = () => {
  if (worker) resetWorker(new Error('JSON worker shut down'));
};

module.exports = { parseInWorker, stringifyAndWriteInWorker, shutdownJsonWorker };
