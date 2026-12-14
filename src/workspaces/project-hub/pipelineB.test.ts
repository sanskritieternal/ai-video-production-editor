// Plan 96 stage 5 (agent B): Storyboard, Review, Director, Scene Wall, Marketing, Publishing and Export keep every control while
// they move to the calm page parts. The pages import pictures, so node cannot load them: the source is read as text.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path: string): string => readFileSync(new URL(`../../../${path}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const hub = (name: string) => read(`src/workspaces/project-hub/${name}.tsx`);

const mustHave = (source: string, page: string, controls: string[]) => {
  const missing = controls.filter((control) => !source.includes(control));
  assert.deepEqual(missing, [], `${page} lost controls: ${missing.join(' | ')}`);
};

test('Storyboard keeps every control of its bar, setup and settings', () => {
  const source = hub('StoryboardPhase');
  mustHave(source, 'Storyboard', [
    'Generate from Script', 'Shot list for scene', 'handleGenerateStoryboard', '<BatchControls', '<CoverageReviewPanel', '<AnimaticButton', '<ShotReviewButton',
    'handleDirectScene', "'Director'", 'storyboard.burst-frame', 'storyboard.burst-scene', 'Fill scene', "setActivePhase('scene_wall')", 'Scene Wall',
    'handleExportStoryboardPdf', 'Export PDF', "setActivePhase('filming')", 'Next: Filming',
    '<AspectRatioPicker', '{styleRefsButton}', 'setImageSize', 'setReferenceImageModel', 'setIsStoryboardModelDropdownOpen',
    'setShotPersonaFilter', 'setReferenceLoraUrl', 'setReferenceLoraScale', 'setCameraPresetId', 'setLensPresetId', 'applyCameraLensToAllShots', 'Apply to All', '<MyLensesControl',
    'setUseGeminiContextMemory', 'setUseStoryboardContinuityAutoRefine', 'handleSyncContextWithConceptAI', 'Re-match references with AI',
    "renderSceneStrip('storyboard')", 'handleGenerateExtraShot', 'Add Extra Shot', 'setExtraShotInsertAfter', 'setExtraShotIdea',
  ]);
  assert.match(source, /<ActionBar title="Storyboard"/, 'the Storyboard bar is the calm action bar');
  assert.match(source, /<PipelineSetup/, 'the format, model and camera settings sit in the setup chips and drawer');
  assert.ok(!source.includes('phase-bar--stack'), 'the old stacked bar is gone');
});

test('Review keeps every button, the continuity numbers and the empty state', () => {
  const source = hub('ReviewPhase');
  mustHave(source, 'Review', [
    'Gemini Continuity Review', 'handleRunGeminiContinuityReview', 'Re-Film Drift Queue', 'handleRefilmContinuityPriorityShots', 'Analyze Project', 'handleAnalyzeDraft',
    'Export to Timeline', 'handleExportRoughCut', 'XML for Premiere', "handleExportXml('premiere')", 'XML for Resolve', "handleExportXml('resolve')",
    'Average', 'Aligned', 'Watch', 'Drift', 'continuityPriorityQueue', 'Overall Quality Score', 'Critical Feedback', 'Shot-by-Shot Analysis', 'Ready for Review', 'Run Analysis',
  ]);
  assert.match(source, /<ActionBar title="Project Review & Analysis"/);
  assert.match(source, /<ToolGroup title="Send the cut on"/);
  assert.equal((source.match(/app-button app-primary/g) ?? []).length, 2, 'one main button in the bar and one in the empty state');
});

test('Director keeps its bar controls and the scene scope', () => {
  const source = hub('DirectorPhase');
  mustHave(source, 'Director', [
    'cancelActivePipelineTextRequests', 'Cancel text request', 'Import plan', 'handleDirectorPlanImport', 'setDirectorPersona', 'Talk to Director', 'setIsDirectorVoiceOpen',
    'handleRunDirector', 'Auto-Direct Scenes', 'Auto-Direct Selected Scenes', 'handleSaveCurrentDirectorSnapshot', 'Apply to Storyboard', 'handleApplyDirectorToStoryboard',
    'Storyboard Scope', 'Missing Shots', 'handleUseMissingShotSceneScope', "Director's Notes", 'Proposed Shot List',
  ]);
  assert.match(source, /<ActionBar title="AI Director Mode"/);
  assert.ok(!source.includes('phase-bar flex'), 'the old bar is gone');
});

test('Scene Wall keeps its five controls and the wall', () => {
  const source = hub('SceneWallPhase');
  mustHave(source, 'Scene Wall', [
    'Activate Scene Wall Pro', 'onToggleSceneWallFeature?.(true)', 'Sync from Context', 'handleDeepSyncSceneWallFromScript', 'Generate Outfits', 'handleGenerateSceneWallOutfits',
    'Disable', 'onToggleSceneWallFeature?.(false)', 'Back to Storyboard', "setActivePhase('storyboard')", '<SceneWallWorkspace', 'Shots:', 'Characters:', 'Environments:', 'Script:',
  ]);
  assert.match(source, /<ActionBar title="Scene Wall \(Pro\)"/);
});

test('Marketing keeps the publish panel, the model picker and the promo assets', () => {
  const source = hub('MarketingPhase');
  mustHave(source, 'Marketing', ['<PublishPanel', 'Marketing Image Models', 'Output Size', 'setImageSize', 'setMarketingImageModel', 'marketingModelName', '<ExtraAssetsSection', 'onGenerateAsset', 'Gemini API key required for Google-hosted models.']);
  assert.match(source, /<ActionBar title="Marketing"/);
  assert.match(source, /pp-model-chip/);
});

test('Publishing keeps the plan, the YouTube card and the extras', () => {
  const source = read('src/components/PublishingView.tsx');
  mustHave(source, 'Publishing', ['<PublishPlanPanel', 'Publishing: YouTube', 'Edit in Marketing', 'Copy all', 'To decide by hand', 'ExtraCard', 'Remove', 'data-publishing-row']);
  assert.match(source, /<ActionBar title="Publishing"/);
});

test('Export puts the preview first in the Premiere view and keeps every control', () => {
  const premiere = read('src/workspaces/export-pro/PremiereExportView.tsx');
  const preview = premiere.indexOf('aria-label="Preview"');
  assert.ok(preview > 0 && preview < premiere.indexOf('aria-label="Destinations"') && preview < premiere.indexOf('aria-label="Settings"'), 'the preview comes before destinations and settings');
  mustHave(premiere, 'Export (Premiere)', [
    'export.destination.select', 'export.destination.toggle', 'export.preset.select', 'export.range.mode', 'export.preview.scaleMode', 'export.range.in', 'export.range.out',
    'export.queue.cancel', 'export.queue.add', 'export.queue.renderAll', 'data-automation-id="export.export"', 'export.summary', 'export.estimate', '<PreflightList',
    '<FileFields', '<FormatFields', '<VideoFields', '<AudioFields', '<MultiplexerFields', '<InterchangeFields', '<StillFields', '<SequenceFields', '<AudioOnlyFields', '<EffectsFields', '<MetadataFields', '<GeneralFields',
  ]);
  const css = read('src/workspaces/export-pro/exportPro.css');
  assert.match(css, /grid-template-areas: "preview dest" "preview settings"/);
  assert.match(css, /\.xp-davinci \{ grid-template-columns: 340px minmax\(320px, 1fr\) 300px;/, 'the DaVinci view keeps its three columns');
  const davinci = read('src/workspaces/export-pro/DavinciDeliverView.tsx');
  assert.ok(!davinci.includes('xp-premiere'), 'the DaVinci view is untouched');
});

test('the page css adds no !important and no hex colour, and every pp- class used is defined', () => {
  const css = read('src/workspaces/project-hub/pipelineB.css');
  assert.ok(!css.includes('!important'));
  assert.equal(css.match(/#[0-9a-fA-F]{3,8}\b/g), null);
  const defined = new Set([...css.matchAll(/\.(pp-[a-z0-9_-]+)/g)].map((m) => m[1]));
  const used = new Set<string>();
  for (const file of ['StoryboardPhase', 'ReviewPhase', 'DirectorPhase', 'SceneWallPhase', 'MarketingPhase', 'PipelineSetup']) {
    for (const m of hub(file).matchAll(/\b(pp-[a-z0-9]+(?:-[a-z0-9]+)*(?:__[a-z0-9-]+)?)\b/g)) used.add(m[1]);
  }
  const missing = [...used].filter((c) => !defined.has(c));
  assert.deepEqual(missing, [], `pp- classes used but not defined: ${missing.join(', ')}`);
});

// Plan 96 follow-up (agent G): the bodies of Storyboard, Review, Director and Scene Wall.
test('Storyboard board sits on the split-with-inspector part and keeps the per-shot steps', () => {
  const source = hub('StoryboardPhase');
  mustHave(source, 'Storyboard board', [
    '<SplitWithInspector', '<WindowedGrid', '<ShotTile', 'aria-label="Previous shot"', 'aria-label="Next shot"', 'setStoryboardFocusShot', 'focusedStoryboardShot',
    'No linked shots for this scene yet.', 'No shots match this filter.', 'No storyboard shots available.',
  ]);
  assert.ok(!source.includes('shot-page__inspector'), 'the old inspector aside is gone');
  assert.ok(!source.includes('className="shot-page"'), 'the old two-column wrapper is gone');
});

test('Review keeps the drift queue and the exports in the inspector and the shot list in the main area', () => {
  const source = hub('ReviewPhase');
  mustHave(source, 'Review body', ['<SplitWithInspector', '<ToolGroup title="Fix drift"', 'Re-Film Drift Queue', 'handleRefilmContinuityPriorityShots', 'pp-shotrow', 'AI Critique:', 'No specific feedback.', 'Reviewed ']);
  assert.ok(source.indexOf('<SplitWithInspector') > source.indexOf('<ActionBar'), 'the split follows the bar');
});

test('Director shows the proposed shots and the notes on the split part and keeps the discard control', () => {
  const source = hub('DirectorPhase');
  mustHave(source, 'Director body', ['<SplitWithInspector', 'inspectorTitle="Director\'s Notes"', 'Discard & Retry', 'setDirectorTreatment(null)', 'setActiveDirectorSnapshotId(null)', 'Key Symbols', 'Visual Theme', 'Pacing', 'Mood', 'The Director is reading your script...', 'Click "Auto-Direct Scenes" to begin.', 'shot.rationale']);
  assert.ok(!/bg-indigo-\d+/.test(source), 'no fixed colour classes on the shot cards');
});

test('Scene Wall workspace keeps its header buttons, reels, scene cards and parked column', () => {
  const source = read('src/workspaces/SceneWallWorkspace.tsx');
  mustHave(source, 'Scene Wall workspace', [
    'Sluglines from Story Bible', 'handleApplyFromStoryBible', 'Sync Storyboard + Concept', 'handleSyncFromProjectContext', 'Renumber', 'renumberByBoardOrder', '+ Reel', 'addReel', 'Reset 6x20', 'resetBoard',
    '+ Scene', 'addScene', 'Drop scene here', 'Park removed scenes here', 'Parked / Omitted', 'handleDropOnReel', 'handleDropOnParked', 'draggable', 'onOpenSceneInStoryboard', 'updateReel',
    'Scene Inspector', 'Move to reel', 'Keyboard scene ordering controls', 'Linked Project Shots', 'Linked Concept References', 'Storyboard / Shot Cards', 'No scene selected.',
  ]);
  assert.match(source, /pp-sw-card/);
  const css = read('src/workspaces/project-hub/pipelineB.css');
  for (const cls of ['pp-sw', 'pp-sw-reel', 'pp-sw-card', 'pp-sw-drop', 'pp-sw__insp', 'pp-direct__grid', 'pp-dshot', 'pp-notes', 'pp-results', 'pp-shotrow', 'pp-sb']) {
    assert.ok(css.includes(`.${cls}`), `${cls} is defined`);
  }
});

test('Scene Wall: the bar does not stick over the heading and the reels scroll one way (APP-861)', () => {
  const css = read('src/workspaces/project-hub/pipelineB.css');
  assert.ok(/.pp-swp > .ck-bar { position: static/.test(css), 'the Scene Wall bar is not sticky');
  assert.ok(/.pp-sw__reels {[^}]*overflow-y: hidden/.test(css), 'no vertical scroll inside the reels');
  assert.ok(css.includes('.pp-sw__reels::-webkit-scrollbar-corner'), 'the scrollbar corner is styled');
  assert.ok(hub('SceneWallPhase').includes('pp-swp'), 'the page carries the pp-swp class');
});
