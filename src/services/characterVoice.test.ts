import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CONSENT_ANSWERS, checkConsent, describeConsent, describeProfile, findCharacterForSpeaker, lockVoice, normalizeName, profileSettings, profileUnusableReason,
  legacyVoicePatch, migrateCharacterVoices, profileFromLegacyFields, sanitizeProfile, summarizeVoices, voiceForShot, withoutVoice, voiceForSpeaker, type CharacterVoiceProfile,
} from './characterVoice.ts';

const NOW = '2026-11-21T10:00:00.000Z';
const edge = (extra: Partial<CharacterVoiceProfile> = {}): CharacterVoiceProfile => ({ ...lockVoice({ engine: 'edge', voice: 'hi-IN-SwaraNeural', rate: 0, pitch: 0, volume: 0 }, {}, NOW), ...extra });

test('cloning needs an answer, and "not agreed" or "not sure" stops it', () => {
  assert.equal(checkConsent('', '').ok, false);
  assert.match(checkConsent(null, '').message!, /whose voice/);
  const refused = checkConsent('not-agreed', 'Ravi');
  assert.equal(refused.ok, false);
  assert.match(refused.message!, /only copied with the agreement/);
  // The stop answer covers "not sure" too, and every answer is offered once.
  assert.ok(CONSENT_ANSWERS.find((answer) => answer.id === 'not-agreed')!.label.includes('not sure'));
  assert.deepEqual(CONSENT_ANSWERS.map((answer) => answer.id), ['own', 'agreed', 'synthetic', 'not-agreed']);
});

test('own and AI-made voices are allowed; a person who agreed must be named', () => {
  assert.deepEqual(checkConsent('own', '', NOW), { ok: true, consent: { basis: 'own', at: NOW } });
  assert.deepEqual(checkConsent('synthetic', '', NOW), { ok: true, consent: { basis: 'synthetic', at: NOW } });
  assert.match(checkConsent('agreed', ' ').message!, /name of the person/);
  assert.match(checkConsent('agreed', 'R').message!, /name of the person/);
  const agreed = checkConsent('agreed', '  Ravi   Sharma ', NOW);
  assert.deepEqual(agreed, { ok: true, consent: { basis: 'agreed', person: 'Ravi Sharma', at: NOW } });
  assert.equal(describeConsent(agreed.consent), 'Ravi Sharma agreed');
  assert.equal(describeConsent({ basis: 'own', at: NOW }), 'Own voice');
  assert.equal(describeConsent({ basis: 'synthetic', at: NOW }), 'AI-made voice');
  assert.equal(describeConsent(undefined), '');
});

test('locking pins the engine, voice and settings, and reads back as the same settings', () => {
  const profile = lockVoice({ engine: 'edge', voice: 'hi-IN-SwaraNeural', rate: 10, pitch: -5, volume: 0 }, {}, NOW);
  assert.deepEqual(profile, { engine: 'edge', voice: 'hi-IN-SwaraNeural', rate: 10, pitch: -5, volume: 0, lockedAt: NOW });
  assert.deepEqual(profileSettings(profile), { engine: 'edge', voice: 'hi-IN-SwaraNeural', rate: 10, pitch: -5, volume: 0 });
  assert.equal(describeProfile(profile), 'Edge · Swara (speed +10%, pitch -5 Hz)');
  assert.equal(describeProfile(edge()), 'Edge · Swara');
  assert.equal(describeProfile(lockVoice({ engine: 'gemini', voice: 'Kore', rate: 0, pitch: 0, volume: 0 })), 'Gemini · Kore');
  assert.equal(describeProfile(lockVoice({ engine: 'custom', voice: '', rate: 0, pitch: 0, volume: 0 })), 'Server · default voice');
  const cloned = lockVoice({ engine: 'elevenlabs', voice: 'abc123', rate: 0, pitch: 0, volume: 0 }, {
    clone: { provider: 'elevenlabs', voiceId: 'abc123', sampleCount: 2, sampleSeconds: 40, requiresVerification: false, libraryMatch: false },
    consent: { basis: 'own', at: NOW },
  }, NOW);
  assert.equal(describeProfile(cloned), 'ElevenLabs · cloned voice');
  assert.equal(cloned.consent?.basis, 'own');
});

test('a cloned voice that needs verification, or an empty ElevenLabs voice, is not used', () => {
  const clone = { provider: 'elevenlabs' as const, voiceId: 'v1', sampleCount: 1, sampleSeconds: 20, requiresVerification: true, libraryMatch: false };
  assert.match(profileUnusableReason(lockVoice({ engine: 'elevenlabs', voice: 'v1', rate: 0, pitch: 0, volume: 0 }, { clone }))!, /verified/);
  assert.match(profileUnusableReason(lockVoice({ engine: 'elevenlabs', voice: ' ', rate: 0, pitch: 0, volume: 0 }))!, /empty/);
  assert.equal(profileUnusableReason(edge()), null);
  assert.equal(profileUnusableReason(lockVoice({ engine: 'elevenlabs', voice: 'v1', rate: 0, pitch: 0, volume: 0 }, { clone: { ...clone, requiresVerification: false } })), null);
});

test('a saved profile is cleaned: unknown engines are dropped, numbers clamped, odd extras ignored', () => {
  assert.equal(sanitizeProfile(null), undefined);
  assert.equal(sanitizeProfile('x'), undefined);
  assert.equal(sanitizeProfile({ engine: 'nope', voice: 'a' }), undefined);
  const clean = sanitizeProfile({ engine: 'edge', voice: 'en-US-AriaNeural', rate: 900, pitch: -900, volume: 'x', lockedAt: NOW, extra: 'ignored', consent: { basis: 'agreed', person: ' Asha ', at: NOW }, clone: { provider: 'other', voiceId: 'v' } });
  assert.deepEqual(clean, { engine: 'edge', voice: 'en-US-AriaNeural', rate: 100, pitch: -50, volume: 0, lockedAt: NOW, consent: { basis: 'agreed', person: 'Asha', at: NOW } });
  const withClone = sanitizeProfile({ engine: 'elevenlabs', voice: 'v1', lockedAt: NOW, clone: { provider: 'elevenlabs', voiceId: 'v1', sampleCount: 3, sampleSeconds: 61.4, requiresVerification: 'yes', libraryMatch: true } });
  assert.deepEqual(withClone?.clone, { provider: 'elevenlabs', voiceId: 'v1', sampleCount: 3, sampleSeconds: 61, requiresVerification: false, libraryMatch: true });
  assert.equal(sanitizeProfile({ engine: 'edge', consent: { basis: 'not-agreed', at: NOW } })?.consent, undefined);
  assert.deepEqual(sanitizeProfile(edge()), edge());
});

test('names are compared without case, punctuation or extra spaces', () => {
  assert.equal(normalizeName('  Dr.  RAVI '), 'dr ravi');
  assert.equal(normalizeName('राधा'), 'राधा');
  assert.equal(normalizeName(''), '');
});

test('a script speaker finds the character: same name, or the first name when only one fits', () => {
  const people = [
    { id: 'c1', name: 'Ravi Sharma', type: 'character', voiceProfile: edge() },
    { id: 'c2', name: 'Asha', type: 'character' },
    { id: 'c3', name: 'Ravi Kumar', type: 'character' },
    { id: 'e1', name: 'Garden', type: 'environment' },
    { id: 'c4', name: 'राधा', type: 'character', voiceProfile: edge() },
  ];
  assert.equal(findCharacterForSpeaker('Asha', people)?.id, 'c2');
  assert.equal(findCharacterForSpeaker(' asha ', people)?.id, 'c2');
  assert.equal(findCharacterForSpeaker('Ravi Sharma', people)?.id, 'c1');
  assert.equal(findCharacterForSpeaker('Ravi', people), null, 'two Ravis: not guessed');
  assert.equal(findCharacterForSpeaker('Sharma', people), null, 'only the first word counts');
  assert.equal(findCharacterForSpeaker('Garden', people), null, 'only characters speak');
  assert.equal(findCharacterForSpeaker('राधा', people)?.id, 'c4');
  assert.equal(findCharacterForSpeaker('', people), null);
  const first = [{ id: 'c1', name: 'Ravi Sharma', type: 'character' }, { id: 'c2', name: 'Asha', type: 'character' }];
  assert.equal(findCharacterForSpeaker('Ravi', first)?.id, 'c1');
  assert.equal(findCharacterForSpeaker('Ravi', [...first, { id: 'c9', name: 'Ravi', type: 'character' }])?.id, 'c9', 'an exact name wins over a first name');
});

test('only a character with a usable locked voice gives a voice for a speaker or a shot', () => {
  const clone = { provider: 'elevenlabs' as const, voiceId: 'v1', sampleCount: 1, sampleSeconds: 20, requiresVerification: true, libraryMatch: false };
  const people = [
    { id: 'c1', name: 'Ravi', type: 'character', voiceProfile: edge() },
    { id: 'c2', name: 'Asha', type: 'character' },
    { id: 'c3', name: 'Mira', type: 'character', voiceProfile: lockVoice({ engine: 'elevenlabs', voice: 'v1', rate: 0, pitch: 0, volume: 0 }, { clone }) },
  ];
  assert.equal(voiceForSpeaker('Ravi', people)?.profile.voice, 'hi-IN-SwaraNeural');
  assert.equal(voiceForSpeaker('Asha', people), null);
  assert.equal(voiceForSpeaker('Mira', people), null, 'waiting for verification');
  assert.equal(voiceForSpeaker('Nobody', people), null);
  assert.equal(voiceForShot('c1', people)?.character.name, 'Ravi');
  assert.equal(voiceForShot('c2', people), null);
  assert.equal(voiceForShot('c3', people), null);
  assert.equal(voiceForShot(undefined, people), null);
  assert.equal(voiceForShot('missing', people), null);
});

test('the summary for agents names the voice and consent but never a voice id', () => {
  const people = [
    {
      id: 'c1', name: 'Ravi', type: 'character',
      voiceProfile: lockVoice({ engine: 'elevenlabs', voice: 'secret-voice-id', rate: 0, pitch: 0, volume: 0 }, { clone: { provider: 'elevenlabs', voiceId: 'secret-voice-id', sampleCount: 2, sampleSeconds: 30, requiresVerification: false, libraryMatch: false }, consent: { basis: 'agreed', person: 'Ravi', at: NOW } }),
    },
    { id: 'c2', name: 'Asha', type: 'character' },
    { id: 'p1', name: 'Lamp', type: 'prop' },
  ];
  const summary = summarizeVoices(people);
  assert.deepEqual(summary, [
    { id: 'c1', name: 'Ravi', locked: true, voice: 'ElevenLabs · cloned voice', engine: 'elevenlabs', cloned: true, consent: 'Ravi agreed', unusable: undefined },
    { id: 'c2', name: 'Asha', locked: false },
  ]);
  assert.ok(!JSON.stringify(summary).includes('secret-voice-id'));
});

test('a voice designed from a description is described, kept and read back from a saved project', () => {
  const consent = checkConsent('synthetic', '', '2026-11-21T00:00:00.000Z').consent;
  const designed = lockVoice(
    { engine: 'elevenlabs', voice: 'new-voice', rate: 0, pitch: 0, volume: 0 },
    { design: { provider: 'elevenlabs', voiceId: 'new-voice', description: 'A warm woman in her sixties with a soft accent.' }, consent },
    '2026-11-21T00:00:00.000Z',
  );
  assert.equal(describeProfile(designed), 'ElevenLabs · designed voice');
  assert.equal(describeConsent(designed.consent), 'AI-made voice');
  assert.equal(profileUnusableReason(designed), null);
  assert.deepEqual(sanitizeProfile(JSON.parse(JSON.stringify(designed))), designed);
  const read = sanitizeProfile({ ...designed, design: { provider: 'elevenlabs', voiceId: 'v', description: 'x'.repeat(2000) } });
  assert.equal(read!.design!.description.length, 1000);
  assert.equal(sanitizeProfile({ ...designed, design: { provider: 'other', voiceId: 'v' } })!.design, undefined);
  assert.equal(sanitizeProfile({ ...designed, design: { provider: 'elevenlabs', voiceId: '' } })!.design, undefined);
  assert.equal(sanitizeProfile({ ...designed, design: 'no' })!.design, undefined);
  assert.equal(lockVoice({ engine: 'edge', voice: 'hi-IN-SwaraNeural', rate: 0, pitch: 0, volume: 0 }).design, undefined);
});

test('a locked ElevenLabs voice keeps its speech model, and other engines never carry one', () => {
  const v3 = lockVoice({ engine: 'elevenlabs', voice: 'abc', rate: 0, pitch: 0, volume: 0, model: 'eleven_v3' }, {}, '2026-11-21T00:00:00.000Z');
  assert.equal(v3.model, 'eleven_v3');
  assert.deepEqual(profileSettings(v3), { engine: 'elevenlabs', voice: 'abc', rate: 0, pitch: 0, volume: 0, model: 'eleven_v3' });
  assert.equal(describeProfile(v3), 'ElevenLabs · abc (model eleven_v3)');
  assert.deepEqual(sanitizeProfile(JSON.parse(JSON.stringify(v3))), v3);
  const plain = lockVoice({ engine: 'elevenlabs', voice: 'abc', rate: 0, pitch: 0, volume: 0 }, {}, '2026-11-21T00:00:00.000Z');
  assert.equal('model' in plain, false);
  assert.deepEqual(profileSettings(plain), { engine: 'elevenlabs', voice: 'abc', rate: 0, pitch: 0, volume: 0 });
  assert.equal('model' in lockVoice({ engine: 'edge', voice: 'hi-IN-SwaraNeural', rate: 0, pitch: 0, volume: 0, model: 'eleven_v3' }), false);
  assert.equal(sanitizeProfile({ ...v3, engine: 'edge', voice: 'hi-IN-SwaraNeural' })!.model, undefined);
  assert.equal(sanitizeProfile({ ...v3, model: 'x'.repeat(300) })!.model!.length, 100);
  assert.equal(sanitizeProfile({ ...v3, model: 3 })!.model, undefined);
});

// ---- the reference voice kept with a locked voice ---------------------------------------------------------------------------------------------

test('a reference is kept with the locked voice, survives a replaced voice, and comes back from a saved project cleaned', async () => {
  const { makeReference } = await import('./voiceReference.ts');
  const { keepReference, withReference } = await import('./characterVoice.ts');
  const print = Array.from({ length: 512 }, (_, i) => Math.sin(i * 0.3) + 0.2);
  const made = makeReference({ embedding: print, seconds: 8, label: 'Ravi, take 3' }, NOW);
  assert.ok(made.ok);
  if (!made.ok) return;
  const locked = withReference(edge(), made.reference);
  assert.deepEqual(locked.reference, made.reference);
  assert.equal(describeProfile(locked), describeProfile(edge()), 'the reference does not change how the voice is described');
  // a replaced voice keeps it; one that already has its own does not take the old one
  const replaced = keepReference(locked, lockVoice({ engine: 'gemini', voice: 'Kore', rate: 0, pitch: 0, volume: 0 }, {}, NOW));
  assert.deepEqual([replaced.engine, replaced.reference], ['gemini', made.reference]);
  const own = withReference(edge(), { ...made.reference, label: 'newer' });
  assert.equal(keepReference(locked, own).reference?.label, 'newer');
  assert.equal(keepReference(undefined, edge()).reference, undefined);
  assert.equal(withReference(locked, null).reference, undefined, 'a reference is taken away with null');
  // saved and read back
  const back = sanitizeProfile(JSON.parse(JSON.stringify(locked)));
  assert.deepEqual(back?.reference, made.reference);
  assert.equal(sanitizeProfile({ ...locked, reference: { embedding: [1, 2], seconds: 5 } })?.reference, undefined, 'a reference with too few numbers is dropped, the voice stays');
  assert.equal(sanitizeProfile({ ...locked, reference: 'x' })?.engine, 'edge');
  // agents see that a reference exists, never the numbers
  const summary = summarizeVoices([{ id: 'c1', name: 'Ravi', voiceProfile: locked }, { id: 'c2', name: 'Maya', voiceProfile: edge() }]);
  assert.match(summary[0].reference || '', /Ravi, take 3, 8 s of speech/);
  assert.equal(summary[1].reference, undefined);
  assert.equal(JSON.stringify(summary).includes(String(print[1].toFixed(4))), false, 'the fingerprint is not in the summary');
});

test('the reference voices for the groups of a drift check are those of the characters the group names stand for', async () => {
  const { makeReference } = await import('./voiceReference.ts');
  const { referenceVoicesForGroups, withReference } = await import('./characterVoice.ts');
  const made = makeReference({ embedding: Array.from({ length: 512 }, (_, i) => Math.sin(i * 0.1) + 0.5), seconds: 6, label: 'actor' }, NOW);
  assert.ok(made.ok);
  if (!made.ok) return;
  const characters = [
    { id: 'c1', type: 'character', name: 'Ravi Sharma', voiceProfile: withReference(edge(), made.reference) },
    { id: 'c2', type: 'character', name: 'Maya', voiceProfile: edge() },
    { id: 'c3', type: 'character', name: 'Meera', voiceProfile: withReference(edge(), made.reference) },
    { id: 'c4', type: 'character', name: 'Meera Rao', voiceProfile: withReference(edge(), made.reference) },
  ];
  const found = referenceVoicesForGroups(['Ravi', 'Maya', 'Nobody', '', 'Meera'], characters);
  assert.deepEqual(Object.keys(found), ['Ravi', 'Meera'], 'the first word of a name counts, and an exact name wins over a longer one that starts with it; no reference, no such character and an empty name give none');
  assert.equal(found.Ravi.name, 'Ravi Sharma');
  assert.equal(found.Meera.name, 'Meera');
  assert.deepEqual(found.Ravi.embedding, made.reference.embedding);
  assert.deepEqual(referenceVoicesForGroups([], characters), {});
});

// ---- plan 55: the old ElevenLabs fields and locked voices

test('an old ElevenLabs id becomes a locked voice, with its model, and nothing is removed', () => {
  const people = [{ id: 'c1', type: 'character', name: 'Ravi', elevenLabsVoiceId: ' JBFqnCBsd6RMkjVDRZzb ', elevenLabsModelId: 'eleven_multilingual_v2', elevenLabsOutputFormat: 'mp3_44100_128' }];
  const [moved] = migrateCharacterVoices(people, NOW);
  assert.equal(moved.voiceProfile?.engine, 'elevenlabs');
  assert.equal(moved.voiceProfile?.voice, 'JBFqnCBsd6RMkjVDRZzb');
  assert.equal(moved.voiceProfile?.model, 'eleven_multilingual_v2');
  assert.equal(moved.voiceProfile?.lockedAt, NOW);
  assert.deepEqual([moved.voiceProfile?.rate, moved.voiceProfile?.pitch, moved.voiceProfile?.volume], [0, 0, 0]);
  assert.equal(moved.elevenLabsVoiceId, ' JBFqnCBsd6RMkjVDRZzb ', 'the old fields stay as they were');
  assert.equal(moved.elevenLabsOutputFormat, 'mp3_44100_128');
});

test('a character that already has a locked voice keeps it, whatever the old id says', () => {
  const locked = edge();
  const people = [{ id: 'c1', type: 'character', name: 'Maya', voiceProfile: locked, elevenLabsVoiceId: 'stale-id' }];
  const result = migrateCharacterVoices(people, NOW);
  assert.equal(result, people, 'nothing changed, so the same array comes back');
  assert.equal(result[0].voiceProfile, locked);
});

test('empty ids, other kinds of reference and characters without a voice are left alone', () => {
  const people = [
    { id: 'a', type: 'character', name: 'A', elevenLabsVoiceId: '   ' },
    { id: 'b', type: 'character', name: 'B' },
    { id: 'c', type: 'location', name: 'C', elevenLabsVoiceId: 'xyz' },
  ];
  assert.equal(migrateCharacterVoices(people, NOW), people);
});

test('a second run changes nothing', () => {
  const once = migrateCharacterVoices([{ id: 'c1', type: 'character', name: 'Ravi', elevenLabsVoiceId: 'abc' }], NOW);
  assert.equal(migrateCharacterVoices(once, '2027-01-01T00:00:00.000Z'), once);
  assert.equal(once[0].voiceProfile?.lockedAt, NOW);
});

test('a model without an id gives no voice, and a long id is cut to what the profile accepts', () => {
  assert.equal(profileFromLegacyFields({ elevenLabsModelId: 'eleven_multilingual_v2' }), undefined);
  assert.equal(profileFromLegacyFields({ elevenLabsVoiceId: 'x'.repeat(500) }, NOW)?.voice.length, 200);
  assert.equal(profileFromLegacyFields({ elevenLabsVoiceId: 'abc' }, NOW)?.model, undefined, 'no model means the default model');
});

test('a migrated voice survives sanitising, as it does when a project is opened', () => {
  const profile = profileFromLegacyFields({ elevenLabsVoiceId: 'abc', elevenLabsModelId: 'eleven_v3' }, NOW)!;
  assert.deepEqual(sanitizeProfile(profile), profile);
  assert.equal(profileUnusableReason(profile), null);
});

test('only an ElevenLabs lock writes the old voice id', () => {
  assert.deepEqual(legacyVoicePatch(lockVoice({ engine: 'elevenlabs', voice: ' abc ', rate: 0, pitch: 0, volume: 0 }, {}, NOW)), { elevenLabsVoiceId: 'abc' });
  assert.deepEqual(legacyVoicePatch(edge()), {});
  assert.deepEqual(legacyVoicePatch(lockVoice({ engine: 'elevenlabs', voice: '', rate: 0, pitch: 0, volume: 0 }, {}, NOW)), {});
});

test('removing a voice takes the old id with it, so it is not migrated back when the project is opened', () => {
  const person = { id: 'c1', type: 'character', name: 'Ravi', elevenLabsVoiceId: 'abc', elevenLabsModelId: 'eleven_v3', elevenLabsOutputFormat: 'mp3_44100_128' };
  const [migrated] = migrateCharacterVoices([person], NOW);
  assert.ok(migrated.voiceProfile);
  const cleared = withoutVoice(migrated);
  assert.equal('voiceProfile' in cleared, false);
  assert.equal('elevenLabsVoiceId' in cleared, false);
  assert.equal('elevenLabsModelId' in cleared, false);
  assert.equal(cleared.elevenLabsOutputFormat, 'mp3_44100_128');
  assert.equal(cleared.name, 'Ravi');
  const again = [cleared];
  assert.equal(migrateCharacterVoices(again, NOW), again, 'a second open gives the voice back to nobody');
});
