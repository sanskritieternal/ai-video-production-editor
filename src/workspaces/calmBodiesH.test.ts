/**
 * Plan 96 follow-up (agent H): the bodies of Sound, Import, Moodboard and the Script Generator pages sit on the calm look.
 * These tests list the controls that must still exist, so a layout change cannot drop one. They read the page source.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const read = (path: string) => readFileSync(join(root, path), 'utf8').replace(/\r\n/g, '\n');

const PAGES: Record<string, { file: string; bar: string; controls: string[] }> = {
  Sound: {
    file: 'src/workspaces/SoundWorkspace.tsx',
    bar: '<ActionBar title="Sound"',
    controls: ['aria-label="View"', 'data-automation-id={`sound-view-${id}`}', 'sound-transport-toggle', 'sound-timecode', 'sound-track-add', '+ Track', 'Loading audio…', 'audio file(s) could not be loaded', 'Edit page', 'sound-workspace', "run('transport.toggle')", "run('track.add')", '<FairlightView', '<ProToolsView', '<StudioView', 'registerLiveCommands'],
  },
  Import: {
    file: 'src/workspaces/media-pro/MediaImportPage.tsx',
    bar: '<ActionBar title="Import"',
    controls: ['media.page', 'media.pickFiles', 'media.dropzone', 'aria-label="Places"', 'Choose Files…', 'or drag files here', 'Import OTIO Timeline', 'Selected Files (', 'Media Bin (Classic)', 'Replace', 'Append'],
  },
  Moodboard: {
    file: 'src/workspaces/MoodboardWorkspace.tsx',
    bar: '<ActionBar',
    controls: ['aria-label="Board tools"', 'Hide boards', 'Show boards', 'New board', 'Delete board', 'Research import', 'Import to board', 'Search Wikimedia Commons', 'Extract stills from video URLs', 'Upload images (or drop / paste them)', 'Arrange everything into tidy rows', 'Move selection to another board', 'Zoom out', 'Zoom in', 'Fit to content', 'mood-stage', 'handleDrop', 'onPaste'],
  },
};

for (const [name, page] of Object.entries(PAGES)) {
  test(`${name}: calm action bar and every control still there`, () => {
    const source = read(page.file);
    assert.ok(source.includes(page.bar), `${name} uses ${page.bar}`);
    assert.ok(source.includes('calmBodiesH.css'), `${name} imports the bodies stylesheet`);
    const missing = page.controls.filter((control) => !source.includes(control));
    assert.deepEqual(missing, [], `${name} lost: ${missing.join(' | ')}`);
  });
}

test('the four Script Generator pages import the bodies stylesheet', () => {
  for (const file of ['Runs', 'Wizard', 'Library', 'Settings']) {
    assert.ok(read(`src/workspaces/script-generator/${file}Workspace.tsx`).includes('calmBodiesH.css'), `${file} imports calmBodiesH.css`);
  }
});

test('Sound keeps its docked layout: the three views and the bar tools are unchanged', () => {
  const source = read('src/workspaces/SoundWorkspace.tsx');
  assert.ok(source.includes("{view === 'fairlight' && <FairlightView {...viewProps} />}"));
  assert.ok(source.includes("{view === 'protools' && <ProToolsView {...viewProps} />}"));
  assert.ok(source.includes("{view === 'studio' && <StudioView {...viewProps} />}"));
  assert.ok(!source.includes('className="snd-bar"'), 'the page bar is the calm ActionBar now');
});

test('the bodies stylesheet uses tokens only: no hex colours, no !important', () => {
  const css = read('src/workspaces/calmBodiesH.css').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.equal(css.match(/#[0-9a-fA-F]{3,8}\b/g), null);
  assert.ok(!css.includes('!important'));
});
