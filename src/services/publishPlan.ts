// The publishing plan of one project (plan 51, Part A): which platforms the film goes to, when, with which video, and whether
// it has gone out. Saved in the project as storyBible.publishPlan. Pure functions only (they run under node's test runner).
// The Distribution page reads the same data from every project; it never writes it.

import { PLATFORM_IDS, platformProfile, captionProblems, videoProblems, type PlatformId, type VideoFacts } from './socialPlatforms.ts';

export type PlatformEntry = {
  chosen: boolean;
  /** When it should go out, as local date-time text from a datetime-local field ("2026-12-10T18:00"). */
  scheduledAt?: string;
  /** The video file to upload, as the path picked by the owner. */
  videoPath?: string;
  /** Facts read from the video when it was picked (length, size, shape). */
  video?: VideoFacts;
  /** The date the owner marked it uploaded by hand (ISO). */
  uploadedAt?: string;
  /** When the export package was last written (ISO). */
  exportedAt?: string;
  /** Folder the package was written to, relative to the project ("Export/youtube"). */
  exportFolder?: string;
};

export type PublishPlan = {
  platforms: Partial<Record<PlatformId, PlatformEntry>>;
};

export const emptyPublishPlan = (): PublishPlan => ({ platforms: {} });

export const entryFor = (plan: PublishPlan | undefined, id: PlatformId): PlatformEntry => plan?.platforms[id] || { chosen: false };

/** A copy of the plan with one platform's entry changed. Never mutates the input. */
export const updateEntry = (plan: PublishPlan | undefined, id: PlatformId, change: Partial<PlatformEntry>): PublishPlan => {
  const current = entryFor(plan, id);
  return { ...(plan || emptyPublishPlan()), platforms: { ...(plan?.platforms || {}), [id]: { ...current, ...change } } };
};

/** Turns a platform on or off. Turning it off keeps its schedule and files, so turning it back on loses nothing. */
export const setChosen = (plan: PublishPlan | undefined, id: PlatformId, chosen: boolean): PublishPlan => updateEntry(plan, id, { chosen });

export const chosenPlatforms = (plan: PublishPlan | undefined): PlatformId[] =>
  PLATFORM_IDS.filter((id) => entryFor(plan, id).chosen);

export type Readiness = {
  /** Each check, in order: label, whether it is done, and a short reason when it is not. */
  checks: { key: 'video' | 'caption' | 'tags' | 'schedule' | 'uploaded'; label: string; done: boolean; reason?: string }[];
  problems: string[];
  ready: boolean;
};

/**
 * What is still missing before a platform's package is complete. `caption` is the text the package will carry for that
 * platform (the description, or the title if there is no description); `hashtags` are the publish details' tags.
 */
export const readinessFor = (
  id: PlatformId,
  entry: PlatformEntry,
  input: { caption: string; hashtags: string[] },
): Readiness => {
  const profile = platformProfile(id);
  const problems = [
    ...(entry.video ? videoProblems(profile, entry.video) : []),
    ...captionProblems(profile, input.caption, input.hashtags),
  ];
  const checks: Readiness['checks'] = [
    { key: 'video', label: 'Video chosen', done: Boolean(entry.videoPath), reason: 'Pick the finished video.' },
    { key: 'caption', label: 'Caption written', done: input.caption.trim().length > 0, reason: 'Write the description on the Marketing step.' },
    { key: 'tags', label: 'Within limits', done: problems.length === 0, reason: problems[0] },
    { key: 'schedule', label: 'Time set', done: Boolean(entry.scheduledAt), reason: 'Set the date and time.' },
    { key: 'uploaded', label: 'Uploaded by hand', done: Boolean(entry.uploadedAt), reason: 'Mark it when it is up.' },
  ];
  // "Ready" means the package can be made: everything except the upload itself. The AI label is not a check: the readme always carries it.
  const ready = checks.filter((check) => check.key !== 'uploaded').every((check) => check.done);
  return { checks, problems, ready };
};

export type QueueState = 'not ready' | 'ready to export' | 'exported' | 'uploaded' | 'overdue';

export type QueueItem = {
  projectPath: string;
  projectName: string;
  platform: PlatformId;
  platformName: string;
  scheduledAt?: string;
  state: QueueState;
};

/**
 * The state of one scheduled item, as the Distribution page shows it. Pass `now` for tests. An item is "overdue" when its time
 * has passed and it is not uploaded; "uploaded" wins over every other state.
 */
export const queueState = (entry: PlatformEntry, ready: boolean, now: Date): QueueState => {
  if (entry.uploadedAt) return 'uploaded';
  if (entry.scheduledAt && new Date(entry.scheduledAt).getTime() < now.getTime()) return 'overdue';
  if (entry.exportedAt) return 'exported';
  return ready ? 'ready to export' : 'not ready';
};

/** Items sorted by time (no time last), then by project and platform, so the queue reads as a calendar. */
export const sortQueue = (items: QueueItem[]): QueueItem[] =>
  [...items].sort((a, b) => {
    const at = a.scheduledAt ? Date.parse(a.scheduledAt) : Number.POSITIVE_INFINITY;
    const bt = b.scheduledAt ? Date.parse(b.scheduledAt) : Number.POSITIVE_INFINITY;
    if (at !== bt) return at - bt;
    return a.projectName.localeCompare(b.projectName) || a.platformName.localeCompare(b.platformName);
  });

/** Two or more items on the same platform at the same minute. */
export const conflictingItems = (items: QueueItem[]): QueueItem[] => {
  const seen = new Map<string, number>();
  for (const item of items) {
    if (!item.scheduledAt) continue;
    const key = `${item.platform}|${item.scheduledAt.slice(0, 16)}`;
    seen.set(key, (seen.get(key) || 0) + 1);
  }
  return items.filter((item) => item.scheduledAt && (seen.get(`${item.platform}|${item.scheduledAt.slice(0, 16)}`) || 0) > 1);
};
