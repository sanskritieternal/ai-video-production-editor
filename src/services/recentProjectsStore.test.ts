import test from 'node:test';
import assert from 'node:assert/strict';
import { chooseRecentProjects } from './recentProjectsStore.ts';
import type { RecentProject } from '../types.ts';

const entry = (path: string): RecentProject => ({ path, name: path, lastOpened: '' });

test('the page copy wins when it is a list, even an empty one (the user may have removed every project)', () => {
  assert.deepEqual(chooseRecentProjects(JSON.stringify([entry('a')]), [entry('z')]), { list: [entry('a')], source: 'page' });
  assert.deepEqual(chooseRecentProjects('[]', [entry('z')]), { list: [], source: 'page' });
});

test('a missing or unreadable page copy falls back to the saved copy', () => {
  assert.deepEqual(chooseRecentProjects(null, [entry('z')]), { list: [entry('z')], source: 'saved' });
  assert.deepEqual(chooseRecentProjects('{not json', [entry('z')]), { list: [entry('z')], source: 'saved' });
  assert.deepEqual(chooseRecentProjects('{"a":1}', [entry('z')]), { list: [entry('z')], source: 'saved' });
});

test('nothing anywhere gives no list', () => {
  assert.deepEqual(chooseRecentProjects(null, []), { list: null, source: 'none' });
});
