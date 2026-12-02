/**
 * A picture's bytes as an image that is READY to draw (electron/promo-render.js, electron/explainer-render.js).
 *
 *   decodeImage(bytes, { structure: (reason) => Error, unreadable: () => Error, timeoutMs? }) -> Promise<Image>
 *
 * The canvas module (@napi-rs/canvas) sets an image's size at once when its source is set, but decodes the pixels afterwards: a picture drawn at once is
 * drawn empty (seen 2026-12-02: a picture decoded and drawn straight away gave a blank frame, and only drew after a few hundred milliseconds). So the
 * image's load is waited for. A file that is not a picture never loads and never fails in that module (a 4-byte file), and one that is cut short or has a
 * damaged header crashes the whole process (APP-231): the bytes are checked first (electron/picture-check.js), and a source with no size is refused at once
 * instead of waited for. Pure of Electron, so it runs under node's test runner.
 */

const { checkPicture } = require('./picture-check');

const DEFAULT_TIMEOUT_MS = 20000;

const loadCanvas = () => {
  try {
    return require('@napi-rs/canvas');
  } catch (error) {
    throw new Error(`The canvas module could not be loaded: ${error instanceof Error ? error.message : String(error)}`);
  }
};

const decodeImage = async (bytes, { structure, unreadable, timeoutMs = DEFAULT_TIMEOUT_MS }) => {
  const checked = checkPicture(bytes);
  if (!checked.ok) throw structure(checked.reason);
  const { Image } = loadCanvas();
  const image = new Image();
  const loaded = new Promise((resolve, reject) => {
    image.onload = () => resolve();
    image.onerror = () => reject(unreadable());
  });
  try { image.src = Buffer.from(bytes); } catch { throw unreadable(); }
  if (!(image.width > 0 && image.height > 0)) throw unreadable();
  let timer;
  const timeout = new Promise((_resolve, reject) => { timer = setTimeout(() => reject(unreadable()), timeoutMs); });
  try { await Promise.race([loaded, timeout]); } finally { clearTimeout(timer); }
  return image;
};

module.exports = { decodeImage };
