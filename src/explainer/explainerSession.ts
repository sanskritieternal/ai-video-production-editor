// Explainer videos (APP-157, plan 37, step 3): the steps behind the page, as functions that take what they need (the voice, the image model, the text model)
// as arguments, so they run under the tests with stand-ins. The page calls them in this order: plan the scenes, record the voice, make the pictures.
import { estimateWordTimings, type TimedWord } from '../services/voiceTiming.ts';
import { speakReelLines, type SpeakProgress, type SpeakRetry, type SpokenClip, type ReelVoiceTrack } from '../reel/reelVoice.ts';
import type { ReelScriptLine } from '../reel/reelTypes.ts';
import { buildCuesPrompt, fallbackCue, parseCuesReply, planScenes, splitScenes, type PictureCue, type PlannedScene, type SceneText, type SplitOptions } from './scenePlan.ts';
import { pictureKey, type ExplainerAspect } from './compose.ts';
import { picturePrompt, type ExplainerStyle } from './styles.ts';

/** Speaking speed used to time the scenes before a voice has been recorded (words a second). */
const ESTIMATED_WORDS_PER_SECOND = 2.6;

export type PlannedScript = { scenes: SceneText[]; cues: PictureCue[][] };

/** Cuts the script into scenes and asks the model what to draw in each. A reply that cannot be read leaves a scene to its fallback picture. */
export const planScript = async (script: string, language: string, ask: (prompt: string) => Promise<string>, options: SplitOptions = {}, kind: 'whiteboard' | 'stickman' = 'whiteboard'): Promise<PlannedScript> => {
  const scenes = splitScenes(script, options);
  if (scenes.length === 0) throw new Error('There is nothing to plan: the narration is empty.');
  const reply = await ask(buildCuesPrompt(scenes, language, undefined, kind));
  const parsed = parseCuesReply(reply, scenes.length);
  return { scenes, cues: parsed.map((cues, i) => (cues.length ? cues : [fallbackCue(scenes[i])])) };
};

/** One line for each scene, so the voice speaks a scene as one piece (the flow of a paragraph, not of nine-word lines). */
export const sceneLines = (scenes: SceneText[]): ReelScriptLine[] => scenes.map((scene) => ({ text: scene.text, role: 'body', keyWords: [] }));

/** Speaks every scene with the given voice (a dropped request is tried again, as in the Reel Maker) and lays the clips out in time. */
export const speakScenes = (scenes: SceneText[], speak: (text: string, index: number) => Promise<SpokenClip>, onProgress?: SpeakProgress, retry?: SpeakRetry): Promise<ReelVoiceTrack> =>
  speakReelLines(sceneLines(scenes), speak, onProgress, retry);

/** The narration's word times: the voice's, or, before one is recorded, the scenes spoken one after the other at a steady pace. */
export const wordsFor = (scenes: SceneText[], track: Pick<ReelVoiceTrack, 'words'> | null): TimedWord[] => {
  if (track && track.words.length) return track.words;
  const words: TimedWord[] = [];
  let at = 0.35;
  for (const scene of scenes) {
    const seconds = Math.max(1, scene.wordCount / ESTIMATED_WORDS_PER_SECOND);
    for (const word of estimateWordTimings(scene.text, seconds, 0)) words.push({ ...word, start: Math.round((at + word.start) * 1000) / 1000, end: Math.round((at + word.end) * 1000) / 1000 });
    at += seconds + 0.25;
  }
  return words;
};

/** The planned scenes with their times, from the voice when there is one and from an estimate when there is not. */
export const makePlan = (planned: PlannedScript, track: Pick<ReelVoiceTrack, 'words'> | null): PlannedScene[] => planScenes(planned.scenes, planned.cues, wordsFor(planned.scenes, track));

/** True when the voice's words match the script's: one time for every word. Otherwise the plan would put pictures on the wrong words. */
export const voiceMatchesScript = (planned: PlannedScript, track: Pick<ReelVoiceTrack, 'words'>): boolean => track.words.length === planned.scenes.reduce((sum, scene) => sum + scene.wordCount, 0);

/** The shape a scene's pictures are asked for in: wide for a single picture in a wide video, square when several share a scene, in between for a tall video. */
export const pictureAspect = (aspect: ExplainerAspect, picturesInScene: number): string => (picturesInScene > 1 ? '1:1' : aspect === '16:9' ? '16:9' : '4:3');

/** A provider's error as one plain sentence: a reply that is JSON with an error message gives that message; anything else is kept as it is (shortened). */
export const plainError = (error: unknown): string => {
  const text = error instanceof Error ? error.message : String(error);
  // A program on this computer that is not running: say which one and what to do, instead of the raw socket error.
  const refused = /ECONNREFUSED[^0-9]*127\.0\.0\.1:(\d{2,5})/.exec(text);
  if (refused) return refused[1] === '38108' || refused[1] === '51008' ? 'VEO Studio is not answering. Open VEO Studio, switch on its API Engine, and try again.' : `Nothing answers on this computer at port ${refused[1]}. Start that program and try again.`;
  const start = text.indexOf('{');
  if (start >= 0) {
    try {
      const data = JSON.parse(text.slice(start));
      const message = data?.error?.message ?? data?.message;
      if (typeof message === 'string' && message.trim()) return message.trim().slice(0, 240);
    } catch { /* not JSON */ }
  }
  return text.replace(/\s+/g, ' ').trim().slice(0, 240);
};

export type PictureResult = { state: 'done'; bytes: Uint8Array } | { state: 'failed'; error: string };
export type PictureResults = Record<string, PictureResult>;

export type MakePicturesInput = {
  plan: PlannedScene[];
  style: ExplainerStyle;
  aspect: ExplainerAspect;
  /** The image model: gives the address of the picture it made. */
  generate: (request: { prompt: string; aspectRatio: string }) => Promise<{ url: string }>;
  /** Reads the bytes behind an address. */
  fetchBytes: (url: string) => Promise<Uint8Array>;
  /** What is already made: those are kept and not asked for again, so only the failed ones cost anything on a retry. */
  existing?: PictureResults;
  onUpdate?: (key: string, result: PictureResult | null) => void;
  /** How many requests run at once; image services answer slowly and limit bursts. */
  concurrency?: number;
  signal?: { aborted: boolean };
};

/** Every picture the plan shows, as [key, prompt, aspect]. */
export const picturesToMake = (plan: PlannedScene[], style: ExplainerStyle, aspect: ExplainerAspect): Array<{ key: string; prompt: string; aspectRatio: string }> =>
  plan.flatMap((scene) => scene.pictures.map((picture) => ({ key: pictureKey(scene.index, picture.cue), prompt: picturePrompt(style, picture.prompt), aspectRatio: pictureAspect(aspect, scene.pictures.length) })));

/** One plain sentence about what a run will ask for, before it starts. */
export const costNote = (count: number, label: string): string => (count === 0 ? 'There are no pictures to make.' : `${count} ${count === 1 ? 'picture' : 'pictures'}: ${count} ${count === 1 ? 'request' : 'requests'} to ${label}, which may use credit.`);

/** Makes the pictures that are not made yet. A failed picture is recorded and does not stop the others; running it again asks only for those. */
export const makePictures = async (input: MakePicturesInput): Promise<PictureResults> => {
  const results: PictureResults = { ...(input.existing ?? {}) };
  const todo = picturesToMake(input.plan, input.style, input.aspect).filter((item) => results[item.key]?.state !== 'done');
  let next = 0;
  const worker = async () => {
    for (;;) {
      if (input.signal?.aborted) return;
      const index = next++;
      if (index >= todo.length) return;
      const item = todo[index];
      input.onUpdate?.(item.key, null);
      try {
        const made = await input.generate({ prompt: item.prompt, aspectRatio: item.aspectRatio });
        const bytes = await input.fetchBytes(made.url);
        if (!bytes.length) throw new Error('The picture came back empty.');
        results[item.key] = { state: 'done', bytes };
      } catch (error) {
        results[item.key] = { state: 'failed', error: plainError(error) };
      }
      input.onUpdate?.(item.key, results[item.key]);
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, Math.min(4, input.concurrency ?? 2)) }, worker));
  return results;
};

/** How many of the plan's pictures are made, failed and still to make. */
export const pictureTally = (plan: PlannedScene[], results: PictureResults): { total: number; done: number; failed: number; missing: number } => {
  const keys = plan.flatMap((scene) => scene.pictures.map((picture) => pictureKey(scene.index, picture.cue)));
  const done = keys.filter((key) => results[key]?.state === 'done').length;
  const failed = keys.filter((key) => results[key]?.state === 'failed').length;
  return { total: keys.length, done, failed, missing: keys.length - done - failed };
};
