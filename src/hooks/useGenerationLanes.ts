import { useCallback, useSyncExternalStore } from 'react';
import { getGenerationLanes, getGenerationLanesFor, hasProjectLanes, setGenerationLanes, setGenerationLanesFor, setProjectLane, subscribeGenerationLanes, type GenerationLaneKind } from '../services/generationLanes';

/** The "generations at the same time" setting, kept in step across pages and windows. */
export const useGenerationLanes = (kind?: GenerationLaneKind): [number, (value: number) => void] => {
  const read = () => (kind ? getGenerationLanesFor(kind) : getGenerationLanes());
  const lanes = useSyncExternalStore(subscribeGenerationLanes, read, read);
  // While this project has its own number for the kind, a change made here is a change to that number.
  const update = useCallback((value: number) => { if (kind && hasProjectLanes(kind)) setProjectLane(kind, value); else if (kind) setGenerationLanesFor(kind, value); else setGenerationLanes(value); }, [kind]);
  return [lanes, update];
};
