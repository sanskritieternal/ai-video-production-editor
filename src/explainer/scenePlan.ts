// Explainer videos (APP-157, plan 37, step 1): the scene plan. A script is cut into scenes; each scene has up to three picture ideas, and each picture
// is tied to a word of the narration, so it appears when that word starts to be spoken. Plain functions (no model call, no page), tested on their own.
// The model only writes the picture ideas; where the scenes begin and end, and when a picture appears, are decided here from the script and the word times.
import type { TimedWord } from '../services/voiceTiming.ts';

/** The most scenes a video may have, and the most pictures a scene may show. */
export const MAX_SCENES = 40;
export const MAX_PICTURES_PER_SCENE = 3;
/** A picture stays on screen alone for at least this long before the next one arrives (seconds). */
export const MIN_PICTURE_GAP = 1.2;
/** About how many words one scene holds when the number of scenes is not given. */
export const TARGET_SCENE_WORDS = 40;

export type SceneText = {
  index: number;
  text: string;
  /** Where the scene's first word sits in the whole narration, counted in words. */
  firstWord: number;
  wordCount: number;
};

/** What the model gives for one picture: what to draw, and the word (or short phrase) of the narration where it should appear. */
export type PictureCue = { prompt: string; anchor: string };

export type ScenePicture = {
  prompt: string;
  /** Which of the scene's picture ideas this is (0 is the first the model gave). A picture is stored under this, so it keeps its place if timing later drops another one. */
  cue: number;
  /** The picture's word, counted inside the scene (0 is the scene's first word). */
  anchorWord: number;
  /** Seconds from the start of the narration. */
  appearAt: number;
};

export type PlannedScene = SceneText & {
  /** Seconds: the scene's first word starts, and the next scene's first word starts (the picture stays until then). */
  start: number;
  end: number;
  pictures: ScenePicture[];
};

/** Words as the voice counts them: runs of non-space characters. */
export const tokens = (text: string): string[] => text.split(/\s+/).filter(Boolean);

const ABBREVIATIONS = new Set(['mr', 'mrs', 'ms', 'dr', 'prof', 'sr', 'jr', 'st', 'vs', 'etc', 'e.g', 'i.e', 'no', 'fig', 'approx', 'inc', 'ltd', 'co']);
const SENTENCE_END = /[.!?…।۔؟！？。]+["'’”)\]]*$/u;

/** The sentences of a text, kept with their punctuation. A full stop after an abbreviation or an initial does not end one. */
export const splitSentences = (text: string): string[] => {
  const sentences: string[] = [];
  let current: string[] = [];
  for (const word of tokens(text)) {
    current.push(word);
    if (!SENTENCE_END.test(word)) continue;
    const bare = word.replace(/[.!?…"'’”)\]]+$/u, '').toLowerCase();
    const isAbbreviation = word.endsWith('.') && (ABBREVIATIONS.has(bare) || /^\p{Lu}$/u.test(word.slice(0, -1)));
    if (!isAbbreviation) { sentences.push(current.join(' ')); current = []; }
  }
  if (current.length) sentences.push(current.join(' '));
  return sentences;
};

export type SplitOptions = {
  /** How many scenes to make; when it is missing, paragraphs (or about TARGET_SCENE_WORDS words) decide. */
  sceneCount?: number;
  /** A paragraph longer than this many words is cut at sentences. */
  maxWords?: number;
};

const countWords = (text: string) => tokens(text).length;

/** Cuts sentences into `count` groups of nearly the same number of words, in order, none empty. */
const groupSentences = (sentences: string[], count: number): string[] => {
  const wordsOf = sentences.map(countWords);
  const total = wordsOf.reduce((sum, n) => sum + n, 0);
  const groups = Math.max(1, Math.min(count, sentences.length));
  const buckets: string[][] = Array.from({ length: groups }, () => []);
  let before = 0;
  sentences.forEach((sentence, i) => {
    // The sentence goes to the group its middle falls in; a group is never left empty (the last sentences fill the last groups).
    const middle = before + wordsOf[i] / 2;
    let target = Math.min(groups - 1, Math.floor((middle / Math.max(1, total)) * groups));
    const remaining = sentences.length - i;
    const emptyAfter = buckets.slice(target + 1).filter((b) => b.length === 0).length;
    if (remaining <= emptyAfter) target = groups - remaining;
    buckets[target].push(sentence);
    before += wordsOf[i];
  });
  return buckets.filter((b) => b.length).map((b) => b.join(' '));
};

/**
 * The scenes of a script. With a number of scenes, the script is cut into that many of about the same length; without one, each blank-line paragraph
 * is a scene (a long one is cut at sentences), and a script with no paragraphs is cut into scenes of about TARGET_SCENE_WORDS words.
 */
export const splitScenes = (script: string, options: SplitOptions = {}): SceneText[] => {
  const clean = script.replace(/\r\n/g, '\n').trim();
  if (!clean) return [];
  const maxWords = options.maxWords ?? TARGET_SCENE_WORDS * 1.5;
  let pieces: string[];
  if (options.sceneCount === undefined) {
    const paragraphs = clean.split(/\n\s*\n/).map((p) => p.replace(/\s+/g, ' ').trim()).filter(Boolean);
    if (paragraphs.length >= 2) {
      pieces = paragraphs.flatMap((p) => (countWords(p) > maxWords ? groupSentences(splitSentences(p), Math.ceil(countWords(p) / TARGET_SCENE_WORDS)) : [p]));
    } else {
      const sentences = splitSentences(clean);
      pieces = groupSentences(sentences, Math.ceil(countWords(clean) / TARGET_SCENE_WORDS));
    }
  } else {
    const count = Math.max(1, Math.min(MAX_SCENES, Math.floor(options.sceneCount)));
    pieces = groupSentences(splitSentences(clean), count);
  }
  pieces = pieces.slice(0, MAX_SCENES);
  let firstWord = 0;
  return pieces.map((text, index) => {
    const scene = { index, text, firstWord, wordCount: countWords(text) };
    firstWord += scene.wordCount;
    return scene;
  });
};

/** The request to the text model: for each scene, up to three simple things to draw and the word where each should appear. */
export const buildCuesPrompt = (scenes: SceneText[], language: string, perScene = MAX_PICTURES_PER_SCENE, kind: 'whiteboard' | 'stickman' = 'whiteboard'): string => {
  if (!scenes.length) throw new Error('There are no scenes to draw.');
  const per = Math.max(1, Math.min(MAX_PICTURES_PER_SCENE, perScene));
  // The stickman path makes one video clip per scene from the first idea, so it asks for one action only, with no room, furniture or props to be drawn into the clip.
  const intro = kind === 'stickman'
    ? [
      `Below is the narration of a stickman video in ${language}, cut into numbered scenes. A video model makes one short clip for each scene: a plain stick figure acting on a blank white screen.`,
      'For every scene give exactly 1 thing: what the stick figure does while the scene is spoken, as one short action sentence (for example "the stick figure runs along a line, trips and falls"). Name the people and the movement only.',
      'Do not name rooms, furniture, scenery, clothes, colours or props, unless the story cannot be told without one object; then name just that one object, as a simple outline. If a scene has two people, say "two stick figures".',
    ]
    : [
      `Below is the narration of an explainer video in ${language}, cut into numbered scenes. Each scene is shown as drawings that appear while it is spoken.`,
      `For every scene give 1 to ${per} things to draw. Each is one simple, concrete picture (an object, a person doing something, a diagram) that fits the words around it.`,
    ];
  return [
    ...intro,
    'Write each "prompt" in English as a short ' + (kind === 'stickman' ? 'action' : 'drawing') + ' instruction, with no words, letters or numbers to be written in the picture, no brand, logo or real person, and no artist or film named.',
    'Each "anchor" is the exact word, or a short run of words, copied from that scene\'s narration, at which the picture should appear; the first picture of a scene may use its first word. Put the anchors in the order they are spoken.',
    ...scenes.map((scene) => `Scene ${scene.index + 1}: ${scene.text}`),
    `Reply with JSON only, no text around it: {"scenes":[{"pictures":[{"prompt":"...","anchor":"..."}]}]} with exactly ${scenes.length} entries in "scenes", in order.`,
  ].join('\n');
};

const cleanText = (value: unknown, max: number): string => (typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, max) : '');

/** Reads the model's reply: for each scene a list of cues. A reply that cannot be read, or a scene it left out, gives an empty list for that scene. */
export const parseCuesReply = (reply: string, sceneCount: number): PictureCue[][] => {
  const empty = () => Array.from({ length: sceneCount }, () => [] as PictureCue[]);
  const text = String(reply ?? '');
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start < 0 || end <= start) return empty();
  let data: { scenes?: unknown };
  // A model sometimes breaks a long line inside a string; a raw line break is not allowed in JSON, so every run of white space is read as one space.
  try { data = JSON.parse(text.slice(start, end + 1).replace(/\s+/g, ' ')); } catch { return empty(); }
  const scenes = Array.isArray(data?.scenes) ? data.scenes : [];
  const result = empty();
  scenes.slice(0, sceneCount).forEach((scene, i) => {
    const list = scene && typeof scene === 'object' && Array.isArray((scene as { pictures?: unknown }).pictures) ? (scene as { pictures: unknown[] }).pictures : [];
    const seen = new Set<string>();
    for (const entry of list) {
      if (!entry || typeof entry !== 'object') continue;
      const prompt = cleanText((entry as { prompt?: unknown }).prompt, 300);
      if (!prompt || seen.has(prompt.toLowerCase())) continue;
      seen.add(prompt.toLowerCase());
      result[i].push({ prompt, anchor: cleanText((entry as { anchor?: unknown }).anchor, 80) });
      if (result[i].length >= MAX_PICTURES_PER_SCENE) break;
    }
  });
  return result;
};

/** A word as it is compared: letters and digits only, one Unicode form, lower case. */
export const normaliseWord = (word: string): string => word.normalize('NFC').toLowerCase().replace(/[\p{P}\p{S}]+/gu, '');

/** Where `anchor` (a word or a short run of words) first starts in the scene's words at or after `from`; -1 when it is not there. */
export const findAnchor = (sceneWords: string[], anchor: string, from = 0): number => {
  const wanted = tokens(anchor).map(normaliseWord).filter(Boolean);
  if (!wanted.length) return -1;
  const have = sceneWords.map(normaliseWord);
  for (let i = Math.max(0, from); i + wanted.length <= have.length; i += 1) {
    if (wanted.every((word, k) => have[i + k] === word)) return i;
  }
  return -1;
};

/** What to draw when the model gave nothing for a scene: one picture of the scene's first sentence, shown from the start. */
export const fallbackCue = (scene: SceneText): PictureCue => ({
  prompt: `A simple drawing that shows: ${splitSentences(scene.text)[0]?.slice(0, 160) ?? scene.text.slice(0, 160)}`,
  anchor: '',
});

export type PlanOptions = { minGap?: number; maxPictures?: number };

/**
 * Puts times on the scenes and on each picture. `words` are the narration's words with their start and end (from the voice, or estimated), in order.
 * A scene starts with its first word and lasts until the next scene's first word. Its first picture is on screen from the scene's start; the others
 * appear when their anchor word starts. A picture whose anchor is not in the scene is spread evenly; pictures closer than `minGap` seconds to the
 * one before are moved apart, and dropped when they would come too late to be seen.
 */
export const planScenes = (scenes: SceneText[], cues: PictureCue[][], words: TimedWord[], options: PlanOptions = {}): PlannedScene[] => {
  const minGap = options.minGap ?? MIN_PICTURE_GAP;
  const maxPictures = Math.max(1, Math.min(MAX_PICTURES_PER_SCENE, options.maxPictures ?? MAX_PICTURES_PER_SCENE));
  const lastEnd = words.length ? words[words.length - 1].end : 0;
  return scenes.map((scene, i) => {
    const first = words[Math.min(scene.firstWord, Math.max(0, words.length - 1))];
    const start = first ? first.start : 0;
    const next = scenes[i + 1];
    const nextFirst = next ? words[next.firstWord] : undefined;
    const end = Math.max(start, nextFirst ? nextFirst.start : lastEnd);
    const sceneWords = tokens(scene.text);
    const given = (cues[i] ?? []).slice(0, maxPictures);
    const wanted = given.length ? given : [fallbackCue(scene)];

    // Each cue gets the index of its word in the scene: the anchor, searched for after the one before; or an even share when it is not found.
    const placed: Array<{ cue: PictureCue; index: number; cueIndex: number }> = [];
    let from = 0;
    wanted.forEach((cue, k) => {
      let index = cue.anchor ? findAnchor(sceneWords, cue.anchor, from) : -1;
      if (index < 0) index = Math.min(scene.wordCount - 1, Math.floor((k * scene.wordCount) / wanted.length));
      index = Math.max(index, from);
      placed.push({ cue, index, cueIndex: k });
      from = index + 1;
    });
    placed.sort((a, b) => a.index - b.index);

    const pictures: ScenePicture[] = [];
    placed.forEach(({ cue, index, cueIndex }, k) => {
      const spoken = words[scene.firstWord + Math.min(index, scene.wordCount - 1)];
      let appearAt = k === 0 ? start : spoken ? spoken.start : start;
      if (k > 0) {
        const before = pictures[pictures.length - 1];
        if (appearAt - before.appearAt < minGap) appearAt = before.appearAt + minGap;
        if (appearAt > end - minGap) return; // it would come too late to be seen
      }
      pictures.push({ prompt: cue.prompt, cue: cueIndex, anchorWord: k === 0 ? 0 : Math.min(index, scene.wordCount - 1), appearAt: Math.round(appearAt * 1000) / 1000 });
    });
    return { ...scene, start, end, pictures };
  });
};

export type PlanSummary = { scenes: number; pictures: number; seconds: number };

/** How big the plan is: the number of pictures is the number of picture generations a run will ask for. */
export const summarisePlan = (plan: PlannedScene[]): PlanSummary => ({
  scenes: plan.length,
  pictures: plan.reduce((sum, scene) => sum + scene.pictures.length, 0),
  seconds: plan.length ? Math.round((plan[plan.length - 1].end - plan[0].start) * 1000) / 1000 : 0,
});
