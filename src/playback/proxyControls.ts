/**
 * Proxy controls of the Edit page (plan 89, stage 7): "Use proxies" and "Make proxies".
 *
 * A proxy is a smaller preview copy of a video (MediaItem.url) next to the original (MediaItem.sourceUrl); the export always reads the
 * original (APP-391). "Use proxies" only changes what the Program monitor reads: switched off, the monitor plays the originals.
 * Nothing saved changes, and the export never looks at this switch.
 */
import type { MediaItem } from '../types.ts';
import { fileUrlToLocalPath } from '../services/videoIngestService.ts';
import { isOldProxy } from './proxyNames.ts';

/** The media the monitor and the render cache read. With proxies off, a proxy item shows its original. */
export function monitorMediaItems(media: MediaItem[], useProxies: boolean): MediaItem[] {
    if (useProxies) return media;
    if (!media.some((item) => item.proxyPreview && item.sourceUrl)) return media;
    return media.map((item) => (item.proxyPreview && item.sourceUrl ? { ...item, url: item.sourceUrl, proxyPreview: false } : item));
}

/** `alsoFrom`: the file the project copied the video from, when it is a local file: a proxy made for that file is a proxy for this one too. */
export type ProxyCandidate = { item: MediaItem; filePath: string; alsoFrom: string[] };

/** Videos on this computer that have no proxy yet. `onlyIds` limits it to those items (for example the ones the sequence uses). */
export function proxyCandidates(media: MediaItem[], onlyIds?: ReadonlySet<string>): ProxyCandidate[] {
    const found: ProxyCandidate[] = [];
    for (const item of media) {
        if (item.type !== 'video' || item.proxyPreview) continue;
        if (onlyIds && !onlyIds.has(item.id)) continue;
        const filePath = fileUrlToLocalPath(item.sourceUrl || item.url);
        if (!filePath) continue;
        const origin = fileUrlToLocalPath(item.originUrl);
        found.push({ item, filePath, alsoFrom: origin && origin !== filePath ? [origin] : [] });
    }
    return found;
}

/**
 * The videos to look for an existing proxy for: no proxy known to the project yet, and not looked at before (`lookedAt` remembers the
 * item objects). A saved project keeps a proxy only once the project was saved after the proxy was made; a proxy that was made but not
 * saved is still in the cache folder, and the next look finds it (APP-893).
 */
export function proxyLookups(media: MediaItem[], lookedAt: { has: (item: MediaItem) => boolean }): ProxyCandidate[] {
    return proxyCandidates(media).filter((candidate) => !lookedAt.has(candidate.item));
}

export type ProxyResult = { proxyUrl?: string | null; sourceUrl: string; durationSeconds?: number | null };

/** The media item once its proxy exists: `url` is the proxy, `sourceUrl` stays the original. Null when no proxy came out. */
export function withProxy(item: MediaItem, result: ProxyResult): MediaItem | null {
    if (!result.proxyUrl || result.proxyUrl === result.sourceUrl) return null;
    return { ...item, url: result.proxyUrl, sourceUrl: result.sourceUrl, proxyPreview: true };
}

/** One original video whose proxy is replaced: `itemIds` are the media items that use it. */
export type RemakeGroup = { filePath: string; name: string; itemIds: string[] };

/**
 * The proxies "Remake proxies" replaces (APP-917): an MP4 proxy without the short key-frame tag (see proxyNames.ts), of a video that
 * still has its original on this computer. Items that share one original are one group, so it is made once.
 */
export function remakeGroups(media: MediaItem[]): RemakeGroup[] {
    const groups = new Map<string, RemakeGroup>();
    for (const item of media) {
        if (item.type !== 'video' || !item.proxyPreview || !item.sourceUrl || !isOldProxy(item.url)) continue;
        const filePath = fileUrlToLocalPath(item.sourceUrl);
        if (!filePath) continue;
        const key = filePath.toLowerCase();
        const group = groups.get(key) ?? { filePath, name: item.name, itemIds: [] };
        group.itemIds.push(item.id);
        groups.set(key, group);
    }
    return [...groups.values()];
}

/** Every local file the media items read right now (proxies and originals): "Remake proxies" never deletes one of these. */
export function filesInUse(media: MediaItem[]): string[] {
    const used = new Set<string>();
    for (const item of media) {
        for (const url of [item.url, item.sourceUrl]) {
            const local = fileUrlToLocalPath(url);
            if (local) used.add(local);
        }
    }
    return [...used];
}

/** How many media items "Remake proxies" would change. */
export function remakeCount(media: MediaItem[]): number {
    return remakeGroups(media).reduce((total, group) => total + group.itemIds.length, 0);
}

/** The items of one group with their new proxy. Items that no longer exist or got no new proxy are left out. */
export function withRemadeProxies(media: MediaItem[], group: RemakeGroup, result: ProxyResult): MediaItem[] {
    const mine = new Set(group.itemIds);
    const made: MediaItem[] = [];
    for (const item of media) {
        if (!mine.has(item.id) || !item.proxyPreview) continue;
        const next = withProxy(item, { ...result, sourceUrl: item.sourceUrl || result.sourceUrl });
        if (next && next.url !== item.url) made.push(next);
    }
    return made;
}

export const USE_PROXIES_KEY = 'avpe.playback.useProxies';
