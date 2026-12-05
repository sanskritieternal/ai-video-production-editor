import type { ReferenceItem, ShotPrompt } from '../types';

/**
 * Shots refer to characters, locations, props and products by NAME (shot.characters, shot.environment, shot.products and
 * the names inside contextReferences). Renaming a reference therefore has to rewrite those names, or the shot silently
 * stops finding its reference. Free text the author wrote (prompt, description) is never rewritten.
 */

export const normalizeReferenceName = (name: string | null | undefined): string => (name || '').trim().toLowerCase();

type RenameInput = { type: ReferenceItem['type']; oldName: string; newName: string };

const swap = (value: string, from: string, to: string) => (normalizeReferenceName(value) === from ? to : value);

/** Another reference of the same kind that already has this name, so renaming onto it would merge two identities. */
export const findNameCollision = (
  references: Array<Pick<ReferenceItem, 'id' | 'type' | 'name'>>,
  id: string,
  type: ReferenceItem['type'],
  newName: string,
): Pick<ReferenceItem, 'id' | 'type' | 'name'> | undefined => {
  const wanted = normalizeReferenceName(newName);
  if (!wanted) return undefined;
  const group = (t: ReferenceItem['type']) => (t === 'prop' || t === 'product' ? 'object' : t);
  return references.find((ref) => ref.id !== id && group(ref.type) === group(type) && normalizeReferenceName(ref.name) === wanted);
};

export const renameReferenceInShots = (
  shots: ShotPrompt[],
  { type, oldName, newName }: RenameInput,
): { shots: ShotPrompt[]; changedShots: number[] } => {
  const from = normalizeReferenceName(oldName);
  const to = (newName || '').trim();
  if (!from || !to || from === normalizeReferenceName(to)) return { shots, changedShots: [] };

  const changedShots: number[] = [];
  const next = shots.map((shot) => {
    let changed = false;
    let updated: ShotPrompt = shot;
    const patch = (fields: Partial<ShotPrompt>) => {
      updated = { ...updated, ...fields };
      changed = true;
    };

    if (type === 'character' && shot.characters?.some((n) => normalizeReferenceName(n) === from)) {
      patch({ characters: shot.characters.map((n) => swap(n, from, to)) });
    }
    if (type === 'environment' && shot.environment && normalizeReferenceName(shot.environment) === from) {
      patch({ environment: to });
    }
    if ((type === 'product' || type === 'prop') && shot.products?.some((n) => normalizeReferenceName(n) === from)) {
      patch({ products: shot.products.map((n) => swap(n, from, to)) });
    }
    if (shot.contextReferences?.some((entry) => normalizeReferenceName(entry.name) === from)) {
      patch({ contextReferences: shot.contextReferences.map((entry) => (normalizeReferenceName(entry.name) === from ? { ...entry, name: to } : entry)) });
    }
    const burstRefs = shot.burstFrame?.references;
    if (burstRefs?.some((entry) => normalizeReferenceName(entry.name) === from)) {
      patch({
        burstFrame: {
          ...shot.burstFrame!,
          references: burstRefs.map((entry) => (normalizeReferenceName(entry.name) === from ? { ...entry, name: to } : entry)),
        },
      });
    }
    if (changed) changedShots.push(shot.shot);
    return updated;
  });
  return changedShots.length ? { shots: next, changedShots } : { shots, changedShots: [] };
};
