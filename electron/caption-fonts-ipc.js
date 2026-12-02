/**
 * The bundled Latin stand-in fonts for the caption picker's tiles: the page asks for them once and registers them as web fonts, so a tile of
 * Yellow Pop shows Bebas Neue (what the Export page and Reel Maker burn in) and not Impact.
 *
 *   captionFonts:read  () -> { ok: true, fonts: [{ family, file, bytes }] } | { ok: false, error }
 *
 * Only the Latin stand-ins are sent (about 0.8 MB); the Arabic fonts are not drawn on the tiles. The files are the ones in the manifest of the
 * fonts folder (electron/caption-fonts.js), never a path the page names. Pure of Electron apart from the registration, so it runs under node's
 * test runner.
 */

const fs = require('fs');
const path = require('path');
const { captionFontsDir, readManifest } = require('./caption-fonts');
const { captionLineMeasurer } = require('./caption-measure');

const readStandInFonts = ({ dir = captionFontsDir() } = {}) => {
  if (!dir) return [];
  const manifest = readManifest(dir);
  return (manifest.fonts || [])
    .filter((font) => /^Latin/.test(String(font.covers || '')) && font.family && font.file && !/[\\/]/.test(font.file))
    .map((font) => ({ family: font.family, file: font.file, bytes: fs.readFileSync(path.join(dir, font.file)) }));
};

const MAX_LINES = 5000;

/**
 * Measures lines of caption text for the rounded boxes of a caption file made in the page (the Voice page): the page cannot read the font files,
 * so it sends what it needs measured and gets the answers back. Each ask is { text, family, bold, italic, size }; each answer is the metrics of
 * electron/caption-measure.js or null (a font with no file here, or an ask that is not valid), in the same order.
 */
const measureLines = (lines, measure = captionLineMeasurer()) => {
  if (!Array.isArray(lines) || lines.length > MAX_LINES) throw new Error('Too many lines to measure.');
  return lines.map((line) => {
    const valid = line && typeof line.text === 'string' && line.text.length <= 400 && typeof line.family === 'string' && line.family.length <= 60 && Number.isFinite(line.size) && line.size >= 8 && line.size <= 2000;
    if (!valid) return null;
    return measure(line.text, { family: line.family, bold: Boolean(line.bold), italic: Boolean(line.italic), size: line.size });
  });
};

const registerCaptionFontsIpc = ({ ipcMain }) => {
  ipcMain.handle('captionFonts:read', () => {
    try { return { ok: true, fonts: readStandInFonts() }; } catch (error) { return { ok: false, error: error && error.message ? error.message : String(error) }; }
  });
  ipcMain.handle('captionFonts:measure', (_event, payload) => {
    try { return { ok: true, metrics: measureLines(payload && payload.lines) }; } catch (error) { return { ok: false, error: error && error.message ? error.message : String(error) }; }
  });
};

module.exports = { readStandInFonts, measureLines, registerCaptionFontsIpc };
