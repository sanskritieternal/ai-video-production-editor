import test from 'node:test';
import assert from 'node:assert/strict';
import { CONFLICT_RULES, KNOWLEDGE, KNOWLEDGE_KINDS, directorVocabulary, getKnowledge, knowledgeConflicts, knowledgeSummary, listKnowledge, resolveKnowledge, shotKnowledgePrompt } from './registry.ts';

test('every kind has entries, ids are unique inside a kind, and no alias points at two entries of the same kind', () => {
  for (const kind of KNOWLEDGE_KINDS) {
    const entries = listKnowledge(kind);
    assert.ok(entries.length >= 3, `${kind} has entries`);
    const ids = entries.map((entry) => entry.id);
    assert.equal(new Set(ids).size, ids.length, `${kind}: duplicate ids`);
    const names = new Map<string, string>();
    for (const entry of entries) {
      for (const name of [entry.id, entry.label, ...entry.aliases]) {
        const key = name.toLowerCase().replace(/[^a-z0-9]+/g, '');
        if (!key) continue;
        const owner = names.get(key);
        assert.ok(!owner || owner === entry.id, `${kind}: "${name}" names both ${owner} and ${entry.id}`);
        names.set(key, entry.id);
      }
    }
  }
});

test('the resolver finds an entry by id, label or alias, in any case and spacing; unknown text finds nothing', () => {
  assert.equal(resolveKnowledge('movement', 'Dolly In')?.id, 'dolly-in');
  assert.equal(resolveKnowledge('movement', 'dolly-in')?.id, 'dolly-in');
  assert.equal(resolveKnowledge('composition', 'Rule of thirds')?.id, 'rule_of_thirds');
  assert.equal(resolveKnowledge('composition', 'thirds')?.id, 'rule_of_thirds');
  assert.equal(resolveKnowledge('weather', 'DRIZZLE')?.id, 'light_rain');
  assert.equal(resolveKnowledge('shotType', 'Over The Shoulder')?.id, 'ots');
  assert.equal(resolveKnowledge('lens', '85mm Portrait')?.id, '85mm');
  assert.equal(resolveKnowledge('weather', 'no such weather'), undefined);
  assert.equal(resolveKnowledge('weather', ''), undefined);
  assert.equal(resolveKnowledge('weather', null), undefined);
});

test('every id used by a conflict rule exists in its library (a rule about a renamed or removed preset fails here)', () => {
  for (const rule of CONFLICT_RULES) {
    assert.ok(rule.message.length > 20, rule.id);
    for (const [kind, ids] of rule.when) for (const id of ids) assert.ok(getKnowledge(kind, id), `${rule.id}: ${kind} "${id}" is not in the library`);
  }
  assert.equal(new Set(CONFLICT_RULES.map((rule) => rule.id)).size, CONFLICT_RULES.length, 'rule ids are unique');
});

test('conflicts are found from ids or wordings, and a harmless combination has none', () => {
  const fisheye = knowledgeConflicts({ lens: 'fisheye-8', shotType: 'closeup' });
  assert.deepEqual(fisheye.map((c) => [c.id, c.severity]), [['fisheye-closeup', 'avoid']]);
  assert.deepEqual(knowledgeConflicts({ lens: '8mm Fisheye', shotType: 'Close Up' }).map((c) => c.id), ['fisheye-closeup']);
  assert.deepEqual(knowledgeConflicts({ shotType: 'tracking', movement: 'none' }).map((c) => c.id), ['static-camera-dynamic-move']);
  assert.deepEqual(knowledgeConflicts({ composition: 'symmetrical', shotType: 'dutch' }).map((c) => c.id), ['symmetry-dutch']);
  assert.deepEqual(knowledgeConflicts({ lens: '50mm', shotType: 'medium', lighting: 'golden', composition: 'rule_of_thirds', weather: 'clear' }), []);
  assert.deepEqual(knowledgeConflicts({}), []);
  assert.equal(knowledgeConflicts({ lens: 'fisheye-8' }).length, 0, 'one half of a rule is not a conflict');
});

test('the Director vocabulary is the whole library, not a shorter copy', () => {
  assert.deepEqual(directorVocabulary('shotType'), KNOWLEDGE.shotType.map((e) => e.id));
  assert.deepEqual(directorVocabulary('lighting'), KNOWLEDGE.lighting.map((e) => e.id));
  assert.ok(directorVocabulary('shotType').length >= 34 && directorVocabulary('lighting').length >= 39);
});

test('composition, weather and numbers add words to a prompt; a lens preset beats a typed focal length', () => {
  assert.deepEqual(shotKnowledgePrompt({}), []);
  assert.deepEqual(shotKnowledgePrompt({ compositionPresetId: 'leading_lines', weatherPresetId: 'fog' }), [
    'strong leading lines draw the eye to the subject', 'thick fog softening the distance',
  ]);
  assert.deepEqual(shotKnowledgePrompt({ focalLengthMm: 35, apertureStop: 1.8 }), ['shot on a 35mm lens', 'wide aperture f/1.8, shallow depth of field']);
  assert.deepEqual(shotKnowledgePrompt({ focalLengthMm: 35, lensPresetId: '85mm' }), [], 'the lens preset already says it');
  assert.deepEqual(shotKnowledgePrompt({ focalLengthMm: 35, lensPresetId: 'auto' }), ['shot on a 35mm lens']);
  assert.deepEqual(shotKnowledgePrompt({ apertureStop: 11 }), ['narrow aperture f/11, deep depth of field']);
  assert.deepEqual(shotKnowledgePrompt({ focalLengthMm: 5000, apertureStop: 0.1 }), [], 'out-of-range numbers are ignored');
  assert.deepEqual(shotKnowledgePrompt({ compositionPresetId: 'Rule of Thirds' }), ['composed on the rule of thirds, the subject placed on a third line'], 'a wording works too');
});

test('the summary counts every kind', () => {
  const summary = knowledgeSummary();
  assert.equal(summary.length, KNOWLEDGE_KINDS.length);
  assert.ok(summary.find((s) => s.kind === 'composition')!.withPrompt === KNOWLEDGE.composition.length);
  assert.ok(summary.find((s) => s.kind === 'movement')!.withPrompt > 10);
});

test('eyeline, screen side and focus distance add their words to the picture prompt, and their conflicts are found (Release 3)', () => {
  const words = shotKnowledgePrompt({ eyelinePresetId: 'direct', screenSideId: 'left', focusDistanceM: 0.5 });
  assert.deepEqual(words, ['looking straight into the lens', 'subject on the left side of the frame', 'focus on something very close, about 0.5 m from the camera']);
  assert.ok(shotKnowledgePrompt({ focusDistanceM: 3 })[0].includes('about 3 m'));
  assert.ok(shotKnowledgePrompt({ focusDistanceM: 80 })[0].includes('focus far away'));
  assert.deepEqual(shotKnowledgePrompt({ focusDistanceM: 5000 }), [], 'a value out of range is ignored');
  assert.equal(resolveKnowledge('eyeline', 'Looking Away')?.id, 'away');
  assert.equal(resolveKnowledge('screenSide', 'screen right')?.id, 'right');
  assert.deepEqual(knowledgeConflicts({ eyeline: 'direct', shotType: 'pov' }).map((c) => c.id), ['direct-eyeline-pov']);
  assert.deepEqual(knowledgeConflicts({ screenSide: 'center', composition: 'thirds' }).map((c) => c.id), ['center-side-rule-of-thirds']);
});

test('a video prompt gets the shot\'s framing and focus words once (audit B-019)', async () => {
  const { appendShotKnowledge } = await import('./registry.ts');
  const once = appendShotKnowledge('The detective turns.', { compositionPresetId: 'thirds', eyelinePresetId: 'away', focusDistanceM: 2 });
  assert.match(once, /^The detective turns\. Framing and focus: composed on the rule of thirds/);
  assert.match(once, /looking away from the camera/);
  assert.equal(appendShotKnowledge(once, { compositionPresetId: 'thirds', eyelinePresetId: 'away', focusDistanceM: 2 }), once.replace(/\.$/, '.'), 'words already in the prompt are not repeated');
  assert.equal(appendShotKnowledge('Plain.', {}), 'Plain.');
});

test('costume, prop, sound and cut libraries resolve by id, label and alias, and costume is checked against the weather (L-07)', () => {
  assert.equal(resolveKnowledge('costume', 'Trench Coat')?.id, 'trench_coat');
  assert.equal(resolveKnowledge('costume', 'flapper')?.id, 'period_1920s');
  assert.equal(resolveKnowledge('prop', 'treasure map')?.id, 'map_scroll');
  assert.equal(resolveKnowledge('sound', 'restaurant')?.id, 'crowd_murmur');
  assert.equal(resolveKnowledge('cut', 'crossfade')?.id, 'dissolve');
  for (const kind of ['costume', 'prop', 'sound', 'cut'] as const) assert.ok(listKnowledge(kind).every((entry) => entry.prompt), `${kind} entries all have words`);
  assert.deepEqual(knowledgeConflicts({ costume: 'summer linen', weather: 'snow' }).map((c) => c.id), ['linen-snow']);
});

test('the words of shot types, lights, cameras and lenses come from the shared phrase file the libraries also read (L-07)', async () => {
  const fs = await import('node:fs');
  for (const kind of ['shotType', 'lighting', 'camera', 'lens'] as const) {
    const withWords = listKnowledge(kind).filter((entry) => entry.prompt);
    assert.ok(withWords.length >= 8, `${kind} has words in the registry`);
  }
  // the asset-bound libraries no longer carry a literal phrase of their own
  for (const file of ['src/data/shotTypeData.ts', 'src/data/lightingData.ts', 'src/data/cameraData.ts']) {
    const text = fs.readFileSync(file, 'utf8');
    const literal = [...text.matchAll(/\bprompt:\s*(['"])(?!\1)/g)];
    assert.equal(literal.length, 0, `${file} still has a literal prompt phrase: it should read promptPhrases.ts`);
  }
  assert.equal(listKnowledge('shotType').find((e) => e.id === 'closeup')?.prompt, 'close-up shot, detailed facial features, emotional connection, shallow depth of field');
});

test('a clip gets the lens: the shot\'s own, else a typed focal length, else the project default', async () => {
  const { appendShotKnowledge, shotVideoLensWords } = await import('./registry.ts');
  const prompts: Record<string, string> = { '85mm': '85mm portrait lens', '24mm': '24mm wide lens' };
  const words = (shot: { lensPresetId?: string; focalLengthMm?: number }, project = '24mm') => shotVideoLensWords(shot, project, (id) => prompts[id]);
  assert.equal(words({ lensPresetId: '85mm', focalLengthMm: 35 }), '85mm portrait lens');
  assert.equal(words({}), '24mm wide lens');
  assert.equal(words({ lensPresetId: 'auto' }), '');
  assert.equal(words({ focalLengthMm: 35 }), '', 'the typed focal length wins over the project default');
  assert.equal(words({}, 'auto'), '');
  const sent = appendShotKnowledge('The detective turns.', { lensPresetId: '85mm' }, '85mm portrait lens');
  assert.equal(sent, 'The detective turns. Framing and focus: 85mm portrait lens.');
  assert.equal(appendShotKnowledge(sent, { lensPresetId: '85mm' }, '85mm portrait lens'), sent);
});
