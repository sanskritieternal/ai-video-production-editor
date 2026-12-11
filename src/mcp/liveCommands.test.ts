import test from 'node:test';
import assert from 'node:assert/strict';
import { invokeLiveCommand, registerLiveCommand, setWorkspaceGate } from './liveCommands.ts';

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

test('a command whose page is hidden says why at once and does not try to open it (APP-723)', async () => {
  setWorkspaceGate((workspace) => (workspace === 'PHOTO' ? 'PHOTO is hidden in simple mode. Switch with workspace_set_ui_mode.' : null));
  let opened = 0;
  const openWorkspace = () => { opened += 1; };
  try {
    await assert.rejects(() => invokeLiveCommand('gate.photo', {}, { openWorkspace, workspace: 'PHOTO' }), /workspace_set_ui_mode/);
    assert.equal(opened, 0);
    await assert.rejects(() => invokeLiveCommand('gate.edit', {}, { openWorkspace, workspace: 'EDIT', timeoutMs: 10 }), /is not available/);
    assert.equal(opened, 1);
    // A page that is already up answers, whatever the gate says.
    const dispose = registerLiveCommand('gate.open', () => 'yes');
    assert.equal(await invokeLiveCommand('gate.open', {}, { workspace: 'PHOTO' }), 'yes');
    dispose();
  } finally {
    setWorkspaceGate(null);
  }
});
