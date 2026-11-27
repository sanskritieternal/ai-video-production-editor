// Reading a script file from disk for the agent tool script_import_file (research F4): the bytes of one DOCX, PDF, EPUB, TXT, MD or Fountain
// file at a path the agent names. The page turns the bytes into chapters (src/services/scriptFileImport.ts). Only those extensions are read,
// only a regular file, and only up to a size limit, so the tool cannot be used to read other files.
const fs = require('node:fs/promises');
const path = require('node:path');

const EXTENSIONS = ['.docx', '.pdf', '.epub', '.txt', '.md', '.fountain'];
const MAX_BYTES = 40 * 1024 * 1024;

const readScriptFile = async (payload, deps = {}) => {
  const fsApi = deps.fs || fs;
  const raw = payload && typeof payload === 'object' ? payload.path : undefined;
  if (typeof raw !== 'string' || !raw.trim() || raw.length > 600 || /[\u0000-\u001F]/.test(raw)) return { ok: false, error: 'Give the full path of a script file.' };
  const file = raw.trim();
  if (!path.isAbsolute(file)) return { ok: false, error: 'Use a full path, such as D:\\books\\story.epub.' };
  const extension = path.extname(file).toLowerCase();
  if (!EXTENSIONS.includes(extension)) return { ok: false, error: `Only ${EXTENSIONS.join(', ')} files can be read here.` };
  try {
    const stats = await fsApi.stat(file);
    if (!stats.isFile()) return { ok: false, error: 'That path is not a file.' };
    if (stats.size > MAX_BYTES) return { ok: false, error: `The file is ${Math.round(stats.size / 1048576)} MB; at most ${MAX_BYTES / 1048576} MB are read.` };
    const bytes = await fsApi.readFile(file);
    return { ok: true, name: path.basename(file), size: stats.size, bytes: new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength) };
  } catch (error) {
    const code = error && error.code;
    if (code === 'ENOENT') return { ok: false, error: 'There is no file at that path.' };
    if (code === 'EACCES' || code === 'EPERM') return { ok: false, error: 'The app is not allowed to read that file.' };
    return { ok: false, error: `The file could not be read: ${error instanceof Error ? error.message : String(error)}` };
  }
};

const registerScriptFileIpc = (ipcMain) => {
  ipcMain.handle('scriptFile:read', (_event, payload) => readScriptFile(payload));
};

module.exports = { registerScriptFileIpc, readScriptFile, _test: { EXTENSIONS, MAX_BYTES } };
