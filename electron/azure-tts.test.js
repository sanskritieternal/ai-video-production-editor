const test = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const { synthesize, listVoices, _test } = require('./azure-tts');

const KEY = 'a'.repeat(32);

const fakeHttps = (status, body, seen) => ({
  request: (url, options, onResponse) => {
    const req = new EventEmitter();
    const sent = [];
    req.write = (chunk) => sent.push(chunk);
    req.end = () => {
      seen.push({ url, options, body: Buffer.concat(sent.map((chunk) => Buffer.from(chunk))).toString('utf8') });
      const res = new EventEmitter();
      res.statusCode = status;
      res.headers = {};
      onResponse(res);
      setImmediate(() => { res.emit('data', Buffer.from(body)); res.emit('end'); });
    };
    req.destroy = () => {};
    return req;
  },
});

test('credentials are checked before any request', async () => {
  assert.match((await synthesize({ key: 'short', region: 'eastus', text: 'hi', voice: 'en-US-AriaNeural' })).error, /key/);
  assert.match((await synthesize({ key: KEY, region: 'East US!', text: 'hi', voice: 'en-US-AriaNeural' })).error, /region/);
  assert.match((await synthesize({ key: KEY, region: 'eastus', text: 'hi', voice: 'Kore' })).error, /neural voice name/);
});

test('synthesize posts SSML to the region endpoint with the key', async () => {
  const seen = [];
  const result = await synthesize({ key: KEY, region: 'centralindia', text: 'Namaste & welcome', voice: 'hi-IN-SwaraNeural', rate: 20 }, { https: fakeHttps(200, 'MP3', seen) });
  assert.equal(result.ok, true);
  assert.equal(Buffer.from(result.bytes).toString(), 'MP3');
  assert.equal(seen[0].url, 'https://centralindia.tts.speech.microsoft.com/cognitiveservices/v1');
  assert.equal(seen[0].options.headers['Ocp-Apim-Subscription-Key'], KEY);
  assert.match(seen[0].body, /hi-IN-SwaraNeural/);
  assert.match(seen[0].body, /Namaste &amp; welcome/);
  assert.match(seen[0].body, /rate='\+20%'/);
});

test('HTTP errors become plain messages', async () => {
  const result = await synthesize({ key: KEY, region: 'eastus', text: 'hi', voice: 'en-US-AriaNeural' }, { https: fakeHttps(401, '', []) });
  assert.equal(result.ok, false);
  assert.match(result.error, /refused the key/);
  assert.match(_test.explainStatus(429), /rate-limiting/);
});

test('voice list is normalized like the Edge list', async () => {
  const body = JSON.stringify([{ ShortName: 'hi-IN-SwaraNeural', Locale: 'hi-IN', Gender: 'Female', LocalName: 'स्वरा' }]);
  const result = await listVoices({ key: KEY, region: 'centralindia' }, { https: fakeHttps(200, body, []) });
  assert.equal(result.ok, true);
  assert.equal(result.voices[0].name, 'hi-IN-SwaraNeural');
});
