/**
 * The open-licence font bundled for the promo templates (resources/fonts/promo, see its manifest.json and the NOTICE file): Noto Sans Devanagari, so a
 * Hindi text draws as letters in the export on every computer. The canvas module the export draws with (@napi-rs/canvas) does not look for another font
 * when the first one lacks a letter, and a computer without a Devanagari font of the kind the font stack names drew every Hindi letter as an empty box.
 *
 *   promoFontsDir({ resourcesPath? })        -> the folder holding the font and its manifest, or null when it is not there
 *   verifyPromoFonts(dir)                    -> a list of problems (empty when every file is there, the right size and the right SHA-256)
 *   registerPromoFonts({ canvasApi?, dir?, families? }) -> registers each bundled font (or only the listed families) with the canvas module (once per
 *                                               process); returns the family names it registered, or [] when the folder is missing, a file is damaged
 *                                               or the canvas module cannot be loaded
 *
 * In the packaged app the folder sits next to app.asar (electron-builder extraResources: resources/fonts -> <resources>/fonts), because the canvas
 * module reads the file by its path and cannot open one inside an asar archive. In a source checkout it is the folder in the repository.
 * Pure of Electron, so it runs under node's test runner. A font that cannot be registered is not an error: the font stack then falls back to the
 * fonts of the system, which is how Hindi drew before this font was bundled.
 */

const fs = require('fs');
const path = require('path');
const { verifyCaptionFonts, readManifest } = require('./caption-fonts');

const candidates = (resourcesPath) => [
  resourcesPath ? path.join(resourcesPath, 'fonts', 'promo') : '',
  // A source checkout. Never a path inside an asar archive: the canvas module cannot open those.
  path.join(__dirname, '..', 'resources', 'fonts', 'promo'),
].filter((dir) => dir && !/\.asar([\\/]|$)/i.test(dir));

const promoFontsDir = ({ resourcesPath = process.resourcesPath } = {}) => {
  for (const dir of candidates(resourcesPath)) {
    try { if (fs.existsSync(path.join(dir, 'manifest.json'))) return dir; } catch { /* try the next */ }
  }
  return null;
};

// The check is the one the caption fonts use: every file in the manifest is there, has the size and the SHA-256 it records and has its licence.
const verifyPromoFonts = (dir) => verifyCaptionFonts(dir);

// The families registered through each font registry (the canvas module's GlobalFonts object), so a registry is given a file once.
const registeredBy = new WeakMap();

// `families` limits it to those families of the manifest (the caption fonts folder holds more than the canvas module should be given).
const registerPromoFonts = ({ canvasApi, dir = promoFontsDir(), families } = {}) => {
  if (!dir) return [];
  let api = canvasApi;
  if (!api) {
    try { api = require('@napi-rs/canvas'); } catch { return []; }
  }
  const { GlobalFonts } = api;
  if (!GlobalFonts || typeof GlobalFonts.registerFromPath !== 'function') return [];
  let manifest;
  try { manifest = readManifest(dir); } catch { return []; }
  let seen = registeredBy.get(GlobalFonts);
  if (!seen) { seen = new Set(); registeredBy.set(GlobalFonts, seen); }
  const done = [];
  for (const font of manifest.fonts || []) {
    if (Array.isArray(families) && !families.includes(font.family)) continue;
    try {
      // A family the canvas module already has (registered here before, or the system has one by that name) is left alone.
      if (seen.has(font.family) || (typeof GlobalFonts.has === 'function' && GlobalFonts.has(font.family))) { done.push(font.family); continue; }
      const file = path.join(dir, font.file);
      if (!fs.existsSync(file)) continue;
      if (GlobalFonts.registerFromPath(file, font.family)) { seen.add(font.family); done.push(font.family); }
    } catch { /* this font is left out; the font stack falls back to the system's */ }
  }
  return done;
};

module.exports = { promoFontsDir, verifyPromoFonts, registerPromoFonts };
