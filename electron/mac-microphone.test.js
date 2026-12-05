const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');

test('a macOS build may use the microphone: the entitlement and the reason shown to the user are both there', () => {
  const plist = fs.readFileSync(path.join(__dirname, 'entitlements.mac.plist'), 'utf8');
  assert.match(plist, /<key>com\.apple\.security\.device\.audio-input<\/key>\s*<true\/>/);
  const mac = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).build.mac;
  assert.equal(mac.entitlements, 'electron/entitlements.mac.plist');
  assert.ok(mac.extendInfo.NSMicrophoneUsageDescription.length > 20);
});
