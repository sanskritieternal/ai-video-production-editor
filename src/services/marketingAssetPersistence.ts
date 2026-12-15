import { persistImageUrl } from './imageUrlPersistence.ts';
import type { ExtraAssetsState } from '../types';

/** Object URLs expire when the renderer closes. Turn them into data: urls here; saveProjectToFolder then writes every one as a file in the project folder (APP-929). */
export async function persistMarketingImages(state: ExtraAssetsState): Promise<ExtraAssetsState> {
  const pending = new Map<string, Promise<string>>();
  const persist = (url: string): Promise<string> => {
    if (!url.startsWith('blob:')) return Promise.resolve(url);
    if (!pending.has(url)) pending.set(url, persistImageUrl(url));
    return pending.get(url)!;
  };
  return { ...state, assets: await Promise.all((state.assets || []).map(async asset => ({
    ...asset,
    ...(asset.imageUrl ? { imageUrl: await persist(asset.imageUrl) } : {}),
    ...(asset.imageVersions ? { imageVersions: await Promise.all(asset.imageVersions.map(persist)) } : {}),
    isGenerating: false,
  }))) };
}
