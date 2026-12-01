import test from 'node:test';
import assert from 'node:assert/strict';
import { buildFilmLookPrompt, setFilmLookLocked } from './filmLook.ts';
import { loadUseProjectFilmLook, saveUseProjectFilmLook, standaloneFilmLookNote, standaloneFilmLookText, USE_PROJECT_FILM_LOOK_KEY } from './standaloneFilmLook.ts';
import type { StorageLike } from './customMovements.ts';

const memory = (): StorageLike & { data: Record<string, string> } => {
  const data: Record<string, string> = {};
  return { data, getItem: (key: string) => (key in data ? data[key] : null), setItem: (key: string, value: string) => { data[key] = value; } } as StorageLike & { data: Record<string, string> };
};

test('the switch is off by default and remembers the choice (APP-206 part C)', () => {
  const store = memory();
  assert.equal(loadUseProjectFilmLook(store), false);
  assert.equal(saveUseProjectFilmLook(true, store), true);
  assert.equal(store.data[USE_PROJECT_FILM_LOOK_KEY], 'on');
  assert.equal(loadUseProjectFilmLook(store), true);
  saveUseProjectFilmLook(false, store);
  assert.equal(loadUseProjectFilmLook(store), false);
  // No storage, or a storage that throws, never breaks the page: the switch stays off and a save reports failure.
  assert.equal(loadUseProjectFilmLook(null), false);
  assert.equal(saveUseProjectFilmLook(true, null), false);
  const broken = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); } } as unknown as StorageLike;
  assert.equal(loadUseProjectFilmLook(broken), false);
  assert.equal(saveUseProjectFilmLook(true, broken), false);
});

test('the film look text is added only when the switch is on and the project has a look', () => {
  const look = { primaryId: 'amber', layerIds: ['optical-bloom'], intensity: 60 };
  assert.equal(standaloneFilmLookText(false, look), '');
  assert.equal(standaloneFilmLookText(true, look), buildFilmLookPrompt(look));
  assert.match(standaloneFilmLookText(true, look), /warm amber/);
  assert.equal(standaloneFilmLookText(true, undefined), '');
  assert.equal(standaloneFilmLookText(true, { intensity: 50 }), '');
  assert.equal(standaloneFilmLookText(true, { primaryId: 'amber', intensity: 0 }), '');
  // A locked look gives its stored text, the same as in the project.
  const locked = setFilmLookLocked(look, true);
  assert.equal(standaloneFilmLookText(true, locked), locked.lockedPrompt);
});

test('the note says what will be added, or why nothing will be', () => {
  const look = { primaryId: 'amber', intensity: 50 };
  assert.match(standaloneFilmLookNote(true, look, true), /^Added to the style .*Amber/);
  assert.match(standaloneFilmLookNote(false, look, true), /^Off\. .*Amber/);
  assert.match(standaloneFilmLookNote(true, undefined, true), /no film look/);
  assert.match(standaloneFilmLookNote(true, look, false), /Open a project/);
});
