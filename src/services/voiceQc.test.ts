import test from 'node:test';
import assert from 'node:assert/strict';
import { CHECK_LEVELS, checkLabel, compareSpoken, describeChecks, similarWords } from './voiceQc.ts';

test('a line heard exactly as written scores 1, ignoring case and punctuation', () => {
  const check = compareSpoken('Hello there, how are you doing today?', 'hello there how are you doing today');
  assert.equal(check.score, 1);
  assert.equal(check.verdict, 'ok');
  assert.equal(check.total, 7);
  assert.ok(check.marks.every((mark) => mark.status === 'heard'));
  assert.deepEqual([check.missing, check.extra], [[], []]);
  assert.equal(check.heard, 'hello there how are you doing today');
});

test('missing words lower the score, and the verdict follows the levels', () => {
  const ten = 'one two three four five six seven eight nine ten';
  const without = (...drop: string[]) => ten.split(' ').filter((word) => !drop.includes(word)).join(' ');
  assert.equal(compareSpoken(ten, without('five')).verdict, 'ok');
  assert.equal(compareSpoken(ten, without('five')).score, 0.9);
  const two = compareSpoken(ten, without('five', 'six'));
  assert.deepEqual([two.score, two.verdict], [0.8, 'check']);
  const four = compareSpoken(ten, without('two', 'five', 'six', 'nine'));
  assert.deepEqual([four.score, four.verdict], [0.6, 'bad']);
  assert.deepEqual(four.missing, ['two', 'five', 'six', 'nine']);
  assert.deepEqual(four.marks.filter((mark) => mark.status === 'missing').map((mark) => mark.text), ['two', 'five', 'six', 'nine']);
  assert.equal(CHECK_LEVELS.ok, 0.9);
});

test('small spelling differences are forgiven, different words are not', () => {
  assert.equal(similarWords('colour', 'color'), true);
  assert.equal(similarWords('transcription', 'transcripshun'), true);
  assert.equal(similarWords('is', 'it'), false, 'two-letter words must match exactly');
  assert.equal(similarWords('hello', 'jelly'), false);
  assert.equal(similarWords('house', 'horse'), true);
  assert.equal(similarWords('light', 'night'), true);
  assert.equal(similarWords('quiet', 'quite'), false, 'a swap is two edits');
  assert.equal(compareSpoken('The colour is red.', 'the color is red').score, 1);
});

test('Hindi endings written differently by a transcription still count', () => {
  const check = compareSpoken('नमस्ते आज आप कैसे हैं?', 'नमस्ते आज आप कैसे है');
  assert.equal(check.score, 1);
  const wrong = compareSpoken('नमस्ते आज आप कैसे हैं?', 'नमस्ते कल वह कहाँ जा रहा');
  assert.ok(wrong.score <= 0.25, String(wrong.score));
  assert.equal(wrong.verdict, 'bad');
});

test('words are matched in order: an extra word is listed, a moved word counts as one miss', () => {
  const extra = compareSpoken('please open the door', 'please open the big door');
  assert.equal(extra.score, 1);
  assert.deepEqual(extra.extra, ['big']);
  const moved = compareSpoken('alpha beta gamma delta', 'alpha gamma beta delta');
  assert.equal(moved.heardCount, 3);
  assert.equal(moved.missing.length, 1);
});

test('nothing heard, or nothing to say', () => {
  const silent = compareSpoken('Some words here.', '');
  assert.deepEqual([silent.score, silent.verdict, silent.heard], [0, 'bad', '']);
  assert.deepEqual(silent.missing, ['Some', 'words', 'here']);
  const none = compareSpoken('', 'anything');
  assert.deepEqual([none.score, none.verdict, none.total], [1, 'ok', 0]);
  assert.deepEqual(none.extra, ['anything']);
});

test('the lists are trimmed of punctuation, distinct, and limited', () => {
  const many = Array.from({ length: 30 }, (_, i) => `word${i},`).join(' ');
  const check = compareSpoken(many, '');
  assert.equal(check.missing.length, 12);
  assert.equal(check.missing[0], 'word0');
  assert.deepEqual(compareSpoken('say it, say it, say it', '').missing, ['say', 'it']);
});

test('a very long text is still compared, in order', () => {
  const words = Array.from({ length: 2200 }, (_, i) => `token${i}`);
  const heard = words.filter((_, i) => i % 50 !== 0);
  const check = compareSpoken(words.join(' '), heard.join(' '));
  assert.equal(check.total, 2200);
  assert.ok(check.score > 0.95 && check.score < 1, String(check.score));
  assert.equal(check.verdict, 'ok');
});

test('labels for a badge and a sentence for a batch', () => {
  assert.equal(checkLabel({ score: 0.964, verdict: 'ok' }), 'Heard 96%');
  assert.equal(checkLabel({ score: 0.82, verdict: 'check' }), 'Check: heard 82%');
  assert.equal(checkLabel({ score: 0.4, verdict: 'bad' }), 'Not as written: heard 40%');
  assert.equal(describeChecks([{ verdict: 'ok' }, { verdict: 'ok' }, { verdict: 'check' }, { verdict: 'bad' }]), 'Checked 4 clips: 2 as written, 1 to check, 1 not as written.');
  assert.equal(describeChecks([{ verdict: 'ok' }]), 'Checked 1 clip: 1 as written.');
});
