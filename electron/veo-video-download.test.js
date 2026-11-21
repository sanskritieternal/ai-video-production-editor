const test = require('node:test');
const assert = require('node:assert/strict');
const { validateVeoDownloadUrl, downloadVeoVideo } = require('./veo-video-download');
const https = require('node:https');
const { EventEmitter } = require('node:events');

test('VEO download accepts only approved HTTPS Google media origins', () => {
  for (const url of ['https://flow-content.google/clip.mp4', 'https://storage.googleapis.com/bucket/clip.mp4', 'https://lh3.googleusercontent.com/clip', 'https://r1.googlevideo.com/clip']) {
    assert.equal(validateVeoDownloadUrl(url).href, url);
  }
  for (const url of ['http://storage.googleapis.com/clip', 'https://storage.googleapis.com.evil.test/clip',
    'https://evilgoogleusercontent.com/clip', 'https://user:secret@storage.googleapis.com/clip',
    'https://storage.googleapis.com:444/clip', 'https://flow-content.google.evil.test/clip', 'https://evil.flow-content.google/clip', 'http://127.0.0.1/clip', 'https://example.com/clip']) {
    assert.throws(() => validateVeoDownloadUrl(url));
  }
});

test('VEO downloader rejects arbitrary network targets without making a request', async () => {
  const result = await downloadVeoVideo({ url: 'http://127.0.0.1:51008/v1/status', headers: { 'X-API-Key': 'never-forward' } });
  assert.equal(result.ok, false);
  assert.match(result.error, /approved Google/);
});

test('VEO redirects are revalidated and requests never forward API headers', async (t) => {
  const calls = [];
  let responses = [];
  t.mock.method(https, 'get', (target, options, callback) => {
    calls.push({ target: target.href, options });
    const req = new EventEmitter();
    req.destroy = (error) => { req.emit('error', error); req.emit('close'); };
    setImmediate(() => {
      const response = responses.shift();
      const res = new EventEmitter();
      Object.assign(res, response);
      res.resume = () => {};
      res.destroy = (error) => res.emit('error', error);
      callback(res);
      if (response.body) res.emit('data', Buffer.from(response.body));
      res.emit('end');
      req.emit('close');
    });
    return req;
  });
  responses = [
    { statusCode: 302, headers: { location: 'https://lh3.googleusercontent.com/video' } },
    { statusCode: 200, headers: { 'content-type': 'video/mp4' }, body: 'video-bytes' },
  ];
  const result = await downloadVeoVideo({ url: 'https://storage.googleapis.com/clip', headers: { 'X-API-Key': 'must-not-leak' } });
  assert.equal(result.base64, Buffer.from('video-bytes').toString('base64'));
  assert.equal(calls.length, 2);
  assert.ok(calls.every((call) => call.options.headers === undefined));
  calls.length = 0;
  responses = [{ statusCode: 302, headers: { location: 'http://127.0.0.1:51008/private' } }];
  assert.equal((await downloadVeoVideo({ url: 'https://storage.googleapis.com/clip' })).ok, false);
  assert.equal(calls.length, 1, 'No request follows an unapproved redirect');
  responses = [{ statusCode: 200, headers: { 'content-type': 'image/png' }, body: 'image-bytes' }];
  const image = await downloadVeoVideo({ url: 'https://lh3.googleusercontent.com/image', kind: 'image', headers: { 'X-API-Key': 'must-not-leak' } });
  assert.equal(image.ok, true);
  assert.equal(image.contentType, 'image/png');
  assert.ok(calls.every((call) => call.options.headers === undefined));
  responses = [{ statusCode: 200, headers: { 'content-type': 'video/mp4' }, body: 'video-bytes' }];
  assert.equal((await downloadVeoVideo({ url: 'https://storage.googleapis.com/clip', kind: 'image' })).ok, false);
  responses = [{ statusCode: 200, headers: { 'content-type': 'text/html' }, body: '<html>not video</html>' }];
  assert.equal((await downloadVeoVideo({ url: 'https://storage.googleapis.com/clip' })).ok, false);
});
