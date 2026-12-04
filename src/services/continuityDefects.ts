// Cross-shot continuity defects (audit D-035, D-041): specific things that went wrong between shots, each attributed to the shots and the
// reference involved, with a confidence and a way for the person to say "this is intended". Deterministic and free: nothing here calls a model.
// The existing Gemini review scores how alike two pictures look; this reads the shot list and the references.
import type { ReferenceItem, ShotPrompt } from '../types';

export type DefectKind = 'outfit-change' | 'missing-reference-image' | 'unknown-reference' | 'environment-jump' | 'prop-vanishes' | 'lighting-jump' | 'draft-reference';
export type DefectConfidence = 'high' | 'medium' | 'low';

export type ContinuityDefect = {
  /** Stable key: the same defect has the same key after the list is edited, so an override keeps applying. */
  key: string;
  kind: DefectKind;
  confidence: DefectConfidence;
  /** The shots involved, in order. */
  shots: number[];
  /** The reference involved, when there is one. */
  referenceId?: string;
  referenceName?: string;
  message: string;
};

const sameScene = (a: ShotPrompt, b: ShotPrompt) => (a.sceneNumber ?? null) === (b.sceneNumber ?? null);
const byOrder = (shots: ShotPrompt[]) => [...shots].sort((a, b) => (a.sceneNumber ?? 0) - (b.sceneNumber ?? 0) || (a.sceneShotNumber ?? a.shot) - (b.sceneShotNumber ?? b.shot) || a.shot - b.shot);
const label = (shot: ShotPrompt) => (shot.shotLabel ? `shot ${shot.shotLabel}` : `shot ${shot.shot}`);
const find = (references: ReferenceItem[], type: ReferenceItem['type'][], name: string) => references.find((ref) => type.includes(ref.type) && ref.name.trim().toLowerCase() === name.trim().toLowerCase());

export const findContinuityDefects = (shots: ShotPrompt[], references: ReferenceItem[]): ContinuityDefect[] => {
  const defects: ContinuityDefect[] = [];
  const add = (defect: Omit<ContinuityDefect, 'key'>) => defects.push({ ...defect, key: `${defect.kind}:${defect.shots.join('-')}:${defect.referenceId ?? ''}` });
  const ordered = byOrder(shots);
  const anyApprovalSet = references.some((ref) => ref.approval !== undefined);

  ordered.forEach((shot, index) => {
    // A reference that is named in the shot but missing or without a picture: the shot cannot match it.
    for (const name of shot.characters || []) {
      const ref = find(references, ['character'], name);
      if (!ref) add({ kind: 'unknown-reference', confidence: 'high', shots: [shot.shot], referenceName: name, message: `${label(shot)}: "${name}" is not in the cast list, so no reference picture is used for this character.` });
      else if (!ref.imageUrl) add({ kind: 'missing-reference-image', confidence: 'high', shots: [shot.shot], referenceId: ref.id, referenceName: ref.name, message: `${label(shot)}: ${ref.name} has no reference picture yet, so the character can look different in every shot.` });
      else if (anyApprovalSet && ref.approval === 'draft') add({ kind: 'draft-reference', confidence: 'low', shots: [shot.shot], referenceId: ref.id, referenceName: ref.name, message: `${label(shot)}: the reference picture of ${ref.name} is still a draft; approve it before generating many shots from it.` });
    }
    if (shot.environment) {
      const place = find(references, ['environment'], shot.environment);
      if (place && !place.imageUrl) add({ kind: 'missing-reference-image', confidence: 'medium', shots: [shot.shot], referenceId: place.id, referenceName: place.name, message: `${label(shot)}: the location ${place.name} has no reference picture, so it can look different in every shot.` });
    }

    const previous = ordered[index - 1];
    if (!previous || !sameScene(previous, shot)) return;
    // The same character wears something else in the next shot of the same scene.
    for (const name of shot.characters || []) {
      if (!(previous.characters || []).some((other) => other.toLowerCase() === name.toLowerCase())) continue;
      const ref = find(references, ['character'], name);
      if (!ref) continue;
      const before = previous.outfitSelections?.[ref.id];
      const now = shot.outfitSelections?.[ref.id];
      if ((before || now) && before !== now) {
        const nameOf = (id?: string) => ref.outfits?.find((outfit) => outfit.id === id)?.name || 'the base look';
        add({ kind: 'outfit-change', confidence: 'medium', shots: [previous.shot, shot.shot], referenceId: ref.id, referenceName: ref.name, message: `${ref.name} wears ${nameOf(before)} in ${label(previous)} and ${nameOf(now)} in ${label(shot)}, in the same scene. Fine if there is a costume change; otherwise pick one outfit.` });
      }
    }
    if (previous.environment && shot.environment && previous.environment.toLowerCase() !== shot.environment.toLowerCase()) {
      add({ kind: 'environment-jump', confidence: 'medium', shots: [previous.shot, shot.shot], message: `The location changes from ${previous.environment} (${label(previous)}) to ${shot.environment} (${label(shot)}) inside one scene.` });
    }
    if (previous.lightingPresetId && shot.lightingPresetId && previous.lightingPresetId !== shot.lightingPresetId) {
      add({ kind: 'lighting-jump', confidence: 'low', shots: [previous.shot, shot.shot], message: `The light changes from ${previous.lightingPresetId} (${label(previous)}) to ${shot.lightingPresetId} (${label(shot)}) inside one scene.` });
    }
    // A prop in the shot before and the shot after, but not in this one.
    const next = ordered[index + 1];
    if (next && sameScene(shot, next)) {
      for (const prop of previous.products || []) {
        const inNext = (next.products || []).some((other) => other.toLowerCase() === prop.toLowerCase());
        const inThis = (shot.products || []).some((other) => other.toLowerCase() === prop.toLowerCase());
        if (inNext && !inThis) {
          const ref = find(references, ['prop', 'product'], prop);
          add({ kind: 'prop-vanishes', confidence: 'low', shots: [previous.shot, shot.shot, next.shot], referenceId: ref?.id, referenceName: prop, message: `${prop} is in ${label(previous)} and ${label(next)} but not in ${label(shot)} between them.` });
        }
      }
    }
  });
  return defects;
};

/** The defects the person has not marked as intended. */
export const withoutOverrides = (defects: ContinuityDefect[], overrides: readonly string[]): ContinuityDefect[] => defects.filter((defect) => !overrides.includes(defect.key));

// The overrides ("this is intended") are saved with the project as continuityOverrides.
let current: string[] = [];
type Listener = (value: string[], source: 'project' | 'user') => void;
const listeners = new Set<Listener>();
export const getContinuityOverrides = (): string[] => current;
export const subscribeContinuityOverrides = (listener: Listener): (() => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
const apply = (next: string[], source: 'project' | 'user') => { if (JSON.stringify(next) === JSON.stringify(current)) return; current = next; listeners.forEach((listener) => listener(next, source)); };
export const setContinuityOverrides = (value: unknown): void => apply(Array.isArray(value) ? [...new Set(value.filter((entry): entry is string => typeof entry === 'string'))].slice(0, 500) : [], 'project');
export const markDefectIntended = (key: string): void => apply([...new Set([...current, key])].slice(-500), 'user');
export const unmarkDefectIntended = (key: string): void => apply(current.filter((entry) => entry !== key), 'user');
