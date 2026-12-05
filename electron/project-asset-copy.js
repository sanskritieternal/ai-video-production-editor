// A large media file that goes into a project is copied here by the main process, so its bytes never pass through the
// page (APP-391: the original behind a preview proxy). A source that is gone is reported, not fatal: the save keeps the
// path the file belongs at, and "relink" in the media health view can put it there.
const fs = require('fs/promises');
const path = require('path');

const statOrNull = async (file) => {
  try { return await fs.stat(file); } catch (error) { if (error && error.code === 'ENOENT') return null; throw error; }
};

/** Returns 'copied', 'unchanged', 'same' (source is the target) or 'missing' (no source file). */
const copyProjectAsset = async (sourcePath, targetPath) => {
  const source = path.resolve(String(sourcePath || ''));
  const target = path.resolve(targetPath);
  const same = process.platform === 'win32' ? source.toLowerCase() === target.toLowerCase() : source === target;
  if (same) return 'same';
  const from = await statOrNull(source);
  if (!from || !from.isFile()) return 'missing';
  const to = await statOrNull(target);
  if (to && to.size === from.size && Math.abs(to.mtimeMs - from.mtimeMs) < 2000) return 'unchanged';
  await fs.mkdir(path.dirname(target), { recursive: true });
  const partial = `${target}.${process.pid}.part`;
  try {
    await fs.copyFile(source, partial);
    await fs.utimes(partial, from.atime, from.mtime);
    await fs.rename(partial, target);
  } catch (error) {
    await fs.rm(partial, { force: true });
    throw error;
  }
  return 'copied';
};

module.exports = { copyProjectAsset };
