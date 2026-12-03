import React, { useEffect, useRef, useState } from 'react';
import { analyzeImages } from '../services/geminiService';
import { assertAgentSignedIn } from '../services/pipelineTextService';
import { applyProjectPackage, parseProjectPackage, summarizeProjectPackage } from '../services/projectPackage';
import { requestSaveSoon } from '../services/saveSoon';
import { confirmAction, notify } from '../services/appDialogs';
import { downloadTextFile } from '../utils/fcpxmlExport';
import { runBatch, type JobState } from './batchRunner';
import { LIMITS, describeCost, needsConfirmation } from './guards';
import { formatClock, formatTimecode, planBreakdownRun } from './framePlanner';
import { safeFileStem, withByteOrderMark } from './csv';
import {
  SHOT_SIZE_CHOICES, applyReadings, batchShots, buildShotBatchInstruction, buildShotsFile, cutsToShots, parseShotReadings, shotSizeLabel, shotsToCsv,
  type Shot,
} from './shotTable';
import { readImageRoute, requestRetries, retryNote } from './routes';
import { useImageRoute } from './useImageRoute';
import { copyToClipboard } from './pictureIo';
import { nextNumbers, type ProjectLink } from './projectLink';
import VideoSourceBox, { type VideoSource } from './VideoSourceBox';
import { GuardNotes, RouteNote, ToolFrame, dangerButton, primaryButton, toolButton } from './toolUi';

type Props = { projectLink?: ProjectLink; onOpenSettings?: () => void };

const SENSITIVITY = { low: { threshold: 0.45, label: 'Fewer cuts' }, normal: { threshold: 0.3, label: 'Normal' }, high: { threshold: 0.18, label: 'More cuts' } } as const;
type Sensitivity = keyof typeof SENSITIVITY;

const midOf = (shot: Shot) => Math.max(0, Math.round(((shot.start + shot.end) / 2) * 1000) / 1000);

/** Video breakdown: a shot list from the cut points of a local video, with an optional model reading of size and on-screen text. */
const VideoBreakdownTool: React.FC<Props> = ({ projectLink, onOpenSettings }) => {
  const [source, setSource] = useState<VideoSource | null>(null);
  const [sensitivity, setSensitivity] = useState<Sensitivity>('normal');
  const [useModel, setUseModel] = useState(true);
  const [shots, setShots] = useState<Shot[]>([]);
  const [truncated, setTruncated] = useState(false);
  const [phase, setPhase] = useState<'idle' | 'cuts' | 'reading'>('idle');
  const [stopping, setStopping] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const signal = useRef({ aborted: false });
  const cutJob = useRef('');
  const mounted = useRef(true);

  useEffect(() => () => { mounted.current = false; signal.current.aborted = true; }, []);

  const running = phase !== 'idle';
  const route = useImageRoute();
  const plan = planBreakdownRun(shots.length, useModel);
  const unread = shots.filter((shot) => !shot.reading);
  const cost = describeCost({
    requests: plan.requests, pictures: plan.pictures, routeLabel: route.label, routeKind: route.kind,
    extra: `The middle frame of each shot is sent, ${LIMITS.shotsPerRequest} shots to a request, for at most ${LIMITS.maxShotsAnalysed} shots${plan.capped ? `; this video has ${shots.length}, so the rest are listed with times only` : ''}. Finding the cuts itself is free: it runs on your computer. ${retryNote(route)}`,
  });

  const findCuts = async () => {
    const tools = window.electron?.analysisTools;
    if (!source || !tools || running) return;
    setPhase('cuts');
    setError('');
    setNotice('');
    setShots([]);
    const jobId = `cuts-${Date.now()}`;
    cutJob.current = jobId;
    try {
      const result = await tools.detectCuts({ filePath: source.path, threshold: SENSITIVITY[sensitivity].threshold, jobId });
      if (!mounted.current) return;
      if (result.canceled) { setNotice('Stopped. No shot list was made.'); return; }
      if (!result.ok || !result.cuts) { setError(result.error || 'The cuts could not be found in this video.'); return; }
      const made = cutsToShots(result.cuts, result.duration || source.duration);
      setShots(made.shots);
      setTruncated(made.truncated);
      setNotice(`${made.shots.length} shot${made.shots.length === 1 ? '' : 's'} from ${result.cuts.length} cut${result.cuts.length === 1 ? '' : 's'}${made.truncated ? `; only the first ${LIMITS.maxShotsListed} shots are listed (choose Fewer cuts to see the whole video)` : ''}. A cut is a hard change of picture; slow dissolves and fast camera moves can be missed or split.`);
    } catch (e) {
      if (mounted.current) setError(e instanceof Error ? e.message : String(e));
    } finally {
      if (mounted.current) setPhase('idle');
    }
  };

  const readShots = async (only?: number[]) => {
    const tools = window.electron?.analysisTools;
    if (!source || !tools || running) return;
    const current = readImageRoute();
    if (!current.ready) { setError(current.reason); return; }
    if (current.kind === 'claude-code') {
      try { await assertAgentSignedIn('claude-code-agent'); } catch (e) { setError(e instanceof Error ? e.message : 'Claude Code is not signed in.'); return; }
    }
    const pool = only ? shots.filter((shot) => only.includes(shot.index)) : shots;
    const batches = batchShots(pool);
    const requests = batches.length;
    if (needsConfirmation(requests) && !(await confirmAction(describeCost({ requests, pictures: batches.flat().length, routeLabel: current.label, routeKind: current.kind }), { title: 'Read these shots?', confirmLabel: 'Start' }))) return;
    signal.current = { aborted: false };
    setStopping(false);
    setError('');
    setPhase('reading');
    const past = new Set(pool.slice(LIMITS.maxShotsAnalysed).map((shot) => shot.index));
    setShots((previous) => previous.map((shot) => (past.has(shot.index) ? { ...shot, reading: 'past-cap' as const } : shot)));
    try {
      await runBatch(batches, {
        concurrency: 2, retries: requestRetries(current), backoffMs: 1500, signal: signal.current,
        onFatal: (message) => { if (mounted.current) setError(`The reading was stopped, because every shot would fail the same way: ${message}`); },
        onUpdate: (states: ReadonlyArray<JobState<unknown>>, index: number) => {
          if (!mounted.current) return;
          const state = states[index];
          if (state.status === 'error') {
            const numbers = new Set(batches[index].map((shot) => shot.index));
            setShots((previous) => previous.map((shot) => (numbers.has(shot.index) ? { ...shot, reading: 'failed' as const, error: state.error } : shot)));
          }
        },
        worker: async (batch) => {
          const frames = await tools.extractFrames({ filePath: source.path, times: batch.map(midOf), maxWidth: 640 });
          if (!frames.ok || frames.frames.length === 0) throw new Error(frames.error || frames.failed[0]?.error || 'No frame could be taken for these shots.');
          const used = batch.filter((shot) => frames.frames.some((frame) => frame.time === midOf(shot)));
          const reply = await analyzeImages(
            buildShotBatchInstruction(used.map((shot) => ({ number: shot.index, start: shot.start, end: shot.end }))),
            used.map((shot) => { const frame = frames.frames.find((entry) => entry.time === midOf(shot))!; return { base64: frame.base64, mimeType: frame.mimeType }; }),
          );
          const readings = parseShotReadings(reply, used.map((shot) => shot.index));
          if (mounted.current) setShots((previous) => applyReadings(previous, readings));
          return readings;
        },
      });
    } finally {
      if (mounted.current) { setPhase('idle'); setStopping(false); }
    }
  };

  const stop = () => {
    signal.current.aborted = true;
    setStopping(true);
    if (phase === 'cuts' && cutJob.current) void window.electron?.analysisTools?.cancel({ jobId: cutJob.current });
  };

  const patchShot = (index: number, patch: Partial<Shot>) => setShots((previous) => previous.map((shot) => (shot.index === index ? { ...shot, ...patch } : shot)));

  const baseName = source ? safeFileStem(source.name, 'video') : 'video';
  const exportCsv = () => {
    downloadTextFile(`${baseName}-shots.csv`, withByteOrderMark(shotsToCsv(shots)), 'text/csv;charset=utf-8');
    notify(`Saved the table (${shots.length} shots) as a CSV.`, { tone: 'success' });
  };
  const shotsText = () => (source ? buildShotsFile(shots, { name: source.name, durationSeconds: source.duration }) : '');
  const downloadShots = () => {
    downloadTextFile('5_Shots.md', shotsText(), 'text/markdown;charset=utf-8');
    notify('Saved 5_Shots.md. To use it later: Script, Import, Script package folder, with this file in the folder.', { tone: 'success' });
  };
  const copyShots = async () => notify(await copyToClipboard(shotsText()) ? 'The shots file was copied.' : 'Copying did not work here. Use Download 5_Shots.md.', { tone: 'info' });

  const sendToProject = async () => {
    if (!projectLink || !source || shots.length === 0) return;
    const existing = projectLink.shotPrompts;
    const numbers = existing.length > 0 ? nextNumbers(existing) : { firstShotNumber: 1, sceneNumber: 1 };
    const pkg = parseProjectPackage([{ name: '5_Shots.md', text: buildShotsFile(shots, { name: source.name, durationSeconds: source.duration }, numbers) }]);
    if (pkg.shots.length === 0) { notify('The shots could not be read back for the import. Nothing was changed.', { tone: 'error' }); return; }
    const state = { storyBible: projectLink.storyBible, references: projectLink.references, shotPrompts: projectLink.shotPrompts, sceneWall: projectLink.sceneWall };
    const summary = summarizeProjectPackage(pkg, state);
    const where = existing.length > 0
      ? `They are added after the project's last shot (shot ${numbers.firstShotNumber} on, scene ${numbers.sceneNumber}); no shot you have is replaced.`
      : 'The project has no shots yet, so they start at shot 1.';
    const yes = await confirmAction(
      `Add ${summary.shots} shot${summary.shots === 1 ? '' : 's'} from "${source.name}" to this project's Storyboard? ${where} They carry a prompt, a note of where they came from and a shot size where one was read. No picture or clip is made, and nothing is spent.`,
      { title: 'Send the shots to the project?', confirmLabel: 'Add the shots' },
    );
    if (!yes) return;
    const result = applyProjectPackage(state, pkg);
    projectLink.setStoryBible(() => result.state.storyBible);
    projectLink.setReferences(() => result.state.references);
    projectLink.setShotPrompts(() => result.state.shotPrompts);
    if (result.state.sceneWall) projectLink.setSceneWall(result.state.sceneWall);
    requestSaveSoon();
    notify(`Added ${summary.shots} shot${summary.shots === 1 ? '' : 's'} to the Storyboard. Open the project's Storyboard to see them.`, { tone: 'success' });
  };

  return (
    <ToolFrame
      testId="video-breakdown-tool"
      title="Video breakdown"
      intro="Pick a video file from your computer and get its shot list: where each cut falls, how long each shot is and, if you ask the model to look, the shot size and any words on screen. Export it as a CSV, or send the shots to a project."
    >
      <GuardNotes />
      <RouteNote route={route} onOpenSettings={route.ready ? undefined : onOpenSettings} />
      <VideoSourceBox
        testId="breakdown-video-box"
        source={source}
        disabled={running}
        hint="A local file only. Nothing is downloaded from a link. Finding the cuts runs on your computer and is free."
        onChange={(next) => { setSource(next); setShots([]); setError(''); setNotice(''); setTruncated(false); }}
      />

      {source && (
        <div className="rounded-lg border border-line bg-card p-3 space-y-3" data-testid="breakdown-controls">
          <div className="flex flex-wrap items-center gap-3">
            <label className="text-xs text-fg-muted uppercase tracking-widest" htmlFor="breakdown-sensitivity">Cut finder</label>
            <select id="breakdown-sensitivity" className="rounded border border-line bg-panel/60 px-2 py-1 text-xs text-fg" value={sensitivity} disabled={running} onChange={(event) => setSensitivity(event.target.value as Sensitivity)}>
              {(Object.keys(SENSITIVITY) as Sensitivity[]).map((key) => <option key={key} value={key}>{SENSITIVITY[key].label}</option>)}
            </select>
            {phase !== 'cuts'
              ? <button type="button" className={primaryButton} disabled={running} onClick={() => { void findCuts(); }} data-testid="breakdown-find-cuts">{shots.length ? 'Find the cuts again' : 'Find the cuts'}</button>
              : <button type="button" className={dangerButton} disabled={stopping} onClick={stop}>Stop</button>}
            {phase === 'cuts' && <span className="text-xs text-fg-muted" role="status">Looking for cuts…</span>}
          </div>
          {shots.length > 0 && (
            <div className="space-y-2" data-testid="breakdown-model-box">
              <label className="flex items-center gap-2 text-xs text-fg-muted">
                <input type="checkbox" className="accent-sky-500" checked={useModel} disabled={running} onChange={(event) => setUseModel(event.target.checked)} />
                Ask the model to read each shot (size, angle, words on screen, a short description)
              </label>
              {useModel && <p className="text-xs text-fg-muted" data-testid="breakdown-cost-note">{cost}</p>}
              <div className="flex flex-wrap items-center gap-2">
                {phase !== 'reading'
                  ? <button type="button" className={primaryButton} disabled={!useModel || running || !route.ready || plan.requests === 0} onClick={() => { void readShots(); }} data-testid="breakdown-read">Read the shots with the model</button>
                  : <button type="button" className={dangerButton} disabled={stopping} onClick={stop} data-testid="breakdown-stop">{stopping ? 'Stopping after the shots being read…' : 'Stop'}</button>}
                {shots.some((shot) => shot.reading === 'failed') && !running && (
                  <button type="button" className={toolButton} disabled={!route.ready} onClick={() => { void readShots(shots.filter((shot) => shot.reading === 'failed').map((shot) => shot.index)); }}>Retry the shots that failed</button>
                )}
                {phase === 'reading' && <span className="text-xs text-fg-muted" role="status">Reading the shots…</span>}
              </div>
            </div>
          )}
        </div>
      )}

      {error && <div className="rounded-lg border border-danger/60 bg-danger/30 px-3 py-2 text-xs text-danger" role="alert" data-testid="breakdown-error">{error}</div>}
      {notice && <div className="analysis-note" role="status" data-testid="breakdown-notice">{notice}</div>}

      {shots.length > 0 && source && (
        <>
          <div className="flex flex-wrap items-center gap-2" data-testid="breakdown-exports">
            <button type="button" className={toolButton} onClick={exportCsv} data-testid="breakdown-export-csv">Export CSV</button>
            <button type="button" className={toolButton} onClick={downloadShots} data-testid="breakdown-download-shots">Download 5_Shots.md</button>
            <button type="button" className={toolButton} onClick={() => { void copyShots(); }}>Copy the shots file</button>
            <button type="button" className={primaryButton} disabled={!projectLink || running} onClick={() => { void sendToProject(); }} title={projectLink ? 'Add these shots to the open project’s Storyboard' : 'Open a project first'} data-testid="breakdown-send-project">Send to a project</button>
            {unread.length > 0 && useModel && plan.requests > 0 && !running && <span className="text-[11px] text-fg-subtle">{unread.length} shot{unread.length === 1 ? ' has' : 's have'} no model reading yet: the file then has times only for those.</span>}
          </div>
          <div className="overflow-x-auto rounded-lg border border-line">
            <table className="w-full text-xs" data-testid="breakdown-table">
              <thead className="bg-raised text-fg-muted text-left">
                <tr><th className="p-2 w-10">#</th><th className="p-2 w-20">Start</th><th className="p-2 w-20">End</th><th className="p-2 w-16">Length</th><th className="p-2 w-40">Shot size</th><th className="p-2 w-28">Angle</th><th className="p-2 w-48">On-screen text</th><th className="p-2">Description</th></tr>
              </thead>
              <tbody>
                {shots.map((shot) => (
                  <tr key={shot.index} className="border-t border-line align-top" data-testid="breakdown-row" data-reading={shot.reading || 'none'}>
                    <td className="p-2 font-mono text-accent">{shot.index}</td>
                    <td className="p-2 font-mono">{formatTimecode(shot.start)}</td>
                    <td className="p-2 font-mono">{formatTimecode(shot.end)}</td>
                    <td className="p-2">{shot.duration}s</td>
                    <td className="p-2">
                      <select className="w-full rounded border border-line bg-panel/60 px-1 py-1 text-xs text-fg" value={shot.sizeId || ''} onChange={(event) => patchShot(shot.index, { sizeId: event.target.value || undefined })} aria-label={`Shot size of shot ${shot.index}`}>
                        <option value="">{shot.reading === 'failed' ? 'Failed' : shot.reading === 'past-cap' ? 'Not read (past the cap)' : shot.reading === 'read' ? 'No camera shot' : '—'}</option>
                        {SHOT_SIZE_CHOICES.map((id) => <option key={id} value={id}>{shotSizeLabel(id)}</option>)}
                      </select>
                    </td>
                    <td className="p-2">{shot.angle || ''}</td>
                    <td className="p-2"><input className="w-full rounded border border-line bg-panel/60 px-1 py-1 text-xs text-fg" value={shot.onScreenText || ''} onChange={(event) => patchShot(shot.index, { onScreenText: event.target.value })} aria-label={`On-screen text of shot ${shot.index}`} /></td>
                    <td className="p-2">
                      <input className="w-full rounded border border-line bg-panel/60 px-1 py-1 text-xs text-fg" value={shot.description || ''} onChange={(event) => patchShot(shot.index, { description: event.target.value })} aria-label={`Description of shot ${shot.index}`} />
                      {shot.reading === 'failed' && <div className="mt-1 text-[10px] text-danger" title={shot.error}>Not read: {shot.error}</div>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-[11px] text-fg-subtle">{truncated ? `Only the first ${LIMITS.maxShotsListed} shots are listed. ` : ''}Video length {formatClock(source.duration)}. Times are in minutes:seconds.tenths.</p>
        </>
      )}
    </ToolFrame>
  );
};

export default VideoBreakdownTool;
