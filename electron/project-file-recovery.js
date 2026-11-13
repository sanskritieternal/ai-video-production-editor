const fs = require('fs/promises');
const path = require('path');

const PROJECT_FILE_NAME = 'project.json';
const PROJECT_FILE_BACKUP_NAME = 'project.backup.json';
const PROJECT_FILE_TEMP_NAME = 'project.json.tmp';

const projectFilePath = (rootPath) => path.join(rootPath, PROJECT_FILE_NAME);
const projectBackupFilePath = (rootPath) => path.join(rootPath, PROJECT_FILE_BACKUP_NAME);
const projectTempFilePath = (rootPath) => path.join(rootPath, PROJECT_FILE_TEMP_NAME);

const stripBom = (value) => (value && value.charCodeAt(0) === 0xfeff ? value.slice(1) : value);

const parseProjectJson = (raw, sourceLabel = PROJECT_FILE_NAME) => {
  try {
    const value = JSON.parse(stripBom(raw));
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      throw new Error('the root value must be an object');
    }
    return value;
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new Error(`Invalid JSON in ${sourceLabel}: ${reason}`);
  }
};

const safeUnlink = async (targetPath) => {
  try {
    await fs.unlink(targetPath);
  } catch (error) {
    if (!error || error.code !== 'ENOENT') throw error;
  }
};

const readValidFile = async (targetPath, label) => {
  const raw = await fs.readFile(targetPath, 'utf8');
  return { raw, project: parseProjectJson(raw, label) };
};

// Yielding between heavy JSON.stringify/parse passes lets other pending IPC handlers
// (status polls, unrelated tool calls) run on the main process event loop instead of
// queuing behind one long uninterrupted synchronous stretch while a large project saves.
const yieldToEventLoop = () => new Promise((resolve) => setImmediate(resolve));

const writeTextAtomic = async (targetPath, payload, tempSuffix) => {
  const tempPath = `${targetPath}.${tempSuffix}.tmp`;
  try {
    await fs.writeFile(tempPath, payload, 'utf8');
    await yieldToEventLoop();
    parseProjectJson(await fs.readFile(tempPath, 'utf8'), path.basename(tempPath));
    await fs.rm(targetPath, { force: true });
    await fs.rename(tempPath, targetPath);
  } finally {
    await safeUnlink(tempPath).catch(() => undefined);
  }
};

/**
 * Saves a project while retaining the last known-good primary as the backup.
 * A damaged primary never replaces an already valid backup.
 */
const writeProjectJsonAtomic = async (rootPath, project) => {
  // JSON.stringify output can't itself be invalid JSON (it either produces valid JSON or
  // throws), so re-parsing it here would only re-pay the cost of validating the on-disk
  // write below, for a large project doubling the time the event loop sits blocked.
  const payload = JSON.stringify(project, null, 2);
  await yieldToEventLoop();
  const tempPath = projectTempFilePath(rootPath);
  const primaryPath = projectFilePath(rootPath);
  const backupPath = projectBackupFilePath(rootPath);

  try {
    await fs.writeFile(tempPath, payload, 'utf8');
    await yieldToEventLoop();
    parseProjectJson(await fs.readFile(tempPath, 'utf8'), PROJECT_FILE_TEMP_NAME);

    let previousPrimary = null;
    try {
      previousPrimary = await readValidFile(primaryPath, PROJECT_FILE_NAME);
    } catch {
      // Missing or damaged primaries are not allowed to replace a good backup.
    }
    await yieldToEventLoop();
    if (previousPrimary) {
      await writeTextAtomic(backupPath, previousPrimary.raw, 'backup-write');
    }

    await fs.rm(primaryPath, { force: true });
    await fs.rename(tempPath, primaryPath);

    // A new project has no previous generation, so seed its recovery copy.
    try {
      await readValidFile(backupPath, PROJECT_FILE_BACKUP_NAME);
    } catch {
      await writeTextAtomic(backupPath, payload, 'backup-seed');
    }
  } finally {
    await safeUnlink(tempPath).catch(() => undefined);
  }
  return payload;
};

/** Reads only. Recovery never modifies either copy. */
const loadProjectJsonWithRecovery = async (rootPath) => {
  const primaryPath = projectFilePath(rootPath);
  const backupPath = projectBackupFilePath(rootPath);
  try {
    const { project } = await readValidFile(primaryPath, PROJECT_FILE_NAME);
    return { project, recovery: null };
  } catch (primaryError) {
    try {
      const { project } = await readValidFile(backupPath, PROJECT_FILE_BACKUP_NAME);
      return {
        project,
        recovery: {
          source: PROJECT_FILE_BACKUP_NAME,
          primaryError: primaryError instanceof Error ? primaryError.message : String(primaryError),
          readOnlyUntilExplicitSave: true,
        },
      };
    } catch (backupError) {
      const primaryReason = primaryError instanceof Error ? primaryError.message : String(primaryError);
      const backupReason = backupError instanceof Error ? backupError.message : String(backupError);
      throw new Error(`Failed to load project JSON. Primary: ${primaryReason}. Backup: ${backupReason}.`);
    }
  }
};

module.exports = {
  PROJECT_FILE_NAME,
  PROJECT_FILE_BACKUP_NAME,
  PROJECT_FILE_TEMP_NAME,
  projectFilePath,
  projectBackupFilePath,
  projectTempFilePath,
  parseProjectJson,
  writeProjectJsonAtomic,
  loadProjectJsonWithRecovery,
};
