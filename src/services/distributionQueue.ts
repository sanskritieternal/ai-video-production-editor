// The Distribution page's queue (plan 51, Part B): every chosen platform of every project, read from each project's saved
// publishing plan. Read only: the page never writes a project (marking an upload is done inside the project, where it is saved).
// The pure part is here; the loader reads project.json through the desktop app's file call.

import type { StoryBible } from '../types.ts';
import { PLATFORM_IDS, platformProfile, type PlatformId } from './socialPlatforms.ts';
import { deliveryCurrency, deliveryReview } from './publishRevision.ts';
import { conflictingItems, entryFor, queueState, readinessFor, sortQueue, type QueueItem, type QueueState } from './publishPlan.ts';

export type QueueProject = { path: string; name: string; storyBible: Pick<StoryBible, 'publishPlan' | 'publishDetails'> };

/** Every chosen platform of every project, sorted by time. `now` is passed in so tests do not depend on the clock. */
export const queueFromProjects = (projects: QueueProject[], now: Date): QueueItem[] => {
  const items: QueueItem[] = [];
  for (const project of projects) {
    const details = project.storyBible.publishDetails;
    const caption = details?.description || '';
    const hashtags = details?.tags || [];
    for (const id of PLATFORM_IDS) {
      const entry = entryFor(project.storyBible.publishPlan, id);
      if (!entry.chosen) continue;
      const readiness = readinessFor(id as PlatformId, entry, { caption, hashtags, title: details?.chosenTitle });
      const review = deliveryReview(id as PlatformId, entry, details);
      items.push({
        projectPath: project.path,
        projectName: project.name,
        platform: id,
        platformName: platformProfile(id).name,
        scheduledAt: entry.scheduledAt,
        state: queueState(entry, readiness.ready, now, deliveryCurrency(id as PlatformId, entry, details)),
        detail: review.status === 'failed' ? 'Last export failed' : review.status === 'outdated' ? 'Changed since the last export' : review.upload === 'older' ? 'Changed since it was uploaded' : undefined,
      });
    }
  }
  return sortQueue(items);
};

export type QueueSummary = Record<QueueState, number> & { total: number };

export const summarize = (items: QueueItem[]): QueueSummary => {
  const summary: QueueSummary = { 'not ready': 0, 'ready to export': 0, exported: 0, uploaded: 0, overdue: 0, total: items.length };
  for (const item of items) summary[item.state] += 1;
  return summary;
};

/** The items that share a platform and a minute with another item. */
export const conflictKeys = (items: QueueItem[]): Set<string> =>
  new Set(conflictingItems(items).map((item) => `${item.projectPath}|${item.platform}|${item.scheduledAt}`));

/** Reads a project's story from its project.json. Returns null when the file is missing or cannot be read. */
export const readProjectStory = async (
  folderPath: string,
  read: (payload: { folderPath: string; relativePath: string }) => Promise<unknown>,
): Promise<Pick<StoryBible, 'publishPlan' | 'publishDetails' | 'title'> | null> => {
  try {
    const raw = await read({ folderPath, relativePath: 'project.json' });
    if (!raw) return null;
    const text = typeof raw === 'string' ? raw : new TextDecoder().decode(raw as Uint8Array);
    const parsed = JSON.parse(text) as { storyBible?: Pick<StoryBible, 'publishPlan' | 'publishDetails' | 'title'> };
    return parsed.storyBible || null;
  } catch {
    return null;
  }
};
