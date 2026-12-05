import test from 'node:test';
import assert from 'node:assert/strict';

import { PhotoEditorStore } from './editorStore.ts';
import { cloneSampleLayers, cloneStrokeOffset } from './cloneStamp.ts';
import { commit, createHistory, currentState } from './history.ts';
import { createDoc, docReducer, makeAdjustmentLayer, makeRasterLayer } from './layers.ts';
import { defaultAdjustment } from './adjustments.ts';

const canvas = () => ({ width: 4, height: 4 }) as unknown as HTMLCanvasElement;

const storeWithDocument = () => {
  const store = new PhotoEditorStore();
  const base = canvas();
  const key = store.pixels.put(base);
  const doc = createDoc('a.png', 4, 4, [makeRasterLayer('L1', 'Background', key, 4, 4)]);
  store.setSessions([{ id: 'doc-1', history: createHistory(doc, 'Open') }]);
  store.setActiveId('doc-1');
  return { store, base, key, doc };
};

test('unused pixels are released; history and pinned keys keep theirs', () => {
  const { store, key, doc } = storeWithDocument();
  const edited = store.pixels.put(canvas());
  const orphan = canvas();
  const orphanKey = store.pixels.put(orphan);
  const stroke = store.pixels.put(canvas());
  store.pinned.add(stroke);
  const next = docReducer(doc, { type: 'update', id: 'L1', patch: { pixelKey: edited } });
  store.setSessions((prev) => prev.map((s) => ({ ...s, history: commit(s.history, next, 'Paint') })));
  assert.equal(store.releaseUnused(), 1);
  assert.equal(store.pixels.has(orphanKey), false);
  assert.equal(orphan.width, 0);
  assert.ok(store.pixels.has(key) && store.pixels.has(edited) && store.pixels.has(stroke));
});

test('subscribers hear changes only; updaters may change another field', () => {
  const { store } = storeWithDocument();
  let calls = 0;
  const stop = store.subscribe(() => { calls += 1; });
  store.setActiveId('doc-1');
  store.setSessions((prev) => prev);
  assert.equal(calls, 0);
  store.setSessions((prev) => { store.setActiveId(null); return prev.filter(() => false); });
  assert.deepEqual([store.getSnapshot().sessions.length, store.getSnapshot().activeId], [0, null]);
  assert.equal(calls, 2);
  stop();
  store.setBusy('x');
  assert.equal(calls, 2);
});

test('documents survive the same project and are closed with another one', () => {
  const store = new PhotoEditorStore();
  store.syncProject('unsaved-a');
  const base = canvas();
  const doc = createDoc('a.png', 4, 4, [makeRasterLayer('L1', 'Background', store.pixels.put(base), 4, 4)]);
  store.setSessions([{ id: 'doc-1', history: createHistory(doc, 'Open') }]);
  store.clipboard = { canvas: canvas(), x: 0, y: 0 };
  store.syncProject('unsaved-a');
  store.syncProject(null);
  assert.equal(currentState(store.getSnapshot().sessions[0].history).name, 'a.png');
  store.syncProject('unsaved-b');
  assert.deepEqual([store.getSnapshot().sessions.length, store.getSnapshot().epoch, store.clipboard], [0, 1, null]);
  assert.equal(base.width, 0, 'pixels freed');
});

test('clone stamp: aligned keeps the first offset, not aligned starts at the source again', () => {
  const source = { x: 10, y: 10 };
  const first = cloneStrokeOffset(source, { x: 30, y: 15 }, true, null);
  assert.deepEqual(first, { offset: { x: 20, y: 5 }, keep: { x: 20, y: 5 } });
  assert.deepEqual(cloneStrokeOffset(source, { x: 80, y: 80 }, true, first.keep).offset, { x: 20, y: 5 });
  assert.deepEqual(cloneStrokeOffset(source, { x: 80, y: 80 }, false, first.keep), { offset: { x: 70, y: 70 }, keep: null });
});

test('clone stamp: sampling all layers leaves out adjustments above the painted layer', () => {
  const layers = [
    makeRasterLayer('L1', 'a', 'px-1', 4, 4),
    makeAdjustmentLayer('A1', 'below', defaultAdjustment('invert')),
    makeRasterLayer('L2', 'b', 'px-2', 4, 4),
    makeAdjustmentLayer('A2', 'above', defaultAdjustment('invert')),
    makeRasterLayer('L3', 'c', 'px-3', 4, 4),
  ];
  assert.deepEqual(cloneSampleLayers(layers, 'L2').map((l) => l.id), ['L1', 'A1', 'L2', 'L3']);
  assert.equal(cloneSampleLayers(layers, null).length, 5);
});
