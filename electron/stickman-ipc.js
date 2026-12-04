/**
 * IPC for the stickman export (APP-157, step 5), beside electron/explainer-ipc.js.
 *
 *   stickman:render  { jobId, plan, aspect, clips: { [sceneNumber]: Uint8Array }, audio?, suggestedName }
 *                    -> { ok, path, seconds, captions, sound, missing } | { ok:false, canceled?, error? }
 *   stickman:cancel  { jobId }
 *   stickman:progress (main -> page)  { jobId, fraction }
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { renderStickman, checkStickmanRequest } = require('./stickman-render');
const { preparePromoAudio } = require('./promo-ipc');
const { chooseOutput } = require('./reel-ipc');

const MAX_CLIP_BYTES = 400 * 1024 * 1024;
const MAX_CLIPS = 24;

const toBuffer = (bytes) => {
  if (Buffer.isBuffer(bytes)) return bytes;
  if (bytes instanceof Uint8Array) return Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes && bytes.type === 'Buffer' && Array.isArray(bytes.data)) return Buffer.from(bytes.data);
  return null;
};

const registerStickmanIpc = ({ ipcMain, app, dialog, BrowserWindow }) => {
  const running = new Map();

  ipcMain.handle('stickman:render', async (event, payload) => {
    const jobId = String((payload && payload.jobId) || Date.now());
    if (running.has(jobId)) return { ok: false, error: 'This video is already rendering.' };
    const controller = new AbortController();
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'stickman-job-'));
    try {
      if (!payload) throw new Error('There is nothing to render.');
      // Checked before anything is asked or written: a plan that cannot be made stops here with its reasons.
      checkStickmanRequest({ plan: payload.plan, aspect: payload.aspect, outPath: path.join(app.getPath('temp'), 'check.mp4') });
      const entries = Object.entries(payload.clips || {});
      if (entries.length > MAX_CLIPS) throw new Error('There are too many clips.');
      const clipFiles = {};
      for (const [key, bytes] of entries) {
        if (!/^\d{1,3}$/.test(key)) throw new Error(`"${key}" is not a scene number.`);
        const buffer = toBuffer(bytes);
        if (!buffer || !buffer.length) continue;
        if (buffer.length > MAX_CLIP_BYTES) throw new Error(`The clip for scene ${Number(key) + 1} is too large (at most ${Math.round(MAX_CLIP_BYTES / 1048576)} MB).`);
        const file = path.join(dir, `clip-${key}.mp4`);
        fs.writeFileSync(file, buffer);
        clipFiles[key] = file;
      }
      const audio = preparePromoAudio(payload.audio, dir);
      const win = BrowserWindow.fromWebContents(event.sender);
      // -1 tells the page the save window is open (the button says so instead of 0%); 0 that the render is starting.
      try { event.sender.send('stickman:progress', { jobId, fraction: -1 }); } catch { /* window closed */ }
      const save = await chooseOutput({ win, dialog, app, name: payload.suggestedName || 'Stickman video' });
      if (save.canceled || !save.filePath) return { ok: false, canceled: true };
      try { event.sender.send('stickman:progress', { jobId, fraction: 0 }); } catch { /* window closed */ }
      running.set(jobId, controller);
      // Render beside the target under another name and move it into place when it is whole, so a cancel or a failure never replaces a good file.
      const partial = `${save.filePath}.rendering.mp4`;
      try {
        const result = await renderStickman({
          plan: payload.plan, clipFiles, aspect: payload.aspect, audio, outPath: partial, signal: controller.signal,
          onProgress: (fraction) => { try { event.sender.send('stickman:progress', { jobId, fraction }); } catch { /* window closed */ } },
        });
        fs.renameSync(partial, save.filePath);
        return { ok: true, path: save.filePath, seconds: result.seconds, captions: result.captions, sound: result.sound, missing: result.missing };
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

  ipcMain.handle('stickman:cancel', async (_event, payload) => {
    const controller = running.get(String(payload && payload.jobId));
    if (controller) controller.abort();
    return { ok: true };
  });
};

module.exports = { registerStickmanIpc };
