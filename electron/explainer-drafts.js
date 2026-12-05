/**
 * Explainer drafts: the work of the Explainer Videos page (narration, plan, voice clips, pictures), kept in the app's data folder.
 *
 *   <userData>/explainer-drafts/<id>/draft.json   the draft, see src/explainer/explainerDraft.ts
 *   <userData>/explainer-drafts/<id>/clip-N       the voice clip of scene N
 *   <userData>/explainer-drafts/<id>/pic-S-C      the picture of scene S, idea C
 *
 * The page never names a path: it names a draft id and file names, and both are checked against fixed patterns. A file is only written
 * for a name the draft refers to, and a file the draft no longer refers to is deleted at the next save. The draft is written beside
 * itself and moved into place, so a crash never leaves half of one. Pure of Electron (createStore takes a folder), so it runs under
 * node's test runner.
 *
 *   explainerDrafts:list    ()                         -> { ok, drafts: DraftSummary[] }
 *   explainerDrafts:save    { draft, files }           -> { ok, summary, dropped } | { ok:false, error }   files: { [name]: bytes } (only new or changed ones)
 *   explainerDrafts:read    { id }                     -> { ok, draft, files } | { ok:false, error }
 *   explainerDrafts:remove  { id }                     -> { ok }
 */

const fs = require('fs');
const path = require('path');
const { DRAFT_LIMITS, isSafeDraftFile, isSafeDraftId, sanitiseDraft, draftFiles, summariseDraft } = require('../src/explainer/explainerDraft.ts');

const DIR_NAME = 'explainer-drafts';
const DRAFT_FILE = 'draft.json';

const toBuffer = (bytes) => {
  if (Buffer.isBuffer(bytes)) return bytes;
  if (bytes instanceof Uint8Array) return Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes && bytes.type === 'Buffer' && Array.isArray(bytes.data)) return Buffer.from(bytes.data);
  return null;
};

const createStore = (dir, limits = DRAFT_LIMITS) => {
  const folder = (id) => path.join(dir, id);
  const draftPath = (id) => path.join(folder(id), DRAFT_FILE);

  const readDraft = (id) => {
    if (!isSafeDraftId(id)) return null;
    try { return sanitiseDraft(JSON.parse(fs.readFileSync(draftPath(id), 'utf8'))); } catch { return null; }
  };

  let lastStamp = 0;
  const list = () => {
    let names = [];
    try { names = fs.readdirSync(dir); } catch { return []; }
    const drafts = [];
    for (const name of names) {
      const draft = readDraft(name);
      if (draft && draft.id === name) drafts.push(summariseDraft(draft));
    }
    return drafts.sort((a, b) => b.savedAt - a.savedAt);
  };

  const remove = (id) => {
    if (!isSafeDraftId(id)) return { ok: false };
    try { fs.rmSync(folder(id), { recursive: true, force: true }); } catch { /* left for the next clean-up */ }
    return { ok: true };
  };

  const save = (payload) => {
    const draft = sanitiseDraft(payload && payload.draft);
    if (!draft) return { ok: false, error: 'This work could not be saved (it has no valid id).' };
    const wanted = draftFiles(draft);
    if (wanted.length > limits.maxFilesPerDraft) return { ok: false, error: 'There are too many files to keep.' };
    const given = payload.files && typeof payload.files === 'object' ? payload.files : {};
    const dest = folder(draft.id);
    fs.mkdirSync(dest, { recursive: true });
    // Every file the draft refers to must be on disk afterwards: either just given, or already there from an earlier save.
    for (const name of wanted) {
      const buffer = toBuffer(given[name]);
      if (buffer) {
        if (!buffer.length) return { ok: false, error: `The file ${name} is empty.` };
        if (buffer.length > limits.maxFileBytes) return { ok: false, error: `The file ${name} is too big to keep.` };
        fs.writeFileSync(path.join(dest, name), buffer);
      } else if (!fs.existsSync(path.join(dest, name))) {
        return { ok: false, error: `The file ${name} is missing, so the work was not saved.` };
      }
    }
    // Strictly increasing, so two saves in the same millisecond still list newest first.
    lastStamp = Math.max(Date.now(), lastStamp + 1);
    draft.savedAt = lastStamp;
    const partial = `${draftPath(draft.id)}.tmp`;
    fs.writeFileSync(partial, JSON.stringify(draft));
    fs.renameSync(partial, draftPath(draft.id));
    // Files the draft no longer refers to (a picture that was cleared) go.
    const keep = new Set([DRAFT_FILE, ...wanted]);
    for (const name of fs.readdirSync(dest)) if (!keep.has(name) && (isSafeDraftFile(name) || name.endsWith('.tmp'))) fs.rmSync(path.join(dest, name), { force: true });
    // The oldest drafts go when there are too many.
    const all = list();
    const dropped = all.slice(limits.maxDrafts).map((entry) => entry.id).filter((id) => id !== draft.id);
    for (const id of dropped) remove(id);
    return { ok: true, summary: summariseDraft(draft), dropped, savedAt: draft.savedAt };
  };

  const read = (id) => {
    const draft = readDraft(id);
    if (!draft || draft.id !== id) return { ok: false, error: 'That saved work is not there any more.' };
    const files = {};
    for (const name of draftFiles(draft)) {
      try { files[name] = fs.readFileSync(path.join(folder(id), name)); } catch { /* a missing file is left out; the page asks for it again */ }
    }
    // A draft whose voice clips are not all there keeps no voice (the words would not match what can be played).
    if (draft.track && draft.track.clips.some((_clip, i) => !files[`clip-${i}`])) draft.track = null;
    for (const [key, file] of Object.entries(draft.pictures)) if (!files[file]) delete draft.pictures[key];
    for (const [scene, file] of Object.entries(draft.clips)) if (!files[file]) delete draft.clips[scene];
    return { ok: true, draft, files };
  };

  return { list, save, read, remove, limits };
};

const register = ({ ipcMain, app }) => {
  const store = () => createStore(path.join(app.getPath('userData'), DIR_NAME));
  const guard = (fn) => (_event, payload) => { try { return fn(payload || {}); } catch (error) { return { ok: false, error: error instanceof Error ? error.message : String(error) }; } };
  ipcMain.handle('explainerDrafts:list', guard(() => ({ ok: true, drafts: store().list() })));
  ipcMain.handle('explainerDrafts:save', guard((payload) => store().save(payload)));
  ipcMain.handle('explainerDrafts:read', guard((payload) => store().read(payload.id)));
  ipcMain.handle('explainerDrafts:remove', guard((payload) => store().remove(payload.id)));
};

module.exports = { createStore, register, DIR_NAME };
