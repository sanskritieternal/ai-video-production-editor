// C-009: a niche's camera bans and required disclaimers, read from its own lines and checked on the shots and the script.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { disclaimerShare, forbiddenMoves, missingDisclaimerNotes, nicheMoveFindings, requiredDisclaimers } from './nicheCompliance.ts';
import { scriptIssues, scriptOf, withScript } from './script.ts';
import { buildShotsPrompt, emptyDraft, shotsIssues, shotsOf, withShots, type ShotsAiContext } from './shots.ts';
import { ctx, scriptedRun } from './testRun.ts';
import type { Niche, Run } from './types.ts';

const seed = JSON.parse(readFileSync(new URL('./seed/librarySeed.json', import.meta.url), 'utf8')) as { niches: Niche[] };
const nicheOf = (id: string): Niche => seed.niches.find((niche) => niche.id === id)!;

test('Meditation bans orbit, handheld and camera-shake for every shot; Sanatan bans them for a deity only', () => {
  const meditation = forbiddenMoves(nicheOf('Meditation'));
  assert.ok(meditation.some((ban) => !ban.deityOnly && ['orbit', 'handheld', 'camera-shake'].every((id) => ban.moves.includes(id))), JSON.stringify(meditation));
  const sanatan = forbiddenMoves(nicheOf('Sanatan'));
  assert.ok(sanatan.length > 0);
  assert.ok(sanatan.every((ban) => ban.deityOnly), 'every Sanatan ban is about a deity');
  assert.ok(sanatan.some((ban) => ban.moves.includes('orbit') && ban.moves.includes('camera-shake') && ban.moves.includes('handheld')));
  assert.deepEqual(forbiddenMoves(nicheOf('General_Knowledge')), [], 'a niche with no camera ban has none');
  assert.deepEqual(forbiddenMoves(null), []);
});

test('a shot that uses a banned move gets a note; a deity-only ban ignores a shot with no deity; a second move counts', () => {
  const meditation = nicheOf('Meditation');
  const notes = nicheMoveFindings(meditation, [
    { label: 'S01-01', moves: ['orbit', ''], deity: false },
    { label: 'S01-02', moves: ['dolly-in', 'handheld'], deity: false },
    { label: 'S01-03', moves: ['dolly-in', 'none'], deity: false },
  ]);
  assert.equal(notes.length, 2);
  assert.match(notes[0], /^S01-01: the Meditation niche rules out "orbit" here/);
  assert.match(notes[1], /^S01-02: .*"handheld"/);
  const sanatan = nicheOf('Sanatan');
  assert.deepEqual(nicheMoveFindings(sanatan, [{ label: 'S02-01', moves: ['orbit', ''], deity: false }]), [], 'no deity in frame: the temple may be circled');
  const deity = nicheMoveFindings(sanatan, [{ label: 'S02-02', moves: ['orbit', ''], deity: true }]);
  assert.equal(deity.length, 1);
  assert.match(deity[0], /a deity is in frame/);
});

test('the shots step lists the niche move ban as a warning on a shot with a deity in frame, and not on the same move without one', () => {
  let run: Run = scriptedRun();
  run = { ...run, snapshots: { ...run.snapshots, niche: nicheOf('Sanatan') } };
  const script = scriptOf(run);
  const scenes = script.scenes.map((scene, index) => (index === 0 ? { ...scene, characters: ['DV-SHIVA'] } : scene));
  run = withScript(run, { ...script, scenes });
  const draft = { ...emptyDraft(), prompt: 'a shrine at dawn', movement: 'orbit' };
  run = withShots(run, { ...shotsOf(run), drafts: { ...shotsOf(run).drafts, '0.1': draft, '1.1': { ...draft } } });
  const found = shotsIssues(run, ctx).filter((issue) => /niche rules out/.test(issue.text));
  assert.equal(found.length, 1, JSON.stringify(found));
  assert.equal(found[0].level, 'warning');
  assert.match(found[0].text, /^S01-01: /);
});

test('required disclaimers: Meditation, Ayurveda and Health quote theirs; Cartoon (only when) and Sanatan (closes with) are left out', () => {
  for (const id of ['Meditation', 'Ayurveda', 'Health_Medicine']) assert.equal(requiredDisclaimers(nicheOf(id)).length, 1, id);
  assert.match(requiredDisclaimers(nicheOf('Ayurveda'))[0].text, /not a substitute for consultation with a qualified healthcare provider/);
  assert.deepEqual(requiredDisclaimers(nicheOf('Cartoon')), []);
  assert.deepEqual(requiredDisclaimers(nicheOf('Sanatan')), []);
});

test('the narration carries the disclaimer when 70 in 100 of its words are used; otherwise the script step warns', () => {
  const text = requiredDisclaimers(nicheOf('Health_Medicine'))[0].text;
  assert.equal(disclaimerShare(text, `Ask your doctor. ${text}`), 1);
  assert.ok(disclaimerShare(text, 'Sleep is a quiet, good thing for everyone.') < 0.3);
  assert.deepEqual(missingDisclaimerNotes(nicheOf('Health_Medicine'), ''), [], 'no narration yet: no note');
  const base: Run = scriptedRun();
  const run: Run = { ...base, snapshots: { ...base.snapshots, niche: nicheOf('Health_Medicine') } };
  const found = scriptIssues(run).filter((issue) => /asks for a disclaimer/.test(issue.text));
  assert.equal(found.length, 1);
  assert.equal(found[0].level, 'warning');
  const script = scriptOf(run);
  const closing = { ...script, scenes: script.scenes.map((scene, index) => (index === script.scenes.length - 1 ? { ...scene, lines: [...scene.lines, { speaker: 'NARRATOR (V.O.)', text: text }] } : scene)) };
  assert.equal(scriptIssues(withScript(run, closing)).filter((issue) => /asks for a disclaimer/.test(issue.text)).length, 0);
});

test('the niche\x27s must and never lines reach the shots prompt (a niche with none adds nothing)', () => {
  const meditation = nicheOf('Meditation');
  const prompt = buildShotsPrompt(scriptedRun(), 0, { niche: meditation } as ShotsAiContext);
  assert.match(prompt, /Meditation niche: what every shot must do and must never do:/);
  assert.ok(prompt.includes(`- Never: ${meditation.sections.never[0]}`));
  assert.ok(prompt.includes(`- Must: ${meditation.sections.must[0]}`));
  const bare = buildShotsPrompt(scriptedRun(), 0, { niche: { ...meditation, sections: { ...meditation.sections, must: [], never: [] } } } as ShotsAiContext);
  assert.doesNotMatch(bare, /must do and must never do/);
});
