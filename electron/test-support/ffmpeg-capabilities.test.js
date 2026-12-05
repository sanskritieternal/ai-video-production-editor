const test = require('node:test');
const assert = require('node:assert/strict');
const { filterNames, skipUnlessFilters } = require('./ffmpeg-capabilities');

test('a missing binary skips with a reason and lists no filters', () => {
  assert.match(skipUnlessFilters('/no/such/ffmpeg', 'drawtext'), /no ffmpeg binary/);
  assert.equal(filterNames('/no/such/ffmpeg').size, 0);
});

test('with a real ffmpeg, a filter it has is not skipped and a made-up one is', { skip: !require('fs').existsSync('/usr/bin/ffmpeg') }, () => {
  assert.equal(skipUnlessFilters('/usr/bin/ffmpeg', 'scale'), false);
  assert.match(skipUnlessFilters('/usr/bin/ffmpeg', 'definitely_not_a_filter'), /no definitely_not_a_filter filter/);
});
