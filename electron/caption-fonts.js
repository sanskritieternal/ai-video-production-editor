/**
 * The open-licence fonts bundled for the caption looks (resources/fonts/captions, see its manifest.json and the NOTICE file).
 *
 *   captionFontsDir({ resourcesPath? }) -> the folder to hand to the ffmpeg ass filter as fontsdir, or null when it is not there
 *   verifyCaptionFonts(dir)             -> a list of problems (empty when every file is there, the right size and the right SHA-256)
 *
 * In the packaged app the folder sits next to app.asar (electron-builder extraResources: resources/fonts -> <resources>/fonts), because
 * ffmpeg cannot read a file inside an asar archive. In a source checkout it is the folder in the repository.
 * Pure of Electron, so it runs under node's test runner.
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const candidates = (resourcesPath) => [
  resourcesPath ? path.join(resourcesPath, 'fonts', 'captions') : '',
  // A source checkout. Never a path inside an asar archive: ffmpeg cannot open those.
  path.join(__dirname, '..', 'resources', 'fonts', 'captions'),
].filter((dir) => dir && !/\.asar([\\/]|$)/i.test(dir));

const captionFontsDir = ({ resourcesPath = process.resourcesPath } = {}) => {
  for (const dir of candidates(resourcesPath)) {
    try { if (fs.existsSync(path.join(dir, 'manifest.json'))) return dir; } catch { /* try the next */ }
  }
  return null;
};

const readManifest = (dir) => JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8'));

const verifyCaptionFonts = (dir) => {
  const problems = [];
  let manifest;
  try { manifest = readManifest(dir); } catch (error) { return [`manifest.json could not be read: ${error.message}`]; }
  for (const font of manifest.fonts || []) {
    const file = path.join(dir, font.file);
    if (!fs.existsSync(file)) { problems.push(`${font.file} is missing`); continue; }
    const data = fs.readFileSync(file);
    if (data.length !== font.size) problems.push(`${font.file} is ${data.length} bytes, the manifest says ${font.size}`);
    if (crypto.createHash('sha256').update(data).digest('hex') !== font.sha256) problems.push(`${font.file} does not match its SHA-256`);
    if (!fs.existsSync(path.join(dir, font.licenceFile))) problems.push(`${font.file} has no licence file (${font.licenceFile})`);
  }
  return problems;
};

/** The family names the bundled fonts answer to in an ASS style (for the looks that use them). */
const captionFontFamilies = (dir) => (readManifest(dir).fonts || []).map((font) => font.family);

module.exports = { captionFontsDir, verifyCaptionFonts, captionFontFamilies, readManifest };
