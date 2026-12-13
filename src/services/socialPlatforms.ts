// Platform profiles for the publishing plan (plan 51, Phase 1). One entry per platform the owner named. The numbers are
// what each platform's public help said when this was written (2026-12-07), from memory: every value that is not
// known is null and says so in `note`, and every profile carries `lastChecked`. Nothing here calls a platform.
//
// `directPost` says how the app could post (planned or export only). Export is the only route in this build.

export type PlatformId =
  | 'youtube' | 'vimeo' | 'telegram' | 'facebook' | 'instagram' | 'threads' | 'tiktok'
  | 'x' | 'pinterest' | 'dailymotion' | 'linkedin' | 'snapchat' | 'whatsapp' | 'wechat' | 'bilibili' | 'rumble';

export type DirectPost = 'planned' | 'export-only';

export type PlatformProfile = {
  id: PlatformId;
  name: string;
  /** Vertical short form (9:16) is the usual format for this platform. */
  format: 'horizontal' | 'vertical' | 'either';
  /** Longest video the platform takes, in seconds. Null when not known. */
  maxSeconds: number | null;
  /** Largest file, in megabytes. Null when not known. */
  maxMegabytes: number | null;
  /** Longest title, in characters. Null when the platform has no title. */
  titleMax: number | null;
  /** Longest caption or description, in characters. Null when not known. */
  captionMax: number | null;
  /** Most hashtags the post should carry, or null for no set limit. */
  hashtagMax: number | null;
  /** The platform asks for a label when the video is made or changed by AI. */
  aiLabelRequired: boolean;
  directPost: DirectPost;
  /** Date the profile was last checked against the platform's docs (ISO). Every value came from memory, so check before posting. */
  lastChecked: string;
  note: string;
};

const CHECKED = '2026-12-07';

export const PLATFORM_PROFILES: PlatformProfile[] = [
  { id: 'youtube', name: 'YouTube', format: 'either', maxSeconds: 43200, maxMegabytes: null, titleMax: 100, captionMax: 5000, hashtagMax: 15, aiLabelRequired: true, directPost: 'planned', lastChecked: CHECKED, note: 'Titles and descriptions come from the publish details. Daily upload quota limits direct posts.' },
  { id: 'vimeo', name: 'Vimeo', format: 'horizontal', maxSeconds: null, maxMegabytes: null, titleMax: 128, captionMax: 5000, hashtagMax: null, aiLabelRequired: false, directPost: 'planned', lastChecked: CHECKED, note: 'Upload limits depend on the account plan.' },
  { id: 'telegram', name: 'Telegram (channel)', format: 'either', maxSeconds: null, maxMegabytes: 2000, titleMax: null, captionMax: 1024, hashtagMax: null, aiLabelRequired: false, directPost: 'planned', lastChecked: CHECKED, note: 'A bot posts to a channel where it is an admin. The caption is the message text.' },
  { id: 'facebook', name: 'Facebook Pages', format: 'either', maxSeconds: 240, maxMegabytes: null, titleMax: null, captionMax: 63206, hashtagMax: null, aiLabelRequired: false, directPost: 'planned', lastChecked: CHECKED, note: 'Reels are short vertical video. The maximum length shown is for a page video, not a Reel; check which format the package uses.' },
  { id: 'instagram', name: 'Instagram (Reels)', format: 'vertical', maxSeconds: 180, maxMegabytes: null, titleMax: null, captionMax: 2200, hashtagMax: 30, aiLabelRequired: false, directPost: 'planned', lastChecked: CHECKED, note: 'Reels need a Business or Creator account. Length limits have changed over time; check before posting.' },
  { id: 'threads', name: 'Threads', format: 'either', maxSeconds: 300, maxMegabytes: null, titleMax: null, captionMax: 500, hashtagMax: null, aiLabelRequired: false, directPost: 'planned', lastChecked: CHECKED, note: 'Text limit is the post text.' },
  { id: 'tiktok', name: 'TikTok', format: 'vertical', maxSeconds: 600, maxMegabytes: null, titleMax: null, captionMax: 2200, hashtagMax: null, aiLabelRequired: true, directPost: 'planned', lastChecked: CHECKED, note: 'Unaudited apps can post only as private. The AI content toggle must be set.' },
  { id: 'x', name: 'X (Twitter)', format: 'either', maxSeconds: 140, maxMegabytes: null, titleMax: null, captionMax: 280, hashtagMax: null, aiLabelRequired: false, directPost: 'planned', lastChecked: CHECKED, note: 'Longer video and text are for paid accounts. The limits shown are the standard account.' },
  { id: 'pinterest', name: 'Pinterest', format: 'vertical', maxSeconds: 300, maxMegabytes: null, titleMax: 100, captionMax: 800, hashtagMax: null, aiLabelRequired: false, directPost: 'planned', lastChecked: CHECKED, note: 'Video pins. Production access needs app approval.' },
  { id: 'dailymotion', name: 'Dailymotion', format: 'either', maxSeconds: null, maxMegabytes: null, titleMax: 255, captionMax: null, hashtagMax: null, aiLabelRequired: false, directPost: 'planned', lastChecked: CHECKED, note: 'Account approval may be needed for the upload API. Other limits not known.' },
  { id: 'linkedin', name: 'LinkedIn', format: 'horizontal', maxSeconds: 600, maxMegabytes: null, titleMax: null, captionMax: 3000, hashtagMax: null, aiLabelRequired: false, directPost: 'planned', lastChecked: CHECKED, note: 'Video posting needs partner approval for most uses.' },
  { id: 'snapchat', name: 'Snapchat', format: 'vertical', maxSeconds: null, maxMegabytes: null, titleMax: null, captionMax: null, hashtagMax: null, aiLabelRequired: false, directPost: 'export-only', lastChecked: CHECKED, note: 'No general public posting API found. Export the file and upload in the app by hand. Limits not known.' },
  { id: 'whatsapp', name: 'WhatsApp', format: 'either', maxSeconds: null, maxMegabytes: 16, titleMax: null, captionMax: 1024, hashtagMax: null, aiLabelRequired: false, directPost: 'export-only', lastChecked: CHECKED, note: 'The API sends messages; it does not post to a public feed or Status. Export only. The size shown is an old limit; check it.' },
  { id: 'wechat', name: 'WeChat', format: 'vertical', maxSeconds: null, maxMegabytes: null, titleMax: null, captionMax: null, hashtagMax: null, aiLabelRequired: false, directPost: 'export-only', lastChecked: CHECKED, note: 'The publishing API is for certified China-registered accounts. Export only. Limits not known.' },
  { id: 'bilibili', name: 'Bilibili', format: 'horizontal', maxSeconds: null, maxMegabytes: null, titleMax: null, captionMax: null, hashtagMax: null, aiLabelRequired: false, directPost: 'export-only', lastChecked: CHECKED, note: 'No broad public upload API found. Export only. Limits not known.' },
  { id: 'rumble', name: 'Rumble', format: 'horizontal', maxSeconds: null, maxMegabytes: null, titleMax: null, captionMax: null, hashtagMax: null, aiLabelRequired: false, directPost: 'export-only', lastChecked: CHECKED, note: 'No public upload API found. Export only. Limits not known.' },
];

export const PLATFORM_IDS: PlatformId[] = PLATFORM_PROFILES.map((profile) => profile.id);

export const platformProfile = (id: PlatformId): PlatformProfile => {
  const profile = PLATFORM_PROFILES.find((entry) => entry.id === id);
  if (!profile) throw new Error(`Unknown platform: ${id}`);
  return profile;
};

export type VideoFacts = { seconds?: number | null; megabytes?: number | null; format?: 'horizontal' | 'vertical' | 'square' | null };

/** The problems a video has for one platform. An empty list means nothing is known to be wrong (unknown limits are not problems). */
export const videoProblems = (profile: PlatformProfile, video: VideoFacts): string[] => {
  const problems: string[] = [];
  if (profile.maxSeconds !== null && typeof video.seconds === 'number' && video.seconds > profile.maxSeconds) {
    problems.push(`Longer than ${profile.name}'s ${profile.maxSeconds} seconds (this one is ${Math.round(video.seconds)} s).`);
  }
  if (profile.maxMegabytes !== null && typeof video.megabytes === 'number' && video.megabytes > profile.maxMegabytes) {
    problems.push(`Bigger than ${profile.maxMegabytes} MB (this one is ${Math.round(video.megabytes)} MB).`);
  }
  if (profile.format === 'vertical' && video.format === 'horizontal') {
    problems.push(`${profile.name} works best vertical (9:16); this video is horizontal.`);
  }
  return problems;
};

/** Characters as a platform counts them: one per code point (an emoji is one). Not the same as String.length. */
const countCharacters = (text: string): number => Array.from(text).length;

/** The problems a title has for one platform: too long. Platforms with no title (titleMax null) never have one. */
export const titleProblems = (profile: PlatformProfile, title: string): string[] => {
  const text = title.trim();
  const length = countCharacters(text);
  if (profile.titleMax !== null && length > profile.titleMax) {
    return [`The title is ${length} characters; ${profile.name} allows ${profile.titleMax}.`];
  }
  return [];
};

/**
 * The problems a caption has for one platform: too long, or too many hashtags. `caption` must be the text the package really
 * carries (the description with its hashtags, see serializedCaption), `hashtags` the normalized hashtags.
 */
export const captionProblems = (profile: PlatformProfile, caption: string, hashtags: string[]): string[] => {
  const problems: string[] = [];
  const text = caption.trim();
  const length = countCharacters(text);
  if (profile.captionMax !== null && length > profile.captionMax) {
    problems.push(`The caption is ${length} characters; ${profile.name} allows ${profile.captionMax}.`);
  }
  if (profile.hashtagMax !== null && hashtags.length > profile.hashtagMax) {
    problems.push(`${hashtags.length} hashtags; ${profile.name} allows ${profile.hashtagMax}.`);
  }
  return problems;
};
