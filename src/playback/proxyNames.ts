/**
 * Which proxy files already have the short key-frame interval (APP-903, APP-917).
 *
 * Proxies made since APP-903 carry "-k12-" in the file name ("clip-k12-<key>.mp4"), and a proxy that a saved project copied into its own
 * folder keeps the tag as a "-k12" ending ("clip_<id>-k12.mp4"). A proxy without the tag has a long key-frame interval: it still plays, and
 * "Remake proxies" can replace it. A WebM proxy (a video with transparency) is never remade.
 */

const fileNameOf = (url: string): string => {
    const clean = String(url || '').split('#')[0].split('?')[0].split('\\').join('/');
    const name = clean.slice(clean.lastIndexOf('/') + 1);
    try { return decodeURIComponent(name).toLowerCase(); } catch { return name.toLowerCase(); }
};

/** True when the proxy file is an MP4 proxy made without the short key-frame interval. */
export function isOldProxy(proxyUrlOrPath: string | undefined | null): boolean {
    const name = fileNameOf(proxyUrlOrPath || '');
    if (!name.endsWith('.mp4')) return false;
    return !(/-k12-[0-9a-f]{12}\.mp4$/.test(name) || /-k12\.mp4$/.test(name));
}
