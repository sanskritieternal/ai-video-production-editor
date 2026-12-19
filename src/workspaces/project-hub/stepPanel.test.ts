// Plan 96 stage 4 (plan 100 added Setup as the first step): the Project work step panel has ten steps in a fixed order, the done marks keep their sources, and the
// controls of the old left column are still there. The hub imports pictures, so node cannot load it: the source is read as text.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildStepPanelSteps, EXPORT_STEP_ID, projectPanelTitle } from './stepPanel.ts';

const read = (path: string): string => readFileSync(new URL(`../../../${path}`, import.meta.url), 'utf8');
const phasesSource = read('src/workspaces/project-hub/phases.ts');
const hub = read('src/workspaces/ProjectHubWorkspace.tsx');
const css = read('index.css');

/** The ids and labels of the `kind: 'step'` rows of ALL_PHASES, in order. */
const stepRows = [...phasesSource.matchAll(/\{ id: '([a-z_]+)', label: '([^']+)', icon: \w+, kind: 'step' \}/g)].map((m) => ({ id: m[1], label: m[2] }));

test('phases.ts lists nine steps, Setup first; Director, Scene Wall and Team are tools', () => {
    assert.deepEqual(stepRows.map((r) => r.label), ['Setup', 'Script', 'World', 'Concept', 'Storyboard', 'Filming', 'Review', 'Marketing', 'Publishing']);
    for (const tool of ['director', 'scene_wall', 'team']) {
        assert.match(phasesSource, new RegExp(`id: '${tool}'[^}]*kind: 'tool'`));
    }
});

test('the panel has ten steps in the plan order, Setup first and Export last', () => {
    const steps = buildStepPanelSteps({ phases: stepRows, phaseDone: {}, canOpenExport: true });
    assert.deepEqual(steps.map((s) => s.label), ['Setup', 'Script', 'World', 'Concept', 'Storyboard', 'Filming', 'Review', 'Marketing', 'Publishing', 'Export']);
    assert.deepEqual(steps.map((s) => s.number), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    assert.equal(steps[9].id, EXPORT_STEP_ID);
    assert.equal(steps[9].kind, 'export');
    assert.ok(steps.slice(0, 9).every((s) => s.kind === 'phase'));
});

test('Export is left out where the hub cannot open another page', () => {
    const steps = buildStepPanelSteps({ phases: stepRows, phaseDone: {}, canOpenExport: false });
    assert.equal(steps.length, 9);
});

test('done marks: phases from their content, Export from the delivery state of projectProgress', () => {
    const phaseDone = { script: true, worldbuilding: false, concept: true };
    const steps = buildStepPanelSteps({ phases: stepRows, phaseDone, deliveryState: 'in-progress', canOpenExport: true });
    assert.deepEqual(steps.filter((s) => s.done).map((s) => s.id), ['script', 'concept']);
    const delivered = buildStepPanelSteps({ phases: stepRows, phaseDone, deliveryState: 'complete', canOpenExport: true });
    assert.equal(delivered[9].done, true);
    assert.equal(buildStepPanelSteps({ phases: stepRows, phaseDone, canOpenExport: true })[9].done, false);
});

test('the hub feeds the panel from projectProgress and the existing done rules', () => {
    assert.match(hub, /buildStepPanelSteps\(\{ phases, phaseDone, deliveryState: projectProgress\.delivery\.state/);
    assert.match(hub, /\['Setup', projectProgress\.setup/);
    assert.match(hub, /\['Production', projectProgress\.production/);
    assert.match(hub, /\['Delivery', projectProgress\.delivery/);
    assert.match(hub, /Step \$\{currentPhaseIndex \+ 1\} of \$\{stepTotal\}/);
});

test('Export opens the Export page, in the panel and at the end of the step header', () => {
    assert.equal((hub.match(/onOpenWorkspace\?\.\('EXPORT'\)/g) || []).length, 2);
    assert.match(hub, /data-studio-action="project-phase:export"/);
});

test('every control of the old left column is still in the panel', () => {
    for (const piece of [
        'Switch project ›', 'Progress &amp; format', 'project-hub__progress-grid', 'productionFormat: nextId', 'Commercial subject',
        'data-studio-action="project-chat"', 'AI Chat', 'project-hub__next', 'Setup checklist', 'project-hub__tips', 'Team &amp; sync',
        'data-studio-action={`project-phase:${phase.id}`}',
    ]) {
        assert.ok(hub.includes(piece), `missing in the hub: ${piece}`);
    }
});

test('the panel folds to a strip of numbers by itself below 1280 px, with its own pw- block of CSS', () => {
    const block = css.slice(css.indexOf('Plan 96 stage 4: Project work step panel (pw-)'));
    assert.ok(block.length > 100, 'the pw- block is missing');
    assert.match(block, /@media \(max-width: 1279px\)/);
    assert.match(block, /\.pw-inner--folded/);
    // Only pw- selectors and the hub's own names; colours only from tokens.
    assert.doesNotMatch(block, /#[0-9a-fA-F]{3,8}\b/);
    assert.doesNotMatch(block, /rgb\(\d/);
});

test('APP-863: the panel title follows the project name, then the story title, and the folder name only as the last resort', () => {
    assert.equal(projectPanelTitle('ConceptPkgTest', '', 'C:\\work\\proj'), 'ConceptPkgTest');
    assert.equal(projectPanelTitle('ConceptPkgTest', 'The Last Ferry', 'C:/work/proj'), 'ConceptPkgTest');
    assert.equal(projectPanelTitle('  ', 'The Last Ferry', 'C:/work/proj'), 'The Last Ferry');
    assert.equal(projectPanelTitle(undefined, undefined, 'C:\\work\\proj\\'), 'proj');
    assert.equal(projectPanelTitle('', '', null), 'Untitled Project');
});
