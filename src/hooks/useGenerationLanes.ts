import { useCallback, useSyncExternalStore } from 'react';
import { getGenerationLanes, getGenerationLanesFor, setGenerationLanes, setGenerationLanesFor, subscribeGenerationLanes, type GenerationLaneKind } from '../services/generationLanes';

/** The "generations at the same time" setting, kept in step across pages and windows. */
export const useGenerationLanes = (kind?: GenerationLaneKind): [number, (value: number) => void] => {
  const read = () => (kind ? getGenerationLanesFor(kind) : getGenerationLanes());
  const lanes = useSyncExternalStore(subscribeGenerationLanes, read, read);
  const update = useCallback((value: number) => { if (kind) setGenerationLanesFor(kind, value); else setGenerationLanes(value); }, [kind]);
  return [lanes, update];
};
