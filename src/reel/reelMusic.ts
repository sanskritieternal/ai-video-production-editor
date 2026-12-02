// APP-167, A3: music for a reel from the music assistant. The assistant (Gemini writes a brief, Lyria 2 composes) already exists for the editor's
// timeline; here the brief is written from the reel's own script instead of from clips, and the result becomes the reel's music bed.
import { getReelLanguage, type ReelLanguageId, type ReelScriptLine } from './reelTypes.ts';

export type MusicBrief = { prompt: string; mood: string };

/** Lyria 2 accepts 4 to 120 seconds in the music assistant panel; the reel loops the bed, so a short piece is fine. */
export const MUSIC_MIN_SECONDS = 4;
export const MUSIC_MAX_SECONDS = 120;

/** How long a piece to ask for: the reel's length, kept inside what the generator takes. */
export const musicSeconds = (reelSeconds: number): number => {
  const wanted = Number.isFinite(reelSeconds) ? Math.round(reelSeconds) : 20;
  return Math.max(MUSIC_MIN_SECONDS, Math.min(MUSIC_MAX_SECONDS, wanted));
};

export type MusicPromptInput = { lines: ReelScriptLine[]; language: ReelLanguageId; seconds: number; lookName?: string };

/** The request to the text model. The music sits under a voice, so it must have no vocals and stay out of the way. */
export const buildMusicBriefPrompt = (input: MusicPromptInput): string => {
  const spoken = input.lines.map((line) => line.text.trim()).filter(Boolean);
  if (spoken.length === 0) throw new Error('Write the script first, so the music can fit it.');
  const lang = getReelLanguage(input.language);
  return [
    `You are a music supervisor. Here is the spoken script of a short vertical video of about ${Math.round(input.seconds)} seconds, in ${lang.name}.`,
    ...spoken.map((text) => `- ${text}`),
    input.lookName ? `The picture style is "${input.lookName}".` : '',
    'Write one paragraph that a music generator can follow, in English: the mood, the tempo, the key instruments and how the piece moves from start to end.',
    'It is a background bed under a voice: instrumental only, no singing, no spoken words, steady and not too busy so the voice stays clear, a clean ending.',
    'Do not name any artist, band, song or film, and do not ask for a copy of any existing piece.',
    'Reply with JSON only, no text around it: {"prompt":"...","mood":"two to four words"}',
  ].filter(Boolean).join('\n');
};

const clean = (value: unknown): string => (typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : '');

/** Reads the model's reply. A reply that is not the JSON asked for, or has an empty brief, gives null so the page can say so. */
export const parseMusicBrief = (reply: string): MusicBrief | null => {
  const text = String(reply ?? '');
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  let data: { prompt?: unknown; mood?: unknown };
  // A model sometimes breaks a long line inside the string; a raw line break is not allowed in JSON, so it is read as a space.
  try { data = JSON.parse(text.slice(start, end + 1).replace(/\s+/g, ' ')); } catch { return null; }
  const prompt = clean(data?.prompt);
  if (!prompt) return null;
  return { prompt, mood: clean(data?.mood) };
};

/** A file name for the piece the assistant made, so the page can show what the bed is. */
export const musicFileName = (mood: string, extension = 'mp3'): string => {
  const slug = mood.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 24);
  return `reel-music${slug ? `-${slug}` : ''}.${extension}`;
};

export type ReelMusicBed = { name: string; bytes: Uint8Array; mime: string };
export type MusicDeps = {
  /** The text model (Gemini). */
  ask: (prompt: string) => Promise<string>;
  /** The music generator (Lyria 2): gives the address of the audio it made. */
  compose: (prompt: string, opts: { duration: number }) => Promise<{ url: string }>;
  /** Reads the bytes behind an address. */
  read: (url: string) => Promise<{ bytes: Uint8Array; mime?: string }>;
};

/** Step 1: the brief, written from the script. */
export const writeMusicBrief = async (input: MusicPromptInput, deps: Pick<MusicDeps, 'ask'>): Promise<MusicBrief> => {
  const brief = parseMusicBrief(await deps.ask(buildMusicBriefPrompt(input)));
  if (!brief) throw new Error('The assistant did not return a music brief. Try again, or write the brief yourself.');
  return brief;
};

/** Step 2: the music, composed from the (edited) brief. Costs one generation on the music provider. */
export const makeMusicBed = async (brief: MusicBrief, reelSeconds: number, deps: Pick<MusicDeps, 'compose' | 'read'>): Promise<ReelMusicBed> => {
  if (!brief.prompt.trim()) throw new Error('Write or generate a music brief first.');
  const made = await deps.compose(brief.prompt.trim(), { duration: musicSeconds(reelSeconds) });
  const file = await deps.read(made.url);
  if (!file.bytes.length) throw new Error('The music generator returned an empty file.');
  const mime = file.mime && file.mime.startsWith('audio/') ? file.mime : 'audio/mpeg';
  return { name: musicFileName(brief.mood, mime.includes('wav') ? 'wav' : 'mp3'), bytes: file.bytes, mime };
};
