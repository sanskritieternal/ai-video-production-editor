import { useSyncExternalStore } from 'react';
import { getRunningShotKeys, subscribeShotRuns } from '../services/shotRunControl';

/** The keys of the shot runs open right now ("video:3", "image:3"), for the buttons on the shot cards. */
export const useShotRuns = (): string[] => useSyncExternalStore(subscribeShotRuns, getRunningShotKeys);
