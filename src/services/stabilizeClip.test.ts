import test from 'node:test';
import assert from 'node:assert/strict';
import { fileUrlInProject, stabilizeClip } from './stabilizeClip.ts';

test('fileUrlInProject builds a file address for a Windows or POSIX project folder', () => {
  assert.equal(fileUrlInProject(String.raw`F:\p\film`,'media/videos/a b.stabilized.mp4'), 'file:///F:/p/film/media/videos/a%20b.stabilized.mp4');
  assert.equal(fileUrlInProject('/home/me/film/', '/media/x.mp4'), 'file:///home/me/film/media/x.mp4');
});

test('stabilizeClip says why it cannot run without calling anything (no desktop app, no folder, a clip not yet saved)', async () => {
  const unsaved = await stabilizeClip('/p', 'data:video/mp4;base64,AAAA');
  assert.equal(unsaved.ok, false);
  assert.match(unsaved.ok ? '' : unsaved.error, /not saved in the project folder yet/);
  const outside = await stabilizeClip('/p', 'file:///elsewhere/a.mp4');
  assert.equal(outside.ok, false);
  const noDesktop = await stabilizeClip('/p', 'file:///p/media/a.mp4');
  assert.equal(noDesktop.ok, false);
  assert.match(noDesktop.ok ? '' : noDesktop.error, /desktop app/);
});
