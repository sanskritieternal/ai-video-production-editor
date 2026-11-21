import assert from 'node:assert/strict';
import test from 'node:test';
import { openEmbeddedAssetLedger, resetEmbeddedAssetLedger } from './embeddedAssetLedger.ts';
import { dataUrlMime } from './dataUrl.ts';
import { collaborativeSnapshotSignature, isCollaborationServerConfigured } from './collaborativeProjectService.ts';

const frame = (seed: string) => `data:image/jpeg;base64,${seed.repeat(4000)}`;

test('an embedded image is written by the first save and skipped by the next', () => {
  resetEmbeddedAssetLedger();
  const url = frame('A');
  const first = openEmbeddedAssetLedger('F:\\Projects\\Demo');
  assert.equal(first.isWritten('media/images/storyboards/shot_01_image_v1.jpg', url), false);
  first.note('media/images/storyboards/shot_01_image_v1.jpg', url);
  first.commit();

  const second = openEmbeddedAssetLedger('f:/projects/demo/');
  assert.equal(second.isWritten('media/images/storyboards/shot_01_image_v1.jpg', url), true);
});

test('a different image at the same path, or the same image at another path, is written again', () => {
  resetEmbeddedAssetLedger();
  const first = openEmbeddedAssetLedger('F:/Projects/Demo');
  first.note('media/a.jpg', frame('A'));
  first.commit();

  const second = openEmbeddedAssetLedger('F:/Projects/Demo');
  assert.equal(second.isWritten('media/a.jpg', frame('B')), false);
  assert.equal(second.isWritten('media/b.jpg', frame('A')), false);
});

test('a save that failed leaves the earlier record in place', () => {
  resetEmbeddedAssetLedger();
  const first = openEmbeddedAssetLedger('F:/Projects/Demo');
  first.note('media/a.jpg', frame('A'));
  first.commit();

  const failed = openEmbeddedAssetLedger('F:/Projects/Demo');
  failed.note('media/b.jpg', frame('B'));
  // no commit: the save threw

  const third = openEmbeddedAssetLedger('F:/Projects/Demo');
  assert.equal(third.isWritten('media/a.jpg', frame('A')), true);
  assert.equal(third.isWritten('media/b.jpg', frame('B')), false);
});

test('images no longer in the project are forgotten, and another folder starts empty', () => {
  resetEmbeddedAssetLedger();
  const first = openEmbeddedAssetLedger('F:/Projects/Demo');
  first.note('media/a.jpg', frame('A'));
  first.note('media/b.jpg', frame('B'));
  first.commit();

  const second = openEmbeddedAssetLedger('F:/Projects/Demo');
  second.note('media/b.jpg', frame('B'));
  second.commit();

  const third = openEmbeddedAssetLedger('F:/Projects/Demo');
  assert.equal(third.isWritten('media/a.jpg', frame('A')), false);
  assert.equal(third.isWritten('media/b.jpg', frame('B')), true);

  const elsewhere = openEmbeddedAssetLedger('F:/Projects/Copy');
  assert.equal(elsewhere.isWritten('media/b.jpg', frame('B')), false);
});

test('dataUrlMime reads the type without decoding', () => {
  assert.equal(dataUrlMime('data:image/png;base64,AAAA'), 'image/png');
  assert.equal(dataUrlMime('data:image/jpeg;charset=x;base64,AAAA'), 'image/jpeg');
  assert.equal(dataUrlMime('data:,plain'), '');
  assert.equal(dataUrlMime('file:///a.png'), '');
});

test('the collaboration fingerprint does not copy embedded frames but still tells them apart', () => {
  const shots = (url: string) => ({ shotPrompts: [{ shot: 1, description: 'Dawn — garden', imageUrl: url }] });
  const a = collaborativeSnapshotSignature(shots(frame('A')));
  const b = collaborativeSnapshotSignature(shots(frame('B')));
  assert.ok(a.length < 400, `fingerprint is ${a.length} characters`);
  assert.notEqual(a, b);
  assert.equal(a, collaborativeSnapshotSignature(shots(frame('A'))));
  // Ordinary fields and short or non-embedded URLs are kept as they are.
  const plain = { shotPrompts: [{ shot: 2, imageUrl: 'file:///F:/p/media/shot_02.jpg', note: 'x'.repeat(5000) }] };
  assert.equal(collaborativeSnapshotSignature(plain), JSON.stringify(plain));
});

test('collaboration is off without a server address', () => {
  assert.equal(isCollaborationServerConfigured(''), false);
  assert.equal(isCollaborationServerConfigured('   '), false);
  assert.equal(isCollaborationServerConfigured(null), false);
  assert.equal(isCollaborationServerConfigured('wss://collab.example.test'), true);
});
