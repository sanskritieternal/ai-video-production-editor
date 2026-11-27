import test from 'node:test';
import assert from 'node:assert/strict';
import { checkConsent, lockVoice, type CharacterVoiceProfile } from './characterVoice.ts';
import {
  VOICE_EXPORT_FORMAT, VoiceImportError, buildVoiceExport, exportFileName, importNotes, parseVoiceExport, planVoiceImport, resolveVoiceImport,
} from './voiceExport.ts';

const at = '2026-11-21T00:00:00.000Z';
const edge = lockVoice({ engine: 'edge', voice: 'hi-IN-SwaraNeural', rate: 10, pitch: -5, volume: 0 }, {}, at);
const cloned = lockVoice(
  { engine: 'elevenlabs', voice: 'eleven-meera', rate: 0, pitch: 0, volume: 0 },
  { clone: { provider: 'elevenlabs', voiceId: 'eleven-meera', sampleCount: 3, sampleSeconds: 42, requiresVerification: false, libraryMatch: false }, consent: checkConsent('agreed', 'Asha Patel', at).consent },
  at,
);
const designed = lockVoice(
  { engine: 'elevenlabs', voice: 'designed-1', rate: 0, pitch: 0, volume: 0 },
  { design: { provider: 'elevenlabs', voiceId: 'designed-1', description: 'A warm woman in her sixties with a soft accent.' }, consent: checkConsent('synthetic', '', at).consent },
  at,
);
const characters = [
  { id: 'c1', name: 'Ravi', type: 'character', voiceProfile: edge },
  { id: 'c2', name: 'Meera Sharma', type: 'character', voiceProfile: cloned },
  { id: 'c3', name: 'Asha', type: 'character', voiceProfile: designed },
  { id: 'c4', name: 'Kiran', type: 'character' },
];

test('a file holds the name and the whole voice profile of each character that has one, and nothing else', () => {
  const text = buildVoiceExport(characters, at);
  const json = JSON.parse(text);
  assert.deepEqual([json.format, json.version, json.exportedAt], [VOICE_EXPORT_FORMAT, 1, at]);
  assert.deepEqual(json.voices.map((entry: { name: string }) => entry.name), ['Ravi', 'Meera Sharma', 'Asha'], 'Kiran has no voice');
  assert.deepEqual(json.voices[1].profile, cloned);
  assert.match(text, /Asha Patel/, 'the consent keeps the name of the person who agreed');
  assert.doesNotMatch(text, /sk-|api[_-]?key/i, 'no keys');
  assert.equal(exportFileName(at), 'character-voices-2026-11-21.json');
});

test('a file reads back exactly what was written', () => {
  const parsed = parseVoiceExport(buildVoiceExport(characters, at));
  assert.deepEqual(parsed.entries.map((entry) => entry.name), ['Ravi', 'Meera Sharma', 'Asha']);
  assert.deepEqual(parsed.entries.map((entry) => entry.profile), [edge, cloned, designed]);
  assert.deepEqual(parsed.skipped, []);
  assert.equal(parsed.exportedAt, at);
  assert.equal(parseVoiceExport('﻿' + buildVoiceExport(characters, at)).entries.length, 3, 'a byte order mark is fine');
  assert.deepEqual(parseVoiceExport(buildVoiceExport([], at)).entries, []);
});

test('two characters with the same name give one voice, and a character without a name or voice is left out', () => {
  const json = JSON.parse(buildVoiceExport([
    { name: 'Ravi', voiceProfile: edge }, { name: ' ravi ', voiceProfile: cloned }, { name: '', voiceProfile: edge }, { name: 'Mute' },
  ], at));
  assert.deepEqual(json.voices.map((entry: { name: string }) => entry.name), ['Ravi']);
  assert.equal(json.voices[0].profile.engine, 'edge', 'the first one is kept');
});

test('a file that is not a character voices file is refused with a sentence', () => {
  const refused = (text: string, pattern: RegExp) => assert.throws(() => parseVoiceExport(text), (error: unknown) => error instanceof VoiceImportError && pattern.test(error.message));
  refused('not json at all', /not valid JSON/);
  refused('[]', /not a character voices file from this editor/);
  refused(JSON.stringify({ format: 'something-else', version: 1, voices: [] }), /not a character voices file from this editor/);
  refused(JSON.stringify({ format: VOICE_EXPORT_FORMAT, version: 2, voices: [] }), /newer version/);
  refused(JSON.stringify({ format: VOICE_EXPORT_FORMAT, voices: [] }), /newer version/);
  refused('x'.repeat(2_000_001), /too large/);
});

test('an entry that cannot be read is skipped and listed; the others still come in', () => {
  const parsed = parseVoiceExport(JSON.stringify({
    format: VOICE_EXPORT_FORMAT, version: 1,
    voices: [
      { name: 'Ravi', profile: edge }, { profile: edge }, { name: 'Broken', profile: { engine: 'nonsense', voice: 'x' } }, { name: 'NoProfile' }, null,
      { name: 'Clamped', profile: { engine: 'edge', voice: 'en-US-AriaNeural', rate: 900, pitch: 0, volume: 0, lockedAt: at } },
    ],
  }));
  assert.deepEqual(parsed.entries.map((entry) => entry.name), ['Ravi', 'Clamped']);
  assert.equal(parsed.entries[1].profile.rate, 100, 'numbers are kept in range');
  assert.deepEqual(parsed.skipped, ['Voice 2: it has no name.', 'Broken: its voice could not be read.', 'NoProfile: its voice could not be read.', 'Voice 5: it has no name.']);
  const many = parseVoiceExport(JSON.stringify({ format: VOICE_EXPORT_FORMAT, version: 1, voices: Array.from({ length: 205 }, (_, i) => ({ name: 'C' + i, profile: edge })) }));
  assert.equal(many.entries.length, 200);
  assert.match(many.skipped[0], /Only the first 200 voices are read; 5 more are left out/);
});

test('what a file cannot promise is said for each engine', () => {
  assert.deepEqual(importNotes(edge), []);
  assert.match(importNotes(cloned)[0], /only in the account that made it/);
  assert.match(importNotes(lockVoice({ engine: 'windows', voice: 'Zira', rate: 0, pitch: 0, volume: 0 }))[0], /installed on this computer/);
  assert.match(importNotes(lockVoice({ engine: 'custom', voice: '', rate: 0, pitch: 0, volume: 0 }))[0], /same server/);
  const unverified: CharacterVoiceProfile = { ...cloned, clone: { ...cloned.clone!, requiresVerification: true } };
  assert.equal(importNotes(unverified).length, 2);
});

test('a voice goes to the character with the same name, never to one that only starts with it', () => {
  const entries = parseVoiceExport(buildVoiceExport(characters, at)).entries;
  const project = [
    { id: 'p1', name: ' RAVI ', type: 'character' },
    { id: 'p2', name: 'meera sharma', type: 'character', voiceProfile: edge },
    { id: 'p3', name: 'Asha Rao', type: 'character' },
    { id: 'p4', name: 'Sunset', type: 'environment' },
  ];
  const rows = planVoiceImport(entries, project);
  assert.deepEqual(rows.map((row) => [row.entry.name, row.matchId, row.ambiguous, row.replaces]), [
    ['Ravi', 'p1', false, null],
    ['Meera Sharma', 'p2', false, 'Edge · Swara (speed +10%, pitch -5 Hz)'],
    ['Asha', null, false, null],
  ]);
  assert.equal(rows[1].notes.length, 1);
  const twins = planVoiceImport([entries[0]], [{ id: 'a', name: 'Ravi' }, { id: 'b', name: 'ravi' }]);
  assert.deepEqual([twins[0].matchId, twins[0].ambiguous], [null, true]);
});

test('the voices to apply follow the choices, and two voices for one character are a conflict', () => {
  const entries = parseVoiceExport(buildVoiceExport(characters, at)).entries;
  const project = [{ id: 'p1', name: 'Ravi' }, { id: 'p2', name: 'Meera Sharma' }, { id: 'p3', name: 'Asha Rao' }];
  const rows = planVoiceImport(entries, project);
  let result = resolveVoiceImport(rows);
  assert.deepEqual(result.assignments.map((entry) => [entry.name, entry.characterId]), [['Ravi', 'p1'], ['Meera Sharma', 'p2']]);
  assert.deepEqual(result.conflicts, []);
  result = resolveVoiceImport(rows, { 2: 'p3' });
  assert.deepEqual(result.assignments.map((entry) => entry.characterId), ['p1', 'p2', 'p3'], 'Asha\'s voice goes to Asha Rao when chosen');
  result = resolveVoiceImport(rows, { 0: null });
  assert.deepEqual(result.assignments.map((entry) => entry.name), ['Meera Sharma'], 'a skipped row is not applied');
  result = resolveVoiceImport(rows, { 2: 'p1' });
  assert.deepEqual(result.conflicts, [0, 2]);
  assert.deepEqual(result.assignments.map((entry) => entry.name), ['Meera Sharma'], 'nothing is applied for the two that want Ravi');
  assert.equal(result.assignments[0].profile, entries[1].profile);
});

test('a reference voice goes into the voices file as numbers only, and comes back from it', async () => {
  const { makeReference } = await import('./voiceReference.ts');
  const { withReference } = await import('./characterVoice.ts');
  const made = makeReference({ embedding: Array.from({ length: 512 }, (_, i) => Math.sin(i * 0.2) + 0.3), seconds: 7, label: 'Ravi, the actor' }, at);
  assert.ok(made.ok);
  if (!made.ok) return;
  const file = buildVoiceExport([{ name: 'Ravi', voiceProfile: withReference(edge, made.reference) }, { name: 'Maya', voiceProfile: edge }], at);
  assert.match(JSON.parse(file).note, /fingerprint of a voice \(numbers\), never a recording/);
  const parsed = parseVoiceExport(file);
  assert.deepEqual(parsed.entries.find((entry) => entry.name === 'Ravi')?.profile.reference, made.reference);
  assert.equal(parsed.entries.find((entry) => entry.name === 'Maya')?.profile.reference, undefined);
  assert.equal(file.includes('data:audio'), false);
});
