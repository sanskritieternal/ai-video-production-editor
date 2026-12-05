const test = require('node:test');
const assert = require('node:assert/strict');
const { sensitiveReadReason } = require('./sensitive-paths');

const posix = { platform: 'linux', home: '/home/ana', userData: '/home/ana/.config/Editor' };
const mac = { platform: 'darwin', home: '/Users/ana', userData: '/Users/ana/Library/Application Support/Editor' };
const win = { platform: 'win32', home: 'C:\\Users\\Ana', userData: 'C:\\Users\\Ana\\AppData\\Roaming\\Editor' };

test('ordinary media anywhere the user keeps it is allowed', () => {
  assert.equal(sensitiveReadReason('/home/ana/Videos/clip.mp4', posix), null);
  assert.equal(sensitiveReadReason('/mnt/footage/take1.mov', posix), null);
  assert.equal(sensitiveReadReason('/Users/ana/Movies/clip.mov', mac), null);
  assert.equal(sensitiveReadReason('D:\\Footage\\clip.mp4', win), null);
  assert.equal(sensitiveReadReason('C:\\Users\\Ana\\Videos\\clip.mp4', win), null);
});

test('ssh keys, cloud credentials and shell history are refused on every platform', () => {
  assert.ok(sensitiveReadReason('/home/ana/.ssh/id_ed25519', posix));
  assert.ok(sensitiveReadReason('/home/ana/.aws/credentials', posix));
  assert.ok(sensitiveReadReason('/home/ana/.netrc', posix));
  assert.ok(sensitiveReadReason('/home/ana/.bash_history', posix));
  assert.ok(sensitiveReadReason('/Users/ana/.ssh/id_rsa', mac));
  assert.ok(sensitiveReadReason('/Users/ana/Library/Keychains/login.keychain-db', mac));
  assert.ok(sensitiveReadReason('C:\\Users\\Ana\\.ssh\\id_rsa', win));
  assert.ok(sensitiveReadReason('C:\\Users\\Ana\\AppData\\Roaming\\Microsoft\\Credentials\\x', win));
});

test('the connection file with the tool-server token is refused', () => {
  assert.ok(sensitiveReadReason('/home/ana/.ai-video-production-editor/studio-connect.json', posix));
});

test('browser profiles are refused', () => {
  assert.ok(sensitiveReadReason('/home/ana/.config/google-chrome/Default/Cookies', posix));
  assert.ok(sensitiveReadReason('C:\\Users\\Ana\\AppData\\Local\\Google\\Chrome\\User Data\\Default\\Login Data', win));
});

test("the editor's own data folder is refused except the media cache", () => {
  assert.ok(sensitiveReadReason('/home/ana/.config/Editor/studio-connect.json', posix));
  assert.ok(sensitiveReadReason('/home/ana/.config/Editor/comfyui-approved-launch.json', posix));
  assert.equal(sensitiveReadReason('/home/ana/.config/Editor/media-cache/video-proxies/a.mp4', posix), null);
  assert.ok(sensitiveReadReason('C:\\Users\\Ana\\AppData\\Roaming\\Editor\\keys.json', win));
  assert.equal(sensitiveReadReason('C:\\Users\\Ana\\AppData\\Roaming\\Editor\\media-cache\\v.mp4', win), null);
});

test('system folders are refused', () => {
  assert.ok(sensitiveReadReason('/etc/shadow', posix));
  assert.ok(sensitiveReadReason('/etc/passwd', posix));
  assert.ok(sensitiveReadReason('/proc/self/environ', posix));
  assert.ok(sensitiveReadReason('C:\\Windows\\System32\\config\\SAM', win));
});

test('a path that only starts like a protected one is not refused', () => {
  assert.equal(sensitiveReadReason('/home/ana/.sshfake/clip.mp4', posix), null);
  assert.equal(sensitiveReadReason('/home/ana2/.ssh/id_rsa', posix), null, 'another home is not this home');
  assert.equal(sensitiveReadReason('/etcetera/clip.mp4', posix), null);
});

test('relative, empty and NUL-containing paths are refused', () => {
  for (const bad of ['relative/clip.mp4', '', '../../etc/passwd', '/home/ana/a\0b', null, undefined, 42]) {
    assert.ok(sensitiveReadReason(bad, posix), String(bad));
  }
});

test('traversal that ends inside a protected folder is caught once normalised', () => {
  assert.ok(sensitiveReadReason('/home/ana/Videos/../.ssh/id_rsa', posix));
  assert.ok(sensitiveReadReason('C:\\Users\\Ana\\Videos\\..\\.ssh\\id_rsa', win));
});

test('Windows and macOS compare without case', () => {
  assert.ok(sensitiveReadReason('C:\\USERS\\ANA\\.SSH\\id_rsa', win));
  assert.ok(sensitiveReadReason('/users/ana/.ssh/id_rsa', mac));
  assert.equal(sensitiveReadReason('/home/ana/.SSH/id_rsa', posix), null, 'Linux paths are case sensitive');
});
