// Audit F-016: the export reads its inputs through local protocols only.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { addLocalInput, LOCAL_ONLY_INPUT_OPTION } = require('./ffmpeg-protocols.js');

test('a local input carries the protocol whitelist and then its own options', () => {
  const calls = [];
  const command = { input(file) { calls.push(['input', file]); return this; }, inputOptions(list) { calls.push(['options', list]); return this; } };
  addLocalInput(command, 'C:/p/clip.mp4', ['-loop 1']);
  assert.deepEqual(calls, [['input', 'C:/p/clip.mp4'], ['options', [LOCAL_ONLY_INPUT_OPTION, '-loop 1']]]);
  assert.match(LOCAL_ONLY_INPUT_OPTION, /^-protocol_whitelist file,pipe,fd,crypto,data$/);
  assert.doesNotMatch(LOCAL_ONLY_INPUT_OPTION, /http|tcp|udp|ftp|rtp|rtmp|concat|subfile/);
});

test('every file input of the export handler goes through the whitelist', () => {
  const source = fs.readFileSync(path.join(__dirname, 'ffmpeg-handler.js'), 'utf8');
  const bare = [...source.matchAll(/\.input\(([^)]*)\)/g)].map((match) => match[1]).filter((arg) => !arg.startsWith('`color='));
  // the only .input( calls left are the whitelisted style command and the generated colour source
  assert.deepEqual(bare, ['sourcePath']);
  assert.match(source, /\.input\(sourcePath\)\.inputOptions\(\[LOCAL_ONLY_INPUT_OPTION\]\)/);
});
