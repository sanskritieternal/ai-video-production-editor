import React, { useCallback, useEffect, useRef, useState } from 'react';
import { analyzeImage } from '../services/geminiService';
import { shrinkPictureForClaude } from '../services/pictureCheckProvider';
import { assertAgentSignedIn } from '../services/pipelineTextService';
import { addBulkPrompts } from '../services/bulkQueue';
import { confirmAction, notify } from '../services/appDialogs';
import { downloadTextFile } from '../utils/fcpxmlExport';
import { runBatch, countStates, type JobState } from './batchRunner';
import { LIMITS, describeCost, needsConfirmation } from './guards';
import { IMAGE_PROMPT_INSTRUCTION, cleanPromptReply, imageRowsToCsv, localDate, makePictureRows, type PictureRow } from './imageToPrompt';
import { safeFileStem, withByteOrderMark } from './csv';
import { readImageRoute, requestRetries, retryNote } from './routes';
import { useImageRoute } from './useImageRoute';
import { copyToClipboard, filesFromDrop, fromDialogFiles, hasDesktopTools, loadPictureFiles, makeThumbnail, type LoadedPicture } from './pictureIo';
import { GuardNotes, RouteNote, StatusBadge, ToolFrame, dangerButton, primaryButton, toolButton } from './toolUi';

type Props = { onOpenBulkQueue?: () => void; onOpenSettings?: () => void };

/** Bulk image to prompt: pictures in, one generation prompt per picture in a table. */
const ImageToPromptTool: React.FC<Props> = ({ onOpenBulkQueue, onOpenSettings }) => {
  const [rows, setRows] = useState<PictureRow[]>([]);
  const [thumbs, setThumbs] = useState<Record<string, string>>({});
  const [running, setRunning] = useState(false);
  const [stopping, setStopping] = useState(false);
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [lastModel, setLastModel] = useState('');
  const pictures = useRef(new Map<string, LoadedPicture>());
  const signal = useRef({ aborted: false });
  const mounted = useRef(true);
  const fileInput = useRef<HTMLInputElement>(null);
  const folderInput = useRef<HTMLInputElement>(null);

  useEffect(() => () => { mounted.current = false; signal.current.aborted = true; }, []);

  const route = useImageRoute();
  const pending = rows.filter((row) => !row.refusal && row.status !== 'done' && row.status !== 'running');
  const counts = countStates(rows.map((row) => ({ status: row.refusal ? 'stopped' as const : row.status })));
  const doneRows = rows.filter((row) => row.status === 'done' && row.prompt);
  const failedRows = rows.filter((row) => row.status === 'error' && !row.refusal);
  const cost = describeCost({
    requests: pending.length, pictures: pending.length, routeLabel: route.label, routeKind: route.kind,
    extra: `At most ${LIMITS.maxImagesPerRun} pictures in a run. ${retryNote(route)}`,
  });

  const addLoaded = useCallback(async (loaded: LoadedPicture[], extraNotice = '') => {
    const known = new Set(rows.map((row) => `${row.fileName}|${row.size}`));
    const fresh = loaded.filter((picture) => !known.has(`${picture.name}|${picture.size}`));
    const duplicates = loaded.length - fresh.length;
    const withRoom = rows.length + fresh.length > LIMITS.maxImagesPerRun
      ? fresh.slice(0, Math.max(0, LIMITS.maxImagesPerRun - rows.length)) : fresh;
    const overflow = fresh.length - withRoom.length;
    withRoom.forEach((picture) => pictures.current.set(picture.id, picture));
    const newRows = makePictureRows(withRoom.map((picture) => ({ id: picture.id, name: picture.name, size: picture.size, verdict: { name: picture.name, ok: picture.ok, reason: picture.reason } })));
    setRows((previous) => [...previous, ...newRows]);
    const parts = [extraNotice, duplicates ? `${duplicates} picture${duplicates === 1 ? ' was' : 's were'} already in the table.` : '', overflow ? `${overflow} more picture${overflow === 1 ? ' was' : 's were'} left out: a run reads at most ${LIMITS.maxImagesPerRun}.` : ''].filter(Boolean);
    setNotice(parts.join(' '));
    // Thumbnails after the table shows, one at a time, so a big folder does not freeze the page.
    for (const picture of withRoom) {
      if (!mounted.current) return;
      if (!picture.ok || !picture.base64) continue;
      const thumb = await makeThumbnail(picture.base64, picture.mimeType || 'image/png');
      if (thumb && mounted.current) setThumbs((previous) => ({ ...previous, [picture.id]: thumb }));
    }
  }, [rows]);

  const chooseWithDialog = async (mode: 'files' | 'folder') => {
    const tools = window.electron?.analysisTools;
    if (!tools) return (mode === 'files' ? fileInput : folderInput).current?.click();
    setLoading(true);
    try {
      const result = await tools.pickPictures({ mode });
      if ('canceled' in result && result.canceled) return;
      if (!('files' in result)) return;
      if (result.files.length === 0) { setNotice('There are no PNG, JPEG or WebP pictures in that folder.'); return; }
      await addLoaded(fromDialogFiles(result.files), result.more ? `${result.more} more picture${result.more === 1 ? ' was' : 's were'} left out: a run reads at most ${LIMITS.maxImagesPerRun}.` : '');
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'The pictures could not be read.');
    } finally {
      setLoading(false);
    }
  };

  const addFromFiles = async (files: File[]) => {
    if (files.length === 0) return;
    setLoading(true);
    try {
      const { pictures: loaded, ignored } = await loadPictureFiles(files);
      if (loaded.length === 0) { setNotice(`${ignored} file${ignored === 1 ? ' is' : 's are'} not a picture (PNG, JPEG or WebP) and ${ignored === 1 ? 'was' : 'were'} skipped.`); return; }
      await addLoaded(loaded, ignored ? `${ignored} file${ignored === 1 ? ' is' : 's are'} not a picture and ${ignored === 1 ? 'was' : 'were'} skipped.` : '');
    } finally {
      setLoading(false);
    }
  };

  const patchRows = (updates: Map<string, Partial<PictureRow>>) =>
    setRows((previous) => previous.map((row) => (updates.has(row.id) ? { ...row, ...updates.get(row.id) } : row)));

  const run = async (targets: PictureRow[]) => {
    if (running || targets.length === 0) return;
    const current = readImageRoute();
    if (!current.ready) { setNotice(current.reason); return; }
    if (current.kind === 'claude-code') {
      try { await assertAgentSignedIn('claude-code-agent'); } catch (error) { setNotice(error instanceof Error ? error.message : 'Claude Code is not signed in.'); return; }
    }
    if (needsConfirmation(targets.length)) {
      const yes = await confirmAction(describeCost({ requests: targets.length, pictures: targets.length, routeLabel: current.label, routeKind: current.kind }), { title: `Read ${targets.length} pictures?`, confirmLabel: 'Start the run' });
      if (!yes) return;
    }
    signal.current = { aborted: false };
    setStopping(false);
    setRunning(true);
    setNotice('');
    setLastModel(current.label);
    const initial = new Map<string, Partial<PictureRow>>(targets.map((row) => [row.id, { status: 'queued', error: undefined, attempts: 0 }]));
    patchRows(initial);
    try {
      await runBatch(targets, {
        concurrency: 2, retries: requestRetries(current), backoffMs: 1500, signal: signal.current,
        onFatal: (message) => { if (mounted.current) setNotice(`The run was stopped, because every picture would fail the same way: ${message}`); },
        onUpdate: (states: ReadonlyArray<JobState<string>>, index: number) => {
          if (!mounted.current) return;
          const state = states[index];
          patchRows(new Map([[targets[index].id, { status: state.status === 'stopped' ? 'stopped' : state.status, attempts: state.attempts, error: state.error, ...(state.status === 'done' ? { prompt: state.result } : {}) }]]));
        },
        worker: async (row) => {
          const picture = pictures.current.get(row.id);
          if (!picture?.base64) throw new Error('The picture is no longer loaded. Add it again.');
          const small = await shrinkPictureForClaude({ base64: picture.base64, mimeType: picture.mimeType || 'image/png' });
          return cleanPromptReply(await analyzeImage(IMAGE_PROMPT_INSTRUCTION, { base64: small.base64, mimeType: small.mimeType }));
        },
      });
    } finally {
      if (mounted.current) { setRunning(false); setStopping(false); }
    }
  };

  const stop = () => { signal.current.aborted = true; setStopping(true); };

  const exportCsv = () => {
    if (doneRows.length === 0) return;
    downloadTextFile(`image-prompts-${safeFileStem(localDate())}.csv`, withByteOrderMark(imageRowsToCsv(rows, { model: lastModel || route.label, date: localDate() })), 'text/csv;charset=utf-8');
    notify(`Saved ${doneRows.length} prompt${doneRows.length === 1 ? '' : 's'} as a CSV${failedRows.length ? `; ${failedRows.length} failed picture${failedRows.length === 1 ? ' is' : 's are'} not in it` : ''}.`, { tone: 'success' });
  };

  const sendToQueue = (list: PictureRow[], kind: 'image' | 'video') => {
    const prompts = list.filter((row) => row.prompt).map((row) => ({ prompt: row.prompt as string, kind }));
    if (prompts.length === 0) return;
    const added = addBulkPrompts(prompts);
    notify(`Added ${added.length} prompt${added.length === 1 ? '' : 's'} to the Bulk queue as ${kind} prompts. Nothing is generated until you press Run there.`, { tone: 'success', ...(onOpenBulkQueue ? { actions: [{ label: 'Open Bulk queue', onSelect: onOpenBulkQueue }] } : {}) });
  };

  const copy = async (text: string, what: string) => notify(await copyToClipboard(text) ? `${what} copied.` : 'Copying did not work here. Select the text and copy it.', { tone: 'info' });

  const removeRow = (id: string) => { pictures.current.delete(id); setRows((previous) => previous.filter((row) => row.id !== id)); };
  const clearAll = () => { if (running) return; pictures.current.clear(); setRows([]); setThumbs({}); setNotice(''); };

  return (
    <ToolFrame
      testId="image-to-prompt-tool"
      title="Image to prompt"
      intro="Drop pictures or a folder and get one generation prompt for each, in a table you can copy, export as a CSV, or send to the Bulk queue to make new pictures or clips from."
    >
      <GuardNotes />
      <RouteNote route={route} onOpenSettings={route.ready ? undefined : onOpenSettings} />

      <div
        className={`rounded-xl border-2 border-dashed p-4 text-center transition-colors ${dragging ? 'border-accent bg-accent-fill/10' : 'border-line bg-card/50'}`}
        onDragOver={(event) => { event.preventDefault(); event.stopPropagation(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={async (event) => { event.preventDefault(); event.stopPropagation(); setDragging(false); if (!running) await addFromFiles(await filesFromDrop(event.dataTransfer)); }}
        data-testid="image-drop-zone"
      >
        <p className="text-sm text-fg-muted">Drop PNG, JPEG or WebP pictures, or a folder of them, here</p>
        <div className="mt-3 flex items-center justify-center gap-2">
          <button type="button" className={toolButton} disabled={loading || running} onClick={() => { void chooseWithDialog('files'); }}>Choose pictures…</button>
          <button type="button" className={toolButton} disabled={loading || running} onClick={() => { void chooseWithDialog('folder'); }}>Choose a folder…</button>
        </div>
        <input ref={fileInput} type="file" accept="image/png,image/jpeg,image/webp" multiple className="hidden" onChange={(event) => { void addFromFiles(Array.from(event.target.files || [])); event.target.value = ''; }} />
        <input ref={folderInput} type="file" className="hidden" {...({ webkitdirectory: '' } as Record<string, string>)} onChange={(event) => { void addFromFiles(Array.from(event.target.files || [])); event.target.value = ''; }} />
        {!hasDesktopTools() && <p className="mt-2 text-[11px] text-fg-subtle">In a browser the pictures are checked by the page itself; the desktop app checks every file more strictly before anything is sent.</p>}
        {loading && <p className="mt-2 text-xs text-fg-muted" role="status">Reading and checking the pictures…</p>}
      </div>

      {notice && <div className="analysis-note" role="status" data-testid="image-notice">{notice}</div>}

      {rows.length > 0 && (
        <>
          <div className="rounded-lg border border-line bg-card p-3 space-y-2" data-testid="image-cost-note">
            <p className="text-xs text-fg-muted">{pending.length > 0 ? cost : 'Nothing is waiting to be read.'}</p>
            <div className="flex flex-wrap items-center gap-2">
              {!running ? (
                <>
                  <button type="button" className={primaryButton} disabled={pending.length === 0 || !route.ready} onClick={() => { void run(pending); }} data-testid="image-start">
                    {counts.done > 0 || failedRows.length > 0 ? `Read ${pending.length} more` : `Read ${pending.length} picture${pending.length === 1 ? '' : 's'}`}
                  </button>
                  <button type="button" className={toolButton} disabled={failedRows.length === 0 || !route.ready} onClick={() => { void run(failedRows); }} data-testid="image-retry-failed">Retry failed ({failedRows.length})</button>
                </>
              ) : (
                <button type="button" className={dangerButton} onClick={stop} disabled={stopping} data-testid="image-stop">{stopping ? 'Stopping after the pictures being read…' : 'Stop'}</button>
              )}
              <button type="button" className={toolButton} disabled={doneRows.length === 0} onClick={exportCsv} data-testid="image-export-csv">Export CSV ({doneRows.length})</button>
              <button type="button" className={toolButton} disabled={doneRows.length === 0} onClick={() => { void copy(doneRows.map((row) => row.prompt).join('\n\n'), 'All prompts'); }}>Copy all</button>
              <button type="button" className={toolButton} disabled={doneRows.length === 0} onClick={() => sendToQueue(doneRows, 'image')} data-testid="image-send-all-image">All to image queue</button>
              <button type="button" className={toolButton} disabled={doneRows.length === 0} onClick={() => sendToQueue(doneRows, 'video')}>All to video queue</button>
              <button type="button" className={toolButton} disabled={running} onClick={clearAll}>Clear</button>
            </div>
            <p className="text-[11px] text-fg-subtle" data-testid="image-counts">
              {counts.total} picture{counts.total === 1 ? '' : 's'}: {counts.done} done, {failedRows.length} failed, {rows.filter((row) => row.refusal).length} refused, {counts.running} running, {rows.filter((row) => !row.refusal && (row.status === 'queued' || row.status === 'stopped')).length} waiting.
            </p>
          </div>

          <div className="overflow-x-auto rounded-lg border border-line">
            <table className="w-full text-xs" data-testid="image-table">
              <thead className="bg-raised text-fg-muted text-left">
                <tr>
                  <th className="p-2 w-14">Picture</th><th className="p-2 w-40">File</th><th className="p-2 w-24">Status</th><th className="p-2">Prompt</th><th className="p-2 w-44">Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id} className="border-t border-line align-top" data-row-status={row.status} data-testid="image-row">
                    <td className="p-2">{thumbs[row.id] ? <img src={thumbs[row.id]} alt="" className="h-12 w-12 rounded object-cover" /> : <div className="h-12 w-12 rounded bg-inset" />}</td>
                    <td className="p-2 break-all"><div className="font-medium text-fg">{row.fileName}</div><div className="text-[10px] text-fg-subtle">{(row.size / 1024).toFixed(row.size > 1048576 ? 0 : 1)} KB</div></td>
                    <td className="p-2"><StatusBadge status={row.status} attempts={row.attempts} />{row.attempts > 1 && row.status !== 'running' ? <div className="text-[10px] text-fg-subtle">{row.attempts} tries</div> : null}</td>
                    <td className="p-2">
                      {row.status === 'done'
                        ? <textarea className="w-full rounded border border-line bg-panel/60 p-1.5 text-xs text-fg" rows={3} value={row.prompt || ''} onChange={(event) => patchRows(new Map([[row.id, { prompt: event.target.value }]]))} aria-label={`Prompt for ${row.fileName}`} />
                        : row.error ? <span className="text-danger" title={row.error}>{row.refusal ? `Left out: ${row.error}` : row.error}</span> : <span className="text-fg-subtle">{row.status === 'running' ? 'Reading…' : row.status === 'stopped' ? 'Stopped before this picture.' : 'Waiting'}</span>}
                    </td>
                    <td className="p-2 space-x-1 space-y-1">
                      {row.status === 'done' && (<>
                        <button type="button" className={toolButton} onClick={() => { void copy(row.prompt || '', 'Prompt'); }}>Copy</button>
                        <button type="button" className={toolButton} onClick={() => sendToQueue([row], 'image')} title="Add this prompt to the Bulk queue as an image prompt">→ Image queue</button>
                        <button type="button" className={toolButton} onClick={() => sendToQueue([row], 'video')} title="Add this prompt to the Bulk queue as a video prompt">→ Video queue</button>
                      </>)}
                      {(row.status === 'error' || row.status === 'stopped') && !row.refusal && <button type="button" className={toolButton} disabled={running || !route.ready} onClick={() => { void run([row]); }}>Retry</button>}
                      <button type="button" className={toolButton} disabled={running && row.status === 'running'} onClick={() => removeRow(row.id)} title="Take this picture out of the table">Remove</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </ToolFrame>
  );
};

export default ImageToPromptTool;
