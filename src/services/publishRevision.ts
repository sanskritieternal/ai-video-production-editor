// Revisions of a publishing package (APP-797, APP-807). An export or an upload is a receipt bound to the exact video and text it
// was made from, so changing the video or the caption makes the delivery "outdated" instead of quietly counting as done, and a
// slow export of video A can never certify video B. Pure functions; the panel and the Distribution page both read them.

import type { PublishDetails } from './publishDetails.ts';
import { buildPackage, captionText, resolveVideoName, type PackageInput } from './publishPackage.ts';
import {
  entryFor, updateEntry,
  type DeliveryEvent, type DeliveryReceipt, type PartKey, type PlatformEntry, type PublishPlan,
} from './publishPlan.ts';
import { platformProfile, type PlatformId, type VideoFacts } from './socialPlatforms.ts';

/** A small stable fingerprint of a text (53-bit, not for security): equal text always gives an equal result. */
export const fingerprint = (text: string): string => {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let index = 0; index < text.length; index += 1) {
    const code = text.charCodeAt(index);
    h1 = Math.imul(h1 ^ code, 2654435761);
    h2 = Math.imul(h2 ^ code, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16);
};

/** The identity of a video: its path, size and modified time. A re-rendered file under the same name is a different video. */
export const mediaIdOf = (path: string, bytes?: number, modifiedMs?: number): string => `${path}|${bytes ?? ''}|${modifiedMs !== undefined ? Math.round(modifiedMs) : ''}`;

const PART_LABELS: Record<PartKey, string> = {
  caption: 'Caption',
  title: 'Title',
  comment: 'Pinned comment',
  instructions: 'Upload steps (time, limits or notes)',
  video: 'Video',
};

export type Revision = { key: string; parts: Record<PartKey, string>; files: string[]; videoName?: string; mediaId: string };

/**
 * The revision the package would have now: a fingerprint per part and one for the whole. The made-at time and the project name
 * are left out on purpose: exporting twice with the same inputs gives the same revision, and the open project and the
 * Distribution page (which may know the project under another name) agree on it.
 */
export const currentRevision = (platform: PlatformId, entry: PlatformEntry, details: PublishDetails | undefined): Revision => {
  const input: PackageInput = { projectName: '', platform, entry, details, videoPath: entry.videoPath, madeAt: '' };
  const built = buildPackage(input);
  const videoName = entry.videoPath ? resolveVideoName(entry.videoPath) : undefined;
  const mediaId = entry.videoPath ? entry.mediaId || mediaIdOf(entry.videoPath) : '';
  const text = (name: string) => built.files.find((file) => file.relativePath.endsWith(`/${name}`))?.text || '';
  const parts: Record<PartKey, string> = {
    caption: fingerprint(text('caption.txt')),
    title: fingerprint(text('title.txt')),
    comment: fingerprint(text('pinned_comment.txt')),
    instructions: fingerprint(text('readme.md')),
    video: fingerprint(`${videoName || ''}|${mediaId}`),
  };
  const key = fingerprint(JSON.stringify(parts));
  const files = [...built.files.map((file) => file.relativePath.slice(built.folder.length + 1)), ...(videoName ? [videoName] : [])];
  return { key, parts, files, videoName, mediaId };
};

export type DeliveryStatus = 'not-exported' | 'current' | 'outdated' | 'failed';

export type DeliveryReview = {
  /** Where the package stands: never exported, matches what is chosen now, made from older video or text, or the last try failed. */
  status: DeliveryStatus;
  /** True when the entry was exported before receipts existed, so it cannot be compared and is taken as current. */
  legacy: boolean;
  /** How the upload stands: not marked, marked for what is current, or marked for an older version. */
  upload: 'none' | 'current' | 'older';
  /** What the package will hold (the files an export writes now). */
  files: string[];
  /** The final caption text, as caption.txt will hold it, and what the platform allows. */
  caption: string;
  captionLength: number;
  captionMax: number | null;
  title?: string;
  /** The measured length of the chosen video in seconds, when it was read. */
  seconds?: number | null;
  /** Facts the app does not have, in plain words. */
  missing: string[];
  /** What differs from the last export, as plain labels. Empty when nothing does. */
  changes: string[];
  lastExportAt?: string;
  lastExportRevision?: number;
  failure?: { at: string; reason: string };
  /** The last few exports, uploads and failures, newest last. */
  history: DeliveryEvent[];
};

const changedParts = (receipt: DeliveryReceipt, now: Revision): PartKey[] =>
  (Object.keys(PART_LABELS) as PartKey[]).filter((part) => receipt.parts?.[part] !== now.parts[part]);

/** Facts about the video the app could not read, for the review. */
export const missingFacts = (entry: PlatformEntry, details: PublishDetails | undefined): string[] => {
  const missing: string[] = [];
  const video: VideoFacts | undefined = entry.video;
  if (!entry.videoPath) missing.push('No video chosen.');
  else {
    if (!video || typeof video.seconds !== 'number') missing.push('The length of the video was not measured.');
    if (!video || !video.format) missing.push('The shape of the video (horizontal or vertical) was not read.');
  }
  if (!details?.description?.trim()) missing.push('No description yet (Marketing step).');
  if (!entry.scheduledAt) missing.push('No time set.');
  return missing;
};

/** The delivery review of one platform of one project: what an export holds, how it compares with the last one, what is missing. */
export const deliveryReview = (platform: PlatformId, entry: PlatformEntry, details: PublishDetails | undefined): DeliveryReview => {
  const now = currentRevision(platform, entry, details);
  const profile = platformProfile(platform);
  const caption = captionText(details);
  const receipt = entry.exportReceipt;
  const exported = Boolean(receipt || entry.exportedAt);
  const legacy = exported && !receipt;
  const failedLast = Boolean(entry.failedExport && (!exported || !entry.exportedAt || entry.failedExport.at > entry.exportedAt));
  const changes = receipt ? changedParts(receipt, now).map((part) => PART_LABELS[part]) : [];
  let status: DeliveryStatus;
  if (failedLast) status = 'failed';
  else if (!exported) status = 'not-exported';
  else status = receipt && receipt.key !== now.key ? 'outdated' : 'current';
  const upload: DeliveryReview['upload'] = !entry.uploadedAt ? 'none' : !entry.uploadReceipt || entry.uploadReceipt.key === now.key ? 'current' : 'older';
  return {
    status,
    legacy,
    upload,
    files: [...now.files, ...(now.files.length ? ['package-manifest.json'] : [])],
    caption,
    captionLength: Array.from(caption).length,
    captionMax: profile.captionMax,
    title: details?.chosenTitle,
    seconds: entry.video?.seconds,
    missing: missingFacts(entry, details),
    changes,
    lastExportAt: entry.exportedAt,
    lastExportRevision: receipt?.revision,
    failure: failedLast && entry.failedExport ? { at: entry.failedExport.at, reason: entry.failedExport.reason } : undefined,
    history: entry.history || [],
  };
};

/** Whether the last export and the upload mark still match the video and text chosen now. Entries without receipts count as matching. */
export const deliveryCurrency = (platform: PlatformId, entry: PlatformEntry, details: PublishDetails | undefined): { exportCurrent: boolean; uploadCurrent: boolean } => {
  const now = currentRevision(platform, entry, details);
  return {
    exportCurrent: !entry.exportReceipt || entry.exportReceipt.key === now.key,
    uploadCurrent: !entry.uploadReceipt || entry.uploadReceipt.key === now.key,
  };
};

const HISTORY_LIMIT = 10;
const withEvent = (entry: PlatformEntry, event: DeliveryEvent): DeliveryEvent[] => [...(entry.history || []), event].slice(-HISTORY_LIMIT);

/**
 * Entries saved before receipts existed carry only dates. Before the content is changed (a new video, a new export), the dates
 * are bound to what is chosen now, so that the change is seen as a change.
 */
export const adoptLegacyReceipts = (plan: PublishPlan | undefined, platform: PlatformId, details: PublishDetails | undefined): PublishPlan => {
  const entry = entryFor(plan, platform);
  const now = currentRevision(platform, entry, details);
  const make = (at: string): DeliveryReceipt => ({ at, key: now.key, parts: now.parts, mediaId: now.mediaId, files: now.files, folder: entry.exportFolder });
  const next: Partial<PlatformEntry> = {};
  if (entry.exportedAt && !entry.exportReceipt) next.exportReceipt = make(entry.exportedAt);
  if (entry.uploadedAt && !entry.uploadReceipt) next.uploadReceipt = make(entry.uploadedAt);
  return Object.keys(next).length ? updateEntry(plan, platform, next) : plan || updateEntry(plan, platform, {});
};

/** Chooses a video. The earlier export and upload keep their receipts, so they now read as made from an older video. */
export const replaceVideo = (
  plan: PublishPlan | undefined,
  platform: PlatformId,
  details: PublishDetails | undefined,
  picked: { path: string; facts: VideoFacts; mediaId: string },
): PublishPlan => updateEntry(adoptLegacyReceipts(plan, platform, details), platform, { videoPath: picked.path, video: picked.facts, mediaId: picked.mediaId });

/**
 * Records a finished export. `made` is the revision the export was made FROM (taken when it started), not the one chosen now:
 * if the video or text changed while it ran, the receipt still describes what was written and the package shows as outdated.
 */
export const recordExport = (
  plan: PublishPlan | undefined,
  platform: PlatformId,
  made: Revision,
  result: { at: string; folder: string; revision?: number; files: string[]; seconds?: number | null },
): PublishPlan => {
  const entry = entryFor(plan, platform);
  const receipt: DeliveryReceipt = { at: result.at, key: made.key, parts: made.parts, mediaId: made.mediaId, files: result.files, folder: result.folder, revision: result.revision, seconds: result.seconds };
  return updateEntry(plan, platform, {
    exportedAt: result.at,
    exportFolder: result.folder,
    exportReceipt: receipt,
    failedExport: undefined,
    history: withEvent(entry, { kind: 'exported', at: result.at, key: made.key, note: result.revision ? `revision ${result.revision}` : undefined }),
  });
};

/** Records a failed export. The earlier package and its receipt stay as they were. */
export const recordFailure = (plan: PublishPlan | undefined, platform: PlatformId, made: Revision, failure: { at: string; reason: string }): PublishPlan => {
  const entry = entryFor(plan, platform);
  return updateEntry(plan, platform, {
    failedExport: { at: failure.at, reason: failure.reason, key: made.key },
    history: withEvent(entry, { kind: 'failed', at: failure.at, key: made.key, note: failure.reason }),
  });
};

/**
 * Marks the video uploaded. What was uploaded is the package that was exported, so the mark is bound to the last export's
 * revision; with no export (uploaded some other way) it is bound to what is chosen now.
 */
export const markUploaded = (plan: PublishPlan | undefined, platform: PlatformId, now: Revision, at: string): PublishPlan => {
  const entry = entryFor(plan, platform);
  const receipt: DeliveryReceipt = entry.exportReceipt
    ? { ...entry.exportReceipt, at }
    : { at, key: now.key, parts: now.parts, mediaId: now.mediaId };
  return updateEntry(plan, platform, { uploadedAt: at, uploadReceipt: receipt, history: withEvent(entry, { kind: 'uploaded', at, key: receipt.key }) });
};

/** Clears the upload mark. The history keeps that it was marked. */
export const clearUploaded = (plan: PublishPlan | undefined, platform: PlatformId): PublishPlan => updateEntry(plan, platform, { uploadedAt: undefined, uploadReceipt: undefined });
