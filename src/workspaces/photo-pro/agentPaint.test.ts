import test from 'node:test';
import assert from 'node:assert/strict';
import { MAX_AGENT_POINTS, MAX_AGENT_STROKES, brushPixels, parseColour, parsePaintTool, parsePoints, parseStrokes, strokeSteps } from './agentPaint.ts';

const doc = { width: 200, height: 100 };

test('points are fractions of the picture unless units are pixels', () => {
  assert.deepEqual(parsePoints([[0.5, 0.5], [1, 0]], doc, false, 1), [{ x: 100, y: 50 }, { x: 200, y: 0 }]);
  assert.deepEqual(parsePoints([[10, 20]], doc, true, 1), [{ x: 10, y: 20 }]);
  assert.throws(() => parsePoints([[0.1, 0.1], [0.2, 0.2]], doc, false, 3), /at least 3/);
  assert.throws(() => parsePoints([['a', 1]], doc, false, 1), /\[x, y\] numbers/);
});

test('brush size is a share of the long side, pixels above 1, with a default', () => {
  assert.equal(brushPixels(0.1, doc, false, 0.02), 20);
  assert.equal(brushPixels(30, doc, false, 0.02), 30);
  assert.equal(brushPixels(undefined, doc, false, 0.02), 4);
  assert.equal(brushPixels(9999, doc, true, 0.02), 200);
});

test('strokes take their own settings over the call settings', () => {
  const strokes = parseStrokes({ color: 'FF0000', opacity: 50, strokes: [{ points: [[0, 0]] }, { points: [[1, 1]], color: '#00ff00', opacity: 0.2 }] }, doc, 'brush');
  assert.equal(strokes[0].color, '#ff0000');
  assert.equal(strokes[0].opacity, 0.5);
  assert.equal(strokes[1].color, '#00ff00');
  assert.equal(strokes[1].opacity, 0.2);
  assert.equal(parseStrokes({ strokes: [{ points: [[0, 0]] }] }, doc, 'burn')[0].flow, 0.25);
});

test('one call has a limit of strokes and points', () => {
  const one = { points: [[0, 0]] };
  assert.throws(() => parseStrokes({ strokes: [] }, doc, 'brush'), /strokes is required/);
  assert.throws(() => parseStrokes({ strokes: Array(MAX_AGENT_STROKES + 1).fill(one) }, doc, 'brush'), /strokes per call/);
  const long = { points: Array(MAX_AGENT_POINTS / 2 + 1).fill([0, 0]) };
  assert.throws(() => parseStrokes({ strokes: [long, long] }, doc, 'brush'), /points per call/);
});

test('bad colours and tools are refused', () => {
  assert.equal(parseColour(undefined), null);
  assert.throws(() => parseColour('red'), /#rrggbb/);
  assert.equal(parsePaintTool(undefined), 'brush');
  assert.throws(() => parsePaintTool('smudge'), /tool must be one of/);
});

test('stroke steps end on the target point', () => {
  const steps = strokeSteps({ x: 0, y: 0 }, { x: 100, y: 0 }, 10);
  assert.equal(steps.length, 20);
  assert.deepEqual(steps[steps.length - 1], { x: 100, y: 0 });
});
