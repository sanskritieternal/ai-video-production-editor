// File steps for the publishing plan (plan 51, Phase 2A): pick the finished video with a file dialog, and write a package into a
// project's Export folder. Nothing is sent anywhere. Paths are checked the same way the other project file calls check them
// (inside the project folder, and not a sensitive place).

const fs = require('fs/promises');
const fsSync = require('fs');
const crypto = require('crypto');
const path = require('path');

const VIDEO_EXTENSIONS = ['mp4', 'mov', 'm4v', 'webm', 'mkv'];

/** True for a file name with a video extension (case-insensitive). */
const isVideoName = (name) => VIDEO_EXTENSIONS.includes(path.extname(String(name || '')).slice(1).toLowerCase());

/** True when the target is inside the given project folder and not the folder itself. */
const isInside = (root, target) => {
  const relative = path.relative(path.resolve(root), path.resolve(target));
  return Boolean(relative) && !relative.startsWith('..') && !path.isAbsolute(relative);
};

// ---- Writing a package without damaging the last good one (APP-795, APP-796) ----------------------------------------------
// The package is built in a staging folder next to the target, checked, and only then swapped in. The folder that was there
// before is kept until the swap has worked, and is put back if it fails. A manifest names the files the app wrote, so a
// later export removes exactly those (a removed title, an old video) and leaves files the owner added.

const MANIFEST_NAME = 'package-manifest.json';
/** Files an older build wrote before there was a manifest. Videos are recognised by their extension. */
const LEGACY_TEXT_FILES = ['caption.txt', 'readme.md', 'title.txt', 'pinned_comment.txt'];

class PackageCanceled extends Error {
  constructor() {
    super('The export was cancelled. The earlier package, if there was one, is unchanged.');
    this.name = 'PackageCanceled';
  }
}

const sha256Buffer = (data) => crypto.createHash('sha256').update(data).digest('hex');

const sha256File = (file) => new Promise((resolve, reject) => {
  const hash = crypto.createHash('sha256');
  const stream = fsSync.createReadStream(file);
  stream.on('error', reject);
  stream.on('data', (chunk) => hash.update(chunk));
  stream.on('end', () => resolve(hash.digest('hex')));
});

const safeName = (name) => {
  const text = String(name || '');
  if (!text || text === '.' || text === '..' || /[\\/\0]/.test(text)) throw new Error(`"${text}" is not a usable file name for a package.`);
  return text;
};

const exists = async (file) => Boolean(await fs.stat(file).catch(() => null));

/** Reads the manifest of a package folder; null when there is none or it cannot be read. */
const readManifest = async (dir) => {
  try {
    const parsed = JSON.parse(await fs.readFile(path.join(dir, MANIFEST_NAME), 'utf8'));
    return parsed && Array.isArray(parsed.files) ? parsed : null;
  } catch {
    return null;
  }
};

/** The names in an existing package folder that the app wrote earlier (so an export may replace or remove them). */
const ownedNames = (manifest, listing) => {
  if (manifest) return new Set(manifest.files.map((file) => String(file.name).toLowerCase()));
  return new Set(
    listing
      .filter((entry) => entry.isFile() && (LEGACY_TEXT_FILES.includes(entry.name.toLowerCase()) || isVideoName(entry.name)))
      .map((entry) => entry.name.toLowerCase()),
  );
};

const keepUserEntry = async (impl, source, destination) => {
  const stat = await impl.stat(source);
  if (stat.isDirectory()) { await impl.cp(source, destination, { recursive: true }); return; }
  try { await impl.link(source, destination); } catch { await impl.copyFile(source, destination); }
};

/**
 * Removes a folder, trying again when Windows says it is busy. A virus scanner or the search indexer often holds a file we just
 * wrote for a moment, so one `rm` can fail with EBUSY/EPERM/ENOTEMPTY and leave the staging folder behind (APP-825). Never throws:
 * a folder that still cannot be removed is swept by the next export.
 */
const removeTree = async (impl, dir) => {
  for (let attempt = 0; attempt < 6; attempt += 1) {
    try { await impl.rm(dir, { recursive: true, force: true }); return true; } catch { /* busy, wait and try again */ }
    await new Promise((resolve) => setTimeout(resolve, 40 * (attempt + 1)));
  }
  return false;
};

/**
 * Writes `files` (text) and the video into `folder` inside the project: stage, verify, then swap. `options.fs` replaces file
 * calls (tests inject failures), `options.signal` cancels, `options.onStage(stage)` runs before each stage
 * ('start', 'write-text', 'copy-video', 'verify', 'promote').
 */
const writePackageDirectory = async (payload, deps, options = {}) => {
  const { folderPath, folder, files, video } = payload || {};
  if (!folderPath || !folder || !Array.isArray(files)) throw new Error('Missing folder or files for the package.');
  const impl = { ...fs, ...(options.fs || {}) };
  const stage = async (name) => {
    if (options.signal && options.signal.aborted) throw new PackageCanceled();
    if (options.onStage) await options.onStage(name);
    if (options.signal && options.signal.aborted) throw new PackageCanceled();
  };

  const target = deps.resolveProjectPath(folderPath, folder);
  if (!isInside(folderPath, target)) throw new Error('The package must stay inside the project folder.');
  await deps.assertNotSensitivePath(target);

  const textFiles = files.map((file) => ({ name: safeName(file.name), text: String(file.text ?? '') }));
  const videoName = video && video.name ? safeName(video.name) : null;
  if (video && !isVideoName(video.sourcePath)) throw new Error('Only video files can be copied into a package.');
  const owned = [...textFiles.map((file) => file.name), ...(videoName ? [videoName] : [])];
  const lowered = owned.map((name) => name.toLowerCase());
  if (new Set(lowered).size !== lowered.length || lowered.includes(MANIFEST_NAME)) throw new Error('Two files of the package would get the same name.');

  const parent = path.dirname(target);
  const base = path.basename(target);
  await fs.mkdir(parent, { recursive: true });

  await stage('start');
  // Put back a package that an interrupted export moved aside, and sweep staging folders an interrupted export left.
  const siblings = await fs.readdir(parent).catch(() => []);
  const leftovers = siblings.filter((name) => name.startsWith(`.previous-${base}-`));
  if (!(await exists(target)) && leftovers.length > 0) await fs.rename(path.join(parent, leftovers[leftovers.length - 1]), target);
  for (const name of siblings) {
    if (name.startsWith(`.staging-${base}-`) || (name.startsWith(`.previous-${base}-`) && (await exists(target)))) {
      await removeTree(impl, path.join(parent, name));
    }
  }

  const hadTarget = await exists(target);
  const listing = hadTarget ? await fs.readdir(target, { withFileTypes: true }) : [];
  const oldManifest = hadTarget ? await readManifest(target) : null;
  const oldOwned = ownedNames(oldManifest, listing);
  const userEntries = listing.filter((entry) => entry.name.toLowerCase() !== MANIFEST_NAME && !oldOwned.has(entry.name.toLowerCase()));
  const clash = userEntries.find((entry) => lowered.includes(entry.name.toLowerCase()));
  if (clash) throw new Error(`A file you added to the package folder is called "${clash.name}", the name this export needs. Rename or move it, then export again.`);

  const staging = await fs.mkdtemp(path.join(parent, `.staging-${base}-`));
  try {
    await stage('write-text');
    for (const file of textFiles) await impl.writeFile(path.join(staging, file.name), file.text, { encoding: 'utf8', flag: 'wx' });

    let videoSource = null;
    if (video) {
      await stage('copy-video');
      videoSource = await impl.stat(video.sourcePath).catch(() => null);
      if (!videoSource || !videoSource.isFile()) throw new Error('The chosen video is no longer there. Pick it again.');
      await impl.copyFile(video.sourcePath, path.join(staging, videoName));
    }

    await stage('verify');
    const manifestFiles = [];
    for (const file of textFiles) {
      const data = await impl.readFile(path.join(staging, file.name));
      const expected = Buffer.from(file.text, 'utf8');
      if (data.length !== expected.length || sha256Buffer(data) !== sha256Buffer(expected)) {
        throw new Error(`"${file.name}" was not written completely. The earlier package is unchanged.`);
      }
      manifestFiles.push({ name: file.name, bytes: data.length, sha256: sha256Buffer(data) });
    }
    let videoResult = null;
    if (video) {
      const stagedPath = path.join(staging, videoName);
      const staged = await impl.stat(stagedPath);
      const after = await impl.stat(video.sourcePath).catch(() => null);
      if (staged.size !== videoSource.size || !after || after.size !== videoSource.size || after.mtimeMs !== videoSource.mtimeMs) {
        throw new Error('The video was not copied completely, or it changed while it was copied. The earlier package is unchanged.');
      }
      const digest = await sha256File(stagedPath);
      manifestFiles.push({ name: videoName, bytes: staged.size, sha256: digest });
      videoResult = { name: videoName, bytes: staged.size, mtimeMs: videoSource.mtimeMs, sha256: digest };
    }

    const oldRevision = oldManifest && Number(oldManifest.revision) > 0 ? Number(oldManifest.revision) : hadTarget ? 1 : 0;
    const revision = oldRevision + 1;
    const manifest = { version: 1, revision, files: manifestFiles };
    await impl.writeFile(path.join(staging, MANIFEST_NAME), `${JSON.stringify(manifest, null, 2)}\n`, { encoding: 'utf8', flag: 'wx' });
    for (const entry of userEntries) await keepUserEntry(impl, path.join(target, entry.name), path.join(staging, entry.name));

    await stage('promote');
    let previous = null;
    if (hadTarget) {
      previous = path.join(parent, `.previous-${base}-${crypto.randomBytes(4).toString('hex')}`);
      try {
        await impl.rename(target, previous);
      } catch (error) {
        throw new Error(`The earlier package could not be set aside (is a file in it open in another program?). It is unchanged. ${error && error.message ? error.message : ''}`.trim());
      }
    }
    try {
      await impl.rename(staging, target);
    } catch (error) {
      if (previous) await fs.rename(previous, target).catch(() => {});
      throw new Error(`The new package could not be put in place; the earlier one is unchanged. ${error && error.message ? error.message : ''}`.trim());
    }
    if (previous) await removeTree(impl, previous);
    return { ok: true, folder, revision, files: manifestFiles, video: videoResult, kept: userEntries.map((entry) => entry.name) };
  } catch (error) {
    await removeTree(impl, staging);
    throw error;
  }
};

/**
 * Registers the IPC calls. `resolveProjectPath` and `assertNotSensitivePath` are the project file helpers from main.js, passed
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
    return { path: sourcePath, name: path.basename(sourcePath), bytes: stat.size, modifiedMs: stat.mtimeMs };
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

  ipcMain.handle('publish:writePackage', (_event, payload) => writePackageDirectory(payload, { resolveProjectPath, assertNotSensitivePath }));
};

module.exports = { register, isVideoName, isInside, VIDEO_EXTENSIONS, writePackageDirectory, PackageCanceled, MANIFEST_NAME };
