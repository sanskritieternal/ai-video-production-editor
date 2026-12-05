/**
 * Finished jobs, kept for the charts on Home. The Task Center forgets a finished job after ten
 * minutes; this keeps the last 30 days (at most 1,000) on this computer, from the day it was added.
 */
import { subscribeTasks, type TaskKind, type TaskRecord, type TaskStatus } from './taskCenter.ts';

export type JobRecord = {
  id: string;
  label: string;
  kind: TaskKind;
  status: Exclude<TaskStatus, 'queued' | 'running'>;
  finishedAt: number;
};

const STORAGE_KEY = 'studio_job_history_v1';
export const KEEP_DAYS = 30;
export const KEEP_RECORDS = 1000;
const DAY = 86_400_000;

/** Adds newly finished tasks. Returns the same array when there is nothing new. */
export function addFinished(history: JobRecord[], tasks: TaskRecord[], now = Date.now()): JobRecord[] {
  const known = new Set(history.map((job) => job.id));
  const added: JobRecord[] = [];
  for (const task of tasks) {
    if (task.status === 'running' || task.status === 'queued' || known.has(task.id)) continue;
    added.push({ id: task.id, label: task.label.slice(0, 160), kind: task.kind, status: task.status, finishedAt: task.finishedAt ?? task.updatedAt });
  }
  if (!added.length) return history;
  return [...added, ...history]
    .filter((job) => now - job.finishedAt <= KEEP_DAYS * DAY)
    .sort((a, b) => b.finishedAt - a.finishedAt)
    .slice(0, KEEP_RECORDS);
}

const startOfDay = (time: number) => { const d = new Date(time); d.setHours(0, 0, 0, 0); return d.getTime(); };

export const jobsToday = (history: JobRecord[], now = Date.now()): JobRecord[] =>
  history.filter((job) => job.finishedAt >= startOfDay(now) && job.finishedAt <= now);

/** Finished (done) jobs per calendar day, oldest first, ending today. */
export function doneByDay(history: JobRecord[], days: number, now = Date.now()): Array<{ day: number; count: number }> {
  const out: Array<{ day: number; count: number }> = [];
  for (let back = days - 1; back >= 0; back -= 1) {
    // Noon avoids the hour lost or gained when the clocks change.
    const day = startOfDay(startOfDay(now) - back * DAY + DAY / 2);
    out.push({ day, count: history.filter((job) => job.status === 'done' && startOfDay(job.finishedAt) === day).length });
  }
  return out;
}

const read = (): JobRecord[] => {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    return Array.isArray(raw) ? raw.filter((job): job is JobRecord => Boolean(job && typeof job.id === 'string' && typeof job.finishedAt === 'number')) : [];
  } catch { return []; }
};

let history: JobRecord[] | null = null;
const listeners = new Set<() => void>();

export const getJobHistory = (): JobRecord[] => (history ??= read());
export const subscribeJobHistory = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};

/** Starts recording; returns the stop function. */
export const startJobHistory = (): (() => void) => subscribeTasks((tasks) => {
  const next = addFinished(getJobHistory(), tasks);
  if (next === history) return;
  history = next;
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(next)); } catch { /* full or private storage: the charts start again next time */ }
  listeners.forEach((listener) => listener());
});
