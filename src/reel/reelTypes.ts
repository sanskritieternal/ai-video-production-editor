/**
 * Reel Maker, phase 1 (plan 33): a voiced, captioned 1080x1920 reel from a topic or from the user's own script.
 * Data only; the planner, the prompt and the renderer live in their own files.
 */

export type ReelMode = 'topic' | 'script';
/** Paper notes: warm paper, hand-written notes, marker words. Bold typography: dark, big words that pop. Our own names. */
export type ReelLookId = 'paper-notes' | 'bold-type' | AdLookId;

/** The data-driven looks (src/reel/looks/dataLooks.ts). */
export type AdLookId = 'clean-light' | 'midnight' | 'sunset' | 'fresh-mint' | 'black-gold' | 'candy-pop' | 'ocean' | 'ink-cream' | 'blueprint' | 'spotlight' | 'brand-bar';

export type ReelFormatId = '9:16' | '1:1' | '16:9';
export const REEL_FORMATS: Record<ReelFormatId, { width: number; height: number; label: string }> = {
  '9:16': { width: 1080, height: 1920, label: 'Vertical 9:16 (Reels, Shorts, TikTok)' },
  '1:1': { width: 1080, height: 1080, label: 'Square 1:1 (feed posts)' },
  '16:9': { width: 1920, height: 1080, label: 'Wide 16:9 (website, YouTube)' },
};

export type ReelLanguageId = 'en' | 'ur' | 'hi' | 'ar' | 'es' | 'fr' | 'de' | 'pt' | 'bn' | 'id' | 'tr' | 'ru' | 'it';

export type ReelLanguage = {
  id: ReelLanguageId;
  name: string;
  rtl: boolean;
  /** Spoken words per second at a natural pace. Rough figures: the real times come from the voice. */
  wordsPerSecond: number;
};

export const REEL_LENGTHS = [20, 30, 35, 45, 60, 90] as const;
export type ReelLength = (typeof REEL_LENGTHS)[number];

export const REEL_LANGUAGES: ReelLanguage[] = [
  { id: 'en', name: 'English', rtl: false, wordsPerSecond: 2.5 },
  { id: 'ur', name: 'Urdu', rtl: true, wordsPerSecond: 2.6 },
  { id: 'hi', name: 'Hindi', rtl: false, wordsPerSecond: 2.6 },
  { id: 'ar', name: 'Arabic', rtl: true, wordsPerSecond: 2.3 },
  { id: 'es', name: 'Spanish', rtl: false, wordsPerSecond: 2.9 },
  { id: 'fr', name: 'French', rtl: false, wordsPerSecond: 2.8 },
  { id: 'de', name: 'German', rtl: false, wordsPerSecond: 2.2 },
  { id: 'pt', name: 'Portuguese', rtl: false, wordsPerSecond: 2.8 },
  { id: 'bn', name: 'Bengali', rtl: false, wordsPerSecond: 2.4 },
  { id: 'id', name: 'Indonesian', rtl: false, wordsPerSecond: 2.6 },
  { id: 'tr', name: 'Turkish', rtl: false, wordsPerSecond: 2.3 },
  { id: 'ru', name: 'Russian', rtl: false, wordsPerSecond: 2.4 },
  { id: 'it', name: 'Italian', rtl: false, wordsPerSecond: 2.8 },
];

export const getReelLanguage = (id: string): ReelLanguage => REEL_LANGUAGES.find((language) => language.id === id) ?? REEL_LANGUAGES[0];

/** The part of the reel a line belongs to. */
export type ReelLineRole = 'hook' | 'body' | 'cta';

/** A line of the script, before it has a voice. */
export type ReelScriptLine = {
  text: string;
  role: ReelLineRole;
  /** Up to two words of the line to mark (marker colour, or the big pop). Taken from the line's own words. */
  keyWords: string[];
};

/** A line once the voice has given it a place in time. Seconds from the start of the reel. */
export type ReelTimedLine = ReelScriptLine & {
  index: number;
  start: number;
  end: number;
  /**
   * The voice's own start time of each word of the line (seconds from the start of the reel), one per word. Set only in "Synced to the voice" mode
   * (reelVoice.ts syncedLines): the looks then show each word on the moment it is said. Without it they spread the words over the line by length.
   */
  wordTimes?: number[];
};

export type ReelVoiceRef = { provider: string; voiceId: string; name?: string };

export type ReelProject = {
  id: string;
  mode: ReelMode;
  topic?: string;
  /** The user's own script, used word for word in `script` mode. */
  script?: string;
  language: ReelLanguageId;
  lengthSec: ReelLength;
  cta?: string;
  look: ReelLookId;
  voice?: ReelVoiceRef;
  captionStyleId: string | null;
  captionsOn: boolean;
  musicOn: boolean;
  aspect: ReelFormatId;
  lines: ReelScriptLine[];
  status: 'draft' | 'scripted' | 'voiced' | 'rendering' | 'done' | 'failed';
};
