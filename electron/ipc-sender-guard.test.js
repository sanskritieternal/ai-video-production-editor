const test = require('node:test');
const assert = require('node:assert/strict');
const { installIpcSenderGuard } = require('./ipc-sender-guard');

test('IPC handlers accept only the Studio main frame', async () => {
  const handlers = new Map();
  const listeners = new Map();
  const ipc = {
    handle(channel, handler) { handlers.set(channel, handler); },
    on(channel, handler) { listeners.set(channel, handler); },
  };
  const frame = {};
  const contents = { mainFrame: frame, isDestroyed: () => false };
  installIpcSenderGuard(ipc, () => contents);
  ipc.handle('save', (_event, value) => value);
  let eventCount = 0;
  ipc.on('reply', () => { eventCount += 1; });
  const own = { sender: contents, senderFrame: frame };
  const subframe = { sender: contents, senderFrame: {} };
  const other = { sender: {}, senderFrame: frame };
  assert.equal(await handlers.get('save')(own, 'ok'), 'ok');
  assert.throws(() => handlers.get('save')(subframe, 'bad'));
  assert.throws(() => handlers.get('save')(other, 'bad'));
  listeners.get('reply')(own);
  listeners.get('reply')(subframe);
  assert.equal(eventCount, 1);
});
