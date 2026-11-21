/**
 * The user's own Library of looks, kept as a file beside the app's other data.
 *
 * The renderer keeps the same list in localStorage for speed. The file exists for two reasons:
 * it survives a cleared browser store, and `scripts/bake-look-library.mjs` reads it at build time
 * to turn the user's looks into built-in ones.
 */
const fs = require('fs');
const path = require('path');

const FILE_NAME = 'look-library.json';
const MAX_LOOKS = 200;
const MAX_TEXT = 4000;
const MAX_IMAGE_CHARS = 3_000_000; // a data URL of roughly 2 MB

const text = (value, max = MAX_TEXT) => (typeof value === 'string' ? value.trim().slice(0, max) : '');

/** Keeps only well-formed looks; anything else in the payload is dropped. */
const sanitizeLooks = (value) => {
  if (!Array.isArray(value)) return [];
  const seen = new Set();
  const looks = [];
  for (const entry of value) {
    if (!entry || typeof entry !== 'object') continue;
    const id = text(entry.id, 200);
    const label = text(entry.label, 200);
    const prompt = text(entry.prompt);
    if (!id || !label || !prompt || seen.has(id)) continue;
    seen.add(id);
    const look = { id, label, prompt };
    if (text(entry.avoid)) look.avoid = text(entry.avoid);
    if (typeof entry.imageUrl === 'string' && /^data:image\/(png|jpeg|webp);base64,/.test(entry.imageUrl) && entry.imageUrl.length <= MAX_IMAGE_CHARS) {
      look.imageUrl = entry.imageUrl;
    }
    looks.push(look);
    if (looks.length >= MAX_LOOKS) break;
  }
  return looks;
};

const readLooks = (filePath) => {
  try {
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    return sanitizeLooks(parsed && parsed.looks);
  } catch {
    return [];
  }
};

const writeLooks = (filePath, looks) => {
  const clean = sanitizeLooks(looks);
  const temp = `${filePath}.tmp`;
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(temp, JSON.stringify({ version: 1, looks: clean }, null, 2), 'utf8');
  fs.renameSync(temp, filePath);
  return clean.length;
};

const register = ({ ipcMain, app }) => {
  const filePath = () => path.join(app.getPath('userData'), FILE_NAME);
  ipcMain.handle('lookLibrary:load', async () => ({ looks: readLooks(filePath()) }));
  ipcMain.handle('lookLibrary:save', async (_event, payload) => {
    try {
      return { ok: true, count: writeLooks(filePath(), payload && payload.looks) };
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : String(error) };
    }
  });
};

module.exports = { FILE_NAME, sanitizeLooks, readLooks, writeLooks, register };
