import test from 'node:test';
import assert from 'node:assert/strict';
import { invokeLiveCommand, registerLiveCommand } from './liveCommands.ts';

test('a command that had to open its page runs after what the other first effects of the page set up', async () => {
  let model = 'first render';
  let dispose = () => {};
  const register = () => { const shown = model; dispose(); dispose = registerLiveCommand('settle.read', () => shown); };
  const openWorkspace = () => {
    // As a React page does it: the command registers from an effect, and the re-render that the other effects asked for comes a task later.
    setTimeout(() => { register(); setImmediate(() => { model = 'saved model'; register(); }); }, 0);
  };
  assert.equal(await invokeLiveCommand('settle.read', {}, { openWorkspace }), 'saved model');
  dispose();
});

test('a page that is already open is not opened again, and one that never registers still fails', async () => {
  const dispose = registerLiveCommand('settle.open', () => 'now');
  let opened = 0;
  assert.equal(await invokeLiveCommand('settle.open', {}, { openWorkspace: () => { opened += 1; } }), 'now');
  assert.equal(opened, 0);
  dispose();
  await assert.rejects(() => invokeLiveCommand('settle.missing', {}, { timeoutMs: 10 }), /is not available/);
});
