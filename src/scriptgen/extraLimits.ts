// APP-247 (mockup 10e): the platform limits of the YouTube extra as numbers the check reads. The Library's Extras tab edits them, the check
// (the TypeScript checker, step 5, step 6 and the agent route) reads them at once, and a changed number resets the "checked on" date.
// Plain functions only (they run under node's test runner).
import { limitsAgeDays } from './extraAge.ts';
import { DEFAULT_YOUTUBE_LIMITS, type ExtraDefinition, type YoutubeLimits } from './types.ts';

/** After about 90 days the page and the check remind you to look the limits up again (mockup 10e). */
export const LIMITS_STALE_DAYS = 90;

export type LimitField = { key: keyof YoutubeLimits; label: string; unit: string; min: number; max: number };

/** The limits in the order of the mockup, with the range each may take (a number outside it is not a limit anyone means). */
export const YOUTUBE_LIMIT_FIELDS: LimitField[] = [
  { key: 'titleMax', label: 'Title: most', unit: 'characters (an error above)', min: 1, max: 1000 },
  { key: 'titleWarn', label: 'Title: warn above', unit: 'characters (usually cut off)', min: 1, max: 1000 },
  { key: 'descriptionMax', label: 'Description: most', unit: 'characters (the API counts bytes; Devanagari letters take three each)', min: 1, max: 100000 },
  { key: 'tagsMax', label: 'Tags: most in total', unit: 'characters', min: 1, max: 10000 },
  { key: 'tagsAimMin', label: 'Tags: aim for at least', unit: 'tags (a warning below)', min: 0, max: 100 },
  { key: 'tagsAimMax', label: 'Tags: aim for at most', unit: 'tags (a warning above)', min: 1, max: 100 },
  { key: 'hashtagsWarnOver', label: 'Hashtags: warn above', unit: 'hashtags', min: 0, max: 100 },
  { key: 'hashtagsIgnoredOver', label: 'Hashtags: YouTube ignores all above', unit: 'hashtags (an error above)', min: 1, max: 1000 },
  { key: 'chaptersMin', label: 'Chapters: at least', unit: 'lines (the first at 00:00)', min: 1, max: 50 },
  { key: 'chapterMinSeconds', label: 'Chapters: each at least', unit: 'seconds', min: 1, max: 3600 },
];

const fieldOf = (key: keyof YoutubeLimits): LimitField => YOUTUBE_LIMIT_FIELDS.find((field) => field.key === key)!;

/** One number of the limits: whole, inside its range, otherwise the default. */
const clean = (key: keyof YoutubeLimits, value: unknown): number => {
  const field = fieldOf(key);
  const n = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
  return typeof n === 'number' && Number.isFinite(n) && Math.trunc(n) >= field.min && Math.trunc(n) <= field.max ? Math.trunc(n) : DEFAULT_YOUTUBE_LIMITS[key];
};

/** The limits of an extra definition: each number that is missing or unreadable (an older save, a hand-edited backup) is the default. */
export const limitsFrom = (numbers: Partial<Record<keyof YoutubeLimits, unknown>> | null | undefined): YoutubeLimits => {
  const out = { ...DEFAULT_YOUTUBE_LIMITS };
  for (const field of YOUTUBE_LIMIT_FIELDS) out[field.key] = clean(field.key, numbers?.[field.key]);
  return out;
};

type Named = { id: string; name?: string };

/** The YouTube extra of the Library: the one with the id `youtube`, else the first whose id or name says YouTube. */
export const youtubeDefinitionOf = <T extends Named>(extras: readonly T[] | null | undefined): T | null =>
  extras?.find((extra) => extra.id.toLowerCase() === 'youtube') ?? extras?.find((extra) => /youtube/i.test(extra.id) || /youtube/i.test(extra.name ?? '')) ?? null;

/** The limits the check uses for the YouTube extra of a Library. */
export const youtubeLimitsOf = (extras: ReadonlyArray<Named & Pick<ExtraDefinition, 'limitNumbers'>> | null | undefined): YoutubeLimits => limitsFrom(youtubeDefinitionOf(extras)?.limitNumbers);

/** Things that do not fit together (the check would never warn, or would warn about everything). They are shown beside the numbers; the check still runs. */
export const limitProblems = (limits: YoutubeLimits): string[] => {
  const out: string[] = [];
  if (limits.titleWarn > limits.titleMax) out.push('The title warning is above the title maximum, so it will never show.');
  if (limits.tagsAimMin > limits.tagsAimMax) out.push('The tags aimed for start above where they end, so every list of tags will be warned about.');
  if (limits.hashtagsWarnOver > limits.hashtagsIgnoredOver) out.push('The hashtag warning is above the number YouTube ignores them at, so it will never show.');
  return out;
};

/** Today as YYYY-MM-DD in local time (the form the "checked on" date has). */
export const dateText = (today: Date): string => `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

type WithLimits = Pick<ExtraDefinition, 'limitNumbers' | 'checkedOn'>;

/** A definition with one limit changed. Changing a number means you looked the limit up, so the "checked on" date becomes today. */
export const withLimit = <T extends WithLimits>(definition: T, key: keyof YoutubeLimits, value: unknown, today: Date = new Date()): T => {
  const limits = limitsFrom(definition.limitNumbers);
  const next = { ...limits, [key]: clean(key, value) };
  return { ...definition, limitNumbers: next, checkedOn: dateText(today) } as T;
};

/** A definition whose numbers are all the defaults again (the date is today: they were just set). */
export const withDefaultLimits = <T extends WithLimits>(definition: T, today: Date = new Date()): T => ({ ...definition, limitNumbers: { ...DEFAULT_YOUTUBE_LIMITS }, checkedOn: dateText(today) }) as T;

/** True when the numbers are not the defaults. */
export const limitsAreCustom = (limits: YoutubeLimits): boolean => YOUTUBE_LIMIT_FIELDS.some((field) => limits[field.key] !== DEFAULT_YOUTUBE_LIMITS[field.key]);

/** The reminder for old limits, or null when they are recent or have no date to judge by. */
export const staleLimitsText = (checkedOn: string, today: Date = new Date(), what = 'The YouTube limits'): string | null => {
  const age = limitsAgeDays(checkedOn, today);
  if (age === null || age <= LIMITS_STALE_DAYS) return null;
  return `${what} were last checked ${age} days ago. Platforms change their rules; check them again in the Library (Extras) and update the numbers or the date.`;
};

const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];
/** A small number as a word ("three"), as the generator's own messages have it; a larger one as digits. */
export const numberWord = (n: number): string => (Number.isInteger(n) && n >= 0 && n < WORDS.length ? WORDS[n] : String(n));

/** 5000 as "5,000", the way the generator's messages print it. */
export const commas = (n: number): string => n.toLocaleString('en-US');
