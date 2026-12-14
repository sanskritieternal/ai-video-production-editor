import test from 'node:test';
import assert from 'node:assert/strict';
import { recentProjectsView } from './dashboardCounts.ts';

const make = (count: number) => Array.from({ length: count }, (_, index) => ({ path: `C:/p/${index}` }));

test('the heading says how many of the recent projects the list shows', () => {
    const view = recentProjectsView(make(8), 'C:/p/0');
    assert.equal(view.total, 8);
    assert.equal(view.shown.length, 6);
    assert.equal(view.countLabel, '6 of 8');
});

test('the count is a plain number when the list shows every recent project', () => {
    const view = recentProjectsView(make(3), null);
    assert.equal(view.countLabel, '3');
    assert.equal(recentProjectsView([], null).countLabel, '0');
});

test('the open project is left out of the list', () => {
    const view = recentProjectsView(make(3), 'C:/p/1');
    assert.deepEqual(view.shown.map((project) => project.path), ['C:/p/0', 'C:/p/2']);
    assert.equal(view.countLabel, '2 of 3');
});
