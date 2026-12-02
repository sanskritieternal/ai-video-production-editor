import test from 'node:test';
import assert from 'node:assert/strict';
import { VOICE_TIMING, isTransientVoiceError, layoutVoiceTrack, speakReelLines, speechWindows, type SpokenClip } from './reelVoice.ts';
import { MUSIC_DEFAULTS, buildMixCommand, planReelMix, volumeExpression } from './reelMix.ts';
import { ownScriptToLines } from './linePlanner.ts';

const LINES = ownScriptToLines('Stop scrolling right now. Productivity is simpler than people believe.', 6);
const words = (text: string, dur: number) => text.split(' ').map((w, i, all) => ({ text: w, start: (i * dur) / all.length, end: ((i + 1) * dur) / all.length - 0.02 }));
const clip = (text: string, dur: number, timed = true): SpokenClip => ({ url: `clip-${text.length}.mp3`, duration: dur, ...(timed ? { wordTimings: words(text, dur) } : {}) });

test('clips are laid end to end with the lead-in, the gap and a tail', () => {
  const spoken = LINES.map((line) => clip(line.text, 2));
  const track = layoutVoiceTrack(LINES, spoken);
  assert.equal(track.clips[0].offset, VOICE_TIMING.leadIn);
  assert.equal(track.clips[1].offset, Math.round((VOICE_TIMING.leadIn + 2 + VOICE_TIMING.gap) * 1000) / 1000);
  const last = track.clips[track.clips.length - 1];
  assert.equal(track.totalSeconds, Math.round((last.offset + last.duration + VOICE_TIMING.tail) * 1000) / 1000);
});

test("the voice's own word times are used when it gave one per word, shifted to the reel's clock", () => {
  const track = layoutVoiceTrack(LINES, LINES.map((line) => clip(line.text, 2)));
  assert.ok(track.clips.every((c) => c.timing === 'voice'));
  assert.equal(track.words[0].start, VOICE_TIMING.leadIn);
  assert.equal(track.lines.length, LINES.length);
  assert.equal(track.lines[1].start, track.clips[1].offset);
});

test('a line whose voice words do not match the script words is estimated, the others keep the voice times', () => {
  const spoken = LINES.map((line, i) => (i === 0 ? { ...clip(line.text, 2), wordTimings: [{ text: 'x', start: 0, end: 1 }] } : clip(line.text, 2)));
  const track = layoutVoiceTrack(LINES, spoken);
  assert.deepEqual(track.clips.map((c) => c.timing), ['estimated', 'voice']);
  assert.equal(track.lines.length, LINES.length, 'every line still gets a place');
  assert.ok(track.lines[0].end <= track.clips[0].offset + track.clips[0].duration + 0.05);
});

test('a clip with no word times at all is estimated inside its own stretch', () => {
  const track = layoutVoiceTrack(LINES, LINES.map((line) => clip(line.text, 3, false)));
  assert.ok(track.clips.every((c) => c.timing === 'estimated'));
  for (const [i, line] of track.lines.entries()) {
    assert.ok(line.start >= track.clips[i].offset - 1e-6 && line.end <= track.clips[i].offset + track.clips[i].duration + 0.25, `line ${i}`);
  }
});

test('speakReelLines speaks in order, reports progress, and names the line that failed', async () => {
  const seen: string[] = [];
  const progress: number[] = [];
  const track = await speakReelLines(LINES, async (text, i) => { seen.push(`${i}:${text}`); return clip(text, 1.5); }, (done) => progress.push(done));
  assert.deepEqual(seen.map((s) => Number(s.split(':')[0])), LINES.map((_, i) => i));
  assert.deepEqual(progress, [0, 1, 2, LINES.length].slice(0, progress.length));
  assert.equal(progress[progress.length - 1], LINES.length);
  assert.equal(track.clips.length, LINES.length);
  await assert.rejects(() => speakReelLines(LINES, async (text, i) => { if (i === 1) throw new Error('quota'); return clip(text, 1); }), /Line 2 could not be spoken: quota/);
});

test('the mix plan has the voice clips, and music only when it is asked for, lowered under the voice', () => {
  const track = layoutVoiceTrack(LINES, LINES.map((line) => clip(line.text, 2)));
  const bare = planReelMix(track);
  assert.equal(bare.music, undefined);
  assert.equal(bare.voice.length, LINES.length);
  const plan = planReelMix(track, { url: 'bed.mp3' });
  assert.equal(plan.music?.level, MUSIC_DEFAULTS.level);
  const duck = plan.music!.duck;
  assert.ok(duck.some((p) => p.value < 0.2), 'goes down under the voice');
  assert.ok(duck.some((p) => p.value === 1), 'is back to full where nobody speaks');
  assert.deepEqual(duck, duck.slice().sort((a, b) => a.time - b.time));
  assert.equal(planReelMix(track, { url: 'bed.mp3', level: 9 }).music?.level, 1);
  assert.equal(planReelMix(track, { url: '' }).music, undefined);
  assert.equal(speechWindows(track).length, LINES.length);
});

test('the volume curve is flat outside its points and straight between them', () => {
  const expr = volumeExpression([{ time: 1, value: 1 }, { time: 2, value: 0.2 }]);
  const at = (t: number) => {
    const between = (x: number, a: number, b: number) => (x >= a && x <= b ? 1 : 0);
    const lt = (x: number, a: number) => (x < a ? 1 : 0);
    const gt = (x: number, a: number) => (x > a ? 1 : 0);
    return Function('t', 'between', 'lt', 'gt', `return ${expr};`)(t, between, lt, gt);
  };
  assert.equal(at(0), 1);
  assert.ok(Math.abs(at(1.5) - 0.6) < 1e-9);
  assert.ok(Math.abs(at(5) - 0.2) < 1e-9);
  assert.equal(volumeExpression([]), '1');
});

test('the ffmpeg graph delays each voice clip, loops and fades the bed, sums without normalising, and is null for silence', () => {
  const track = layoutVoiceTrack(LINES, LINES.map((line) => clip(line.text, 2)));
  const command = buildMixCommand(planReelMix(track, { url: 'bed.mp3' }))!;
  assert.deepEqual(command.inputs, [...track.clips.map((c) => c.url), 'bed.mp3']);
  assert.match(command.filterComplex, /adelay=350\|350/);
  assert.match(command.filterComplex, /aloop=loop=-1/);
  assert.match(command.filterComplex, /afade=t=in/);
  assert.match(command.filterComplex, /amix=inputs=3:normalize=0/);
  assert.equal(command.map, '[aout]');
  assert.equal(buildMixCommand({ totalSeconds: 5, voice: [] }), null);
  assert.doesNotMatch(buildMixCommand(planReelMix(track))!.filterComplex, /aloop/);
});

const noWait = { sleep: async () => {} };

test('a line the voice service drops once is tried again and the reel goes on (seen live: Bengali and Hindi lines failed once, then spoke)', async () => {
  const calls: number[] = [];
  const waits: number[] = [];
  const track = await speakReelLines(LINES, async (text, i) => {
    calls.push(i);
    if (i === 0 && calls.filter((c) => c === 0).length === 1) throw new Error('The Edge voice service closed the connection before sending audio.');
    return clip(text, 1.5);
  }, undefined, { sleep: async (ms) => { waits.push(ms); } });
  assert.deepEqual(calls.slice(0, 2), [0, 0]);
  assert.equal(track.clips.length, LINES.length);
  assert.equal(waits.length, 1);
});

test('a line that keeps failing stops after three tries and names the line; waits get longer', async () => {
  let tries = 0;
  const waits: number[] = [];
  await assert.rejects(() => speakReelLines(LINES, async () => { tries += 1; throw new Error('The Edge voice service returned no audio.'); }, undefined, { sleep: async (ms) => { waits.push(ms); } }), /Line 1 could not be spoken: The Edge voice service returned no audio/);
  assert.equal(tries, 3);
  assert.deepEqual(waits, [800, 1600]);
});

test('a refusal that will not pass (no credit, wrong key, bad voice) is not tried again', async () => {
  for (const message of ['quota exceeded', 'Invalid API key', '"x" is not an Edge voice name']) {
    let tries = 0;
    await assert.rejects(() => speakReelLines(LINES, async () => { tries += 1; throw new Error(message); }, undefined, noWait), /could not be spoken/);
    assert.equal(tries, 1, message);
  }
});

test('which errors count as passing ones', () => {
  for (const message of ['closed the connection before sending audio', 'returned no audio', 'Request timed out', 'socket hang up', 'HTTP 503', 'ECONNRESET', 'Too many requests']) assert.ok(isTransientVoiceError(new Error(message)), message);
  for (const message of ['quota', 'Invalid API key', 'no text to speak']) assert.ok(!isTransientVoiceError(new Error(message)), message);
});
