/**
 * The explainer page's bridge to the main process: the page sends the plan, the style, the pictures and the voice as bytes; the main process checks them,
 * asks where to save (or uses the test folder in a packaged test), renders with ffmpeg (electron/explainer-render.js) and reports progress.
 *
 *   explainer:render  { jobId, plan, styleId, aspect, speed?, pictures: { [key]: Uint8Array }, audio?: { track, clipBytes[], music?, captionStyleId? }, suggestedName }
 *                     -> { ok, path, seconds, captions, sound } | { ok:false, canceled?, error? }
 *   explainer:cancel  { jobId }
 *   explainer:progress (main -> page)  { jobId, fraction }
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { renderExplainer, checkExplainerRequest } = require('./explainer-render');
const { preparePromoAudio } = require('./promo-ipc');
const { chooseOutput } = require('./reel-ipc');
const { EXPLAINER_STYLES } = require('../src/explainer/styles.ts');

const MAX_PICTURE_BYTES = 40 * 1024 * 1024;
const MAX_PICTURES = 120;

const registerExplainerIpc = ({ ipcMain, app, dialog, BrowserWindow }) => {
  const running = new Map();

  ipcMain.handle('explainer:render', async (event, payload) => {
    const jobId = String((payload && payload.jobId) || Date.now());
    if (running.has(jobId)) return { ok: false, error: 'This video is already rendering.' };
    const controller = new AbortController();
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'explainer-job-'));
    try {
      if (!payload) throw new Error('There is nothing to render.');
      if (!EXPLAINER_STYLES.some((style) => style.id === payload.styleId)) throw new Error('That style is not known.');
      // Checked before anything is asked or written: a plan that cannot be drawn stops here with its reasons.
      checkExplainerRequest({ plan: payload.plan, aspect: payload.aspect, speed: payload.speed, outPath: path.join(app.getPath('temp'), 'check.mp4') });
      const pictures = {};
      const entries = Object.entries(payload.pictures || {});
      if (entries.length > MAX_PICTURES) throw new Error('There are too many pictures.');
      for (const [key, bytes] of entries) {
        if (!/^\d+-\d+$/.test(key)) throw new Error(`"${key}" is not a picture place.`);
        if (!bytes || !bytes.length) continue;
        if (bytes.length > MAX_PICTURE_BYTES) throw new Error(`The picture ${key} is too large (at most ${Math.round(MAX_PICTURE_BYTES / 1048576)} MB).`);
        pictures[key] = bytes;
      }
      const audio = preparePromoAudio(payload.audio, dir);
      const win = BrowserWindow.fromWebContents(event.sender);
      // -1 tells the page the save window is open (the button says so instead of 0%); 0 that the render is starting.
      try { event.sender.send('explainer:progress', { jobId, fraction: -1 }); } catch { /* window closed */ }
      const save = await chooseOutput({ win, dialog, app, name: payload.suggestedName || 'Explainer video' });
      if (save.canceled || !save.filePath) return { ok: false, canceled: true };
      try { event.sender.send('explainer:progress', { jobId, fraction: 0 }); } catch { /* window closed */ }
      running.set(jobId, controller);
      // Render beside the target under another name and move it into place when it is whole, so a cancel or a failure never replaces a good file.
      const partial = `${save.filePath}.rendering.mp4`;
      try {
        const result = await renderExplainer({
          plan: payload.plan, styleId: payload.styleId, aspect: payload.aspect, speed: payload.speed, pictures, audio, outPath: partial, signal: controller.signal,
          onProgress: (fraction) => { try { event.sender.send('explainer:progress', { jobId, fraction }); } catch { /* window closed */ } },
        });
        fs.renameSync(partial, save.filePath);
        return { ok: true, path: save.filePath, seconds: result.seconds, captions: result.captions, sound: result.sound };
      } catch (error) {
        try { fs.rmSync(partial, { force: true }); } catch { /* left for the system */ }
        throw error;
      }
    } catch (error) {
      if (error && error.name === 'AbortError') return { ok: false, canceled: true };
      return { ok: false, error: error instanceof Error ? error.message : String(error) };
    } finally {
      running.delete(jobId);
      try { fs.rmSync(dir, { recursive: true, force: true }); } catch { /* left for the system */ }
    }
  });

  ipcMain.handle('explainer:cancel', async (_event, payload) => {
    const controller = running.get(String(payload && payload.jobId));
    if (controller) controller.abort();
    return { ok: true };
  });
};

module.exports = { registerExplainerIpc };
