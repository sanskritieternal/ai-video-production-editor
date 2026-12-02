/**
 * The promo page's bridge to the main process: the page sends the template, what the user typed and the pictures as bytes; the main process
 * checks them, asks where to save (or uses the test folder in a packaged test), renders with ffmpeg (electron/promo-render.js) and reports progress.
 *
 *   promo:render  { jobId, template, values, images: { [fieldId]: Uint8Array }, suggestedName } -> { ok, path, seconds } | { ok:false, canceled?, error? }
 *   promo:cancel  { jobId }
 *   promo:progress (main -> page)  { jobId, fraction }
 */

const fs = require('fs');
const { renderPromo, checkPromoRequest } = require('./promo-render');
const { chooseOutput } = require('./reel-ipc');

const MAX_IMAGE_BYTES = 40 * 1024 * 1024;

const registerPromoIpc = ({ ipcMain, app, dialog, BrowserWindow }) => {
  const running = new Map();

  ipcMain.handle('promo:render', async (event, payload) => {
    const jobId = String((payload && payload.jobId) || Date.now());
    if (running.has(jobId)) return { ok: false, error: 'This promo is already rendering.' };
    const controller = new AbortController();
    try {
      const values = payload && typeof payload.values === 'object' && payload.values ? Object.fromEntries(Object.entries(payload.values).map(([k, v]) => [k, String(v ?? '')])) : {};
      const images = {};
      for (const [id, bytes] of Object.entries((payload && payload.images) || {})) {
        if (!bytes || !bytes.length) continue;
        if (bytes.length > MAX_IMAGE_BYTES) throw new Error(`The picture for "${id}" is too large (at most ${Math.round(MAX_IMAGE_BYTES / 1048576)} MB).`);
        images[id] = bytes;
      }
      // Checked before anything is asked or written: a wrong template or unreadable text stops here with its reason.
      checkPromoRequest({ template: payload && payload.template, values, outPath: require('path').join(app.getPath('temp'), 'check.mp4') });
      const win = BrowserWindow.fromWebContents(event.sender);
      const save = await chooseOutput({ win, dialog, app, name: payload.suggestedName || payload.template.name });
      if (save.canceled || !save.filePath) return { ok: false, canceled: true };
      running.set(jobId, controller);
      // Render beside the target under another name and move it into place when it is whole, so a cancel or a failure never replaces a good file.
      const partial = `${save.filePath}.rendering.mp4`;
      try {
        const result = await renderPromo({
          template: payload.template, values, images, outPath: partial, signal: controller.signal,
          onProgress: (fraction) => { try { event.sender.send('promo:progress', { jobId, fraction }); } catch { /* window closed */ } },
        });
        fs.renameSync(partial, save.filePath);
        return { ok: true, path: save.filePath, seconds: result.seconds };
      } catch (error) {
        try { fs.rmSync(partial, { force: true }); } catch { /* left for the system */ }
        throw error;
      }
    } catch (error) {
      if (error && error.name === 'AbortError') return { ok: false, canceled: true };
      return { ok: false, error: error instanceof Error ? error.message : String(error) };
    } finally {
      running.delete(jobId);
    }
  });

  ipcMain.handle('promo:cancel', async (_event, payload) => {
    const controller = running.get(String(payload && payload.jobId));
    if (controller) controller.abort();
    return { ok: true };
  });
};

module.exports = { registerPromoIpc };
