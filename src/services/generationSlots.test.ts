import test from 'node:test';
import assert from 'node:assert/strict';
import { createSlotPool } from './generationSlots.ts';

const tick = () => new Promise<void>((resolve) => setImmediate(resolve));

test('the pool hands out as many places as its size and no more', async () => {
  const pool = createSlotPool(() => 2);
  const owner = {};
  const first = await pool.acquire(owner);
  const second = await pool.acquire(owner);
  assert.ok(first && second);
  assert.equal(pool.inUse(), 2);
  let third: (() => void) | null | undefined;
  void pool.acquire(owner).then((release) => { third = release; });
  await tick();
  assert.equal(third, undefined, 'the third waits');
  assert.equal(pool.waiting(), 1);
  first!();
  await tick();
  assert.ok(third, 'a place freed up and the third got it');
  assert.equal(pool.inUse(), 2);
});

test('places go to the waiting in the order they asked', async () => {
  const pool = createSlotPool(() => 1);
  const owner = {};
  const held = await pool.acquire(owner);
  const order: string[] = [];
  const releases: Array<(() => void) | null> = [];
  for (const name of ['a', 'b', 'c']) void pool.acquire(owner).then((release) => { order.push(name); releases.push(release); });
  await tick();
  held!();
  await tick();
  releases[0]!();
  await tick();
  releases[1]!();
  await tick();
  assert.deepEqual(order, ['a', 'b', 'c']);
});

test('giving a place back twice gives back one', async () => {
  const pool = createSlotPool(() => 2);
  const release = await pool.acquire({});
  await pool.acquire({});
  release!();
  release!();
  assert.equal(pool.inUse(), 1);
});

test('cancel drops only what that owner is waiting for', async () => {
  const pool = createSlotPool(() => 1);
  const mine = {}; const theirs = {};
  const held = await pool.acquire(theirs);
  const results: Array<string> = [];
  void pool.acquire(mine).then((release) => { results.push(release ? 'mine got a place' : 'mine cancelled'); });
  void pool.acquire(theirs).then((release) => { results.push(release ? 'theirs got a place' : 'theirs cancelled'); });
  await tick();
  pool.cancel(mine);
  await tick();
  assert.deepEqual(results, ['mine cancelled']);
  held!();
  await tick();
  assert.deepEqual(results, ['mine cancelled', 'theirs got a place']);
});

test('a larger size lets waiting items in when the pool looks again', async () => {
  let size = 1;
  const pool = createSlotPool(() => size);
  const owner = {};
  await pool.acquire(owner);
  let second: (() => void) | null | undefined;
  void pool.acquire(owner).then((release) => { second = release; });
  await tick();
  assert.equal(second, undefined);
  size = 2;
  pool.recheck();
  await tick();
  assert.ok(second);
});

test('a smaller size is kept by new places only: running ones are not taken back', async () => {
  let size = 3;
  const pool = createSlotPool(() => size);
  const owner = {};
  const a = await pool.acquire(owner); await pool.acquire(owner); await pool.acquire(owner);
  size = 1;
  let next: (() => void) | null | undefined;
  void pool.acquire(owner).then((release) => { next = release; });
  a!();
  await tick();
  assert.equal(next, undefined, 'two are still running, so the size of one is not free yet');
  assert.equal(pool.inUse(), 2);
});

import { generationSlotsFor } from './generationSlots.ts';

test('pictures and clips have their own pools: four pictures running do not hold back a clip', async () => {
  const pictures = generationSlotsFor('image');
  const clips = generationSlotsFor('video');
  assert.notEqual(pictures, clips);
  assert.equal(generationSlotsFor('image'), pictures, 'the same kind always gives the same pool');
  const owner = {};
  const held = [];
  for (let index = 0; index < 4; index += 1) held.push(await pictures.acquire(owner)); // the default size is four
  assert.equal(pictures.inUse(), 4);
  let fifth: (() => void) | null | undefined;
  void pictures.acquire(owner).then((release) => { fifth = release; });
  const clip = await clips.acquire(owner);
  assert.ok(clip, 'a clip place is free while the four picture places are taken');
  await tick();
  assert.equal(fifth, undefined, 'the fifth picture waits');
  clip!();
  held.forEach((release) => release!());
  await tick();
  assert.ok(fifth, 'a picture place freed up for the fifth');
  fifth!();
  assert.equal(pictures.inUse(), 0);
  assert.equal(clips.inUse(), 0);
});
