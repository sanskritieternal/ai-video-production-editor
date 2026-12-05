import test from 'node:test';
import assert from 'node:assert/strict';
import { FRAME_RATES, getFrameRate, nearestFrameRate, snapToFrame, secondsToTimecode, framesToTimecode, timecodeToFrames, timecodeToSeconds, frameDurationFraction } from './frameRate.ts';

test('the rates are the real ones: 23.976, 29.97 and 59.94 are the whole rates divided by 1.001', () => {
  assert.ok(Math.abs(getFrameRate('23.976').fps - 23.976023976) < 1e-6);
  assert.ok(Math.abs(getFrameRate('29.97').fps - 29.97002997) < 1e-6);
  assert.ok(Math.abs(getFrameRate('59.94').fps - 59.94005994) < 1e-6);
  assert.equal(getFrameRate('nonsense').id, '24');
  assert.equal(getFrameRate(25).id, '25');
  assert.equal(nearestFrameRate(29.97003).id, '29.97');
  assert.equal(nearestFrameRate(23.98).id, '23.976');
  assert.equal(nearestFrameRate(NaN).id, '24');
  assert.equal(FRAME_RATES.filter((r) => r.canDropFrame).length, 2);
});

test('non-drop timecode counts the nominal base', () => {
  const r = getFrameRate('23.976');
  assert.equal(framesToTimecode(0, r), '00:00:00:00');
  assert.equal(framesToTimecode(24, r), '00:00:01:00');
  assert.equal(framesToTimecode(24 * 3600, r), '01:00:00:00');
  // one real hour of 23.976 is 86,313.6 frames, which timecode counts at 24, so the clock reads 3.6 s short of 01:00:00:00
  assert.equal(secondsToTimecode(3600, r), '00:59:56:10');
});

test('drop-frame skips frame numbers 00 and 01 at each minute except every tenth', () => {
  const r = getFrameRate('29.97');
  assert.equal(framesToTimecode(1799, r, true), '00:00:59;29');
  assert.equal(framesToTimecode(1800, r, true), '00:01:00;02');
  assert.equal(framesToTimecode(17981, r, true), '00:09:59;29');
  assert.equal(framesToTimecode(17982, r, true), '00:10:00;00');
  // one real hour is 107,892 frames: drop-frame keeps the clock on 01:00:00;00
  assert.equal(framesToTimecode(107892, r, true), '01:00:00;00');
  assert.equal(secondsToTimecode(3600, r, true), '01:00:00;00');
  // 24 and 25 fps have no drop frame; the flag is ignored
  assert.equal(framesToTimecode(1800, getFrameRate('25'), true), '00:01:12:00');
});

test('59.94 drop-frame drops 4 numbers a minute', () => {
  const r = getFrameRate('59.94');
  assert.equal(framesToTimecode(3599, r, true), '00:00:59;59');
  assert.equal(framesToTimecode(3600, r, true), '00:01:00;04');
  assert.equal(framesToTimecode(215784, r, true), '01:00:00;00');
});

test('timecode round trips through frames, drop-frame included', () => {
  for (const id of ['23.976', '24', '25', '29.97', '30', '59.94']) {
    const r = getFrameRate(id);
    for (const frames of [0, 1, 29, 30, 1799, 1800, 1801, 17981, 17982, 100000, 215784]) {
      for (const drop of [false, true]) {
        const tc = framesToTimecode(frames, r, drop);
        assert.equal(timecodeToFrames(tc, r), frames, `${id} drop=${drop} frame ${frames} -> ${tc}`);
      }
    }
  }
  assert.equal(timecodeToFrames('00:00:00:99', getFrameRate('24')), null);
  assert.equal(timecodeToFrames('abc', getFrameRate('24')), null);
  assert.ok(Math.abs((timecodeToSeconds('00:00:01:00', getFrameRate('25')) ?? 0) - 1) < 1e-9);
});

test('edits snap to frame boundaries at the project rate', () => {
  const r = getFrameRate('29.97');
  const t = snapToFrame(1.0, r);
  assert.ok(Math.abs(t * r.fps - Math.round(t * r.fps)) < 1e-9);
  assert.equal(snapToFrame(-3, r), 0);
});

test('the frame duration fraction is exact for the NTSC rates', () => {
  assert.equal(frameDurationFraction(getFrameRate('23.976')), '1001/24000s');
  assert.equal(frameDurationFraction(getFrameRate('29.97')), '1001/30000s');
  assert.equal(frameDurationFraction(getFrameRate('59.94')), '1001/60000s');
  assert.equal(frameDurationFraction(getFrameRate('25')), '1/25s');
});
