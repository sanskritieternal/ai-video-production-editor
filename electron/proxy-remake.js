// Helpers for "Remake proxies" (APP-917): which proxy files in the cache folder are old (made without the short key-frame interval), and
// removing them safely once the editor plays the new ones.
const fs = require('fs');
const path = require('path');

const PROXY_FILE = /-[0-9a-f]{12}\.mp4$/i;
const SHORT_PROXY_FILE = /-k12-[0-9a-f]{12}\.mp4$/i;

/** A proxy file name made by the editor without the "-k12-" tag: "name-<12 hex>.mp4". WebM proxies and project copies do not match. */
const isOldProxyName = (name) => PROXY_FILE.test(String(name || '')) && !SHORT_PROXY_FILE.test(String(name || ''));

const sameFile = (a, b) => {
    const left = path.resolve(a);
    const right = path.resolve(b);
    return process.platform === 'win32' ? left.toLowerCase() === right.toLowerCase() : left === right;
};

/**
 * Deletes old proxy files from `cacheRoot`. Only a file that sits directly in the cache folder and has an old proxy name is touched, and a
 * file listed in `keepPaths` (a proxy another media item still plays) is never deleted. A file that cannot be deleted (it is open) stays.
 */
const removeOldProxyFiles = async ({ cacheRoot, paths = [], keepPaths = [] }) => {
    const removed = [];
    const kept = [];
    const root = path.resolve(cacheRoot);
    for (const entry of Array.isArray(paths) ? paths.slice(0, 500) : []) {
        if (typeof entry !== 'string' || !entry) continue;
        const target = path.resolve(entry);
        const inCache = sameFile(path.dirname(target), root);
        const inUse = (Array.isArray(keepPaths) ? keepPaths : []).some((other) => typeof other === 'string' && other && sameFile(other, target));
        if (!inCache || !isOldProxyName(path.basename(target)) || inUse) { kept.push(target); continue; }
        try {
            await fs.promises.unlink(target);
            removed.push(target);
        } catch {
            kept.push(target);
        }
    }
    return { removed, kept };
};

module.exports = { isOldProxyName, removeOldProxyFiles };
