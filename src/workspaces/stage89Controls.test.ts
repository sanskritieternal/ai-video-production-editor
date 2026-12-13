// Plan 96 stages 8 and 9: the pages that got the new bar keep every control, the Requests page has its status filter,
// and the Design system page lists every style (calm included) from DESIGN_STYLES. Sources are read as text because the
// workspaces import pictures and cannot be loaded by node.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { countTasksByStatus, filterRequestsByStatus, REQUEST_FILTERS } from './requestsFilter.ts';
import { DESIGN_STYLES } from '../config/designStyles.ts';

const read = (path: string): string => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');

const requests = [
  { id: 'a', tasks: [{ status: 'open' as const }, { status: 'done' as const }] },
  { id: 'b', tasks: [{ status: 'in_progress' as const }] },
  { id: 'c', tasks: [] },
];

test('the status filter keeps everything on All and only matching tasks otherwise', () => {
  assert.deepEqual(REQUEST_FILTERS.map((f) => f.id), ['all', 'open', 'in_progress', 'done']);
  assert.equal(filterRequestsByStatus(requests, 'all').length, 3);
  const open = filterRequestsByStatus(requests, 'open');
  assert.deepEqual(open.map((r) => r.id), ['a']);
  assert.deepEqual(open[0].tasks, [{ status: 'open' }]);
  assert.deepEqual(filterRequestsByStatus(requests, 'in_progress').map((r) => r.id), ['b']);
  assert.deepEqual(filterRequestsByStatus(requests, 'done').map((r) => r.id), ['a']);
  assert.deepEqual(countTasksByStatus(requests), { all: 3, open: 1, in_progress: 1, done: 1 });
});

test('Requests keeps the status choice per task, the exports and the empty states, and adds the filter', () => {
  const src = read('src/workspaces/RequestsWorkspace.tsx');
  for (const text of ['Export JSON', 'Export PDF', '<option value="open">open</option>', '<option value="in_progress">in progress</option>', '<option value="done">done</option>', 'No tasks generated yet.', 'No requests yet.', 'Missing: ', 'Shots: ']) {
    assert.ok(src.includes(text), `Requests lost: ${text}`);
  }
  assert.ok(src.includes('REQUEST_FILTERS.map') && src.includes('aria-label="Filter tasks by status"'));
});

test('Changelog, MCP, Guide, Director and Design system keep their controls', () => {
  const need: Record<string, string[]> = {
    'src/workspaces/ChangelogWorkspace.tsx': ['aria-label="Search the changelog"', 'aria-label="Kind of change"', 'Show older releases'],
    'src/workspaces/McpWorkspace.tsx': ['<StudioConnectPanel />', 'aria-label="Search tools"', 'aria-label="Kind of tool"', 'Read only', 'Costs credits'],
    'src/workspaces/GuideWorkspace.tsx': ['aria-label="Search the guide"', 'aria-label="Guide pages"', 'Show the newer guide', 'Preset ids for shots'],
    'src/workspaces/ReviewWorkspace.tsx': ['Signed in as', 'Images', 'Videos', 'Sketches', 'Concept Review', 'Storyboard Review', 'Video Review', 'Artist Naming Convention'],
    'src/workspaces/DesignSystemWorkspace.tsx': ['aria-label="Theme"', 'DESIGN_STYLES.map', 'pickStyle', 'Fields and chips', 'Spacing and corners'],
  };
  for (const [file, texts] of Object.entries(need)) {
    const src = read(file);
    for (const text of texts) assert.ok(src.includes(text), `${file} lost: ${text}`);
  }
});

test('the Design system page can select the calm style', () => {
  assert.ok(DESIGN_STYLES.some((s) => s.id === 'calm'));
  assert.match(read('src/workspaces/DesignSystemWorkspace.tsx'), /\.\.\.DESIGN_STYLES\.map/);
});

test('the preview-first rules are scoped to the calm style and add no !important or hex colour', () => {
  const css = read('index.css');
  const block = css.slice(css.indexOf('BEGIN plan 96 stages 8 and 9'), css.indexOf('END plan 96 stages 8 and 9'));
  assert.ok(block.length > 100);
  assert.ok(!block.includes('!important') && !/#[0-9a-fA-F]{3,8}\b/.test(block));
  for (const line of block.split('\n').filter((l) => l.trim().startsWith('body['))) assert.match(line, /^\s*body\[data-style="calm"\]/);
  for (const root of ['.ups-root', '.cp-top', '.cutp-top']) assert.ok(block.includes(root), root);
});
