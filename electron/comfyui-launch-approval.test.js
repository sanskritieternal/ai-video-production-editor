const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { createApprovalStore, describeLaunch, launchKey, validateLaunch } = require('./comfyui-launch-approval');

const tmpFile = () => path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'comfy-approval-')), 'sub', 'approved.json');
const launch = { command: 'python', args: ['main.py', '--port', '8188'], cwd: '/home/me/ComfyUI' };

test('a launch is not approved until the user allows that exact command line', () => {
  const store = createApprovalStore(tmpFile());
  assert.equal(store.isApproved(launch), false);
  store.approve(launch);
  assert.equal(store.isApproved(launch), true);
  assert.equal(store.isApproved({ ...launch, command: 'python3' }), false, 'another program asks again');
  assert.equal(store.isApproved({ ...launch, args: ['main.py', '--port', '9999'] }), false, 'other arguments ask again');
  assert.equal(store.isApproved({ ...launch, cwd: '/tmp' }), false, 'another folder asks again');
});

test('the approval survives a restart and the file is private', () => {
  const file = tmpFile();
  createApprovalStore(file).approve(launch);
  assert.equal(createApprovalStore(file).isApproved(launch), true);
  if (process.platform !== 'win32') assert.equal(fs.statSync(file).mode & 0o077, 0);
});

test('a damaged approval file approves nothing', () => {
  const file = tmpFile();
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, '{not json');
  assert.equal(createApprovalStore(file).isApproved(launch), false);
  fs.writeFileSync(file, JSON.stringify({ approved: 'yes' }));
  assert.equal(createApprovalStore(file).isApproved(launch), false);
});

test('forgetAll removes every approval', () => {
  const file = tmpFile();
  const store = createApprovalStore(file);
  store.approve(launch);
  store.forgetAll();
  assert.equal(store.isApproved(launch), false);
  assert.equal(createApprovalStore(file).isApproved(launch), false);
});

test('the key ignores surrounding spaces but not argument order', () => {
  assert.equal(launchKey({ command: ' python ', args: ['a', 'b'], cwd: ' /x ' }), launchKey({ command: 'python', args: ['a', 'b'], cwd: '/x' }));
  assert.notEqual(launchKey({ command: 'python', args: ['a', 'b'] }), launchKey({ command: 'python', args: ['b', 'a'] }));
});

test('empty, control-character, oversize and too-many-argument launches are refused outright', () => {
  assert.match(validateLaunch({}), /Missing/);
  assert.match(validateLaunch({ command: 'py\nrm -rf /' }), /control/);
  assert.match(validateLaunch({ command: 'py', args: ['a\u0000b'] }), /control/);
  assert.match(validateLaunch({ command: 'x'.repeat(2001) }), /too long/);
  assert.match(validateLaunch({ command: 'py', args: new Array(65).fill('a') }), /Too many/);
  assert.equal(validateLaunch(launch), null);
});

test('the description shows program, arguments and folder, quoting parts with spaces', () => {
  const text = describeLaunch({ command: 'C:\\Program Files\\Python\\python.exe', args: ['main.py', '--name', 'my model'], cwd: '' });
  assert.match(text, /Program: "C:\\\\Program Files\\\\Python\\\\python.exe"/);
  assert.match(text, /Arguments: main.py --name "my model"/);
  assert.match(text, /Folder: \(the editor's own folder\)/);
});
