// Status filter of the Requests page (plan 96 stage 9). Pure, so node can test it.
import type { ShotTask } from '../types';

export type RequestsStatusFilter = 'all' | ShotTask['status'];

export const REQUEST_FILTERS: Array<{ id: RequestsStatusFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'open', label: 'Open' },
  { id: 'in_progress', label: 'In progress' },
  { id: 'done', label: 'Done' },
];

interface WithTasks { tasks: Array<{ status: ShotTask['status'] }> }

/** How many tasks have each status (and how many in all). */
export function countTasksByStatus(requests: WithTasks[]): Record<RequestsStatusFilter, number> {
  const counts: Record<RequestsStatusFilter, number> = { all: 0, open: 0, in_progress: 0, done: 0 };
  for (const request of requests) {
    for (const task of request.tasks) { counts.all += 1; counts[task.status] += 1; }
  }
  return counts;
}

/**
 * "All" returns every request untouched (also the ones with no task yet). A status keeps only the requests
 * that have a task in that status, and only those tasks.
 */
export function filterRequestsByStatus<T extends WithTasks>(requests: T[], filter: RequestsStatusFilter): T[] {
  if (filter === 'all') return requests;
  return requests
    .filter((request) => request.tasks.some((task) => task.status === filter))
    .map((request) => ({ ...request, tasks: request.tasks.filter((task) => task.status === filter) }));
}
