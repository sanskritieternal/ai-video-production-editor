// The film look on the standalone Make Image and Make Video pages (APP-206, part C).
// The film look belongs to a project (storyBible.filmLook). The two standalone pages build their own style text, so a switch lets
// the user add the open project's film look to what they make there. The switch is off by default, and the choice is remembered in
// the browser storage. Pure functions: the storage is passed in, so tests need no browser, and every read and write is guarded.
import { buildFilmLookPrompt, describeFilmLook, isFilmLookEmpty, type FilmLookSettings } from './filmLook.ts';
import type { StorageLike } from './customMovements.ts';

export const USE_PROJECT_FILM_LOOK_KEY = 'standalone_use_project_film_look';

const defaultStorage = (): StorageLike | null => {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
};

/** The remembered choice. Off when nothing was saved or the storage cannot be read. */
export const loadUseProjectFilmLook = (storage: StorageLike | null = defaultStorage()): boolean => {
  if (!storage) return false;
  try {
    return storage.getItem(USE_PROJECT_FILM_LOOK_KEY) === 'on';
  } catch {
    return false;
  }
};

/** Returns false when the choice could not be saved (the switch still works for this session). */
export const saveUseProjectFilmLook = (value: boolean, storage: StorageLike | null = defaultStorage()): boolean => {
  if (!storage) return false;
  try {
    storage.setItem(USE_PROJECT_FILM_LOOK_KEY, value ? 'on' : 'off');
    return true;
  } catch {
    return false;
  }
};

/** The film look text to add to the style: empty when the switch is off, no project look is set, or the look is off. */
export const standaloneFilmLookText = (enabled: boolean, projectFilmLook: FilmLookSettings | null | undefined): string =>
  enabled ? buildFilmLookPrompt(projectFilmLook) : '';

/** The sentence shown next to the switch: what will be added, or why nothing will be. */
export const standaloneFilmLookNote = (enabled: boolean, projectFilmLook: FilmLookSettings | null | undefined, hasProject: boolean): string => {
  if (!hasProject) return 'Open a project to use its film look.';
  if (isFilmLookEmpty(projectFilmLook)) return 'The open project has no film look set (choose one in Project work, Script, Visual Style, Film look).';
  const label = describeFilmLook(projectFilmLook);
  return enabled ? `Added to the style of what you make here: ${label}.` : `Off. The project's film look is ${label}.`;
};
