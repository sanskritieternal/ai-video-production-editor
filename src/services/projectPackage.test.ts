import test from 'node:test';
import assert from 'node:assert/strict';
import { applyProjectPackage, classifyPackageFile, parseProjectPackage, readKeyValues, readTables, summarizeProjectPackage } from './projectPackage.ts';
import type { ProjectPackageState } from './projectPackage.ts';

const BIBLE = `# Production Bible — The Eleventh Day

## 3. Project basics

\`\`\`
title: The Eleventh Day
logline: Why a household sets the rice aside.
directorPersona: None
selectedStyle: Classical Indian miniature painting, gold linework
productionFormat: explainer
\`\`\`

## 4. Universe

\`\`\`
universeName: The Eleventh Day
tone: reverent
magicSystem:
lookNotes: Never shown: gore.
\`\`\`

Glossary:

| \`term\` | \`meaning\` |
|---|---|
| tithi | Lunar day |

## 6. Places / Environments

| \`id\` (ENV-…) | \`name\` | \`description\` | \`prompt\` | \`environmentTimeOfDay\` |
|---|---|---|---|---|
| ENV-KITCHEN | Family Kitchen | A modest kitchen | modest kitchen, morning light | day |

## 7. Characters

\`\`\`
id: CH-NARRATOR
name: Narrator
description: Unseen narrator.
prompt: no visual; voice only
voiceNotes: Warm voice.
tags: narrator, voice
\`\`\`

\`\`\`
id: CH-DADI
name: Dadi
description: A grandmother of about seventy.
prompt: Indian grandmother, cream sari
consistencyLocks: cream sari; silver bun
baseReferenceMode: outfit
baseAge: 70
characterPerspective: full_body
characterBackground: natural
tags: family
elevenLabsVoiceId:
\`\`\`

## 8. Props & Products

| \`id\` (PROP-…) | type (prop/product) | \`name\` | \`description\` | \`prompt\` | \`propStatePrompt\` |
|---|---|---|---|---|---|
| PROP-BOWL | prop | Bowl of Rice | A brass bowl | brass bowl of rice | Shot 2: empty |

## 10. Director / Creative DNA

\`\`\`
directorMode: prestige
lightingIntent: golden
notes: Unhurried.
\`\`\`

## 13. Chapters / Batches

| \`name\` ("Chapter N: Title") | \`sceneRange\` start–end |
|---|---|
| Chapter 1: The Question | 1–2 |

## 14. Research sources

| \`url\` | \`title\` | \`tags\` |
|---|---|---|
| https://example.org/a | Source A | calendar, definition |

## 15. Marketing / extra deliverables

| \`category\` | \`name\` | \`linkedConceptIds\` | \`linkedShotNumbers\` | \`aspectRatio\` |
|---|---|---|---|---|
| thumbnail | Dadi at the lamp | CH-DADI | 2 | 16:9 |
`;

const SHOTS = `# Shots — The Eleventh Day

2 shots in 2 scenes.

\`\`\`
### Shot S01-01 — Scene 1

shot: 1
sceneNumber: 1
sceneShotNumber: 1
shotLabel: S01-01
sceneSlugline: INT. KITCHEN - MORNING
environment: ENV-KITCHEN
characters: CH-DADI
products: PROP-BOWL

# Storyboard
prompt: medium shot, grandmother setting aside a bowl of rice
description: |
  001 / S01-01 | 8s | medium
  ACTION: Dadi moves the bowl.
  AUDIO: Narrator in Hindi.
cameraAngle: Medium, eye level
shotTypePresetId:
cameraYaw / cameraPitch: 0 / 5
creativeDNAOverride: emotionalVector: tender, cameraBehavior: locked

# Filming
motionPrompt: Move in slowly.
cameraMovementPreset: Dolly In
voiceoverText: आज दादी ने चावल नहीं बनाए।
voiceCharacterId: CH-NARRATOR
speakerType: narrator
voiceoverDurationSeconds: 5.5
voiceChangerEnabled: false

# 14. Sources cited by this shot
https://example.org/b | Source B | story
\`\`\`

\`\`\`
### Shot S02-01 — Scene 2

shot: 2
sceneNumber: 2
environment: ENV-MISSING
characters:
prompt: the lamp flame
\`\`\`
`;

const SCRIPT = `INT. KITCHEN - MORNING
Dadi moves the bowl.

INT. KITCHEN - MORNING
The lamp flame.
`;

const emptyState = (): ProjectPackageState => ({
  storyBible: { title: '', script: '' } as ProjectPackageState['storyBible'],
  references: [],
  shotPrompts: [],
  sceneWall: null,
});

const FILES = [
  { name: '3_Production_Bible.md', text: BIBLE },
  { name: '4_Script.txt', text: SCRIPT },
  { name: '5_Shots.md', text: SHOTS },
  { name: '1_Brief.md', text: '# Brief — X\n\naudience: Hindi-speaking viewers\naspectRatio: 16:9\n' },
];

test('readKeyValues reads block values, empty values and combined keys', () => {
  const fields = readKeyValues(['a: one', 'b:', 'c: |', '  line 1', '  KEY: inside', 'x / y: 1 / 2', 'https://example.org | t']);
  assert.equal(fields.a, 'one');
  assert.equal(fields.b, '');
  assert.equal(fields.c, 'line 1\nKEY: inside');
  assert.equal(fields.x, '1');
  assert.equal(fields.y, '2');
  assert.equal('https' in fields, false);
});

test('readTables keys rows by the backticked header word', () => {
  const [rows] = readTables(['| `id` (ENV-…) | type (prop/product) | `name` |', '|---|---|---|', '| E1 | prop | Bowl |']);
  assert.deepEqual(rows, [{ id: 'E1', type: 'prop', name: 'Bowl' }]);
});

test('files are recognised by name, then by heading', () => {
  assert.equal(classifyPackageFile({ name: '5_Shots.md', text: '' }), 'shots');
  assert.equal(classifyPackageFile({ name: 'notes.md', text: '# Production Bible — X' }), 'bible');
  assert.equal(classifyPackageFile({ name: 'story.md', text: 'INT. ROOM - DAY\nShe waits.' }), 'script');
  assert.equal(classifyPackageFile({ name: 'readme.md', text: '# Something else' }), null);
});

test('a package is read into story, world, references and shots with codes turned into names', () => {
  const pkg = parseProjectPackage(FILES);
  assert.equal(pkg.story.title, 'The Eleventh Day');
  assert.equal(pkg.story.productionFormat, 'explainer');
  assert.equal(pkg.story.directorPersona, undefined, '"None" is empty');
  assert.equal(pkg.story.targetAudience, 'Hindi-speaking viewers');
  assert.equal(pkg.world.magicSystem, undefined, 'an empty value is left out');
  assert.deepEqual(pkg.world.glossary, [{ term: 'tithi', meaning: 'Lunar day' }]);
  assert.deepEqual(pkg.references.map((ref) => `${ref.type}:${ref.name}`), ['environment:Family Kitchen', 'character:Narrator', 'character:Dadi', 'prop:Bowl of Rice']);
  const dadi = pkg.references.find((ref) => ref.name === 'Dadi')!;
  assert.deepEqual(dadi.consistencyLocks, ['cream sari', 'silver bun']);
  assert.equal(dadi.baseAge, 70);
  assert.equal(dadi.perspective, 'full_body');
  assert.equal(pkg.references.find((ref) => ref.name === 'Narrator')!.voiceOnly, true);
  assert.deepEqual(pkg.reels, [{ name: 'Chapter 1: The Question', sceneStart: 1, sceneEnd: 2 }]);
  assert.deepEqual(pkg.researchSources.map((source) => source.url), ['https://example.org/a', 'https://example.org/b']);

  const [first, second] = pkg.shots;
  assert.equal(first.environment, 'Family Kitchen');
  assert.deepEqual(first.characters, ['Dadi']);
  assert.deepEqual(first.products, ['Bowl of Rice']);
  assert.equal(first.voiceCharacterName, 'Narrator');
  assert.equal(first.cameraPitch, 5);
  assert.equal(first.voiceoverDurationSeconds, 5.5);
  assert.equal(first.voiceChangerEnabled, false);
  assert.match(String(first.description), /ACTION: Dadi moves the bowl\.\nAUDIO/);
  assert.deepEqual(first.creativeDNAOverride, { emotionalVector: 'tender', cameraBehavior: 'locked' });
  assert.equal(first.shotTypePresetId, undefined);
  assert.equal(second.environment, undefined, 'an unknown code is not sent as a name');
  assert.deepEqual(second.characters, []);
  assert.ok(pkg.warnings.some((warning) => warning.includes('ENV-MISSING')));
});

test('an unrecognised file is reported, not guessed at', () => {
  const pkg = parseProjectPackage([{ name: 'readme.md', text: '# Hello' }]);
  assert.ok(pkg.warnings.some((warning) => warning.includes('readme.md')));
  assert.equal(pkg.shots.length, 0);
});

test('applying a package builds the project and links the voice by reference id', () => {
  const pkg = parseProjectPackage(FILES);
  const { state, report } = applyProjectPackage(emptyState(), pkg, { now: () => 1000 });
  assert.equal(report.createdReferences, 4);
  assert.deepEqual(report.skipped, []);
  assert.equal(state.storyBible.title, 'The Eleventh Day');
  assert.match(state.storyBible.script, /^INT\. KITCHEN/);
  assert.equal(state.storyBible.creativeDNA?.directorMode, 'prestige');
  assert.equal(state.storyBible.creativeDNA?.pacingMode, 'measured', 'unset DNA fields take the default');
  assert.equal(state.storyBible.worldbuilding?.glossary.length, 1);
  assert.equal(state.storyBible.researchSources?.length, 2);
  assert.equal(state.sceneWall?.reels?.[0].sceneRange.end, 2);
  const narrator = state.references.find((ref) => ref.name === 'Narrator')!;
  assert.equal(narrator.voiceOnly, true);
  assert.equal(state.shotPrompts.length, 2);
  assert.equal(state.shotPrompts[0].voiceCharacterId, narrator.id);
  assert.equal(state.shotPrompts[0].motionPrompt, 'Move in slowly.');
  const asset = state.storyBible.extraAssets!.assets[0];
  assert.deepEqual(asset.linkedConceptIds, [state.references.find((ref) => ref.name === 'Dadi')!.id]);
  assert.deepEqual(asset.linkedShotNumbers, [2]);
});

test('importing again keeps generated images and adds nothing twice', () => {
  const pkg = parseProjectPackage(FILES);
  const first = applyProjectPackage(emptyState(), pkg, { now: () => 1000 }).state;
  const withImages: ProjectPackageState = {
    ...first,
    references: first.references.map((ref) => (ref.name === 'Dadi' ? { ...ref, imageUrl: 'file:///dadi.png' } : ref)),
    shotPrompts: first.shotPrompts.map((shot) => (shot.shot === 1 ? { ...shot, imageUrl: 'file:///s1.png' } : shot)),
  };
  const summary = summarizeProjectPackage(pkg, withImages);
  assert.equal(summary.newReferences, 0);
  assert.equal(summary.updatedReferences, 4);
  assert.equal(summary.missingReferenceImages, 2, 'the kitchen and the bowl; the narrator is never shown');
  assert.equal(summary.missingShotImages, 1);
  const { state, report } = applyProjectPackage(withImages, pkg, { now: () => 2000 });
  assert.equal(report.createdReferences, 0);
  assert.equal(state.references.length, 4);
  assert.equal(state.references.find((ref) => ref.name === 'Dadi')!.imageUrl, 'file:///dadi.png');
  assert.equal(state.shotPrompts[0].imageUrl, 'file:///s1.png');
  assert.equal(state.storyBible.researchSources?.length, 2);
  assert.equal(state.sceneWall?.reels?.length, 1);
  assert.equal(state.storyBible.extraAssets?.assets.length, 1);
  assert.equal(state.storyBible.scriptRevisions, undefined, 'an unchanged script makes no revision');
});

test('a changed script keeps the old one as a revision', () => {
  const pkg = parseProjectPackage(FILES);
  const base = emptyState();
  base.storyBible.script = 'INT. OLD - DAY';
  const { state } = applyProjectPackage(base, pkg, { now: () => 1000 });
  assert.equal(state.storyBible.scriptRevisions?.[0].script, 'INT. OLD - DAY');
  assert.equal(summarizeProjectPackage(pkg, base).replacesScript, true);
});

test('a shots file with preset names is read as ids, and unknown presets are warned about in the preview', () => {
  const shots = '# Shots\n\n## Shot 1\n\n```\nshot: 1\nprompt: Wide of the quay\ncameraMovementPreset: Dolly In\nlensPresetId: 24mm Wide\n```\n\n## Shot 2\n\n```\nshot: 2\nprompt: Close on the rope\ncameraPresetId: Panavision XL\n```\n';
  const pkg = parseProjectPackage([{ name: 'shots.md', text: shots }]);
  assert.equal(pkg.shots[0].cameraMovementPreset, 'dolly-in');
  assert.equal(pkg.shots[0].lensPresetId, '24mm');
  assert.equal(pkg.shots[1].cameraPresetId, 'Panavision XL');
  assert.ok(pkg.warnings.some((warning) => /cameraPresetId "Panavision XL" matches no preset \(shot 2\)/.test(warning)));
});

test('"none" as a camera movement is the No Movement preset, not an empty field', () => {
  const block = (shot: number, movement: string) => ['## Shot ' + shot, '', '```', 'shot: ' + shot, 'prompt: A still frame', 'lensPresetId: none', ...(movement ? ['cameraMovementPreset: ' + movement] : []), '```', ''].join(String.fromCharCode(10));
  const text = ['# Shots', '', block(1, 'none'), block(2, 'No Movement'), block(3, '')].join(String.fromCharCode(10));
  const pkg = parseProjectPackage([{ name: 'shots.md', text }]);
  assert.equal(pkg.shots[0].cameraMovementPreset, 'none');
  assert.equal(pkg.shots[1].cameraMovementPreset, 'none');
  // Left out of the file: still not set.
  assert.equal(pkg.shots[2].cameraMovementPreset, undefined);
  // For other fields "none" keeps meaning "empty".
  assert.equal(pkg.shots[0].lensPresetId, undefined);
  assert.equal(pkg.warnings.filter((warning) => warning.includes('matches no preset')).length, 0);
});
