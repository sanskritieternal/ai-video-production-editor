// Long render batches need the machine awake and room on the disk.
//
// - acquire()/release() hold one power-save blocker while at least one batch is running, so the
//   system does not suspend the app mid-render (a minimized or idle window stalled tool calls).
// - freeSpace(folder) reports free and total bytes of the drive that holds a folder, so the
//   renderer can warn before a batch that will not fit.

const fs = require('fs');
const path = require('path');

const createBatchGuard = ({ powerSaveBlocker, statfs = fs.promises.statfs } = {}) => {
  let holders = 0;
  let blockerId = null;

  const acquire = () => {
    holders += 1;
    if (holders === 1 && powerSaveBlocker) {
      try { blockerId = powerSaveBlocker.start('prevent-app-suspension'); } catch { blockerId = null; }
    }
    return { holders, awake: blockerId !== null };
  };

  const release = () => {
    if (holders === 0) return { holders: 0, awake: false };
    holders -= 1;
    if (holders === 0 && blockerId !== null && powerSaveBlocker) {
      try { powerSaveBlocker.stop(blockerId); } catch { /* already stopped */ }
      blockerId = null;
    }
    return { holders, awake: blockerId !== null };
  };

  const releaseAll = () => {
    while (holders > 0) release();
  };

  /** Free and total bytes on the drive holding `folder`; walks up to the nearest folder that exists. */
  const freeSpace = async (folder) => {
    let target = path.resolve(String(folder || '.'));
    for (let depth = 0; depth < 32; depth += 1) {
      try {
        const info = await statfs(target);
        const block = Number(info.bsize) || 1;
        return { ok: true, freeBytes: Number(info.bavail) * block, totalBytes: Number(info.blocks) * block, checked: target };
      } catch (error) {
        const parent = path.dirname(target);
        if (parent === target) return { ok: false, error: String(error && error.message || error) };
        target = parent;
      }
    }
    return { ok: false, error: 'No existing folder found.' };
  };

  return { acquire, release, releaseAll, freeSpace, state: () => ({ holders, awake: blockerId !== null }) };
};

module.exports = { createBatchGuard };
