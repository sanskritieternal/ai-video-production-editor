// File steps for the publishing plan (plan 51, Phase 2A): pick the finished video with a file dialog, and copy it into a project's
// Export folder. The copy is a plain file copy inside the project; nothing is sent anywhere. Paths are checked the same way the
// other project file calls check them (inside the project folder, and not a sensitive place).

const fs = require('fs/promises');
const path = require('path');

const VIDEO_EXTENSIONS = ['mp4', 'mov', 'm4v', 'webm', 'mkv'];

/** True for a file name with a video extension (case-insensitive). */
const isVideoName = (name) => VIDEO_EXTENSIONS.includes(path.extname(String(name || '')).slice(1).toLowerCase());

/** True when the target is inside the given project folder and not the folder itself. */
const isInside = (root, target) => {
  const relative = path.relative(path.resolve(root), path.resolve(target));
  return Boolean(relative) && !relative.startsWith('..') && !path.isAbsolute(relative);
};

/**
 * Registers the two IPC calls. `resolveProjectPath` and `assertNotSensitivePath` are the project file helpers from main.js, passed
 * in so this file has no electron import and can be tested.
 */
const register = ({ ipcMain, dialog, resolveProjectPath, assertNotSensitivePath }) => {
  ipcMain.handle('publish:pickVideo', async () => {
    const result = await dialog.showOpenDialog({
      properties: ['openFile'],
      filters: [
        { name: 'Video', extensions: VIDEO_EXTENSIONS },
        { name: 'All Files', extensions: ['*'] },
      ],
    });
    if (result.canceled || result.filePaths.length === 0) return null;
    const sourcePath = result.filePaths[0];
    if (!isVideoName(sourcePath)) throw new Error('Pick a video file (mp4, mov, m4v, webm or mkv).');
    const stat = await fs.stat(sourcePath);
    return { path: sourcePath, name: path.basename(sourcePath), bytes: stat.size };
  });

  ipcMain.handle('publish:copyIntoProject', async (_event, payload) => {
    const { folderPath, sourcePath, relativePath } = payload || {};
    if (!folderPath || !sourcePath || !relativePath) throw new Error('Missing folder, source or target for the copy.');
    if (!isVideoName(sourcePath)) throw new Error('Only video files can be copied into a package.');
    const source = await fs.stat(sourcePath).catch(() => null);
    if (!source || !source.isFile()) throw new Error('The chosen video is no longer there. Pick it again.');
    const target = resolveProjectPath(folderPath, relativePath);
    if (!isInside(folderPath, target)) throw new Error('The package must stay inside the project folder.');
    await assertNotSensitivePath(target);
    await fs.mkdir(path.dirname(target), { recursive: true });
    await fs.copyFile(sourcePath, target);
    return { ok: true, bytes: source.size };
  });
};

module.exports = { register, isVideoName, isInside, VIDEO_EXTENSIONS };
