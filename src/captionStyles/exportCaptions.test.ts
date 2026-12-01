import test from 'node:test';
import assert from 'node:assert/strict';
import { buildExportAss, countSubtitleClips, exportCaptionGroups, isSubtitleClip, type SubtitleClipLike } from './exportCaptions.ts';
import { getCaptionStyle } from './captionStyles.ts';

const sub = (start: number, end: number, content: string, words: Array<[string, number, number]>, startOffset?: number): SubtitleClipLike => ({
  start, end, textConfig: { content }, subtitleSegment: { startOffset: startOffset ?? words[0][1], words: words.map(([text, s, e]) => ({ text, start: s, end: e })) },
});

test('a word sits on the timeline at clip start minus the clip’s first-word offset plus the word’s own time, and moving the clip moves the words', () => {
  // Transcribed at 2.0 s into its source; the clip sits at 10 s because the group began at 8 s (8 + 2).
  const clip = sub(10, 12.4, 'Hello there friend', [['Hello', 2, 2.5], ['there', 2.6, 3.2], ['friend', 3.3, 4.4]]);
  const [group] = exportCaptionGroups([clip]);
  assert.deepEqual(group.cue, { start: 10, end: 12.4, text: 'Hello there friend' });
  assert.deepEqual(group.words.map((w) => [w.text, w.start, w.end]), [['Hello', 10, 10.5], ['there', 10.6, 11.2], ['friend', 11.3, 12.4]]);
  // The user drags the clip 5 s later: the words keep their places inside it.
  const moved = exportCaptionGroups([{ ...clip, start: 15, end: 17.4 }])[0];
  assert.deepEqual(moved.words.map((w) => w.start), [15, 15.6, 16.3]);
});

test('text the user edited keeps the edited words, spread over the clip, and never shows the old transcript', () => {
  const clip = sub(4, 8, 'Good morning to you all', [['Hello', 0, 1], ['there', 1, 2]]);
  const [group] = exportCaptionGroups([clip]);
  assert.equal(group.cue.text, 'Good morning to you all');
  assert.deepEqual(group.words.map((w) => w.text), ['Good', 'morning', 'to', 'you', 'all']);
  assert.ok(group.words[0].start >= 4 && group.words[group.words.length - 1].end <= 8 + 0.001, 'inside the clip');
  for (let i = 1; i < group.words.length; i += 1) assert.ok(group.words[i].start >= group.words[i - 1].start, 'in order');
  // Only punctuation or capitals changed: the transcript's times are kept.
  const tidy = exportCaptionGroups([sub(0, 2, 'Hello, there!', [['hello', 0, 0.8], ['there', 0.9, 2]])])[0];
  assert.deepEqual(tidy.words.map((w) => [w.text, w.start]), [['Hello,', 0], ['there!', 0.9]]);
});

test('titles and empty text are not captions; only subtitle clips are burned in', () => {
  const title: SubtitleClipLike = { start: 0, end: 3, textConfig: { content: 'Chapter 1' } };
  const empty: SubtitleClipLike = { ...sub(3, 5, '  ', [['x', 0, 1]]) };
  assert.equal(isSubtitleClip(title), false);
  assert.equal(isSubtitleClip(empty), false);
  assert.deepEqual(exportCaptionGroups([title, empty]), []);
  assert.equal(buildExportAss([title], getCaptionStyle('clean-white')), null);
});

test('a part of the timeline is exported: clips are cut to the range and shifted so it starts at 0; clips outside are left out', () => {
  const clips = [
    sub(0, 4, 'before it', [['before', 0, 2], ['it', 2, 4]]),
    sub(8, 14, 'across the start line', [['across', 0, 2], ['the', 2, 3], ['start', 3, 5], ['line', 5, 6]]),
    sub(20, 24, 'well inside', [['well', 0, 2], ['inside', 2, 4]]),
    sub(40, 44, 'after it all', [['after', 0, 2], ['it', 2, 3], ['all', 3, 4]]),
  ];
  const groups = exportCaptionGroups(clips, { start: 10, end: 30 });
  // "across" ends exactly at 10 s, so it is out; "the" starts at 10 s, so it is the first word of the cut clip.
  assert.deepEqual(groups.map((g) => g.cue.text), ['the start line', 'well inside']);
  assert.deepEqual(groups[0].cue, { start: 0, end: 4, text: 'the start line' });
  assert.deepEqual(groups[0].words.map((w) => [w.text, w.start, w.end]), [['the', 0, 1], ['start', 1, 3], ['line', 3, 4]]);
  assert.deepEqual(groups[1].cue, { start: 10, end: 14, text: 'well inside' });
  assert.deepEqual(countSubtitleClips(clips, { start: 10, end: 30 }), { total: 4, inRange: 2 });
});

test('two cues are never on screen at once', () => {
  const groups = exportCaptionGroups([sub(0, 5, 'one two', [['one', 0, 2], ['two', 2, 5]]), sub(3, 7, 'three four', [['three', 0, 2], ['four', 2, 4]])]);
  assert.equal(groups[0].cue.end, 3);
  assert.equal(groups[1].cue.start, 3);
});

test('the ASS text is in the chosen look, at the picture size, and Urdu lines carry the right-to-left mark', () => {
  const urdu = sub(1, 4, 'صبح کی عادتیں', [['صبح', 0, 1], ['کی', 1, 2], ['عادتیں', 2, 3]]);
  const ass = buildExportAss([urdu, sub(5, 7, 'Hello there', [['Hello', 0, 1], ['there', 1, 2]])], getCaptionStyle('clean-white'), { width: 1080, height: 1920 })!;
  assert.match(ass, /PlayResX: 1080/);
  assert.match(ass, /PlayResY: 1920/);
  assert.match(ass, /Style: Default,Segoe UI,/);
  assert.match(ass, /,-1\n/);
  const lines = ass.split('\n').filter((l) => l.startsWith('Dialogue:'));
  assert.equal(lines.length, 2);
  assert.ok(lines[0].includes('‏'), 'Urdu line has the mark');
  assert.ok(!lines[1].includes('‏'), 'Latin line does not');
  assert.match(lines[0], /^Dialogue: 0,0:00:01\.00,0:00:04\.00,/);
});
