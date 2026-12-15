const test = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const { captureHangStack, formatFrames } = require('./hang-stack.js');

const fakeContents = (onPause) => {
  const dbg = new EventEmitter();
  dbg.attached = false;
  dbg.isAttached = () => dbg.attached;
  dbg.attach = () => { dbg.attached = true; };
  dbg.detach = () => { dbg.attached = false; };
  dbg.sendCommand = async (method) => {
    if (method === 'Debugger.pause') onPause(dbg);
    return {};
  };
  return { isDestroyed: () => false, debugger: dbg };
};

test('APP-925: a busy page is reported with its top frames', async () => {
  const lines = [];
  const contents = fakeContents((dbg) => setTimeout(() => dbg.emit('message', {}, 'Debugger.paused', {
    callFrames: [{ functionName: 'saveProject', url: 'app://x/assets/App.js', location: { lineNumber: 41 } }],
  }), 5));
  await captureHangStack(contents, (m) => lines.push(m), 500);
  assert.match(lines[0], /running script/);
  assert.match(lines[0], /at saveProject assets\/App\.js:42/);
  assert.equal(contents.debugger.isAttached(), false);
});

test('APP-925: a page that never stops is reported as not running script', async () => {
  const lines = [];
  await captureHangStack(fakeContents(() => {}), (m) => lines.push(m), 30);
  assert.match(lines[0], /not running script/);
});

test('APP-925: frames are limited and anonymous ones are named', () => {
  const frames = Array.from({ length: 12 }, () => ({ url: 'a/b/c.js', lineNumber: 0 }));
  assert.equal(formatFrames(frames).split('\n').length, 8);
  assert.match(formatFrames(frames), /\(anonymous\)/);
});
