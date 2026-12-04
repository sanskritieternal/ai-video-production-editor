import test from 'node:test';
import assert from 'node:assert/strict';
import { buildTopicScriptPrompt, cleanScriptReply, scriptProblem } from './explainerScript.ts';
import { costNote, makePictures, plainError, makePlan, pictureAspect, pictureTally, picturesToMake, planScript, sceneLines, speakScenes, voiceMatchesScript, wordsFor, type PictureResults } from './explainerSession.ts';
import { splitScenes, tokens } from './scenePlan.ts';
import { getExplainerStyle } from './styles.ts';
import { pictureKey } from './compose.ts';

const SCRIPT = 'Why is the sky blue? Sunlight looks white, but it is really made of many colours.\n\nWhen sunlight enters the air, it bumps into tiny gas molecules. Blue light is scattered more than red light.\n\nAt sunset the light travels through more air. Most of the blue is scattered away, and the reds are left.';
const CUES_REPLY = '{"scenes":[{"pictures":[{"prompt":"a blue sky with a sun","anchor":"sky"}]},{"pictures":[{"prompt":"sunbeam hitting dots","anchor":"molecules"},{"prompt":"blue arrows scattering","anchor":"scattered"}]},{"pictures":[{"prompt":"a sunset","anchor":"sunset"}]}]}';

test('the topic request asks for one paragraph per scene in plain spoken words, with the truthfulness rule, in the language given', () => {
  const prompt = buildTopicScriptPrompt({ topic: '  how   rainbows form ', language: 'Hindi', scenes: 5 });
  assert.match(prompt, /about: how rainbows form/);
  assert.match(prompt, /in Hindi/);
  assert.match(prompt, /exactly 5 paragraphs/);
  assert.match(prompt, /no headings, no scene labels/);
  assert.match(prompt, /Do not invent statistics/);
  assert.match(buildTopicScriptPrompt({ topic: 'x', language: 'English', scenes: 1 }), /exactly 2 paragraphs/, 'at least two scenes');
  assert.match(buildTopicScriptPrompt({ topic: 'x', language: 'English', scenes: 99 }), /exactly 12 paragraphs/, 'at most twelve');
  assert.match(buildTopicScriptPrompt({ topic: 'x', language: 'English', scenes: 3, tone: 'playful' }), /in a playful tone/);
  assert.throws(() => buildTopicScriptPrompt({ topic: '   ', language: 'English', scenes: 3 }), /what the video is about/);
});

test('a reply is cleaned into paragraphs the planner can cut: fences, headings, labels, bullets, markdown and bracketed notes are removed', () => {
  const reply = '```text\n# Why the sky is blue\n\nScene 1: **Sunlight** looks white, but it has many colours. [pause]\n\n2. Blue light is *scattered* more than red light.\n- It bumps into tiny molecules.\n\nPart 3 - At sunset the light goes through more air (about the same).\n```';
  const clean = cleanScriptReply(reply);
  assert.equal(clean, 'Sunlight looks white, but it has many colours.\n\nBlue light is scattered more than red light. It bumps into tiny molecules.\n\nAt sunset the light goes through more air.');
  assert.equal(splitScenes(clean).length, 3, 'three paragraphs, three scenes');
  assert.equal(cleanScriptReply(''), '');
  assert.equal(cleanScriptReply(undefined as unknown as string), '');
  assert.equal(cleanScriptReply('Just one plain paragraph here.'), 'Just one plain paragraph here.');
});

test('a script is checked for too little and too much', () => {
  assert.match(scriptProblem(''), /Write or paste/);
  assert.match(scriptProblem('Too short.'), /too short/);
  assert.equal(scriptProblem(SCRIPT), '');
  assert.match(scriptProblem(Array.from({ length: 3100 }, () => 'word').join(' ')), /very long/);
});

test('planning cuts the script into scenes and takes the model\'s picture ideas; a scene it said nothing about gets one picture of its first sentence', async () => {
  const asked: string[] = [];
  const planned = await planScript(SCRIPT, 'English', async (prompt) => { asked.push(prompt); return CUES_REPLY; });
  assert.equal(asked.length, 1);
  assert.equal(planned.scenes.length, 3);
  assert.deepEqual(planned.cues.map((c) => c.length), [1, 2, 1]);
  const partial = await planScript(SCRIPT, 'English', async () => '{"scenes":[{"pictures":[{"prompt":"a sun","anchor":"sky"}]}]}');
  assert.deepEqual(partial.cues.map((c) => c.length), [1, 1, 1]);
  assert.match(partial.cues[2][0].prompt, /^A simple drawing that shows: /);
  const broken = await planScript(SCRIPT, 'English', async () => 'sorry, no');
  assert.ok(broken.cues.every((c) => c.length === 1 && /^A simple drawing/.test(c[0].prompt)), 'an unreadable reply still gives a plan');
  await assert.rejects(planScript('  ', 'English', async () => ''), /nothing to plan/);
  const counted = await planScript(SCRIPT, 'English', async () => CUES_REPLY, { sceneCount: 2 });
  assert.equal(counted.scenes.length, 2);
});

test('each scene is one line for the voice; the voice speaks them in order and a dropped request is tried again', async () => {
  const planned = await planScript(SCRIPT, 'English', async () => CUES_REPLY);
  assert.deepEqual(sceneLines(planned.scenes).map((l) => l.text), planned.scenes.map((s) => s.text));
  const spoken: string[] = [];
  let failedOnce = false;
  const track = await speakScenes(planned.scenes, async (text, i) => {
    if (i === 1 && !failedOnce) { failedOnce = true; throw new Error('The Edge voice service closed the connection before sending audio.'); }
    spoken.push(text);
    return { url: `clip${i}.mp3`, duration: 4 + i };
  }, undefined, { sleep: async () => {} });
  assert.equal(spoken.length, 3);
  assert.equal(track.clips.length, 3);
  assert.ok(track.clips[1].offset > track.clips[0].offset + 4);
  assert.equal(voiceMatchesScript(planned, track), true, 'one word time for every word');
  assert.equal(voiceMatchesScript(planned, { words: track.words.slice(1) }), false);
});

test('the plan is timed by the voice when there is one, and by a steady pace before; pictures appear on their words either way', async () => {
  const planned = await planScript(SCRIPT, 'English', async () => CUES_REPLY);
  const before = makePlan(planned, null);
  assert.equal(before.length, 3);
  assert.ok(before[0].start > 0 && before[1].start > before[0].end - 0.01 && before[2].start >= before[1].start);
  assert.equal(wordsFor(planned.scenes, null).length, tokens(SCRIPT).length, 'one estimated time for each word');
  const track = await speakScenes(planned.scenes, async (_text, i) => ({ url: `c${i}`, duration: 10 }));
  const timed = makePlan(planned, track);
  assert.equal(timed[1].start, track.words[planned.scenes[1].firstWord].start, 'a scene starts with its first spoken word');
  const second = timed[1].pictures;
  assert.equal(second.length, 2);
  assert.equal(second[1].appearAt, track.words[planned.scenes[1].firstWord + second[1].anchorWord].start, 'a picture comes with its word');
});

test('what a run will ask for: every picture of the plan with the style\'s words, in the shape that fits, and a sentence about it', async () => {
  const planned = await planScript(SCRIPT, 'English', async () => CUES_REPLY);
  const plan = makePlan(planned, null);
  const style = getExplainerStyle('chalkboard');
  const items = picturesToMake(plan, style, '16:9');
  assert.equal(items.length, plan.reduce((n, s) => n + s.pictures.length, 0));
  assert.ok(items.every((item) => item.prompt.startsWith(style.picturePromptPrefix)));
  assert.deepEqual(items.map((item) => item.key), plan.flatMap((s) => s.pictures.map((p) => pictureKey(s.index, p.cue))));
  assert.equal(pictureAspect('16:9', 1), '16:9');
  assert.equal(pictureAspect('9:16', 1), '4:3');
  assert.equal(pictureAspect('16:9', 3), '1:1');
  assert.equal(costNote(4, 'Nano Banana 2'), '4 pictures: 4 requests to Nano Banana 2, which may use credit.');
  assert.equal(costNote(1, 'X'), '1 picture: 1 request to X, which may use credit.');
  assert.equal(costNote(0, 'X'), 'There are no pictures to make.');
});

test('pictures are made two at a time; one that fails is recorded and the rest go on; a retry asks only for the failed ones', async () => {
  const planned = await planScript(SCRIPT, 'English', async () => CUES_REPLY);
  const plan = makePlan(planned, null);
  const style = getExplainerStyle('doodle-explainer');
  const total = plan.reduce((n, s) => n + s.pictures.length, 0);
  assert.equal(total, 4);
  let running = 0; let peak = 0; const asked: string[] = [];
  const generate = (failing: Set<string>) => async ({ prompt }: { prompt: string; aspectRatio: string }) => {
    running += 1; peak = Math.max(peak, running);
    await new Promise((r) => setTimeout(r, 5));
    running -= 1;
    asked.push(prompt);
    if ([...failing].some((word) => prompt.includes(word))) throw new Error('quota exceeded');
    return { url: `u:${prompt.length}` };
  };
  const updates: Array<[string, string]> = [];
  const first = await makePictures({ plan, style, aspect: '9:16', generate: generate(new Set(['sunbeam'])), fetchBytes: async (url) => new Uint8Array([1, 2, url.length]), onUpdate: (key, result) => updates.push([key, result ? result.state : 'working']) });
  assert.equal(peak, 2, 'two at a time');
  assert.equal(asked.length, 4);
  assert.deepEqual(pictureTally(plan, first), { total: 4, done: 3, failed: 1, missing: 0 });
  const failedKey = Object.keys(first).find((key) => first[key].state === 'failed')!;
  assert.equal((first[failedKey] as { error: string }).error, 'quota exceeded');
  assert.ok(updates.some(([, state]) => state === 'working') && updates.some(([, state]) => state === 'failed'));
  asked.length = 0;
  const again = await makePictures({ plan, style, aspect: '9:16', generate: generate(new Set()), fetchBytes: async () => new Uint8Array([9]), existing: first });
  assert.equal(asked.length, 1, 'only the failed picture is asked for again');
  assert.deepEqual(pictureTally(plan, again), { total: 4, done: 4, failed: 0, missing: 0 });
  assert.deepEqual(Array.from((again[failedKey] as { bytes: Uint8Array }).bytes), [9]);
  assert.deepEqual(Array.from((again[Object.keys(first).find((k) => k !== failedKey)!] as { bytes: Uint8Array }).bytes).length, 3, 'the others are kept as they were');
});

test('an empty picture is a failure, a stop request halts the run, and the tally counts what is not asked yet as missing', async () => {
  const planned = await planScript(SCRIPT, 'English', async () => CUES_REPLY);
  const plan = makePlan(planned, null);
  const style = getExplainerStyle('doodle-explainer');
  const empty = await makePictures({ plan, style, aspect: '16:9', generate: async () => ({ url: 'x' }), fetchBytes: async () => new Uint8Array(0) });
  assert.ok(Object.values(empty).every((r) => r.state === 'failed' && /empty/.test((r as { error: string }).error)));
  const signal = { aborted: false };
  let calls = 0;
  const stopped = await makePictures({ plan, style, aspect: '16:9', concurrency: 1, signal, generate: async () => { calls += 1; signal.aborted = true; return { url: 'x' }; }, fetchBytes: async () => new Uint8Array([1]) });
  assert.equal(calls, 1);
  assert.deepEqual(pictureTally(plan, stopped), { total: 4, done: 1, failed: 0, missing: 3 });
  const none: PictureResults = {};
  assert.deepEqual(pictureTally(plan, none), { total: 4, done: 0, failed: 0, missing: 4 });
});

test("a provider's error is shown as its own message, not as raw JSON", () => {
  assert.equal(plainError(new Error('{"error":{"code":429,"message":"Resource exhausted: quota"}}')), 'Resource exhausted: quota');
  assert.equal(plainError(new Error('HTTP 429 {"error":{"message":"Too many requests"}}')), 'Too many requests');
  assert.equal(plainError(new Error('connect ECONNREFUSED 127.0.0.1:38108')), 'VEO Studio is not answering. Open VEO Studio, switch on its API Engine, and try again.');
  assert.equal(plainError(new Error('connect ECONNREFUSED 127.0.0.1:51008')), 'VEO Studio is not answering. Open VEO Studio, switch on its API Engine, and try again.');
  assert.equal(plainError(new Error('connect ECONNREFUSED 127.0.0.1:7860')), 'Nothing answers on this computer at port 7860. Start that program and try again.');
  assert.equal(plainError(new Error('{"message":"Bad key"}')), 'Bad key');
  assert.equal(plainError(new Error('{ not json')), '{ not json');
  assert.equal(plainError(['plain', ' ', ' text', 'here'].join('\u000a')), 'plain text here');
  assert.equal(plainError(new Error('x'.repeat(500))).length, 240);
});

test('planning for the stickman path asks the model for actions, not drawings', async () => {
  const asked: string[] = [];
  await planScript(SCRIPT, 'English', async (prompt) => { asked.push(prompt); return CUES_REPLY; }, {}, 'stickman');
  await planScript(SCRIPT, 'English', async (prompt) => { asked.push(prompt); return CUES_REPLY; });
  assert.match(asked[0], /what the stick figure does/);
  assert.doesNotMatch(asked[1], /what the stick figure does/);
});
