// APP-276: three things the import used to do quietly. A wrong shot id was stored and ignored by the editor with no word; one wrong Creative DNA
// value made the whole shot fail after the import; and a section 7 table drew a message that said outfits were not imported at all.
import test from 'node:test';
import assert from 'node:assert/strict';
import { applyProjectPackage, parseProjectPackage, type ProjectPackageState } from './projectPackage.ts';

const shots = (lines: string) => `# Shots\n\n\`\`\`\n### Shot S001-01 — Scene 1\n\nshot: 1\nprompt: a lamp\n${lines}\n\`\`\`\n`;
const parse = (lines: string) => parseProjectPackage([{ name: '5_Shots.md', text: shots(lines) }]);
const emptyState = () => ({ storyBible: { logline: '', characters: [], plotBeats: '', script: '' } as never, references: [], shotPrompts: [], sceneWall: null }) as unknown as ProjectPackageState;

test('a camera-feel id, a second movement or a persona the app does not have is said, with what is allowed', () => {
  const { warnings } = parse('focusStyle: dreamy\ncameraStability: wobbly\ncameraPace: ludicrous\ncameraMovementPreset2: warp\ndirectorPersonaOverride: nobody');
  for (const word of ['focusStyle "dreamy"', 'cameraStability "wobbly"', 'cameraPace "ludicrous"', 'cameraMovementPreset2 "warp"', 'directorPersonaOverride "nobody"']) assert.ok(warnings.some((w) => w.includes(word)), word);
  assert.ok(warnings.find((w) => w.includes('focusStyle'))!.includes('shallow'), 'the allowed ids are named');
});

test('known ids, "none", an empty value and a custom movement draw no warning', () => {
  const { warnings } = parse('focusStyle: shallow\ncameraStability: none\ncameraPace: slow\ncameraMovementPreset: dolly-in\ncameraMovementPreset2: tilt-down\ndirectorPersonaOverride: warm-adventure');
  assert.deepEqual(warnings.filter((w) => /is not/.test(w)), []);
  assert.deepEqual(parse('cameraMovementPreset2: custom-movement-abc123').warnings.filter((w) => /cameraMovementPreset2/.test(w)), []);
});

test('a persona that the package defines is accepted', () => {
  const bible = '# Production Bible — T\n\n## 10. Director / Creative DNA\n\n```\ndirectorMode: intimate\n```\n\nCustom personas:\n\n| `id` | `label` | `summary` | `prompt` |\n|---|---|---|---|\n| quiet-observer | Quiet Observer | still | Long still takes. |\n';
  const parsed = parseProjectPackage([{ name: '3_Production_Bible.md', text: bible }, { name: '5_Shots.md', text: shots('directorPersonaOverride: quiet-observer') }]);
  assert.deepEqual(parsed.warnings.filter((w) => /directorPersonaOverride/.test(w)), []);
});

test('one wrong Creative DNA value is said and left out; the shot and the right values still import', () => {
  const parsed = parse('creativeDNAOverride: pacingMode: urgent, cameraBehavior: sleepy, mood: x');
  assert.ok(parsed.warnings.some((w) => w.includes('"cameraBehavior: sleepy"') && w.includes('left out')));
  assert.ok(parsed.warnings.some((w) => w.includes('"mood: x"')));
  assert.deepEqual((parsed.shots[0] as Record<string, unknown>).creativeDNAOverride, { pacingMode: 'urgent' });
  const { state, report } = applyProjectPackage(emptyState(), parsed);
  assert.equal(state.shotPrompts.length, 1);
  assert.equal(report.skipped.filter((s) => /Shot 1/.test(s)).length, 0);
  assert.deepEqual(state.shotPrompts[0].creativeDNAOverride, { pacingMode: 'urgent' });
});

test('a table in section 7 is said to be unread and the message names the outfits line', () => {
  const bible = '# Production Bible — T\n\n## 7. Characters\n\n| `name` | `description` | `prompt` |\n|---|---|---|\n| Meera | d | p |\n';
  const { warnings } = parseProjectPackage([{ name: '3_Production_Bible.md', text: bible }]);
  const said = warnings.find((w) => /Section 7 has a table/.test(w));
  assert.ok(said && /outfits: Name = what is worn/.test(said));
  assert.ok(!warnings.some((w) => /Outfits are not imported yet/.test(w)));
});
