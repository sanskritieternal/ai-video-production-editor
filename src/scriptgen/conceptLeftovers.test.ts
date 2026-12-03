// Plan 48, slice 3 (APP-272): framing choices, the scale note, the notes switch, a prop's leave-out line and a place's coverage zones.
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseProjectPackage } from '../services/projectPackage.ts';
import { bibleJsonSchema, bibleOf, mergeAiSection, withBible } from './bible.ts';
import { packageOf } from './shots.ts';
import { scriptedRun } from './testRun.ts';

const files = (run: ReturnType<typeof scriptedRun>) => { const f = packageOf(run); return [{ name: '3_Production_Bible.md', text: f.bible }, { name: '4_Script.txt', text: f.script }, { name: '5_Shots.md', text: f.shots }]; };

test('the package carries the framing choices, the scale note, the notes switch, a leave-out line and coverage zones, and the importer reads them', () => {
  const run = scriptedRun();
  const bible = bibleOf(run);
  const meera = bible.characters.find((c) => c.id === 'CH-MEERA')!;
  Object.assign(meera.fields, { baseReferenceMode: 'neutral', characterPerspective: 'full_body', characterBackground: 'white', scaleReferenceNote: 'a head shorter than the door frame', useNotesInPrompts: 'true' });
  bible.places[0].coverageZones = 'the parapet; the stair door';
  bible.props[0].leaveOut = 'any text, any hands';
  const text = packageOf(withBible(run, bible)).bible;
  assert.match(text, /^scaleReferenceNote: a head shorter than the door frame$/m);
  assert.match(text, /\| `coverageZones` \|/);
  assert.match(text, /\| `leaveOut` \|/);
  const parsed = parseProjectPackage(files(withBible(run, bible)));
  const ref = (name: string) => parsed.references.find((r) => r.name === name) as Record<string, unknown>;
  assert.equal(ref('Meera').baseReferenceMode, 'neutral');
  assert.equal(ref('Meera').perspective, 'full_body');
  assert.equal(ref('Meera').background, 'white');
  assert.equal(ref('Meera').scaleReferenceNote, 'a head shorter than the door frame');
  assert.equal(ref('Meera').useNotesInPrompts, true);
  assert.deepEqual(ref('Rooftop').environmentCoverageZones, ['the parapet', 'the stair door']);
  assert.equal(ref('The Kite').leaveOut, 'any text, any hands');
  assert.deepEqual(parsed.warnings.filter((w) => /baseReferenceMode|characterPerspective|characterBackground|useNotesInPrompts/.test(w)), []);
});

test('without these fields the tables keep their old columns', () => {
  const text = packageOf(scriptedRun()).bible;
  assert.ok(!text.includes('coverageZones') && !text.includes('`leaveOut`'));
});

test('a value outside the app\'s lists is said by the importer', () => {
  const run = scriptedRun();
  const bible = bibleOf(run);
  Object.assign(bible.characters.find((c) => c.id === 'CH-MEERA')!.fields, { characterPerspective: 'three_quarter', characterBackground: 'pink', baseReferenceMode: 'costume', useNotesInPrompts: 'maybe' });
  const parsed = parseProjectPackage(files(withBible(run, bible)));
  for (const key of ['characterPerspective', 'characterBackground', 'baseReferenceMode', 'useNotesInPrompts']) assert.ok(parsed.warnings.some((w) => w.includes(key)), key);
});

test('the bible draft keeps the framing choices to the app\'s lists, zones to eight short names and a leave-out line', () => {
  assert.ok(JSON.stringify(bibleJsonSchema('characters')).includes('"characterPerspective"'));
  assert.ok(JSON.stringify(bibleJsonSchema('places')).includes('"coverageZones"'));
  const run = scriptedRun();
  const chars = mergeAiSection(bibleOf(run), 'characters', { characters: [{ name: 'Ravi', kind: 'person', description: 'A boy of 9.', prompt: 'a boy', baseReferenceMode: 'Neutral', characterPerspective: 'three quarter', characterBackground: 'white', scaleReferenceNote: 'small', useNotesInPrompts: 'true' }] }, run.brief);
  const ravi = chars.bible.characters.find((c) => c.fields.name === 'Ravi')!;
  assert.deepEqual([ravi.fields.baseReferenceMode, ravi.fields.characterPerspective, ravi.fields.characterBackground, ravi.fields.useNotesInPrompts, ravi.fields.scaleReferenceNote], ['neutral', 'auto', 'white', '', 'small']);
  assert.ok(chars.ignored.some((l) => /characterPerspective "three_quarter"/.test(l)));
  const places = mergeAiSection(bibleOf(run), 'places', { places: [{ name: 'Market', description: 'd', prompt: 'p', timeOfDay: 'day', coverageZones: 'a; b; a; c; d; e; f; g; h; i; j' }] }, run.brief);
  assert.equal(places.bible.places.find((p) => p.name === 'Market')!.coverageZones, 'a; b; c; d; e; f; g; h');
  const props = mergeAiSection(bibleOf(run), 'props', { props: [{ name: 'Lamp', type: 'prop', description: 'd', prompt: 'a brass lamp', leaveOut: 'any text' }] }, run.brief);
  assert.equal(props.bible.props.find((p) => p.name === 'Lamp')!.leaveOut, 'any text');
});
