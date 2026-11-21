const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { planTransitions, transitionKind, resolveTextFontFile, buildTextFilter, writeTextFiles } = require('./export-extras');

const entry = (id, start, end, transition) => ({ clip: { id, trackId: 'v1', transitionOut: transition }, start, end });

test('only the transitions the export can draw are accepted', () => {
    assert.equal(transitionKind('Cross Fade'), 'crossfade');
    assert.equal(transitionKind('CROSS FADE'), 'crossfade');
    assert.equal(transitionKind('Fade to Black'), 'fadeblack');
    // Kinds the export cannot draw are exported as a cross fade of the same length; no transition stays none.
    assert.equal(transitionKind('Dip to White'), 'crossfade');
    assert.equal(transitionKind('Whip Pan'), 'crossfade');
    assert.equal(transitionKind('None'), null);
    assert.equal(transitionKind(undefined), null);
});

test('a cross fade holds each side for half the fade and fades the incoming picture in', () => {
    const [a, b, c] = planTransitions([entry('a', 0, 8, { type: 'Cross Fade', duration: 1 }), entry('b', 8, 16), entry('c', 16, 24)]);
    assert.deepEqual([a.holdBefore, a.holdAfter, a.fadeIn, a.fadeOut], [0, 0.5, 0, 0]);
    assert.deepEqual([b.holdBefore, b.holdAfter, b.fadeIn, b.fadeOut], [0.5, 0, 1, 0]);
    assert.deepEqual([c.holdBefore, c.holdAfter, c.fadeIn, c.fadeOut], [0, 0, 0, 0]);
});

test('a fade to black fades the outgoing picture out; clips that do not touch are left alone', () => {
    const [a] = planTransitions([entry('a', 0, 8, { type: 'Fade to Black', duration: 2 })]);
    assert.equal(a.fadeOut, 2);
    const [x, y] = planTransitions([entry('x', 0, 8, { type: 'Cross Fade', duration: 1 }), entry('y', 10, 18)]);
    assert.deepEqual([x.holdAfter, y.holdBefore, y.fadeIn], [0, 0, 0]);
});

test('a fade is never longer than the clips allow, and the input entries are not changed', () => {
    const input = [entry('a', 0, 0.6, { type: 'Cross Fade', duration: 5 }), entry('b', 0.6, 8)];
    const [a, b] = planTransitions(input);
    assert.equal(b.fadeIn, 0.6);
    assert.equal(a.holdAfter, 0.3);
    assert.equal(input[0].holdAfter, undefined);
});

test('fonts are found by name, with a platform default, and null when there is none', () => {
    const exists = (file) => file.endsWith('georgia.ttf') || file.endsWith('arial.ttf');
    assert.match(resolveTextFontFile('Georgia', { platform: 'win32', exists }), /georgia\.ttf$/);
    assert.match(resolveTextFontFile('Unknown Font', { platform: 'win32', exists }), /arial\.ttf$/);
    assert.equal(resolveTextFontFile('Georgia', { platform: 'win32', exists: () => false }), null);
});

test('a text filter reads the words from a file, fades them and shows them only while the clip plays', () => {
    const filter = buildTextFilter({ start: 2, end: 6, size: 96, color: '#F6EEDD', position: 'center' }, { height: 1080, textFile: 'C:\\Temp\\t0.txt', fontFile: 'C:\\Windows\\Fonts\\georgia.ttf' });
    assert.match(filter, /^drawtext=fontfile='C\\:\/Windows\/Fonts\/georgia\.ttf':textfile='C\\:\/Temp\/t0\.txt':fontsize=96:fontcolor=0xF6EEDD/);
    assert.match(filter, /x=\(w-text_w\)\/2:y=\(h-text_h\)\/2/);
    assert.match(filter, /enable='between\(t,2,6\)'/);
    assert.match(filter, /alpha='if\(lt\(t,2\),0,/);
    const small = buildTextFilter({ start: 0, end: 3, size: 96, position: 'bottom-left' }, { height: 540, textFile: 'x.txt' });
    assert.match(small, /fontsize=48/);
    assert.match(small, /x=w\*0\.05:y=h-text_h-h\*0\.06/);
});

test('the words go into a text file untouched, apostrophes and accents included', () => {
    const files = writeTextFiles([{ content: "What We Don't Know" }, { content: 'Ayurveda: Beyond the Herbs' }]);
    assert.equal(fs.readFileSync(files.files[0], 'utf8'), "What We Don't Know");
    assert.equal(fs.readFileSync(files.files[1], 'utf8'), 'Ayurveda: Beyond the Herbs');
    files.cleanup();
    assert.equal(fs.existsSync(path.dirname(files.files[0])), false);
});

test('a transition kind the export cannot draw is planned as a cross fade of the same length', () => {
    const [a, b] = planTransitions([entry('a', 0, 8, { type: 'Dip to White', duration: 1 }), entry('b', 8, 16)]);
    assert.deepEqual([a.holdAfter, b.holdBefore, b.fadeIn], [0.5, 0.5, 1]);
});
