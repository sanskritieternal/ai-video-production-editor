// Duplicate a project folder from the Projects list (audit A-014, "Duplicate project").
// The copy is a sibling folder ("<name> copy", "<name> copy 2", ...), a full copy of the folder, with its own title.
// The copy does not keep the cloud-sync link: two projects pointing at one remote file would overwrite each other.
const fs = require('fs/promises');
const path = require('path');

const PROJECT_FILE_NAME = 'project.json';
// Leftovers of a save that was cut short; they must not travel into the copy.
const SKIP_NAMES = new Set(['project.json.tmp']);

const stripTrailingSeparators = (value) => String(value || '').replace(/[/\\]+$/, '');

// Characters Windows does not allow in a folder name, plus control characters.
const safeFolderName = (value) => String(value || '').replace(/[<>:"/\\|?*\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().replace(/[. ]+$/, '');

/** "My Film" -> "My Film copy" -> "My Film copy 2"; a copy of a copy keeps one "copy". */
const copyName = (name, attempt = 1) => {
  const base = String(name || 'Untitled project').trim().replace(/ copy(?: \d+)?$/i, '') || 'Untitled project';
  return attempt <= 1 ? `${base} copy` : `${base} copy ${attempt}`;
};

const pathExists = async (target) => {
  try { await fs.access(target); return true; } catch { return false; }
};

/** The first sibling folder name that is free, with the display name that goes with it. */
const pickFreeDestination = async (sourceFolder, displayName) => {
  const parent = path.dirname(stripTrailingSeparators(sourceFolder));
  for (let attempt = 1; attempt < 1000; attempt += 1) {
    const name = copyName(displayName, attempt);
    const folderName = safeFolderName(name) || `Project copy ${attempt}`;
    const destination = path.join(parent, folderName);
    if (!(await pathExists(destination))) return { destination, name };
  }
  throw new Error('Could not find a free folder name for the copy.');
};

/**
 * @param {string} sourceFolder the project folder to copy (must hold project.json)
 * @param {{ readProject?: (folder: string) => Promise<object>, writeProject?: (folder: string, data: object) => Promise<void> }} [io]
 *   the reader and writer of project.json; the editor passes its worker-backed ones, the default is plain JSON.
 * @returns {Promise<{ ok: true, path: string, name: string }>}
 */
const duplicateProjectFolder = async (sourceFolder, io = {}) => {
  if (!sourceFolder || typeof sourceFolder !== 'string') throw new Error('A project folder path is required.');
  const source = stripTrailingSeparators(sourceFolder);
  const readProject = io.readProject || (async (folder) => JSON.parse(await fs.readFile(path.join(folder, PROJECT_FILE_NAME), 'utf8')));
  const writeProject = io.writeProject || (async (folder, data) => {
    const target = path.join(folder, PROJECT_FILE_NAME);
    await fs.writeFile(`${target}.tmp`, JSON.stringify(data, null, 2), 'utf8');
    await fs.rename(`${target}.tmp`, target);
  });
  if (!(await pathExists(path.join(source, PROJECT_FILE_NAME)))) {
    throw new Error('That folder does not look like a project (no project.json found).');
  }
  const original = await readProject(source);
  const displayName = String((original && (original.name || (original.storyBible && original.storyBible.title))) || path.basename(source));
  const { destination, name } = await pickFreeDestination(source, displayName);
  try {
    await fs.cp(source, destination, {
      recursive: true,
      errorOnExist: true,
      force: false,
      filter: (from) => !SKIP_NAMES.has(path.basename(from)),
    });
    const copy = await readProject(destination);
    copy.name = name;
    if (copy.storyBible && typeof copy.storyBible === 'object') copy.storyBible.title = name;
    delete copy.sync;
    await writeProject(destination, copy);
  } catch (error) {
    // A half-made copy is worse than none: remove what this call created, never anything else.
    await fs.rm(destination, { recursive: true, force: true }).catch(() => undefined);
    throw error;
  }
  return { ok: true, path: destination, name };
};

module.exports = { duplicateProjectFolder, copyName, safeFolderName, pickFreeDestination };
