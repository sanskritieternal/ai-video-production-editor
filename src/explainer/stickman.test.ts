import test from 'node:test';
import assert from 'node:assert/strict';
import { splitScenes } from './scenePlan.ts';
import { makePlan } from './explainerSession.ts';
import { buildStickmanArgs } from './stickmanExport.ts';
import { levelGroundToWhite } from './clipFrame.ts';
import { CHAIN_NOTE, STICKMAN_STYLES, blockedAdvice, isBlockingError, clipCostNote, clipPrompt, clipSecondsFor, clipTally, clipsToMake, getStickmanStyle, makeClips, sceneDurations, stickmanProblems, type ClipRequest } from './stickman.ts';
import { CAPTION_STYLES } from '../captionStyles/captionStyles.ts';

const SCRIPT = 'A boy finds a lost kite in the park. He ties it to a long string.\n\nThe wind lifts the kite high. He runs along the path laughing.\n\nAt dusk he winds the string and walks home.';
const planned = () => {
  const scenes = splitScenes(SCRIPT);
  return { scenes, cues: scenes.map((_s, i) => (i === 1 ? [{ prompt: 'a stick figure running with a kite in the wind', anchor: 'runs' }] : [])) };
};
const plan = () => makePlan(planned(), null);

test('the stickman style is complete: its own name, a plain white ground, one kind of figure, no text or artist, a real caption look', () => {
  assert.ok(STICKMAN_STYLES.length >= 1);
  for (const style of STICKMAN_STYLES) {
    assert.match(style.id, /^[a-z-]+$/);
    assert.ok(style.name && style.bestFor);
    assert.match(style.clipPromptPrefix, /plain pure white background/);
    assert.match(style.clipPromptPrefix, /no text, letters or numbers/);
    assert.match(style.clipPromptPrefix, /looks the same in every clip/);
    assert.match(style.clipPromptPrefix, /no hair, no ponytail, no face, no clothes/);
    assert.match(style.clipPromptPrefix, /no furniture, no scenery/);
    assert.doesNotMatch(style.clipPromptPrefix, /\b(in the style of|artist|studio ghibli|disney)\b/i);
    assert.match(style.background, /^#[0-9A-Fa-f]{6}$/);
    assert.ok(CAPTION_STYLES.some((caption) => caption.id === style.captionStyleId), style.captionStyleId);
  }
  assert.equal(getStickmanStyle('nope').id, STICKMAN_STYLES[0].id);
});

test('a clip is asked for with the scene\'s first picture idea, or its first sentence, after the style\'s words', () => {
  const style = STICKMAN_STYLES[0];
  const scenes = plan();
  assert.equal(clipPrompt(style, scenes[1]), `${style.clipPromptPrefix} a stick figure running with a kite in the wind`);
  assert.ok(clipPrompt(style, scenes[0]).endsWith('A boy finds a lost kite in the park.') || clipPrompt(style, scenes[0]).includes('boy finds a lost kite'));
  assert.ok(clipPrompt(style, scenes[2]).startsWith(style.clipPromptPrefix));
});

test('each scene lasts from its first word to the next scene\'s, the first from 0 and the last to the end, and together they are the whole video', () => {
  const scenes = plan();
  const total = scenes[scenes.length - 1].end + 0.8;
  const durations = sceneDurations(scenes, total);
  assert.equal(durations.length, 3);
  assert.ok(Math.abs(durations.reduce((a, b) => a + b, 0) - total) < 0.01);
  assert.ok(Math.abs(durations[0] - scenes[1].start) < 0.002, 'the first scene runs from 0 to the second one\'s first word');
  assert.ok(durations.every((d) => d > 0));
});

test('the clip length asked for is the shortest the model offers that covers the scene, else the longest, else the scene rounded up', () => {
  assert.equal(clipSecondsFor(4.2, [5, 8, 10]), 5);
  assert.equal(clipSecondsFor(5, [5, 8, 10]), 5);
  assert.equal(clipSecondsFor(5.1, [10, 5, 8]), 8);
  assert.equal(clipSecondsFor(14, [5, 8, 10]), 10);
  assert.equal(clipSecondsFor(6.2, []), 7);
  assert.equal(clipSecondsFor(60, []), 20);
  assert.equal(clipSecondsFor(3, [0, -2, Number.NaN, 8]), 8);
});

test('the clips to make are one for each scene, with the shape and the length, and a cost sentence says what a run asks for', () => {
  const scenes = plan();
  const total = scenes[2].end + 0.8;
  const requests = clipsToMake(scenes, STICKMAN_STYLES[0], '9:16', [5, 8], total);
  assert.deepEqual(requests.map((r) => r.key), ['0', '1', '2']);
  assert.ok(requests.every((r) => r.aspectRatio === '9:16' && [5, 8].includes(r.seconds)));
  const note = clipCostNote(requests, 'Gemini Omni Flash');
  assert.match(note, /^3 clips, \d+ s of video: 3 requests to Gemini Omni Flash, which may use credit\./);
  assert.equal(clipCostNote(requests.slice(0, 1), 'X'), `1 clip, ${requests[0].seconds} s of video: 1 request to X, which may use credit. Video clips take minutes each.`);
  assert.equal(clipCostNote([], 'X'), 'There are no clips to make.');
});

test('a plan with no scenes, or more than 24, is refused with a sentence', () => {
  assert.deepEqual(stickmanProblems(plan()), []);
  assert.match(stickmanProblems([])[0], /no scenes/);
  assert.match(stickmanProblems(new Array(25).fill(plan()[0]))[0], /25 scenes.*at most 24/);
});

const requests = (n: number): ClipRequest[] => Array.from({ length: n }, (_v, i) => ({ key: String(i), scene: i, prompt: `p${i}`, seconds: 5, aspectRatio: '16:9' as const }));

test('clips are made two at a time; a failure is kept with the provider\'s message and does not stop the others; a retry asks only for the failed ones', async () => {
  const asked: string[] = [];
  let fail = true;
  const generate = async ({ prompt }: { prompt: string }) => {
    asked.push(prompt);
    if (prompt === 'p2' && fail) throw new Error('429 {"error":{"message":"Quota used up for today"}}');
    return { url: `u-${prompt}` };
  };
  const fetchBytes = async (url: string) => new Uint8Array([url.length, 1, 2]);
  const updates: string[] = [];
  const first = await makeClips({ requests: requests(4), generate, fetchBytes, onUpdate: (key, result) => updates.push(`${key}:${result ? result.state : 'working'}`) });
  assert.deepEqual(Object.keys(first).sort(), ['0', '1', '2', '3']);
  assert.equal(first['2'].state, 'failed');
  assert.equal((first['2'] as { error: string }).error, 'Quota used up for today');
  assert.deepEqual(clipTally(requests(4), first), { total: 4, done: 3, failed: 1, missing: 0 });
  assert.ok(updates.includes('2:working') && updates.includes('2:failed'));
  asked.length = 0; fail = false;
  const second = await makeClips({ requests: requests(4), generate, fetchBytes, existing: first });
  assert.deepEqual(asked, ['p2'], 'only the failed clip was asked for again');
  assert.deepEqual(clipTally(requests(4), second), { total: 4, done: 4, failed: 0, missing: 0 });
  assert.equal(first['0'].state === 'done' && second['0'].state === 'done' && (second['0'] as { bytes: Uint8Array }).bytes === (first['0'] as { bytes: Uint8Array }).bytes, true, 'a made clip is kept as it was');
});

test('keeping the figure steady: the clips are made one at a time in scene order, each starting from the last picture of the nearest earlier clip, and a failed or unreadable frame only means a start from the words', async () => {
  const log: string[] = [];
  const strip = (prompt: string) => prompt.replace(`${CHAIN_NOTE} `, '');
  let running = 0; let peak = 0;
  const frames: Array<Uint8Array> = [];
  const frameOf = async (bytes: Uint8Array) => { frames.push(bytes); return bytes[0] === 9 ? null : { base64: 'frame-of-' + bytes[0], mimeType: 'image/png' }; };
  const generate = async ({ prompt, startImage }: { prompt: string; startImage?: { base64: string } }) => {
    running += 1; peak = Math.max(peak, running); await new Promise((r) => setTimeout(r, 3)); running -= 1;
    if (startImage) assert.ok(prompt.startsWith(CHAIN_NOTE), 'a clip that starts from a picture is told to keep only the figure');
    else assert.ok(!prompt.includes(CHAIN_NOTE));
    log.push(strip(prompt) + ':' + (startImage ? startImage.base64 : 'words'));
    if (strip(prompt) === 'p2') throw new Error('Quota used up for today');
    return { url: strip(prompt) };
  };
  const fetchBytes = async (url: string) => new Uint8Array([Number(url.slice(1)) + 1, 7]);
  const first = await makeClips({ requests: requests(4).reverse(), generate, fetchBytes, frameOf });
  assert.equal(peak, 1, 'one at a time');
  assert.deepEqual(log, ['p0:words', 'p1:frame-of-1', 'p2:frame-of-2', 'p3:frame-of-2'], 'in scene order, and the clip after a failed one starts from the nearest earlier clip that is made');
  assert.equal(first['2'].state, 'failed');
  log.length = 0;
  const again = await makeClips({ requests: requests(4), generate: async ({ prompt, startImage }) => { log.push(strip(prompt) + ':' + (startImage ? startImage.base64 : 'words')); return { url: strip(prompt) }; }, fetchBytes, frameOf, existing: first });
  assert.deepEqual(log, ['p2:frame-of-2'], 'a retry asks only for the failed clip, from the clip before it');
  assert.equal(again['2'].state, 'done');
  // A frame that cannot be taken (null) or that throws: the clip starts from the words alone and is still made.
  log.length = 0;
  await makeClips({ requests: requests(3), generate: async ({ prompt, startImage }) => { log.push(strip(prompt) + ':' + (startImage ? 'frame' : 'words')); return { url: strip(prompt) }; }, fetchBytes: async () => new Uint8Array([9, 9]), frameOf });
  assert.deepEqual(log, ['p0:words', 'p1:words', 'p2:words']);
  log.length = 0;
  await makeClips({ requests: requests(2), generate: async ({ prompt, startImage }) => { log.push(strip(prompt) + ':' + (startImage ? 'frame' : 'words')); return { url: strip(prompt) }; }, fetchBytes, frameOf: async () => { throw new Error('no video decoder'); } });
  assert.deepEqual(log, ['p0:words', 'p1:words']);
  // Without frameOf nothing is passed.
  log.length = 0;
  await makeClips({ requests: requests(2), generate: async ({ prompt, startImage }) => { log.push(strip(prompt) + ':' + (startImage ? 'frame' : 'words')); return { url: prompt }; }, fetchBytes });
  assert.deepEqual(log.sort(), ['p0:words', 'p1:words']);
});

test('an empty clip is a failure, Stop ends the run, and no more than three requests run at once', async () => {
  const empty = await makeClips({ requests: requests(1), generate: async () => ({ url: 'x' }), fetchBytes: async () => new Uint8Array(0) });
  assert.match((empty['0'] as { error: string }).error, /came back empty/);
  const signal = { aborted: false };
  const count: string[] = [];
  const stopped = await makeClips({ requests: requests(6), signal, concurrency: 1, generate: async ({ prompt }) => { count.push(prompt); signal.aborted = true; return { url: prompt }; }, fetchBytes: async () => new Uint8Array([1]) });
  assert.equal(count.length, 1);
  assert.equal(Object.keys(stopped).length, 1);
  let running = 0; let peak = 0;
  await makeClips({ requests: requests(8), concurrency: 9, generate: async () => { running += 1; peak = Math.max(peak, running); await new Promise((r) => setTimeout(r, 5)); running -= 1; return { url: 'u' }; }, fetchBytes: async () => new Uint8Array([1]) });
  assert.ok(peak <= 3, `peak ${peak}`);
});

test('the export command: one input for each clip, a plain ground for a scene without one, the clips joined, the voice and the captions on top', () => {
  const mix = { totalSeconds: 10, voice: [{ url: 'v0.wav', offset: 0.35, duration: 3 }] };
  const args = buildStickmanArgs({ outPath: 'out.mp4', width: 1280, height: 720, fps: 30, totalSeconds: 10, background: '#FFFFFF', scenes: [{ file: 'a.mp4', seconds: 4 }, { file: null, seconds: 3 }, { file: 'c.mp4', seconds: 3 }], captionsFile: 'captions.ass', fontsDir: 'fonts', mix });
  assert.deepEqual(args.filter((_a, i) => args[i - 1] === '-i'), ['a.mp4', 'c.mp4', 'v0.wav']);
  const graph = args[args.indexOf('-filter_complex') + 1];
  assert.match(graph, /\[0:v\]fps=30,scale=1280:720:force_original_aspect_ratio=decrease,pad=1280:720:\(ow-iw\)\/2:\(oh-ih\)\/2:color=0xFFFFFF,setsar=1,format=yuv420p,tpad=stop_mode=clone:stop_duration=4,trim=duration=4,setpts=PTS-STARTPTS\[s0\]/);
  assert.match(graph, /color=c=0xFFFFFF:s=1280x720:r=30:d=3,format=yuv420p,setsar=1\[s1\]/);
  assert.match(graph, /\[1:v\]fps=30.*\[s2\]/, 'the second clip is input 1');
  assert.match(graph, /\[s0\]\[s1\]\[s2\]concat=n=3:v=1:a=0\[base\]/);
  assert.match(graph, /\[base\]subtitles=|\[base\]ass=|\[base\].*captions\.ass.*format=yuv420p\[vout\]/);
  assert.match(graph, /\[2:a\]aresample/, 'the voice comes after the clips');
  assert.equal(args[args.indexOf('-t') + 1], '10');
  assert.equal(args[args.length - 1], 'out.mp4');
  const silent = buildStickmanArgs({ outPath: 'o.mp4', width: 720, height: 1280, fps: 30, totalSeconds: 3, background: 'bad', scenes: [{ file: null, seconds: 3 }], mix: { totalSeconds: 3, voice: [] } });
  assert.ok(silent.includes('-an'));
  assert.match(silent[silent.indexOf('-filter_complex') + 1], /color=c=0xFFFFFF:s=720x1280/, 'a bad ground colour falls back to white');
  assert.throws(() => buildStickmanArgs({ outPath: 'o.mp4', width: 1, height: 1, fps: 30, totalSeconds: 1, background: '#FFFFFF', scenes: [], mix: { totalSeconds: 1, voice: [] } }), /at least one scene/);
});

test('APP-760: an error that every scene would get (no access, no key, no credit) stops the run after the first request, once; a passing error does not', async () => {
  assert.equal(isBlockingError('HTTP 403: Your account does not have access to Omni 10'), true);
  assert.equal(isBlockingError('Invalid API key'), true);
  assert.equal(isBlockingError('HTTP 402: insufficient credit'), true);
  assert.equal(isBlockingError('HTTP 429: too many requests'), false);
  assert.equal(isBlockingError('HTTP 503: service busy'), false);
  assert.equal(isBlockingError('The clip came back empty.'), false);
  for (const concurrency of [1, 2, 3]) {
    let asked = 0;
    const blocked: Array<[string, number]> = [];
    const updates: string[] = [];
    const made = await makeClips({
      requests: requests(4), concurrency,
      generate: async () => { asked += 1; throw new Error('HTTP 403: Your account does not have access to Omni 10'); },
      fetchBytes: async () => new Uint8Array([1]),
      onBlocked: (message, notAsked) => blocked.push([message, notAsked]),
      onUpdate: (key, result) => updates.push(`${key}:${result ? result.state : 'working'}`),
    });
    // Requests already in flight when the first refusal comes back cannot be taken back; no new one is sent after it.
    const inFlight = Math.min(concurrency, 3, 4);
    assert.ok(asked >= 1 && asked <= inFlight, `at most the ${inFlight} already in flight (asked ${asked})`);
    if (concurrency === 1) assert.equal(asked, 1, 'one request only');
    assert.equal(blocked.length, 1, 'said once');
    const failed = Object.values(made).filter((entry) => entry.state === 'failed').length;
    assert.equal(failed, asked);
    assert.equal(clipTally(requests(4), made).missing, 4 - asked);
  }
  // Chained: same, and a second run (after the user fixed access) asks for all the clips that are not made.
  let asked = 0;
  const first = await makeClips({ requests: requests(4), frameOf: async () => null, generate: async () => { asked += 1; throw new Error('HTTP 403: no access'); }, fetchBytes: async () => new Uint8Array([1]) });
  assert.equal(asked, 1);
  const log: string[] = [];
  const again = await makeClips({ requests: requests(4), existing: first, frameOf: async () => null, generate: async ({ prompt }) => { log.push(prompt); return { url: 'u' }; }, fetchBytes: async () => new Uint8Array([1]) });
  assert.equal(log.length, 4, 'the failed one and the three never asked for are all made on the retry');
  assert.equal(clipTally(requests(4), again).done, 4);
  // A passing error does not stop the others.
  let n = 0;
  const passing = await makeClips({ requests: requests(3), concurrency: 1, generate: async () => { n += 1; if (n === 1) throw new Error('HTTP 503: busy'); return { url: 'u' }; }, fetchBytes: async () => new Uint8Array([1]) });
  assert.equal(n, 3);
  assert.deepEqual(clipTally(requests(3), passing), { total: 3, done: 2, failed: 1, missing: 0 });
  assert.match(blockedAdvice('HTTP 403: no access', 3), /3 scenes were not asked for.*Ask for access/);
  assert.match(blockedAdvice('HTTP 402: insufficient credit', 1), /1 scene was not asked for.*Add credit/);
  assert.doesNotMatch(blockedAdvice('HTTP 403: no access', 0), /not asked for/);
});

test('APP-761: a chained clip is told to keep the ground the same pure white, and a ground that drifted grey is levelled back to white', () => {
  assert.match(CHAIN_NOTE, /#FFFFFF/);
  assert.match(CHAIN_NOTE, /never grey/);
  const picture = (ground: number, pixels = 100) => {
    const data = new Uint8ClampedArray(pixels * 4);
    for (let i = 0; i < pixels; i++) { const v = i < 5 ? 0 : ground; data.set([v, v, v, 255], i * 4); }
    return data;
  };
  const grey = picture(238);
  const gain = levelGroundToWhite(grey);
  assert.ok(gain > 1);
  assert.deepEqual([...grey.slice(40, 44)], [255, 255, 255, 255], 'the ground is pure white again');
  assert.deepEqual([...grey.slice(0, 4)], [0, 0, 0, 255], 'the black line stays black');
  const white = picture(255);
  assert.equal(levelGroundToWhite(white), 1);
  assert.equal(white[40], 255);
  const dark = picture(120);
  assert.equal(levelGroundToWhite(dark), 1, 'a picture that is not mostly bright is left alone');
  assert.equal(dark[40], 120);
  const tinted = new Uint8ClampedArray(400);
  for (let i = 0; i < 100; i++) tinted.set([240, 235, 225, 255], i * 4);
  levelGroundToWhite(tinted);
  assert.equal(tinted[2], 255, 'the lowest channel (the tint) sets the scale, so a cream ground also reaches white');
});
