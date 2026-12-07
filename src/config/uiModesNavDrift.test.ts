import test from 'node:test';
import assert from 'node:assert/strict';
import { getAllowedWorkspacesForMode } from './uiModes.ts';
import { readFileSync } from 'node:fs';
import { STUDIO_TOOLS } from '../workspaces/studioToolsRegistry.ts';

// Audit A-035: the fixed id lists of the three modes drifted from the sidebar. These tests fail when a page is added to one and not the other.
// The nav file imports icons (tsx), which the plain test runner cannot load, so the page ids are read from its source: one `{ id: 'X', name: ...}` per page; the tool pages come from the studio tools registry.
const navIds = () => [...[...readFileSync(new URL('./workspaceNav.ts', import.meta.url), 'utf8').matchAll(/{ id: '([A-Z0-9_]+)', name:/g)].map((match) => match[1]), ...STUDIO_TOOLS.map((tool) => String(tool.id))];

test('every page in the sidebar is allowed in Pro mode', () => {
  const pro = new Set<string>(getAllowedWorkspacesForMode('pro'));
  const missing = navIds().filter((id) => !pro.has(id));
  assert.deepEqual(missing, [], `these sidebar pages are not in the Pro list: ${missing.join(', ')}`);
});

test('every id in a mode list is a page the sidebar can show', () => {
  const nav = new Set(navIds());
  for (const mode of ['beginner', 'advanced', 'pro'] as const) {
    const unknown = getAllowedWorkspacesForMode(mode).filter((id) => !nav.has(String(id)));
    assert.deepEqual(unknown, [], `${mode} lists ids the sidebar does not have: ${unknown.join(', ')}`);
  }
});

test('a smaller mode never allows a page that a bigger mode hides', () => {
  const advanced = new Set<string>(getAllowedWorkspacesForMode('advanced'));
  const pro = new Set<string>(getAllowedWorkspacesForMode('pro'));
  for (const id of getAllowedWorkspacesForMode('beginner')) assert.ok(advanced.has(id) && pro.has(id), `${id} is in Simple but not in Standard or Pro`);
  for (const id of advanced) assert.ok(pro.has(id), `${id} is in Standard but not in Pro`);
});
