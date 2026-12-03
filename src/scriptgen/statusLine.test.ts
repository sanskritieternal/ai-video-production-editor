// APP-245: the status line of the Script Generator pages (what the Library holds, where the runs stand, who answers the AI steps).
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { aiText, libraryText, modelText, plural, runsText, statusLineText, statusSegments, type StatusInput } from './statusLine.ts';
import { RUN_STATES, RUN_STATE_WORDS } from './runList.ts';

const here = (path: string) => new URL(path, import.meta.url);

const input = (over: Partial<StatusInput> = {}): StatusInput => ({
  niches: 27, structures: 22, styles: 100, music: 8, extras: 6,
  runs: [{ approved: [] }, { approved: [1, 2, 3, 4, 5, 6, 7] }, { approved: [1, 2, 3, 4, 5, 6, 7] }, { approved: [1, 2] }],
  settings: { aiRoute: 'app' },
  model: { description: 'Gemini API · Studio Gemini model · API', available: true },
  ...over,
});

test('plural says 1 niche and 27 niches', () => {
  assert.equal(plural(1, 'niche'), '1 niche');
  assert.equal(plural(0, 'niche'), '0 niches');
  assert.equal(plural(27, 'niche'), '27 niches');
  assert.equal(plural(2, 'run'), '2 runs');
});

test('the Library text lists the five kinds, with singular and plural words', () => {
  assert.equal(libraryText(input()), '27 niches, 22 structures, 100 visual styles, 8 music styles, 6 extras');
  assert.equal(libraryText(input({ niches: 1, structures: 1, styles: 1, music: 1, extras: 1 })), '1 niche, 1 structure, 1 visual style, 1 music style, 1 extra');
  assert.equal(libraryText(input({ niches: 0, structures: 3 })), '0 niches, 3 structures, 100 visual styles, 8 music styles, 6 extras');
});

test('an empty Library says so and says where to fill it', () => {
  const text = libraryText({ niches: 0, structures: 0, styles: 0, music: 0, extras: 0 });
  assert.match(text, /^empty/);
  assert.match(text, /Generator settings/);
});

test('the runs text counts each state that has a run, in the order of the Runs page', () => {
  assert.equal(runsText(input().runs), '4 runs: 1 draft, 1 in progress, 2 imported');
  assert.equal(runsText([{ approved: [1, 2, 3, 4, 5] }]), '1 run: 1 package approved');
  assert.equal(runsText([{ approved: [] }]), '1 run: 1 draft');
});

test('no runs reads as no runs yet, never as zero counts', () => {
  assert.equal(runsText([]), 'no runs yet');
});

test('every run state of the Runs page has a word, so no run is left out of the line', () => {
  assert.deepEqual(Object.keys(RUN_STATE_WORDS).sort(), RUN_STATES.map((state) => state.key).sort());
  const states = [[], [1], [1, 2, 3, 4], [1, 2, 3, 4, 5], [1, 2, 3, 4, 5, 6, 7]].map((approved) => ({ approved }));
  const total = runsText(states).match(/(\d+) run/);
  assert.equal(total?.[1], '5');
  assert.equal(runsText(states), '5 runs: 1 draft, 2 in progress, 1 package approved, 1 imported');
});

test('the model text drops the kind of connection and keeps the provider and the model', () => {
  assert.equal(modelText('Gemini API · Studio Gemini model · API'), 'Gemini API · Studio Gemini model');
  assert.equal(modelText('Codex · CLI selected model · CLI agent'), 'Codex · CLI selected model');
  assert.equal(modelText('Local server · llama3 · Local'), 'Local server · llama3');
  assert.equal(modelText('Only one part'), 'Only one part');
  assert.equal(modelText('Two · parts'), 'Two · parts');
  assert.equal(modelText(''), '');
});

test('the AI route names the app model with its model, or says what is missing', () => {
  assert.deepEqual(aiText({ aiRoute: 'app' }, { description: 'Gemini API · Studio Gemini model · API', available: true }), { text: 'App model (Gemini API · Studio Gemini model)', warn: false });
  const missing = aiText({ aiRoute: 'app' }, { description: 'Gemini API · Studio Gemini model · API', available: false, reason: 'Add a Gemini API key in Settings.' });
  assert.equal(missing.warn, true);
  assert.equal(missing.text, 'App model (Gemini API · Studio Gemini model), not ready: Add a Gemini API key in Settings.');
});

test('an older save without a route, or null settings, means the app model', () => {
  assert.match(aiText({}, input().model).text, /^App model/);
  assert.match(aiText(null, input().model).text, /^App model/);
  assert.match(aiText(undefined, input().model).text, /^App model/);
});

test('the agent route does not ask the app model whether it is ready', () => {
  const route = aiText({ aiRoute: 'mcp' }, { description: 'Gemini API · Studio Gemini model · API', available: false, reason: 'Add a Gemini API key in Settings.' });
  assert.equal(route.warn, false);
  assert.match(route.text, /^MCP agent/);
  assert.doesNotMatch(route.text, /not ready/);
});

test('the three segments come in the order of the mockup, and the plain line joins them', () => {
  const segments = statusSegments(input());
  assert.deepEqual(segments.map((segment) => segment.key), ['library', 'runs', 'ai']);
  assert.deepEqual(segments.map((segment) => segment.label), ['Library', 'Runs', 'AI route']);
  assert.equal(statusLineText(segments), 'Library: 27 niches, 22 structures, 100 visual styles, 8 music styles, 6 extras · Runs: 4 runs: 1 draft, 1 in progress, 2 imported · AI route: App model (Gemini API · Studio Gemini model)');
  assert.ok(segments.every((segment) => !segment.warn));
  assert.equal(statusSegments(input({ model: { description: 'x · y · z', available: false, reason: 'r' } }))[2].warn, true);
});

test('the status line is on all four pages of the group, and the two nav descriptions name what the mockup said', () => {
  for (const page of ['RunsWorkspace', 'WizardWorkspace', 'LibraryWorkspace', 'SettingsWorkspace']) {
    const source = readFileSync(here(`../workspaces/script-generator/${page}.tsx`), 'utf8');
    assert.match(source, /<StatusLine library=\{library\} \/>/, `${page} shows the status line`);
  }
  const nav = readFileSync(here('../config/workspaceNav.ts'), 'utf8');
  assert.match(nav, /id: 'SCRIPT_GEN_LIBRARY'[^\n]*music styles/, 'the Library description lists music styles');
  assert.match(nav, /id: 'SCRIPT_GEN_SETTINGS'[^\n]*AI/, 'the Generator settings description mentions the AI route');
});
