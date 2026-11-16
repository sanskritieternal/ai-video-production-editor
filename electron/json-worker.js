// Runs project.json's JSON.parse/JSON.stringify off the main process thread. A 17MB+
// project.json (large storyboard + references) made these calls block the main process
// event loop long enough to stall unrelated IPC (status polls, saves) during generation -
// see docs/bug-report-2026-11-13-veo-studio-session.md item 1.
const { parentPort } = require('worker_threads');
const fs = require('fs/promises');
const { parseProjectJson } = require('./json-validate');

if (!parentPort) {
  throw new Error('json-worker.js must be run as a worker thread');
}

parentPort.on('message', async (message) => {
  const { id, type } = message;
  try {
    if (type === 'parse') {
      const value = parseProjectJson(message.raw, message.label);
      parentPort.postMessage({ id, ok: true, value });
    } else if (type === 'stringifyAndWrite') {
      const text = JSON.stringify(message.value, null, 2);
      await fs.writeFile(message.filePath, text, 'utf8');
      parentPort.postMessage({ id, ok: true });
    } else {
      throw new Error(`Unknown json-worker message type: ${type}`);
    }
  } catch (error) {
    parentPort.postMessage({ id, ok: false, error: error instanceof Error ? error.message : String(error) });
  }
});
