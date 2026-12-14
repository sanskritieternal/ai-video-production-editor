/**
 * What the Program monitor needs to play rendered sections (plan 89, stage 4): whether the render cache is on, and the file address
 * of every section that has been rendered, by content key. EditWorkspace provides it around the monitor; without a provider
 * (every other page) the monitor draws everything live, as before.
 */
import { createContext } from 'react';

export type RenderCacheValue = {
    enabled: boolean;
    urls: ReadonlyMap<string, string>;
};

export const DEFAULT_RENDER_CACHE_VALUE: RenderCacheValue = { enabled: false, urls: new Map() };

export const RenderCacheContext = createContext<RenderCacheValue>(DEFAULT_RENDER_CACHE_VALUE);
