// Explainer videos (APP-157, plan 37, step 5): the stickman path. The whiteboard path draws still pictures on; this one asks a video model for one short clip
// of a stick figure acting out each scene, and lays the clips along the voice. Everything here is a plain function that takes what it needs (the video model, the
// bytes of a clip) as arguments, so it runs under the tests with stand-ins. The export is src/explainer/stickmanExport.ts and electron/stickman-render.js.
import type { PlannedScene } from './scenePlan.ts';
import { plainError } from './explainerSession.ts';

export type StickmanStyle = {
  id: string;
  name: string;
  bestFor: string;
  /** Said before what happens in a clip, so every clip shows the same kind of figure on the same kind of ground. */
  clipPromptPrefix: string;
  /** The ground the clips are drawn on, and what is shown where a scene has no clip. */
  background: string;
  /** The look the captions start with (a box, so they read on a white ground). */
  captionStyleId: string;
};

export const STICKMAN_STYLES: readonly StickmanStyle[] = [
  {
    id: 'plain-stickman',
    name: 'Plain Stickman',
    bestFor: 'Stories and how-tos: a simple black stick figure acting out each scene on a plain white background.',
    clipPromptPrefix: 'A short animated clip in a minimal hand-drawn line style. Every person, a second one too, is the same plain stick figure, drawn the same way in every clip, never a realistic or cartoon person: a plain white circle head with a thick black outline, no hair, no ponytail, no face, no clothes, and a body, arms and legs made of single thick black lines. A plain pure white background with at most a thin black ground line: no furniture, no scenery, no shading, no gradients, no colour, no text, letters or numbers. Any object is a simple black outline shape. Fixed camera, smooth line animation, the figure looks the same in every clip. In this clip:',
    background: '#FFFFFF',
    captionStyleId: 'dark-box',
  },
];

export const getStickmanStyle = (id: string): StickmanStyle => STICKMAN_STYLES.find((style) => style.id === id) ?? STICKMAN_STYLES[0];

export type StickmanAspect = '16:9' | '9:16';
export const STICKMAN_SIZES: Record<StickmanAspect, { width: number; height: number }> = { '16:9': { width: 1280, height: 720 }, '9:16': { width: 720, height: 1280 } };

/** The longest a video model's clip can be asked to be, and the most clips one video may have: a longer story is cut into fewer, longer scenes. */
export const STICKMAN_LIMITS = { maxScenes: 24, maxSceneSeconds: 20 };

/** What a clip is asked to show: the first picture idea of the scene (what the model wrote to be drawn), or the scene's first sentence. */
export const clipPrompt = (style: StickmanStyle, scene: PlannedScene): string => {
  const idea = scene.pictures[0]?.prompt?.trim();
  const sentence = scene.text.trim().split(/(?<=[.!?…])\s+/)[0] ?? scene.text.trim();
  const subject = (idea || sentence).replace(/\s+/g, ' ').slice(0, 400);
  return `${style.clipPromptPrefix} ${subject}`;
};

/** How long each scene's clip is on screen: from the scene's first word to the next scene's (the first scene starts at 0, the last one runs to the end). */
export const sceneDurations = (plan: PlannedScene[], totalSeconds: number): number[] =>
  plan.map((scene, i) => {
    const from = i === 0 ? 0 : scene.start;
    const to = i === plan.length - 1 ? totalSeconds : plan[i + 1].start;
    return Math.max(0.1, Math.round((to - from) * 1000) / 1000);
  });

/** The clip length to ask the model for: the shortest it offers that covers the scene, or the longest it offers (the last picture then holds). */
export const clipSecondsFor = (sceneSeconds: number, offered: number[]): number => {
  const options = offered.filter((value) => Number.isFinite(value) && value > 0).sort((a, b) => a - b);
  if (!options.length) return Math.min(STICKMAN_LIMITS.maxSceneSeconds, Math.max(1, Math.ceil(sceneSeconds)));
  return options.find((value) => value >= sceneSeconds) ?? options[options.length - 1];
};

export type ClipRequest = { key: string; scene: number; prompt: string; seconds: number; aspectRatio: StickmanAspect };

/** Every clip the plan needs, one for each scene. */
export const clipsToMake = (plan: PlannedScene[], style: StickmanStyle, aspect: StickmanAspect, offeredSeconds: number[], totalSeconds: number): ClipRequest[] => {
  const durations = sceneDurations(plan, totalSeconds);
  return plan.map((scene, i) => ({ key: String(scene.index), scene: scene.index, prompt: clipPrompt(style, scene), seconds: clipSecondsFor(durations[i], offeredSeconds), aspectRatio: aspect }));
};

/** The reasons a plan cannot be made as a stickman video, as plain sentences (empty when it can). */
export const stickmanProblems = (plan: PlannedScene[]): string[] => {
  if (!plan.length) return ['There are no scenes.'];
  if (plan.length > STICKMAN_LIMITS.maxScenes) return [`There are ${plan.length} scenes; a stickman video takes at most ${STICKMAN_LIMITS.maxScenes}, because every scene is a video clip. Use fewer, longer scenes.`];
  return [];
};

/** One plain sentence about what a run will ask for, before it starts. A video clip is the slowest and the dearest thing the page asks for. */
export const clipCostNote = (requests: ClipRequest[], label: string): string => {
  if (!requests.length) return 'There are no clips to make.';
  const total = requests.reduce((sum, request) => sum + request.seconds, 0);
  const n = requests.length;
  return `${n} ${n === 1 ? 'clip' : 'clips'}, ${Math.round(total)} s of video: ${n} ${n === 1 ? 'request' : 'requests'} to ${label}, which may use credit. Video clips take minutes each.`;
};

export type ClipResult = { state: 'done'; bytes: Uint8Array } | { state: 'failed'; error: string };
export type ClipResults = Record<string, ClipResult>;

/**
 * Said before the clip's prompt when it starts from the last picture of the clip before: only the stick figure carries on. In a real run the bus of one scene was
 * still blurring past at the start of the next, and a pile of spilled shapes came along into the scene after it.
 */
export const CHAIN_NOTE = 'The first picture shows the stick figure from the clip before. Keep only that figure, exactly as drawn. Everything else in that picture (any vehicle, bag, building, pile of things or other object) is gone at once, and the new scene below plays on the plain white ground. The ground stays the same pure white (#FFFFFF) as in the first clip, never grey, cream or tinted, and without any shading or vignette.';
export const chainedPrompt = (prompt: string): string => `${CHAIN_NOTE} ${prompt}`;

/** A picture a clip starts from: the last frame of the clip before it, so the figure and the ground carry on. */
export type StartImage = { base64: string; mimeType: string };

/**
 * True when a failed request will fail the same way for every other scene, so asking again for each is only noise (APP-760): the account has no access to the model
 * (HTTP 401 or 403), no credit is left, or the key is wrong. A busy service, a time-out or a bad single clip is not one of these: those can pass on their own.
 */
export const isBlockingError = (message: string): boolean => {
  const text = message.toLowerCase();
  if (/\b(429|500|502|503|504)\b/.test(text) || /rate limit|too many requests|timed out|time-out|busy|overloaded/.test(text)) return false;
  return /\b(401|402|403)\b/.test(text)
    || /does not have access|no access|not allowed to use|permission denied|forbidden|unauthori[sz]ed|invalid api key|incorrect api key|api key (is )?(missing|not set|invalid)/.test(text)
    || /insufficient (credit|balance|funds)|out of credit|no credits?|credit(s)? (is|are) (used up|exhausted)|payment required/.test(text);
};

/** What to tell the user once, when a run was stopped by a blocking error: the error itself and what to do about it. */
export const blockedAdvice = (message: string, stopped: number): string => {
  const text = message.toLowerCase();
  const todo = /\b402\b|credit|balance|funds|payment|quota/.test(text)
    ? 'Add credit to the account of this video model, or pick another video model, then press "Try the failed ones again".'
    : /key|unauthori|\b401\b/.test(text)
      ? 'Check the key for this video model in Settings, or pick another video model, then press "Try the failed ones again".'
      : 'Ask for access to this video model on your account, or pick another video model, then press "Try the failed ones again".';
  const left = stopped > 0 ? ` The other ${stopped} ${stopped === 1 ? 'scene was' : 'scenes were'} not asked for, so nothing more was used.` : '';
  return `The video model refused the clip, so the run stopped (the reason is shown under the clip that failed).${left} ${todo}`;
};

export type MakeClipsInput = {
  requests: ClipRequest[];
  /** The video model: gives the address of the clip it made. */
  generate: (request: { prompt: string; aspectRatio: StickmanAspect; seconds: number; startImage?: StartImage }) => Promise<{ url: string }>;
  /**
   * Keeps the figure steady: when given, the clips are made one at a time, in scene order, and each starts from the last frame of the nearest earlier clip that is made
   * (the first one, or one with no earlier clip, starts from the words alone). A frame that cannot be taken only means that clip starts from the words alone.
   */
  frameOf?: (bytes: Uint8Array) => Promise<StartImage | null>;
  fetchBytes: (url: string) => Promise<Uint8Array>;
  /** What is already made: those are kept and not asked for again, so a retry asks only for the failed ones. */
  existing?: ClipResults;
  onUpdate?: (key: string, result: ClipResult | null) => void;
  /** How many requests run at once; video services are slow and limit bursts. */
  concurrency?: number;
  signal?: { aborted: boolean };
  /** Called once when a request fails in a way every other request would too (no access, no credit, a wrong key): the rest of the run is not sent. */
  onBlocked?: (message: string, notAsked: number) => void;
};

/** Makes the clips that are not made yet. A failed clip is recorded and does not stop the others; running it again asks only for those. */
export const makeClips = async (input: MakeClipsInput): Promise<ClipResults> => {
  const results: ClipResults = { ...(input.existing ?? {}) };
  const todo = input.requests.filter((request) => results[request.key]?.state !== 'done');
  if (input.frameOf) todo.sort((a, b) => a.scene - b.scene);
  const startFor = async (request: ClipRequest): Promise<StartImage | undefined> => {
    if (!input.frameOf) return undefined;
    const before = input.requests.filter((other) => other.scene < request.scene && results[other.key]?.state === 'done').sort((a, b) => b.scene - a.scene)[0];
    const made = before ? results[before.key] : undefined;
    if (!made || made.state !== 'done') return undefined;
    try { return (await input.frameOf(made.bytes)) ?? undefined; } catch { return undefined; }
  };
  let next = 0;
  let blocked = false;
  const worker = async () => {
    for (;;) {
      if (input.signal?.aborted || blocked) return;
      const index = next++;
      if (index >= todo.length) return;
      const request = todo[index];
      input.onUpdate?.(request.key, null);
      try {
        const startImage = await startFor(request);
        const made = await input.generate({ prompt: startImage ? chainedPrompt(request.prompt) : request.prompt, aspectRatio: request.aspectRatio, seconds: request.seconds, ...(startImage ? { startImage } : {}) });
        const bytes = await input.fetchBytes(made.url);
        if (!bytes.length) throw new Error('The clip came back empty.');
        results[request.key] = { state: 'done', bytes };
      } catch (error) {
        results[request.key] = { state: 'failed', error: plainError(error) };
        const failed = results[request.key];
        if (failed.state === 'failed' && isBlockingError(failed.error) && !blocked) {
          blocked = true;
          input.onUpdate?.(request.key, failed);
          input.onBlocked?.(failed.error, Math.max(0, todo.length - Math.min(todo.length, next)));
          return;
        }
      }
      input.onUpdate?.(request.key, results[request.key]);
    }
  };
  await Promise.all(Array.from({ length: input.frameOf ? 1 : Math.max(1, Math.min(3, input.concurrency ?? 2)) }, worker));
  return results;
};

/** How many of the plan's clips are made, failed and still to make. */
export const clipTally = (requests: ClipRequest[], results: ClipResults): { total: number; done: number; failed: number; missing: number } => {
  const done = requests.filter((request) => results[request.key]?.state === 'done').length;
  const failed = requests.filter((request) => results[request.key]?.state === 'failed').length;
  return { total: requests.length, done, failed, missing: requests.length - done - failed };
};
