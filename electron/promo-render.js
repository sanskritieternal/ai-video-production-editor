/**
 * Promo export (APP-156): a template, what the user typed and the pictures they added to an MP4 file.
 *
 *   renderPromo({ template, values, images?, outPath, fps?, onProgress?, signal?, ffmpegPath? }) -> Promise<{ path, frames, seconds }>
 *
 * `images` maps an image field's id to the bytes of the picture. The frames come from src/promo/promoRender.ts, the same drawing code the preview
 * uses, and go through the shared renderer (electron/studio-render.js). Music, voice and captions come with a later step of plan 36.
 */

const path = require('path');
const { renderStudioVideo } = require('./studio-render');
const { drawPromoFrame } = require('../src/promo/promoRender.ts');
const { validatePromoTemplate } = require('../src/promo/promoSchema.ts');
const { checkContrast, describeContrast } = require('../src/promo/promoContrast.ts');
const { PROMO_SIZES } = require('../src/promo/promoTypes.ts');
const { checkPicture } = require('./picture-check');

const PROMO_FPS = 30;

const loadCanvas = () => {
  try {
    return require('@napi-rs/canvas');
  } catch (error) {
    throw new Error(`The canvas module could not be loaded: ${error instanceof Error ? error.message : String(error)}`);
  }
};

/**
 * A picture the user added, decoded at once. The canvas module's loadImage never finishes for a file that is not a picture (seen 2026-12-02: a 4-byte
 * file left the export waiting for ever), so the decoder that answers immediately is used and an empty result is an error with the field's name.
 * The same decoder crashes the whole process for a PNG, JPEG or WebP that is cut short or has a damaged header (APP-231), so the bytes are checked first
 * (electron/picture-check.js).
 */
const decodePicture = (id, bytes) => {
  const checked = checkPicture(bytes);
  if (!checked.ok) throw new Error(`The picture for "${id}" could not be read (${checked.reason}). Use a complete PNG, JPEG or WebP file.`);
  const { Image } = loadCanvas();
  const image = new Image();
  try { image.src = Buffer.from(bytes); } catch { /* handled below */ }
  if (!(image.width > 0 && image.height > 0)) throw new Error(`The picture for "${id}" could not be read. Use a PNG, JPEG or WebP file.`);
  return image;
};

/** The checks a render needs before it starts: a valid template, text that can be read, and an absolute output path. Returns the template. */
const checkPromoRequest = ({ template, values, outPath }) => {
  const checked = validatePromoTemplate(template);
  if (!checked.ok) throw new Error(`The template is not valid: ${checked.problems.slice(0, 3).map((p) => `${p.path ? `${p.path}: ` : ''}${p.message}`).join(' | ')}`);
  if (!outPath || !path.isAbsolute(outPath)) throw new Error('The promo needs an absolute output path.');
  const problems = checkContrast(checked.template, values || {});
  if (problems.length) throw new Error(`Some text cannot be read on its background. ${describeContrast(problems).join(' ')}`);
  return checked.template;
};

const renderPromo = async ({ template, values = {}, images = {}, outPath, fps = PROMO_FPS, onProgress, signal, ffmpegPath }) => {
  const checked = checkPromoRequest({ template, values, outPath });
  const { width, height } = PROMO_SIZES[checked.aspect];
  const pictures = {};
  for (const [id, bytes] of Object.entries(images)) {
    if (!bytes || !bytes.length) continue;
    pictures[id] = decodePicture(id, bytes);
  }
  const ffmpegArgs = [
    '-y', '-v', 'error', '-nostdin', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${width}x${height}`, '-r', String(fps), '-i', 'pipe:0',
    '-an', '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-pix_fmt', 'yuv420p', '-r', String(fps),
    '-t', String(checked.durationSec), '-movflags', '+faststart', outPath,
  ];
  const result = await renderStudioVideo({
    width, height, fps, totalSeconds: checked.durationSec, ffmpegArgs, onProgress, signal, ffmpegPath,
    drawFrame: (ctx, _index, t) => drawPromoFrame(ctx, { template: checked, values, t, width, height, images: pictures }),
  });
  return { ...result, seconds: checked.durationSec };
};

module.exports = { renderPromo, checkPromoRequest, PROMO_FPS };
