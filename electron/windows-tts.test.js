const test = require('node:test');
const assert = require('node:assert/strict');
const { synthesize, listVoices, _test } = require('./windows-tts');

test('speed and volume map onto the SAPI scales', () => {
  assert.deepEqual(_test.toSapi({ rate: 0, volume: 0 }), { rate: 0, volume: 100 });
  assert.deepEqual(_test.toSapi({ rate: 100, volume: -30 }), { rate: 10, volume: 70 });
  assert.deepEqual(_test.toSapi({ rate: -50, volume: 50 }), { rate: -5, volume: 100 });
});

test('the script reads text from the args file, never from the command line', () => {
  const script = _test.buildScript("C:\\Temp\\it's\\args.json");
  assert.match(script, /-LiteralPath 'C:\\Temp\\it''s\\args\.json'/);
  assert.match(script, /SetOutputToWaveFile/);
  assert.doesNotMatch(script, /Speak\('/);
});

test('bad input is refused before PowerShell runs', async () => {
  let ran = false;
  const deps = { execFile: () => { ran = true; } };
  assert.equal((await synthesize({ text: '  ', voice: 'Microsoft Zira Desktop' }, deps)).ok, false);
  assert.equal((await synthesize({ text: 'hi', voice: '' }, deps)).ok, false);
  assert.equal(ran, false);
});

test('voice list parses PowerShell output', { skip: process.platform !== 'win32' }, async () => {
  const deps = {
    execFile: (_cmd, _args, _opts, callback) => callback(null, JSON.stringify([{ name: 'Microsoft Zira Desktop', locale: 'en-US', gender: 'Female' }, { name: 'Microsoft Kalpana', locale: 'hi-IN', gender: 'Female' }]), ''),
  };
  const result = await listVoices({}, deps);
  assert.equal(result.ok, true);
  assert.deepEqual(result.voices.map((voice) => voice.locale), ['en-US', 'hi-IN']);
});

test('a missing voice gives a plain message', { skip: process.platform !== 'win32' }, async () => {
  const deps = {
    execFile: (_cmd, _args, _opts, callback) => callback(new Error('exit 1'), '', '#< CLIXML\r\nCannot set voice. No matching voice is installed or the voice was disabled.\r\n'),
  };
  const result = await synthesize({ text: 'hi', voice: 'Nope' }, deps);
  assert.equal(result.ok, false);
  assert.match(result.error, /not installed or not enabled/);
});
