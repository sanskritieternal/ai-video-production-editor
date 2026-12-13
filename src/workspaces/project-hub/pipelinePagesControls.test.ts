/**
 * Plan 96 stage 5: Script, World and Concept got the calm parts (setup chips; Concept also an action bar and a
 * folded image setup). Every control these pages had before must still be in the source. A lost control fails here.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const read = (path: string) => readFileSync(fileURLToPath(new URL(path, import.meta.url)), 'utf8').replace(/\r\n/g, '\n');
const script = read('./ScriptPhase.tsx');
const concept = read('./ConceptPhase.tsx');
const world = read('../../components/ProjectWorldbuildingPanel.tsx');

const mustHave = (name: string, source: string, texts: string[]) => {
  for (const text of texts) assert.ok(source.includes(text), `${name}: lost control or text: ${text}`);
};

test('Script keeps every control of its bar and its inspector, and shows setup chips', () => {
  mustHave('Script', script, [
    'aria-label="Script mode"', 'Editor', 'AI Writer', 'script-page__stats', 'Choose a text connection for this project', 'aria-label="Project text provider"', 'Use global setting',
    'Saved with this project without credentials.', 'scriptFileInputRef', '<PackageImportButton', 'handleOneClickSceneWallPdfImport', 'scriptImageInputRef', 'pdfMoodboardInputRef',
    'handleSuggestNextBeats', 'handleAnalyzeScriptQuality', 'handleAnalyzeScript', 'Analyze Script', 'Extract characters, locations and assets from the script',
    'Story Bible', 'Project Title', 'Director Persona', 'Persona import, stacks and custom prompt', 'Project group and subgroup', 'setStyleTab', 'setShowPresets', 'Moodboard', 'setShowMoodboard',
  ]);
  mustHave('Script', script, ['<SetupChips chips={setupChips}', 'open={bibleOpen}', 'open={moodboardOpen}']);
  assert.equal(script.split('app-primary').length - 1, 1, 'the Script bar has one filled main button');
});

test('Concept keeps its bar buttons, its image setup and its areas', () => {
  mustHave('Concept', concept, [
    '<ActionBar title="Concept & Casting"', 'Write All Prompts', 'handleGenerateAllPrompts', '<BatchControls batch={conceptBatch}', 'Next: Storyboard', 'handleGenerateStoryboard',
    'VEO job status', 'getVeoStudioJobSummary', '<AspectRatioPicker', '{styleRefsButton}', 'Model:', 'setReferenceImageModel', 'setIsReferenceModelDropdownOpen', 'setImageSize',
    'LoRA:', 'LoRA URL (optional)', 'setReferenceLoraScale', 'Suggested Styles:', 'Concept Areas', 'Characters', 'Environments', 'Props', 'Products', 'Brand Kit',
  ]);
  mustHave('Concept', concept, ['<SetupChips chips={setupChips}', 'open={setupOpen}']);
  // the image setup sits in a folded drawer, but stays mounted so a picked model and size are never lost
  const drawer = concept.slice(concept.indexOf('<details className="ck-setup__drawer"'), concept.indexOf('</details>', concept.indexOf('<details className="ck-setup__drawer"')));
  for (const tag of ['<AspectRatioPicker', '{styleRefsButton}', 'setReferenceImageModel', 'LoRA URL (optional)']) assert.ok(drawer.includes(tag), `${tag} must be inside the image setup drawer`);
});

test('World keeps its sections, readiness, navigation and template controls, and shows setup chips', () => {
  mustHave('World', world, [
    'aria-label="World sections"', 'ready</span>', 'title="Universe, map, factions and places"', 'onBack', 'onOpenConcept', 'Next: {nextLabel}', 'Readiness',
    'Browse templates', 'Clear world', 'At a glance', 'World rules, magic and history', 'onSuggestLore',
  ]);
  mustHave('World', world, ['<SetupChips chips={[', "label: 'Template'", "label: 'Looks'", "label: 'Script'"]);
  assert.equal(world.split('wb-btn--primary" onClick={onNext}').length - 1, 1, 'the World bar has one filled main button');
});
