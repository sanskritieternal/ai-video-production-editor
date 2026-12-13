import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { DEFAULT_DRIFT_METRICS, describeDriftReport, findLookDrift, frameStats, MIN_SHOTS_FOR_DRIFT, type FrameStats } from './filmLookDrift.ts';
import { hubLogicFileNames } from '../workspaces/project-hub/hubSource.ts';

const flat = (r: number, g: number, b: number, width = 20, height = 20): Uint8ClampedArray => {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i += 1) { data[i * 4] = r; data[i * 4 + 1] = g; data[i * 4 + 2] = b; data[i * 4 + 3] = 255; }
  return data;
};

const hubWithPhases = () => {
  const dir = new URL('../workspaces/project-hub/', import.meta.url);
  const files = [new URL('../workspaces/ProjectHubWorkspace.tsx', import.meta.url), ...readdirSync(dir).filter((name) => /Phase\.tsx$/.test(name)).map((name) => new URL(name, dir)), ...hubLogicFileNames().map((name) => new URL(name, dir))];
  return files.map((url) => readFileSync(url, 'utf8').replace(/\r\n/g, '\n')).join('\n');
};
test('a flat grey picture has no contrast, no warmth and no colour (APP-150, part 4)', () => {
  const s = frameStats(flat(100, 100, 100), 20, 20);
  assert.ok(Math.abs(s.luma - 100) < 0.01);
  assert.ok(s.contrast < 0.01);
  assert.equal(s.warmth, 0);
  assert.equal(s.saturation, 0);
  assert.ok(Math.abs(s.corners - 1) < 0.01);
});

test('warm and cool pictures read as warm and cool, and a saturated one reads as colourful', () => {
  assert.ok(frameStats(flat(200, 120, 60), 20, 20).warmth > 100);
  assert.ok(frameStats(flat(60, 120, 200), 20, 20).warmth < -100);
  assert.ok(frameStats(flat(255, 0, 0), 20, 20).saturation > 0.99);
});

test('dark corners give a corner ratio well under 1, and a half dark half bright picture has contrast', () => {
  const w = 40; const h = 40; const data = flat(200, 200, 200, w, h);
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
    const dx = Math.min(x, w - 1 - x); const dy = Math.min(y, h - 1 - y);
    if (dx < 6 && dy < 6) { const i = (y * w + x) * 4; data[i] = data[i + 1] = data[i + 2] = 20; }
  }
  assert.ok(frameStats(data, w, h).corners < 0.3);
  const split = flat(0, 0, 0, 20, 20);
  for (let i = 0; i < 200; i += 1) { split[i * 4] = split[i * 4 + 1] = split[i * 4 + 2] = 255; }
  assert.ok(frameStats(split, 20, 20).contrast > 100);
});

test('empty or short pixel data gives neutral numbers instead of an error', () => {
  assert.deepEqual(frameStats(new Uint8ClampedArray(0), 0, 0), { luma: 0, contrast: 0, warmth: 0, saturation: 0, corners: 1 });
  assert.deepEqual(frameStats(new Uint8ClampedArray(8), 20, 20), { luma: 0, contrast: 0, warmth: 0, saturation: 0, corners: 1 });
});

// Numbers measured on real VEO Studio pictures of one night street (2026-12-02): four with the same look, one black and white.
const real = (luma: number, contrast: number, warmth: number, saturation: number, corners: number): FrameStats => ({ luma, contrast, warmth, saturation, corners });
const sameLook = [real(91.07, 58.64, 75.32, 0.56, 1.26), real(86.52, 57.8, 70.05, 0.54, 1.09), real(84.87, 57.04, 67.61, 0.53, 1.1), real(82.74, 55.94, 64.65, 0.52, 1.11)];

test('pictures of one look do not stand out from each other', () => {
  const report = findLookDrift(sameLook.map((stats, i) => ({ shot: i + 1, stats })));
  assert.equal(report.enough, true);
  assert.deepEqual(report.findings, []);
  assert.match(describeDriftReport(report), /none stands out/);
});

test('a black and white picture among colour pictures is called out, with plain reasons', () => {
  const frames = [...sameLook.map((stats, i) => ({ shot: i + 1, stats })), { shot: 5, stats: real(73.78, 56.41, 0.75, 0.06, 0.22) }];
  const report = findLookDrift(frames);
  assert.equal(report.findings.length, 1);
  assert.equal(report.findings[0].shot, 5);
  assert.ok(report.findings[0].reasons.includes('much less colourful than the rest'));
  assert.ok(report.findings[0].reasons.includes('much cooler than the rest'));
  assert.match(describeDriftReport(report), /Shot 5: /);
});

test('a much warmer picture is called out, and brightness alone is not compared by default', () => {
  const warm = real(90, 57, 120, 0.56, 1.1);
  const report = findLookDrift([...sameLook.map((stats, i) => ({ shot: i + 1, stats })), { shot: 9, stats: warm }]);
  assert.deepEqual(report.findings.map((f) => f.shot), [9]);
  assert.deepEqual(report.findings[0].reasons, ['much warmer than the rest']);
  const dark = findLookDrift([...sameLook.map((stats, i) => ({ shot: i + 1, stats })), { shot: 9, stats: real(20, 57, 68, 0.55, 1.1) }]);
  assert.deepEqual(dark.findings, [], 'a darker scene is not a colour drift');
  // Asked for, brightness is compared too.
  const asked = findLookDrift([...sameLook.map((stats, i) => ({ shot: i + 1, stats })), { shot: 9, stats: real(5, 57, 68, 0.55, 1.1) }], undefined, [...DEFAULT_DRIFT_METRICS, 'luma']);
  assert.equal(asked.findings[0]?.reasons[0], 'much darker than the rest');
});

test('with too few pictures nothing is compared and the line says so', () => {
  const few = findLookDrift(sameLook.slice(0, MIN_SHOTS_FOR_DRIFT - 1).map((stats, i) => ({ shot: i + 1, stats })));
  assert.equal(few.enough, false);
  assert.deepEqual(few.findings, []);
  assert.match(describeDriftReport(few), /at least 4 are needed/);
  assert.match(describeDriftReport(findLookDrift([])), /Only 0 pictures/);
});

test('the app wires the drift check: a button under the film look and the measuring function for the tool', () => {
  const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  assert.match(hubWithPhases(), /<FilmLookDriftCheck shots=\{shotPrompts\.map\(\(s\) => \(\{ shot: s\.shot, imageUrl: s\.imageUrl \}\)\)\} \/>/);
  assert.match(read('../App.tsx'), /measureFrame: measureImageFrame,/);
  assert.match(read('../components/FilmLookDriftCheck.tsx'), /findLookDrift\(frames\)/);
});
