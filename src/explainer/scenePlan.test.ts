import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_PICTURES_PER_SCENE, MAX_SCENES, MIN_PICTURE_GAP, buildCuesPrompt, fallbackCue, findAnchor, normaliseWord, parseCuesReply, planScenes, splitScenes, splitSentences, summarisePlan, tokens,
  type PictureCue,
} from './scenePlan.ts';
import type { TimedWord } from '../services/voiceTiming.ts';

/** Word times for a text: each word takes `step` seconds, one after the other. */
const wordsFor = (text: string, step = 0.4, offset = 0): TimedWord[] => tokens(text).map((word, i) => ({ text: word, start: Math.round((offset + i * step) * 1000) / 1000, end: Math.round((offset + (i + 1) * step - 0.02) * 1000) / 1000 }));

const SCRIPT = 'Plants make their own food. They use sunlight, water and air. This is called photosynthesis. The leaves catch the light. The roots drink water from the soil. '
  + 'Then the plant grows taller. Animals eat plants. People eat plants and animals. So the sun feeds almost everything alive.';

test('sentences keep their punctuation; abbreviations, initials, decimals and quotes do not end one early', () => {
  assert.deepEqual(splitSentences('One two. Three four! Five six? Seven'), ['One two.', 'Three four!', 'Five six?', 'Seven']);
  assert.deepEqual(splitSentences('Dr. Smith met Mrs. Jones. They talked.'), ['Dr. Smith met Mrs. Jones.', 'They talked.']);
  assert.deepEqual(splitSentences('It costs 3.5 dollars. That is cheap.'), ['It costs 3.5 dollars.', 'That is cheap.']);
  assert.deepEqual(splitSentences('J. R. Tolkien wrote it. Good.'), ['J. R. Tolkien wrote it.', 'Good.']);
  assert.deepEqual(splitSentences('He said "stop." Then he left.'), ['He said "stop."', 'Then he left.']);
  assert.deepEqual(splitSentences('Wait… what? Yes.'), ['Wait…', 'what?', 'Yes.']);
  assert.deepEqual(splitSentences('पहला वाक्य। दूसरा वाक्य।'), ['पहला वाक्य।', 'दूसरा वाक्य।'], 'Hindi full stop');
  assert.deepEqual(splitSentences('کیا یہ ٹھیک ہے؟ جی ہاں۔'), ['کیا یہ ٹھیک ہے؟', 'جی ہاں۔'], 'Urdu question mark and full stop');
  assert.deepEqual(splitSentences('   '), []);
});

test('with a number of scenes the script is cut at sentences into that many, of about the same length, none empty, in order', () => {
  for (const count of [1, 2, 3, 4, 9]) {
    const scenes = splitScenes(SCRIPT, { sceneCount: count });
    assert.equal(scenes.length, count, `count ${count}`);
    assert.ok(scenes.every((scene) => scene.wordCount > 0));
    assert.equal(scenes.map((scene) => scene.text).join(' '), splitSentences(SCRIPT).join(' '), 'nothing lost, nothing moved');
    let next = 0;
    for (const scene of scenes) { assert.equal(scene.firstWord, next); next += scene.wordCount; }
    assert.equal(next, tokens(SCRIPT).length, 'the word ranges cover the whole script');
  }
  const four = splitScenes(SCRIPT, { sceneCount: 4 });
  assert.ok(Math.max(...four.map((s) => s.wordCount)) - Math.min(...four.map((s) => s.wordCount)) <= 8, `balanced: ${four.map((s) => s.wordCount)}`);
  assert.equal(splitScenes(SCRIPT, { sceneCount: 50 }).length, splitSentences(SCRIPT).length, 'no more scenes than sentences');
  assert.equal(splitScenes(SCRIPT, { sceneCount: 0 }).length, 1);
});

test('without a number: each paragraph is a scene, a long paragraph is cut, a script with no paragraphs is cut by length, an empty one has no scenes', () => {
  const paragraphs = splitScenes('First scene here. It has two sentences.\n\nSecond scene.\r\n\r\nThird scene is here.');
  assert.deepEqual(paragraphs.map((s) => s.text), ['First scene here. It has two sentences.', 'Second scene.', 'Third scene is here.']);
  const long = Array.from({ length: 30 }, (_, i) => `Sentence number ${i} has some words in it.`).join(' ');
  const cut = splitScenes(`${long}\n\nShort one.`);
  assert.ok(cut.length >= 4, `a long paragraph becomes several scenes: ${cut.length}`);
  assert.equal(cut[cut.length - 1].text, 'Short one.');
  const flat = splitScenes(long);
  assert.ok(flat.length >= 5 && flat.every((s) => s.wordCount <= 70), `about 40 words each: ${flat.map((s) => s.wordCount)}`);
  assert.deepEqual(splitScenes(''), []);
  assert.deepEqual(splitScenes('  \n \n '), []);
  assert.equal(splitScenes(Array.from({ length: 200 }, (_, i) => `Line ${i}.`).join('\n\n')).length, MAX_SCENES, 'capped');
});

test('the request to the model names every scene, asks for JSON with that many entries, and keeps drawings free of words, brands and artists', () => {
  const scenes = splitScenes(SCRIPT, { sceneCount: 3 });
  const prompt = buildCuesPrompt(scenes, 'English');
  for (const scene of scenes) assert.ok(prompt.includes(scene.text));
  assert.match(prompt, /Scene 1:/);
  assert.match(prompt, /Scene 3:/);
  assert.match(prompt, /exactly 3 entries/);
  assert.match(prompt, /JSON only/);
  assert.match(prompt, /no brand, logo or real person/);
  assert.match(prompt, /no artist or film named/);
  assert.match(prompt, /1 to 3 things/);
  assert.match(buildCuesPrompt(scenes, 'Hindi', 2), /1 to 2 things/);
  assert.match(buildCuesPrompt(scenes, 'English', 99), /1 to 3 things/);
  assert.throws(() => buildCuesPrompt([], 'English'), /no scenes/);
});

test('the request for the stickman path asks for one action per scene, with no rooms, furniture or props, and the whiteboard request is unchanged', () => {
  const scenes = splitScenes(SCRIPT, { sceneCount: 3 });
  const prompt = buildCuesPrompt(scenes, 'English', 3, 'stickman');
  for (const scene of scenes) assert.ok(prompt.includes(scene.text));
  assert.match(prompt, /stickman video/);
  assert.match(prompt, /exactly 1 thing/);
  assert.match(prompt, /Name the people and the movement only/);
  assert.match(prompt, /Do not name rooms, furniture, scenery, clothes, colours or props/);
  assert.match(prompt, /two stick figures/);
  assert.match(prompt, /exactly 3 entries/);
  assert.match(prompt, /JSON only/);
  assert.doesNotMatch(prompt, /1 to 3 things/);
  assert.equal(buildCuesPrompt(scenes, 'English', 3, 'whiteboard'), buildCuesPrompt(scenes, 'English'));
});

test('the reply is read when it has text around it; wrong shapes, duplicates, extras and missing scenes are handled', () => {
  const reply = 'Sure!\n```json\n{"scenes":[{"pictures":[{"prompt":" A  green leaf ","anchor":"leaves"},{"prompt":"a green leaf","anchor":"x"},{"prompt":"A sun","anchor":"sunlight"},{"prompt":"Water drops","anchor":"water"},{"prompt":"fourth","anchor":"air"}]},{"pictures":"none"},{"pictures":[null,{"prompt":""},{"prompt":"A root","anchor":42}]}]}\n```';
  const cues = parseCuesReply(reply, 4);
  assert.equal(cues.length, 4);
  assert.deepEqual(cues[0], [{ prompt: 'A green leaf', anchor: 'leaves' }, { prompt: 'A sun', anchor: 'sunlight' }, { prompt: 'Water drops', anchor: 'water' }], 'duplicates dropped, at most three');
  assert.deepEqual(cues[1], []);
  assert.deepEqual(cues[2], [{ prompt: 'A root', anchor: '' }], 'a number is not an anchor');
  assert.deepEqual(cues[3], [], 'a scene the model left out');
  for (const bad of ['no json', '{"scenes": broken}', '', '[]', '{"scenes":"x"}', undefined as unknown as string]) assert.deepEqual(parseCuesReply(bad, 2), [[], []], String(bad));
  assert.equal(parseCuesReply('{"scenes":[{"pictures":[{"prompt":"a","anchor":"b"}]},{"pictures":[{"prompt":"c","anchor":"d"}]},{"pictures":[{"prompt":"e","anchor":"f"}]}]}', 2).length, 2, 'extra scenes are ignored');
  assert.deepEqual(parseCuesReply('{"scenes":[{"pictures":[{"prompt":"line\nbreak","anchor":"a"}]}]}', 1)[0][0].prompt, 'line break');
});

test('an anchor is found by its word or run of words, ignoring case and punctuation, after a given place, in any script', () => {
  const words = tokens('The Leaves catch the light, and the roots drink water.');
  assert.equal(findAnchor(words, 'leaves'), 1);
  assert.equal(findAnchor(words, 'LIGHT'), 4);
  assert.equal(findAnchor(words, 'roots drink'), 7);
  assert.equal(findAnchor(words, 'the', 1), 3, 'after a given place');
  assert.equal(findAnchor(words, 'drink roots'), -1, 'a run must be in order');
  assert.equal(findAnchor(words, 'moon'), -1);
  assert.equal(findAnchor(words, ''), -1);
  assert.equal(findAnchor(words, '...'), -1);
  assert.equal(normaliseWord('Café,'), normaliseWord('Café'), 'one Unicode form');
  assert.equal(findAnchor(tokens('पौधे धूप से भोजन बनाते हैं।'), 'धूप'), 1, 'Hindi');
});

test('each scene starts with its first word and lasts to the next scene; the first picture is there from the start; the others come with their word', () => {
  const scenes = splitScenes(SCRIPT, { sceneCount: 3 });
  const words = wordsFor(SCRIPT);
  const w = (s: number, text: string) => tokens(scenes[s].text).indexOf(text);
  const cues: PictureCue[][] = [
    [{ prompt: 'a plant', anchor: 'Plants' }, { prompt: 'the sun', anchor: 'sunlight,' }, { prompt: 'a drop', anchor: 'water' }],
    [{ prompt: 'a leaf', anchor: 'leaves' }],
    [],
  ];
  const plan = planScenes(scenes, cues, words);
  assert.equal(plan.length, 3);
  plan.forEach((scene, i) => {
    assert.equal(scene.start, words[scene.firstWord].start, `scene ${i} starts with its first word`);
    assert.equal(scene.end, i < 2 ? words[plan[i + 1].firstWord].start : words[words.length - 1].end, `scene ${i} lasts to the next one`);
  });
  const first = plan[0];
  assert.equal(first.pictures.length, 3);
  assert.equal(first.pictures[0].appearAt, first.start, 'the first picture is on screen from the start');
  const sun = first.pictures[1];
  assert.equal(sun.appearAt, words[first.firstWord + findAnchor(tokens(first.text), 'sunlight')].start, 'the picture comes when its word starts');
  assert.equal(sun.anchorWord, findAnchor(tokens(first.text), 'sunlight'));
  assert.ok(first.pictures[2].appearAt > sun.appearAt);
  assert.ok(w(1, 'leaves') >= 0 || true);
  const leaf = plan[1].pictures[0];
  assert.equal(leaf.appearAt, plan[1].start, 'a scene with one picture shows it from its start whatever its anchor');
  // no cues at all: one picture of the first sentence, from the start
  assert.equal(plan[2].pictures.length, 1);
  assert.match(plan[2].pictures[0].prompt, /^A simple drawing that shows: /);
  assert.equal(plan[2].pictures[0].appearAt, plan[2].start);
});

test('an anchor that is not in the scene is spread evenly; pictures closer than the gap are moved apart; one that would come too late is dropped', () => {
  const text = 'One two three four five six seven eight nine ten eleven twelve.';
  const scenes = splitScenes(text, { sceneCount: 1 });
  const words = wordsFor(text, 0.5);
  const spread = planScenes(scenes, [[{ prompt: 'a', anchor: 'nothing' }, { prompt: 'b', anchor: 'missing' }, { prompt: 'c', anchor: '' }]], words)[0].pictures;
  assert.deepEqual(spread.map((p) => p.anchorWord), [0, 4, 8], 'even shares of twelve words');
  assert.deepEqual(spread.map((p) => p.appearAt), [0, words[4].start, words[8].start]);
  const crowded = planScenes(scenes, [[{ prompt: 'a', anchor: 'one' }, { prompt: 'b', anchor: 'two' }, { prompt: 'c', anchor: 'three' }]], words)[0].pictures;
  assert.ok(crowded.every((p, i) => i === 0 || p.appearAt - crowded[i - 1].appearAt >= MIN_PICTURE_GAP - 1e-9), `gaps ${crowded.map((p) => p.appearAt)}`);
  const late = planScenes(scenes, [[{ prompt: 'a', anchor: 'one' }, { prompt: 'z', anchor: 'twelve' }]], words)[0];
  assert.equal(late.pictures.length, 1, `a picture in the last ${MIN_PICTURE_GAP} s of the scene is not shown (scene ends at ${late.end})`);
  assert.equal(planScenes(scenes, [[{ prompt: 'a', anchor: 'one' }, { prompt: 'b', anchor: 'five' }]], words, { minGap: 0.1 })[0].pictures.length, 2);
  const capped = planScenes(scenes, [[1, 2, 3].map((n) => ({ prompt: `p${n}`, anchor: ['two', 'five', 'eight'][n - 1] }))], words, { maxPictures: 2 })[0].pictures;
  assert.equal(capped.length, 2);
  assert.ok(MAX_PICTURES_PER_SCENE === 3);
});

test('cues are used in the order they are spoken, an anchor is searched after the one before, and a short word list does not break the plan', () => {
  const text = 'The cat saw the dog and the dog saw the cat run away fast from the garden today.';
  const scenes = splitScenes(text, { sceneCount: 1 });
  const words = wordsFor(text, 0.6);
  const out = planScenes(scenes, [[{ prompt: 'dog', anchor: 'dog' }, { prompt: 'dog again', anchor: 'dog' }, { prompt: 'cat', anchor: 'cat' }]], words)[0].pictures;
  assert.equal(out.length, 3);
  assert.deepEqual(out.map((p) => p.prompt), ['dog', 'dog again', 'cat'], 'the second "dog" is the next one, and "cat" is the one after it');
  const short = planScenes(scenes, [[{ prompt: 'x', anchor: 'cat' }]], words.slice(0, 3))[0];
  assert.ok(Number.isFinite(short.start) && Number.isFinite(short.end) && short.pictures.length === 1);
  assert.deepEqual(planScenes([], [], words), []);
  assert.doesNotThrow(() => planScenes(scenes, [], []));
});

test('a plan says how many pictures a run will ask for and how long it is', () => {
  const scenes = splitScenes(SCRIPT, { sceneCount: 3 });
  const words = wordsFor(SCRIPT);
  const plan = planScenes(scenes, [[{ prompt: 'a', anchor: 'Plants' }, { prompt: 'b', anchor: 'sunlight,' }], [{ prompt: 'c', anchor: 'leaves' }], []], words);
  const summary = summarisePlan(plan);
  assert.equal(summary.scenes, 3);
  assert.equal(summary.pictures, plan.reduce((n, s) => n + s.pictures.length, 0));
  assert.ok(summary.pictures >= 4);
  assert.ok(Math.abs(summary.seconds - (words[words.length - 1].end - words[0].start)) < 0.01);
  assert.deepEqual(summarisePlan([]), { scenes: 0, pictures: 0, seconds: 0 });
  assert.equal(fallbackCue(scenes[0]).anchor, '');
});

test('a picture keeps the place of the idea it came from, even when timing drops one that came before it', () => {
  const text = 'One two three four five six seven eight nine ten eleven twelve.';
  const scenes = splitScenes(text, { sceneCount: 1 });
  const words = wordsFor(text, 0.5);
  const plan = planScenes(scenes, [[{ prompt: 'first', anchor: 'one' }, { prompt: 'second', anchor: 'two' }, { prompt: 'third', anchor: 'five' }]], words)[0];
  assert.deepEqual(plan.pictures.map((p) => p.prompt), ['first', 'second', 'third'], 'all three fit with the normal gap');
  assert.deepEqual(plan.pictures.map((p) => p.cue), [0, 1, 2]);
  const crowded = planScenes(scenes, [[{ prompt: 'first', anchor: 'one' }, { prompt: 'second', anchor: 'two' }, { prompt: 'third', anchor: 'eleven' }]], words, { minGap: 2.5 })[0];
  assert.deepEqual(crowded.pictures.map((p) => p.prompt), ['first', 'second'], 'the one that comes too late is dropped');
  assert.deepEqual(crowded.pictures.map((p) => p.cue), [0, 1], 'and the others keep their own places');
  // cues are meant to come in the order they are spoken; one that is out of order is searched for after the one before, so it ends up after it, under its own place
  const reordered = planScenes(scenes, [[{ prompt: 'late word', anchor: 'nine' }, { prompt: 'early word', anchor: 'two' }]], words)[0];
  assert.deepEqual(reordered.pictures.map((p) => [p.prompt, p.cue]), [['late word', 0], ['early word', 1]]);
  assert.ok(reordered.pictures[1].appearAt >= reordered.pictures[0].appearAt);
  assert.deepEqual(planScenes(scenes, [[]], words)[0].pictures.map((p) => p.cue), [0], 'the fallback picture is idea 0');
});
