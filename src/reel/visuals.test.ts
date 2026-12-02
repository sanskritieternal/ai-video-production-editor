import test from 'node:test';
import assert from 'node:assert/strict';
import { createCanvas } from '@napi-rs/canvas';
import { cleanWord, crowdedVisuals, defaultCueWord, describePlacement, findCueWord, placeVisuals, planVisuals, type ReelVisual } from './visuals.ts';
import { layoutVoiceTrack, syncedLines, type SpokenClip } from './reelVoice.ts';
import { drawReelFrame } from './looks/drawReelFrame.ts';
import { pushDown, stageOpen, stageRect, type StageVisual } from './looks/stage.ts';
import { wordStarts } from './looks/sceneKit.ts';
import type { ReelScriptLine } from './reelTypes.ts';

const line = (text: string, keyWords: string[] = [], role: ReelScriptLine['role'] = 'body'): ReelScriptLine => ({ text, role, keyWords });
const LINES = [
  line('Meet the Aurora bottle.', ['Aurora'], 'hook'),
  line('It keeps drinks cold all day.', ['drinks']),
  line('Order yours today.', [], 'cta'),
];
/** Clips whose words the voice timed: every word 0.4 s long, one after the other, a different pace per line so a guess by length would be wrong. */
const voiced = (): SpokenClip[] => LINES.map((l, i) => {
  const words = l.text.split(/\s+/);
  const each = [0.4, 0.5, 0.3][i];
  return { url: `clip${i}.mp3`, duration: words.length * each, wordTimings: words.map((word, k) => ({ word, start: k * each, end: (k + 1) * each })) };
});
const TRACK = layoutVoiceTrack(LINES, voiced());

test('cue words match without case or punctuation, and fall back to the first word', () => {
  assert.equal(cleanWord('Aurora,'), 'aurora');
  assert.equal(findCueWord('Meet the Aurora bottle.', 'aurora'), 2);
  assert.equal(findCueWord('Meet the Aurora bottle.', 'bottle'), 3);
  assert.equal(findCueWord('Meet the Aurora bottle.', ''), 0);
  assert.equal(findCueWord('Meet the Aurora bottle.', 'missing'), 0);
  assert.equal(defaultCueWord(LINES[0]), 'Aurora');
  assert.equal(defaultCueWord(line('Order yours today.')), 'Order');
});

test('synced mode places a visual on the voice time of its cue word; classic mode on the start of its line', () => {
  const visual: ReelVisual = { id: 'p1', kind: 'picture', label: 'photo', line: 1, word: 'cold' };
  const synced = placeVisuals([visual], TRACK, 'synced')[0];
  const classic = placeVisuals([visual], TRACK, 'classic')[0];
  const firstOfLine1 = 4; // words in line 0
  const cold = TRACK.words[firstOfLine1 + 3];
  assert.equal(cold.word, 'cold');
  assert.equal(synced.start, cold.start);
  assert.equal(synced.cue.source, 'voice');
  assert.equal(synced.cue.wordIndex, 3);
  assert.equal(classic.start, TRACK.lines[1].start);
  assert.ok(synced.start > classic.start + 0.5, 'the cue word is later than the start of its line, so the two modes differ');
  assert.match(describePlacement(synced, 'synced'), /On “cold” in line 2/);
  assert.match(describePlacement(classic, 'classic'), /With line 2/);
});

test('a visual stays until the next one starts; the last stays to the end of the reel; they come out in time order', () => {
  const visuals: ReelVisual[] = [
    { id: 'b', kind: 'word', label: 'drinks', line: 1, word: 'drinks' },
    { id: 'a', kind: 'picture', label: 'photo', line: 0, word: 'Aurora' },
  ];
  const placed = placeVisuals(visuals, TRACK, 'synced');
  assert.deepEqual(placed.map((p) => p.visual.id), ['a', 'b']);
  assert.equal(placed[0].end, placed[1].start);
  assert.equal(placed[1].end, TRACK.totalSeconds);
});

test('a visual cued to a line the reel does not have is left out', () => {
  assert.equal(placeVisuals([{ id: 'x', kind: 'picture', label: 'x', line: 9, word: '' }], TRACK, 'synced').length, 0);
});

test('the line timing source follows the clip: a clip with no word times from the voice is marked estimated', () => {
  const clips = voiced();
  clips[1] = { url: 'c1.mp3', duration: 2 }; // no word times from the voice
  const track = layoutVoiceTrack(LINES, clips);
  const placed = placeVisuals([{ id: 'x', kind: 'picture', label: 'x', line: 1, word: 'cold' }], track, 'synced')[0];
  assert.equal(placed.cue.source, 'estimated');
  assert.match(describePlacement(placed, 'synced'), /estimated/);
  assert.doesNotMatch(describePlacement(placed, 'synced', false), /estimated/, 'before the voice is recorded the panel adds its own note');
});

test('two visuals closer than half a second are reported', () => {
  const placed = placeVisuals([
    { id: 'a', kind: 'picture', label: 'first', line: 0, word: 'Meet' },
    { id: 'b', kind: 'picture', label: 'second', line: 0, word: 'the' },
    { id: 'c', kind: 'picture', label: 'third', line: 2, word: 'Order' },
  ], TRACK, 'synced');
  const warnings = crowdedVisuals(placed);
  assert.equal(warnings.length, 1);
  assert.match(warnings[0], /first/);
});

test('planVisuals spreads the pictures over the lines, one per line, the first on the first line', () => {
  const pics = [{ id: 'a', label: 'a' }, { id: 'b', label: 'b' }, { id: 'c', label: 'c' }, { id: 'd', label: 'd' }];
  const many = Array.from({ length: 8 }, (_, i) => line(`Line number ${i} has words here`, ['words']));
  const planned = planVisuals(many, pics);
  assert.deepEqual(planned.map((v) => v.line), [0, 2, 4, 6]);
  assert.ok(planned.every((v) => v.kind === 'picture' && v.word === 'words'));
  // more pictures than lines: the extra ones are left out, never two on one line
  const short = planVisuals(LINES, [...pics, ...pics.map((p) => ({ ...p, id: `${p.id}2` }))]);
  assert.equal(short.length, 3);
  assert.equal(new Set(short.map((v) => v.line)).size, 3);
});

test('planVisuals keeps a cue the user chose, and makes word cards only on key words of lines with no picture', () => {
  const planned = planVisuals(LINES, [{ id: 'a', label: 'a' }], { wordCards: true, overrides: { a: { line: 1, word: 'cold' } } });
  const picture = planned.find((v) => v.kind === 'picture')!;
  assert.deepEqual([picture.line, picture.word], [1, 'cold']);
  const cards = planned.filter((v) => v.kind === 'word');
  assert.deepEqual(cards.map((v) => [v.line, v.label]), [[0, 'Aurora'], [2, 'Order']]); // line 1 holds the picture; line 2 has no marked word, so the app's own pick (longest words) is used
  assert.equal(planVisuals([], [{ id: 'a', label: 'a' }]).length, 0);
});

test('syncedLines gives every word the voice time, and keeps a line the voice did not time as it was', () => {
  const lines = syncedLines(TRACK);
  const times = wordStarts(lines[1]);
  assert.equal(times.length, 6);
  assert.equal(times[3], TRACK.words[4 + 3].start);
  // without the voice times the words are spread by length, which differs from the voice's times
  const spread = wordStarts(TRACK.lines[1]);
  assert.notDeepEqual(spread, times);
  const clips = voiced();
  clips[1] = { url: 'c1.mp3', duration: 2 };
  const partial = syncedLines(layoutVoiceTrack(LINES, clips));
  assert.equal(partial[0].wordTimes?.length, 4);
  assert.equal(partial[1].wordTimes?.length, 6); // estimated times still fill every word of the line
});

// --- the frame: stage and words -------------------------------------------------------------------------------------------------------------

const W = 270; const H = 480;
const solid = (r: number, g: number, b: number) => { const c = createCanvas(160, 100); const x = c.getContext('2d'); x.fillStyle = `rgb(${r},${g},${b})`; x.fillRect(0, 0, 160, 100); return c as unknown as StageVisual['image']; };
const draw = (look: 'bold-type' | 'paper-notes' | 'sunset', visuals: StageVisual[], t: number, width = W, height = H) => {
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext('2d');
  drawReelFrame(ctx as unknown as CanvasRenderingContext2D, { width, height, look, lines: syncedLines(TRACK), t, rtl: false, visuals });
  return ctx.getImageData(0, 0, width, height).data;
};
const share = (data: Uint8ClampedArray, width: number, rect: { x: number; y: number; w: number; h: number }, [r, g, b]: number[]) => {
  let n = 0; let total = 0;
  for (let y = Math.floor(rect.y); y < Math.floor(rect.y + rect.h); y += 1) for (let x = Math.floor(rect.x); x < Math.floor(rect.x + rect.w); x += 1) {
    const i = (y * width + x) * 4; total += 1;
    if (Math.abs(data[i] - r) < 12 && Math.abs(data[i + 1] - g) < 12 && Math.abs(data[i + 2] - b) < 12) n += 1;
  }
  return n / total;
};

test('the stage: a picture is not there before its word, is there a moment after it, and the words move below it', () => {
  const placed = placeVisuals([{ id: 'p', kind: 'picture', label: 'red', line: 1, word: 'cold' }], TRACK, 'synced');
  const stage: StageVisual[] = placed.map((p) => ({ kind: 'picture', image: solid(220, 20, 20), start: p.start, end: p.end }));
  const rect = stageRect(W, H);
  const inner = { x: rect.x + rect.w * 0.2, y: rect.y + rect.h * 0.2, w: rect.w * 0.6, h: rect.h * 0.6 };
  for (const look of ['bold-type', 'paper-notes', 'sunset'] as const) {
    const before = draw(look, stage, placed[0].start - 0.15);
    const after = draw(look, stage, placed[0].start + 0.45);
    assert.ok(share(before, W, inner, [220, 20, 20]) < 0.01, `${look}: not there 0.15 s before its word`);
    assert.ok(share(after, W, inner, [220, 20, 20]) > 0.95, `${look}: there 0.45 s after its word`);
  }
  // the first moments after the word: already arriving (within 0.1 s): the stage differs from the same frame without the picture
  const early = draw('bold-type', stage, placed[0].start + 0.08);
  const without = draw('bold-type', [], placed[0].start + 0.08);
  let changed = 0; let total = 0;
  for (let y = Math.floor(inner.y); y < Math.floor(inner.y + inner.h); y += 1) for (let x = Math.floor(inner.x); x < Math.floor(inner.x + inner.w); x += 1) {
    const i = (y * W + x) * 4; total += 1;
    if (Math.abs(early[i] - without[i]) + Math.abs(early[i + 1] - without[i + 1]) + Math.abs(early[i + 2] - without[i + 2]) > 60) changed += 1;
  }
  assert.ok(changed / total > 0.5, 'it has started to arrive within 0.1 s of the word');
});

test('pushDown: nothing moves with no stage; once it has opened the block sits below it', () => {
  const input = { width: W, height: H, look: 'bold-type' as const, lines: [], t: 0, rtl: false };
  assert.equal(pushDown(input, 240, 200), 240);
  const visuals: StageVisual[] = [{ kind: 'word', text: 'x', start: 1, end: 5 }];
  assert.equal(pushDown({ ...input, visuals, t: 0.5 }, 240, 200), 240, 'before the first visual');
  const settled = pushDown({ ...input, visuals, t: 3 }, 240, 200);
  const rect = stageRect(W, H);
  assert.ok(settled - 100 >= rect.y + rect.h, 'the top of the block is below the stage');
  assert.ok(settled > 240, 'a tall block is pushed down');
  const easing = pushDown({ ...input, visuals, t: 1.1 }, 240, 200);
  assert.ok(easing > 240 && easing < settled, 'it eases down while the stage opens');
  assert.equal(pushDown({ ...input, visuals, t: 3 }, 240, 60), 240, 'a short block that already clears the stage stays where it was');
  assert.equal(stageOpen({ ...input, t: 3 }), null);
});

test('a frame with no visuals is the same as before the stage existed', () => {
  const a = draw('bold-type', [], 2.0);
  const b = draw('bold-type', undefined as unknown as StageVisual[], 2.0);
  assert.deepEqual(Buffer.from(a), Buffer.from(b));
});

test('a word card shows the word in the look colour; in every shape the stage is inside the frame and above the words', () => {
  for (const [w, h] of [[1080, 1920], [1080, 1080], [1920, 1080]]) {
    const r = stageRect(w, h);
    assert.ok(r.x >= 0 && r.y >= 0 && r.x + r.w <= w && r.y + r.h <= h, `${w}x${h} inside`);
    assert.ok(r.y + r.h < h * 0.6, `${w}x${h}: leaves the lower part for the words and captions`);
  }
  const data = draw('bold-type', [{ kind: 'word', text: 'Aurora', start: 0, end: 20 }], 3, 270, 480);
  const rect = stageRect(270, 480);
  assert.ok(share(data, 270, rect, [0xff, 0xd5, 0x4a]) > 0.5, 'the card is filled with the look colour');
});

test('the default cue is the strongest key word of the line, not the first key word in reading order', () => {
  // pickKeyWords lists the longest words first: "tonight" before "Write"
  assert.equal(cleanWord(defaultCueWord(line('Write three tasks tonight.'))), 'tonight');
  assert.equal(cleanWord(defaultCueWord(line('A small plan fixes that quickly.'))), 'quickly');
  // the writer's own marks keep their order: the first one listed wins
  assert.equal(defaultCueWord({ text: 'Plan your week in minutes', role: 'body', keyWords: ['minutes', 'week'] }), 'minutes');
  assert.equal(defaultCueWord({ text: 'Plan your week in minutes', role: 'body', keyWords: ['absent'] }), 'Plan', 'marks that are not in the line are skipped and the first word is used')
});
