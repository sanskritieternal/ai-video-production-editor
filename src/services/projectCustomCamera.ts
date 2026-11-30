// "My movements" and "My lenses" travel with the project (APP-195): a project keeps a copy of the saved movements and lenses its shots use,
// and opening it on another computer adds the ones that computer does not have yet. Pure functions; the storage is passed in.
import { CUSTOM_MOVEMENTS_STORAGE_KEY, isCustomMovementId, loadCustomMovements, saveCustomMovements, type CustomMovement, type StorageLike } from './customMovements.ts';
import { cleanCustomLenses, isCustomLensId, loadCustomLenses, saveCustomLenses, type CustomLens } from './customLenses.ts';

export type ProjectCustomCamera = { movements: CustomMovement[]; lenses: CustomLens[] };
type ShotLike = { cameraMovementPreset?: string; cameraMovementPreset2?: string; lensPresetId?: string };

const cleanMovements = (value: unknown): CustomMovement[] => {
  // The same rules as loading from storage: run the list through a throw-away storage.
  const box = new Map<string, string>();
  const fake: StorageLike = { getItem: (key) => box.get(key) ?? null, setItem: (key, text) => { box.set(key, text); } };
  fake.setItem(CUSTOM_MOVEMENTS_STORAGE_KEY, JSON.stringify(Array.isArray(value) ? value : []));
  return loadCustomMovements(fake);
};

/** The saved movements and lenses that `shots` use (a shot's two movements and its lens), as the copy the project keeps. Empty lists when none is used. */
export const usedCustomCamera = (shots: ReadonlyArray<ShotLike>, movements: CustomMovement[], lenses: CustomLens[]): ProjectCustomCamera => {
  const movementIds = new Set<string>();
  const lensIds = new Set<string>();
  for (const shot of shots) {
    if (isCustomMovementId(shot.cameraMovementPreset)) movementIds.add(shot.cameraMovementPreset);
    if (isCustomMovementId(shot.cameraMovementPreset2)) movementIds.add(shot.cameraMovementPreset2);
    if (isCustomLensId(shot.lensPresetId)) lensIds.add(shot.lensPresetId);
  }
  return { movements: movements.filter((item) => movementIds.has(item.id)), lenses: lenses.filter((item) => lensIds.has(item.id)) };
};

/** True when the two copies hold the same entries (order and spelling included). A missing copy equals an empty one. */
export const sameCustomCamera = (a: Partial<ProjectCustomCamera> | undefined, b: Partial<ProjectCustomCamera> | undefined): boolean =>
  JSON.stringify([a?.movements ?? [], a?.lenses ?? []]) === JSON.stringify([b?.movements ?? [], b?.lenses ?? []]);

/** Adds the project's movements and lenses that the computer does not have (by id; an id the computer already has is never overwritten). Returns how many were added. */
export const importProjectCustomCamera = (saved: Partial<ProjectCustomCamera> | undefined, storage?: StorageLike | null): number => {
  if (!saved) return 0;
  let added = 0;
  const incomingMovements = cleanMovements(saved.movements);
  if (incomingMovements.length) {
    const have = loadCustomMovements(storage);
    const haveIds = new Set(have.map((item) => item.id));
    const fresh = incomingMovements.filter((item) => !haveIds.has(item.id));
    if (fresh.length && saveCustomMovements([...have, ...fresh], storage)) added += fresh.length;
  }
  const incomingLenses = cleanCustomLenses(saved.lenses);
  if (incomingLenses.length) {
    const have = loadCustomLenses(storage);
    const haveIds = new Set(have.map((item) => item.id));
    const fresh = incomingLenses.filter((item) => !haveIds.has(item.id));
    if (fresh.length && saveCustomLenses([...have, ...fresh], storage)) added += fresh.length;
  }
  return added;
};
