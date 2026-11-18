/**
 * Guard for "Delete files too" on a project.
 *
 * A project is whatever folder holds a project.json, and nothing stops someone choosing a broad
 * folder for it: a drive root, their home folder, or the folder the editor itself is installed
 * in. Deleting that "project" would move everything inside along with it. This decides, before
 * anything is touched, whether a folder is safe to remove as a project.
 */
const path = require('path');

const normalize = (value) => {
  const resolved = path.resolve(String(value || '')).replace(/[\\/]+$/, '');
  // Windows paths compare without case; POSIX paths keep theirs.
  return process.platform === 'win32' ? resolved.toLowerCase() : resolved;
};

/** True when `child` is `parent` itself or lies anywhere inside it. */
const isInside = (parent, child) => {
  const a = normalize(parent);
  const b = normalize(child);
  if (!a || !b) return false;
  if (a === b) return true;
  return b.startsWith(a.endsWith(path.sep) ? a : a + path.sep);
};

/**
 * Why this folder must not be deleted as a project, or null when it may be.
 * `protectedPaths` are things that must survive: the running app, its data folder, the user's
 * home folder. Each is `{ path, label }`.
 */
const unsafeToTrashReason = (folderPath, protectedPaths = []) => {
  const resolved = path.resolve(String(folderPath || ''));
  if (path.parse(resolved).root === resolved) {
    return 'This project folder is a whole drive, so its files cannot be deleted from here. Use "Remove from list" instead.';
  }
  for (const entry of protectedPaths) {
    if (!entry || !entry.path) continue;
    if (isInside(resolved, entry.path)) {
      return `This project folder also contains ${entry.label}, so deleting its files would remove that too. Use "Remove from list" instead.`;
    }
  }
  return null;
};

module.exports = { isInside, unsafeToTrashReason };
