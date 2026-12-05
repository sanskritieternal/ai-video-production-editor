import test from 'node:test';
import assert from 'node:assert/strict';
import { addFinished, doneByDay, jobsToday, KEEP_RECORDS, type JobRecord } from './jobHistory.ts';
import type { TaskRecord } from './taskCenter.ts';

const now = new Date(2026, 11, 5, 15, 0).getTime();
const task = (id: string, status: TaskRecord['status'], finishedAt: number): TaskRecord =>
  ({ id, label: id, kind: 'image', status, progress: 1, startedAt: finishedAt - 10, updatedAt: finishedAt, finishedAt });

test('only finished jobs are kept, once each', () => {
  const first = addFinished([], [task('a', 'done', now - 1000), task('b', 'running', now)], now);
  assert.deepEqual(first.map((j) => j.id), ['a']);
  assert.equal(addFinished(first, [task('a', 'done', now - 1000)], now), first);
});

test('old jobs drop out and the list is capped', () => {
  const old = addFinished([], [task('old', 'done', now - 31 * 86_400_000), task('new', 'failed', now)], now);
  assert.deepEqual(old.map((j) => j.id), ['new']);
  const many = Array.from({ length: KEEP_RECORDS + 5 }, (_, i) => task(`t${i}`, 'done', now - i));
  assert.equal(addFinished([], many, now).length, KEEP_RECORDS);
});

test('today and the days of the week are counted by calendar day', () => {
  const history: JobRecord[] = addFinished([], [task('today', 'done', now - 60_000), task('failed', 'failed', now - 30_000), task('yesterday', 'done', now - 86_400_000)], now);
  assert.deepEqual(jobsToday(history, now).map((j) => j.id).sort(), ['failed', 'today']);
  assert.deepEqual(doneByDay(history, 3, now).map((d) => d.count), [0, 1, 1]);
});
