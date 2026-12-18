import { useCallback, useSyncExternalStore } from 'react';
import { getGenerationLanes, setGenerationLanes, subscribeGenerationLanes } from '../services/generationLanes';

/** The "generations at the same time" setting, kept in step across pages and windows. */
export const useGenerationLanes = (): [number, (value: number) => void] => {
  const lanes = useSyncExternalStore(subscribeGenerationLanes, () => getGenerationLanes(), () => getGenerationLanes());
  const update = useCallback((value: number) => { setGenerationLanes(value); }, []);
  return [lanes, update];
};
