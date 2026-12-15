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
  mustHave('Script', script, ['<SetupChips chips={setupChips}', 'aria-label="Story, look and moodboard"', "selectInspTab('story')", "selectInspTab('art')", "selectInspTab('film')", "selectInspTab('moodboard')"]);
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
  const drawerStart = concept.indexOf('data-automation-id="concept.setup.drawer"');
  const drawer = concept.slice(drawerStart, concept.indexOf('</details>', drawerStart));
  for (const tag of ['<AspectRatioPicker', '{styleRefsButton}', 'setReferenceImageModel', 'LoRA URL (optional)']) assert.ok(drawer.includes(tag), `${tag} must be inside the image setup drawer`);
});

test('Concept shows tiles and one sticky inspector for characters, environments, props and products', () => {
  const grid = read('./ReferenceInspectorGrid.tsx');
  assert.equal(concept.split('<ReferenceInspectorGrid').length - 1, 4, 'four areas use the tile grid');
  assert.equal(concept.split('<ReferenceCard').length - 1, 4, 'each area still renders the full card, once, inside the inspector');
  for (const noun of ['character', 'environment', 'prop', 'product']) assert.ok(concept.includes('<ReferenceInspectorGrid noun="' + noun + '"'), noun + ' has the tile grid');
  for (const text of ['Add Product', 'Add Prop/Emblem']) assert.ok(concept.includes(text), 'the add tile ' + text + ' is kept');
  mustHave('Inspector grid', grid, ['<SplitWithInspector', 'role="listbox"', 'aria-selected', 'renderCard(selected)', 'item.isGenerating']);
});

test('World keeps its sections, readiness, navigation and template controls, and shows setup chips', () => {
  mustHave('World', world, [
    'aria-label="World sections"', 'ready</span>', 'title="Universe, map, factions and places"', 'onBack', 'onOpenConcept', 'Next: {nextLabel}', 'Readiness',
    'Browse templates', 'Clear world', 'At a glance', 'World rules, magic and history', 'onSuggestLore',
  ]);
  mustHave('World', world, ['<SetupChips chips={[', "label: 'Template'", "label: 'Looks'", "label: 'Script'"]);
  assert.equal(world.split('wb-btn--primary" onClick={onNext}').length - 1, 1, 'the World bar has one filled main button');
});

test('plan 96 follow-up: Script editor and inspector sit on the calm split, the editor first in the source', () => {
  assert.match(script, /<SplitWithInspector inspectorTitle="Story, look and moodboard"/);
  // the split renders its children (the editor) before the inspector, so the keyboard reaches the editor first
  const parts = read('../../components/calm/CalmParts.tsx');
  assert.ok(parts.indexOf('ck-split__main') < parts.indexOf('ck-insp'), 'main area first, inspector second');
  assert.ok(script.includes('</div>}>') && script.indexOf('</div>}>') < script.indexOf('<div className="script-page__editor">'), 'the editor is the children of the split');
  mustHave('Script', script, ['pf-card-head', 'scriptTextAreaRef', 'placeholder="INT. SCENE - DAY..."', 'handleScriptSelect', 'Edit Selection', 'handleEditScriptSelection']);
  assert.equal(script.split('script-page__body').length - 1, 0, 'the old body grid is gone');
});

test('plan 96 follow-up: Concept areas are one tab strip with counts, empty areas say what to do, chips focus their control', () => {
  mustHave('Concept', concept, ['role="tablist" aria-label="Concept Areas"', "label: 'Characters'", "label: 'Environments'", "label: 'Props'", "label: 'Products'", "label: 'Brand Kit'", 'setConceptEntityTab(area.id)', 'aria-selected={conceptEntityTab === area.id}']);
  for (const text of ['Add a product/logo first in Base Ref.', 'Add a character first, then generate or define outfits.', 'Add an environment first in Base Ref.', 'Add a character in Base Ref first.']) {
    assert.ok(concept.includes(`text="${text}"`), `empty state keeps its text: ${text}`);
  }
  assert.match(concept, /data-automation-id="concept\.setup\.aspect"/);
  assert.match(concept, /data-automation-id="concept\.setup\.model"/);
  assert.match(concept, /focusSetupTarget\(node\)/);
});

test('plan 96 follow-up: World uses the shared empty state for "nothing selected"', () => {
  assert.match(world, /<EmptyState title=\{title\} text=\{hint\}>\{action\}<\/EmptyState>/);
  for (const text of ['No region selected', 'No faction selected', 'No place selected']) assert.ok(world.includes(text), text);
});

test('APP-924: a Concept tab the person clicks stays open while pictures render (the page no longer follows the work after a click)', () => {
  const hub = read('../ProjectHubWorkspace.tsx');
  assert.ok(hub.includes('personPickedConceptTabRef'), 'the hub remembers a tab the person picked');
  assert.ok(hub.includes('setConceptEntityTab: pickConceptEntityTab'), 'the Concept page gets the picking wrapper, not the raw setter');
  assert.ok(hub.includes('personPickedConceptTabRef.current || busy.includes(conceptEntityTab)'), 'the follow-the-work effect stands back after a click');
});
