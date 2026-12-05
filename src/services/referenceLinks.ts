// Shots name their characters, location and props. Names are what people read and what the prompts use, but a name is not an identity: two
// references can share one, and renaming one while the shot still holds the old text used to leave a dangling link (audit A-002, L-08).
// Each shot slot now also remembers the id of the reference it means (characterIds, environmentId, productIds). A rename of a reference changes
// the names in the slots that hold its id, exactly, and a name the person types into a shot is linked to the reference by its name.
import type { ReferenceItem, ShotPrompt } from '../types';

const norm = (value: string | null | undefined) => (value || '').trim().toLowerCase();
const group = (type: ReferenceItem['type']) => (type === 'prop' || type === 'product' ? 'object' : type);

/** The one reference of this kind with this name, or undefined when there is none or the name is shared (then no guess is made). */
const matchByName = (references: ReferenceItem[], kinds: 'character' | 'environment' | 'object', name: string): ReferenceItem | undefined => {
  const wanted = norm(name);
  if (!wanted) return undefined;
  const found = references.filter((ref) => group(ref.type) === kinds && norm(ref.name) === wanted);
  return found.length === 1 ? found[0] : undefined;
};

const sameList = (a: readonly string[] | undefined, b: readonly string[] | undefined) => (a?.length ?? 0) === (b?.length ?? 0) && (a ?? []).every((value, index) => value === (b ?? [])[index]);

/** The id of each name in `names`, in order (empty text when no reference matches). A held id wins while its reference still has that name. */
const linkSlots = (names: readonly string[], held: readonly string[] | undefined, references: ReferenceItem[], kind: 'character' | 'environment' | 'object'): string[] =>
  names.map((name, index) => {
    const id = held?.[index];
    const current = id ? references.find((ref) => ref.id === id && group(ref.type) === kind) : undefined;
    if (current && norm(current.name) === norm(name)) return current.id;
    return matchByName(references, kind, name)?.id ?? '';
  });

export type ReferenceNames = Map<string, string>;
export const referenceNameMap = (references: ReferenceItem[]): ReferenceNames => new Map(references.map((ref) => [ref.id, ref.name]));

/**
 * Brings the shots in step with the references: first the names of renamed references are written into the slots that hold their id (a
 * rename is a reference whose id is in `previous` with another name), then every slot is linked to the reference its name means.
 * Returns the same array when nothing changed.
 */
export const reconcileReferenceLinks = (shots: ShotPrompt[], references: ReferenceItem[], previous: ReferenceNames): ShotPrompt[] => {
  const renamed = new Map<string, string>();
  for (const ref of references) {
    const before = previous.get(ref.id);
    if (before !== undefined && before !== ref.name && ref.name.trim()) renamed.set(ref.id, ref.name);
  }
  let changed = false;
  const next = shots.map((shot) => {
    let characters = shot.characters ?? [];
    let environment = shot.environment ?? null;
    let products = shot.products ?? [];
    if (renamed.size) {
      characters = characters.map((name, index) => renamed.get(shot.characterIds?.[index] ?? '') ?? name);
      if (shot.environmentId && renamed.has(shot.environmentId)) environment = renamed.get(shot.environmentId)!;
      products = products.map((name, index) => renamed.get(shot.productIds?.[index] ?? '') ?? name);
    }
    const characterIds = linkSlots(characters, shot.characterIds, references, 'character');
    const environmentId = environment ? linkSlots([environment], shot.environmentId ? [shot.environmentId] : undefined, references, 'environment')[0] : '';
    const productIds = linkSlots(products, shot.productIds, references, 'object');
    const patch: Partial<ShotPrompt> = {};
    if (!sameList(characters, shot.characters)) patch.characters = characters;
    if (environment !== (shot.environment ?? null)) patch.environment = environment;
    if (!sameList(products, shot.products) && shot.products) patch.products = products;
    const hasAnyId = characterIds.some(Boolean) || environmentId || productIds.some(Boolean);
    if (!sameList(characterIds, shot.characterIds) && (hasAnyId || shot.characterIds)) patch.characterIds = characterIds;
    if ((environmentId || '') !== (shot.environmentId ?? '') ) patch.environmentId = environmentId || undefined;
    if (!sameList(productIds, shot.productIds) && (productIds.some(Boolean) || shot.productIds)) patch.productIds = productIds;
    if (Object.keys(patch).length === 0) return shot;
    changed = true;
    return { ...shot, ...patch };
  });
  return changed ? next : shots;
};
