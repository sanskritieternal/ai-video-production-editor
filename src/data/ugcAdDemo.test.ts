import test from 'node:test';
import assert from 'node:assert/strict';
import { UGC_DEMO_LINES, ugcScenePrompt } from './ugcAdDemo.ts';

test('UGC demo has a two-minute scene budget and explicit fictional-product disclosure', () => {
  assert.equal(UGC_DEMO_LINES.length * 8,120);
  assert.ok(UGC_DEMO_LINES.some(line => line.includes('illustrative demo features')));
  UGC_DEMO_LINES.forEach((line,index) => {
    assert.ok(line.split(/\s+/).length <= 24, 'Dialogue must fit an eight-second scene');
    assert.ok(ugcScenePrompt(index).includes(line));
    assert.ok(ugcScenePrompt(index).includes('No narrator'));
  });
});
