/**
 * Proxy controls of the Edit page (plan 89, stage 7): "Use proxies" and "Make proxies".
 *
 * A proxy is a smaller preview copy of a video (MediaItem.url) next to the original (MediaItem.sourceUrl); the export always reads the
 * original (APP-391). "Use proxies" only changes what the Program monitor reads: switched off, the monitor plays the originals.
 * Nothing saved changes, and the export never looks at this switch.
 */
import type { MediaItem } from '../types.ts';
import { fileUrlToLocalPath } from '../services/videoIngestService.ts';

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

export const USE_PROXIES_KEY = 'avpe.playback.useProxies';
