// The export package for one platform (plan 51, Phase 2A): a folder in the project with the caption, title, tags, a readme with
// the upload steps and the platform's limits, and a copy of the video. Pure: it returns the files and the folder; the caller
// writes them (see publishPackageFiles.ts). Nothing here sends anything anywhere.

import type { PublishDetails } from './publishDetails.ts';
import { platformProfile, type PlatformId } from './socialPlatforms.ts';
import type { PlatformEntry } from './publishPlan.ts';

export type PackageFile = { relativePath: string; text: string };

export type PackageInput = {
  projectName: string;
  platform: PlatformId;
  entry: PlatformEntry;
  details?: PublishDetails;
  /** The video's file name (not the whole path). Ignored when `videoPath` is given: the name is then worked out once, by resolveVideoName. */
  videoName?: string;
  /** The chosen video's path. The readme names the file the package will really hold, which is resolveVideoName(videoPath). */
  videoPath?: string;
  /** Local time the package is made, for the readme ("2026-12-07 10:30"). */
  madeAt: string;
};

/** The folder inside the project: "Export/youtube". */
export const packageFolder = (platform: PlatformId): string => `Export/${platform}`;

/** The hashtags a caption carries, each with one "#" and no spaces: "film" becomes "#film". */
export const hashtagsOf = (tags: string[]): string[] =>
  tags
    .map((tag) => tag.trim().replace(/^#+/, '').replace(/\s+/g, ''))
    .filter(Boolean)
    .map((tag) => `#${tag}`);

/** The caption text as it is written to caption.txt and counted against a platform's limit: the description, then the hashtags. */
export const serializedCaption = (description: string, tags: string[]): string => {
  const text = (description || '').trim();
  return [text, hashtagsOf(tags).join(' ')].filter(Boolean).join('\n\n');
};

/** The caption text: the description, then the hashtags on their own line. */
export const captionText = (details: PublishDetails | undefined): string => serializedCaption(details?.description || '', details?.tags || []);

/** The number of characters a platform counts in a text: one per code point, so an emoji is one, not two. */
export const characterCount = (text: string): number => Array.from(text).length;

const scheduleLine = (scheduledAt?: string): string => (scheduledAt ? scheduledAt.replace('T', ' ') : 'not set');

/** The readme: what to upload, the limits the app checked, and any note the platform needs (such as the AI label). */
export const readmeText = (input: PackageInput): string => {
  const profile = platformProfile(input.platform);
  const details = input.details;
  const lines: string[] = [];
  lines.push(`# ${profile.name}: ${input.projectName}`);
  lines.push('');
  lines.push(`Made by the editor on ${input.madeAt}. Nothing has been posted; upload this by hand (or post it from the platform's own app).`);
  lines.push('');
  lines.push('## Upload');
  lines.push('');
  const videoName = input.videoPath ? resolveVideoName(input.videoPath) : input.videoName;
  lines.push(`- Video: ${videoName ? `\`${videoName}\`` : 'not chosen'}`);
  lines.push(`- Time to publish: ${scheduleLine(input.entry.scheduledAt)}`);
  if (details?.chosenTitle) lines.push(`- Title: ${details.chosenTitle}`);
  lines.push('- Caption: `caption.txt`');
  if (details?.pinnedComment) lines.push('- Pinned comment: `pinned_comment.txt`');
  lines.push('');
  lines.push('## Platform limits (checked 2026-12-07 from memory; confirm before posting)');
  lines.push('');
  lines.push(`- Length: ${profile.maxSeconds === null ? 'not known' : `${profile.maxSeconds} seconds`}`);
  lines.push(`- File size: ${profile.maxMegabytes === null ? 'not known' : `${profile.maxMegabytes} MB`}`);
  lines.push(`- Shape: ${profile.format}`);
  lines.push(`- Caption: ${profile.captionMax === null ? 'not known' : `${profile.captionMax} characters`}`);
  if (profile.hashtagMax !== null) lines.push(`- Hashtags: up to ${profile.hashtagMax}`);
  lines.push('');
  if (profile.aiLabelRequired) {
    lines.push('## AI label');
    lines.push('');
    lines.push(`${profile.name} asks creators to label AI-generated video. Turn on the AI content label when you upload.`);
    lines.push('');
  }
  if (details?.thumbnailText || details?.thumbnailPrompt) {
    lines.push('## Thumbnail brief');
    lines.push('');
    if (details.thumbnailText) lines.push(`- Text on the image: ${details.thumbnailText}`);
    if (details.thumbnailPrompt) lines.push(`- Picture: ${details.thumbnailPrompt}`);
    lines.push('');
  }
  if (profile.note) {
    lines.push('## Note');
    lines.push('');
    lines.push(profile.note);
    lines.push('');
  }
  lines.push('## Steps');
  lines.push('');
  lines.push('1. Open the platform and start a new post with the video above.');
  lines.push('2. Paste the caption (and title, if the platform has one) from the text files.');
  lines.push('3. Set the time shown above, or publish now if no time is set.');
  lines.push('4. When it is up, mark it uploaded in the editor (Publishing step) so the Distribution page is up to date.');
  lines.push('');
  return lines.join('\n');
};

/** The files of one package, and the folder they go in. The video is copied separately (its source is the chosen file). */
export const buildPackage = (input: PackageInput): { folder: string; files: PackageFile[] } => {
  const folder = packageFolder(input.platform);
  const files: PackageFile[] = [
    { relativePath: `${folder}/caption.txt`, text: `${captionText(input.details)}\n` },
    { relativePath: `${folder}/readme.md`, text: readmeText(input) },
  ];
  if (input.details?.chosenTitle) files.push({ relativePath: `${folder}/title.txt`, text: `${input.details.chosenTitle}\n` });
  if (input.details?.pinnedComment) files.push({ relativePath: `${folder}/pinned_comment.txt`, text: `${input.details.pinnedComment}\n` });
  return { folder, files };
};

const RESERVED_WINDOWS_NAMES = /^(con|prn|aux|nul|com[0-9]|lpt[0-9])(\..*)?$/i;

/**
 * The file name the video gets inside the package, worked out once and used for the copy and for the readme (APP-801).
 * Letters and digits of any script are kept (café, वीडियो, 视频); other symbols become "_"; trailing dots and spaces, which
 * Windows drops, are removed; reserved Windows names get a leading "_".
 */
export const resolveVideoName = (videoPath: string): string => {
  const raw = (videoPath.split(/[\\/]/).pop() || '').normalize('NFC');
  let name = raw.replace(/[^\p{L}\p{N}\p{M}._ -]/gu, '_').replace(/[. ]+$/, '');
  if (name.length > 120) {
    const dot = name.lastIndexOf('.');
    const extension = dot > 0 && name.length - dot <= 8 ? name.slice(dot) : '';
    name = `${name.slice(0, 120 - extension.length)}${extension}`;
  }
  if (!name || /^[._ -]*$/.test(name.replace(/\.[^.]*$/, ''))) name = `video${name.match(/\.[^.]+$/)?.[0] || '.mp4'}`;
  if (RESERVED_WINDOWS_NAMES.test(name)) name = `_${name}`;
  return name;
};

/** The name a copied video gets inside the package folder, as a path from the project folder. */
export const videoTarget = (platform: PlatformId, videoPath: string): string => `${packageFolder(platform)}/${resolveVideoName(videoPath)}`;
