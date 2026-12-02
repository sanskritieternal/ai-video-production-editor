import React, { useEffect, useRef, useState } from 'react';
import { analyzeImage, analyzeImages } from '../services/geminiService';
import { assertAgentSignedIn } from '../services/pipelineTextService';
import { addBulkPrompts } from '../services/bulkQueue';
import { loadLookLibrary, saveLookLibrary } from '../data/loreGuide';
import { confirmAction, notify } from '../services/appDialogs';
import { runBatch, type JobState } from './batchRunner';
import { LIMITS, describeCost, flagLikelyNames, needsConfirmation } from './guards';
import { clampFrameCount, formatClock, planMasterRun } from './framePlanner';
import {
  FRAME_CAPTION_INSTRUCTION, MASTER_LABELS, buildMergeInstruction, emptyMasterPrompt, formatMasterPrompt, lookFromMaster, masterPromptOneLine, newLookId, parseMasterPrompt,
  type MasterPrompt,
} from './masterPrompt';
import { readImageRoute, requestRetries, retryNote } from './routes';
import { useImageRoute } from './useImageRoute';
import { copyToClipboard, makeThumbnail } from './pictureIo';
import VideoSourceBox, { type VideoSource } from './VideoSourceBox';
import { GuardNotes, RouteNote, StatusBadge, ToolFrame, dangerButton, primaryButton, toolButton } from './toolUi';

type Props = { onOpenBulkQueue?: () => void; onOpenSettings?: () => void };

type FrameRow = {
  time: number;
  base64: string;
  mimeType: string;
  status: 'queued' | 'running' | 'done' | 'error' | 'stopped';
  attempts: number;
  caption?: string;
  error?: string;
};

const stemOf = (name: string) => name.replace(/\.[A-Za-z0-9]{1,5}$/, '');

/** Video master prompt: frames at even intervals, each captioned, merged into one structured prompt. */
const VideoMasterPromptTool: React.FC<Props> = ({ onOpenBulkQueue, onOpenSettings }) => {
  const [source, setSource] = useState<VideoSource | null>(null);
  const [frameCount, setFrameCount] = useState<number>(LIMITS.defaultFrames);
  const [frames, setFrames] = useState<FrameRow[]>([]);
  const [master, setMaster] = useState<MasterPrompt | null>(null);
  const [phase, setPhase] = useState<'idle' | 'frames' | 'captions' | 'merge'>('idle');
  const [stopping, setStopping] = useState(false);
  const [error, setError] = useState('');
  const [mergeError, setMergeError] = useState('');
  const [lookName, setLookName] = useState('');
  const [lookNotice, setLookNotice] = useState('');
  const signal = useRef({ aborted: false });
  const mounted = useRef(true);
  const framesRef = useRef<FrameRow[]>([]);
  framesRef.current = frames;

  useEffect(() => () => { mounted.current = false; signal.current.aborted = true; }, []);

  const running = phase !== 'idle';
  const route = useImageRoute();
  const plan = source ? planMasterRun(source.duration, frameCount) : null;
  const cost = plan ? describeCost({
    requests: plan.requests, pictures: plan.pictures, routeLabel: route.label, routeKind: route.kind,
    extra: `${plan.frames} frames are read one by one, then one more request merges them into the prompt (with 3 of the frames attached). The frame count is capped at ${LIMITS.maxFrames}, so a long video costs the same as a short one. ${retryNote(route)}`,
  }) : '';
  const captioned = frames.filter((frame) => frame.status === 'done' && frame.caption);
  const names = master ? flagLikelyNames(formatMasterPrompt(master)) : [];

  const pickKeyFrames = (list: FrameRow[]) => {
    if (list.length <= 3) return list;
    return [list[0], list[Math.floor(list.length / 2)], list[list.length - 1]];
  };

  const merge = async (list: FrameRow[]) => {
    if (!source) return;
    const done = list.filter((frame) => frame.status === 'done' && frame.caption);
    if (done.length === 0) { setMergeError('No frame was read, so there is nothing to merge.'); return; }
    setPhase('merge');
    setMergeError('');
    try {
      const states = await runBatch([0], {
        concurrency: 1, retries: requestRetries(readImageRoute()), backoffMs: 1500, signal: { aborted: false },
        worker: async () => {
          const reply = await analyzeImages(
            buildMergeInstruction(done.map((frame) => ({ time: frame.time, text: frame.caption as string })), source.duration),
            pickKeyFrames(done).map((frame) => ({ base64: frame.base64, mimeType: frame.mimeType })),
          );
          return parseMasterPrompt(reply);
        },
      });
      if (!mounted.current) return;
      if (states[0].status === 'done' && states[0].result) {
        setMaster(states[0].result);
        setLookName((current) => current || `Look from ${stemOf(source.name)}`.slice(0, 60));
      } else {
        setMergeError(states[0].error || 'The prompt could not be written.');
      }
    } finally {
      if (mounted.current) setPhase('idle');
    }
  };

  const captionFrames = async (targets: number[], list: FrameRow[]) => {
    if (!source) return list;
    const total = list.length;
    let working = list.map((frame) => ({ ...frame }));
    const apply = (index: number, patch: Partial<FrameRow>) => {
      working = working.map((frame, i) => (i === index ? { ...frame, ...patch } : frame));
      if (mounted.current) setFrames(working);
    };
    targets.forEach((index) => apply(index, { status: 'queued', error: undefined, attempts: 0 }));
    await runBatch(targets, {
      concurrency: 2, retries: requestRetries(readImageRoute()), backoffMs: 1500, signal: signal.current,
      onFatal: (message) => { if (mounted.current) setError(`The run was stopped, because every frame would fail the same way: ${message}`); },
      onUpdate: (states: ReadonlyArray<JobState<string>>, jobIndex: number) => {
        const state = states[jobIndex];
        apply(targets[jobIndex], { status: state.status, attempts: state.attempts, error: state.error, ...(state.status === 'done' ? { caption: state.result } : {}) });
      },
      worker: async (index) => {
        const frame = working[index];
        const reply = await analyzeImage(FRAME_CAPTION_INSTRUCTION(index + 1, total, frame.time), { base64: frame.base64, mimeType: frame.mimeType });
        const text = String(reply || '').replace(/```[a-z]*/gi, '').replace(/\n{3,}/g, '\n\n').trim();
        if (!text) throw new Error('The model sent back no description for this frame.');
        return text;
      },
    });
    return working;
  };

  const start = async () => {
    if (!source || !plan || running) return;
    const tools = window.electron?.analysisTools;
    if (!tools) { setError('The video tools work in the desktop app only.'); return; }
    const current = readImageRoute();
    if (!current.ready) { setError(current.reason); return; }
    if (current.kind === 'claude-code') {
      try { await assertAgentSignedIn('claude-code-agent'); } catch (e) { setError(e instanceof Error ? e.message : 'Claude Code is not signed in.'); return; }
    }
    if (needsConfirmation(plan.requests) && !(await confirmAction(describeCost({ requests: plan.requests, pictures: plan.pictures, routeLabel: current.label, routeKind: current.kind }), { title: 'Read this video?', confirmLabel: 'Start' }))) return;
    signal.current = { aborted: false };
    setStopping(false);
    setError('');
    setMergeError('');
    setMaster(null);
    setFrames([]);
    setPhase('frames');
    try {
      const result = await tools.extractFrames({ filePath: source.path, times: plan.times, maxWidth: 768 });
      if (!mounted.current) return;
      if (!result.ok || result.frames.length === 0) { setError(result.error || result.failed[0]?.error || 'No frame could be taken from this video.'); return; }
      const list: FrameRow[] = result.frames.map((frame) => ({ time: frame.time, base64: frame.base64, mimeType: frame.mimeType, status: 'queued', attempts: 0 }));
      setFrames(list);
      setPhase('captions');
      const after = await captionFrames(list.map((_, index) => index), list);
      if (!mounted.current) return;
      if (signal.current.aborted) { setPhase('idle'); return; }
      await merge(after);
    } catch (e) {
      if (mounted.current) setError(e instanceof Error ? e.message : String(e));
    } finally {
      if (mounted.current) { setPhase('idle'); setStopping(false); }
    }
  };

  const retryFrame = async (index: number) => {
    if (running) return;
    const current = readImageRoute();
    if (!current.ready) { setError(current.reason); return; }
    signal.current = { aborted: false };
    setPhase('captions');
    try { await captionFrames([index], framesRef.current); } finally { if (mounted.current) setPhase('idle'); }
  };

  const stop = () => { signal.current.aborted = true; setStopping(true); };

  const updateSection = (key: keyof MasterPrompt, value: string) => setMaster((previous) => ({ ...(previous || emptyMasterPrompt()), [key]: value }));
  const copy = async (text: string, what: string) => notify(await copyToClipboard(text) ? `${what} copied.` : 'Copying did not work here. Select the text and copy it.', { tone: 'info' });

  const sendToQueue = () => {
    if (!master) return;
    const added = addBulkPrompts([{ prompt: masterPromptOneLine(master), kind: 'video' }]);
    notify(`Added the prompt to the Bulk queue as a video prompt (${added.length} row). Nothing is generated until you press Run there.`, { tone: 'success', ...(onOpenBulkQueue ? { actions: [{ label: 'Open Bulk queue', onSelect: onOpenBulkQueue }] } : {}) });
  };

  const makeLook = async () => {
    if (!master) return;
    const middle = captioned.length ? captioned[Math.floor(captioned.length / 2)] : null;
    const thumb = middle ? await makeThumbnail(middle.base64, middle.mimeType, 200, 0.72) : null;
    const library = loadLookLibrary();
    let label = (lookName.trim() || `Look from ${source ? stemOf(source.name) : 'a video'}`).slice(0, 60);
    let n = 2;
    while (library.some((look) => look.label.trim().toLowerCase() === label.toLowerCase())) { label = `${lookName.trim().slice(0, 56)} ${n}`; n += 1; }
    const look = lookFromMaster(master, { id: newLookId(), label, imageUrl: thumb || undefined });
    if (!look) { setLookNotice('The Camera, Lighting and Style lines are empty, so there is no look to make.'); return; }
    if (!saveLookLibrary([...library, look])) { setLookNotice('The Library is full on this device. Remove a look you no longer use (Worldbuilding, Look) and try again.'); return; }
    setLookNotice(`Saved "${look.label}" to your Library of looks. Open Worldbuilding, Look, and pick it from the Library. It holds the camera, light and style only, never the subject or the setting.`);
  };

  return (
    <ToolFrame
      testId="video-master-prompt-tool"
      title="Video master prompt"
      intro="Pick a video file from your computer. The tool takes a few frames at even intervals, describes each, and merges them into one structured prompt (subject, setting, camera, lighting, style, pacing) for making a new video in the same style."
    >
      <GuardNotes />
      <RouteNote route={route} onOpenSettings={route.ready ? undefined : onOpenSettings} />
      <VideoSourceBox
        testId="master-video-box"
        source={source}
        disabled={running}
        hint="A local file only. Nothing is downloaded from a link."
        onChange={(next) => { setSource(next); setFrames([]); setMaster(null); setError(''); setMergeError(''); setLookNotice(''); }}
      />

      {source && (
        <div className="rounded-lg border border-line bg-card p-3 space-y-3" data-testid="master-controls">
          <div className="flex flex-wrap items-center gap-3">
            <label className="text-xs text-fg-muted uppercase tracking-widest" htmlFor="master-frame-count">Frames</label>
            <input
              id="master-frame-count" type="range" min={1} max={LIMITS.maxFrames} step={1} value={frameCount} disabled={running}
              onChange={(event) => setFrameCount(clampFrameCount(Number(event.target.value)))} className="accent-sky-500 w-48" aria-label="Number of frames"
            />
            <span className="text-sm text-fg font-semibold" data-testid="master-frame-count-value">{frameCount}</span>
            <span className="text-[11px] text-fg-subtle">at {plan?.times.map(formatClock).join(', ')}. The most is {LIMITS.maxFrames}, however long the video is.</span>
          </div>
          <p className="text-xs text-fg-muted" data-testid="master-cost-note">{cost}</p>
          <div className="flex flex-wrap items-center gap-2">
            {!running ? (
              <button type="button" className={primaryButton} disabled={!route.ready} onClick={() => { void start(); }} data-testid="master-start">Make the master prompt</button>
            ) : (
              <button type="button" className={dangerButton} disabled={stopping || phase === 'merge'} onClick={stop} data-testid="master-stop">{stopping ? 'Stopping after the frames being read…' : 'Stop'}</button>
            )}
            {phase !== 'idle' && <span className="text-xs text-fg-muted" role="status" data-testid="master-phase">{phase === 'frames' ? 'Taking the frames…' : phase === 'captions' ? 'Describing the frames…' : 'Writing the prompt…'}</span>}
          </div>
        </div>
      )}

      {error && <div className="rounded-lg border border-danger/60 bg-danger/30 px-3 py-2 text-xs text-danger" role="alert" data-testid="master-error">{error}</div>}

      {frames.length > 0 && (
        <div className="space-y-2" data-testid="master-frames">
          <h3 className="text-sm font-bold uppercase tracking-widest text-fg-muted">Frames</h3>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            {frames.map((frame, index) => (
              <div key={`${frame.time}-${index}`} className="flex gap-3 rounded-lg border border-line bg-card p-2" data-testid="master-frame" data-frame-status={frame.status}>
                <img src={`data:${frame.mimeType};base64,${frame.base64}`} alt={`Frame at ${formatClock(frame.time)}`} className="h-20 w-32 rounded object-cover shrink-0" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-mono text-accent">{formatClock(frame.time)}</span>
                    <StatusBadge status={frame.status} attempts={frame.attempts} />
                  </div>
                  {frame.status === 'done'
                    ? <textarea className="mt-1 w-full rounded border border-line bg-panel/60 p-1.5 text-[11px] text-fg" rows={4} value={frame.caption} onChange={(event) => setFrames((previous) => previous.map((entry, i) => (i === index ? { ...entry, caption: event.target.value } : entry)))} aria-label={`Description of the frame at ${formatClock(frame.time)}`} />
                    : <p className="mt-1 text-[11px] text-fg-subtle">{frame.error || (frame.status === 'stopped' ? 'Stopped before this frame.' : 'Waiting…')}</p>}
                  {(frame.status === 'error' || frame.status === 'stopped') && <button type="button" className={`${toolButton} mt-1`} disabled={running || !route.ready} onClick={() => { void retryFrame(index); }}>Retry this frame</button>}
                </div>
              </div>
            ))}
          </div>
          {!running && captioned.length > 0 && !master && (
            <button type="button" className={toolButton} onClick={() => { void merge(frames); }}>Merge the {captioned.length} described frame{captioned.length === 1 ? '' : 's'} into a prompt</button>
          )}
        </div>
      )}

      {mergeError && <div className="rounded-lg border border-danger/60 bg-danger/30 px-3 py-2 text-xs text-danger" role="alert" data-testid="master-merge-error">The prompt could not be written: {mergeError} The frame descriptions are kept; you can try the merge again.</div>}

      {master && (
        <div className="rounded-lg border border-line bg-card p-4 space-y-3" data-testid="master-result">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold uppercase tracking-widest text-fg-muted">Master prompt</h3>
            <div className="flex flex-wrap gap-2">
              <button type="button" className={toolButton} onClick={() => { void copy(formatMasterPrompt(master), 'The prompt'); }} data-testid="master-copy">Copy by section</button>
              <button type="button" className={toolButton} onClick={() => { void copy(masterPromptOneLine(master), 'The one-paragraph prompt'); }}>Copy as one paragraph</button>
              <button type="button" className={toolButton} onClick={sendToQueue}>Send to the video queue</button>
            </div>
          </div>
          {MASTER_LABELS.map((label) => {
            const key = label.toLowerCase() as keyof MasterPrompt;
            return (
              <div key={label}>
                <label className="text-[10px] uppercase tracking-widest text-fg-subtle" htmlFor={`master-${key}`}>{label}</label>
                <textarea id={`master-${key}`} className="mt-1 w-full rounded border border-line bg-panel/60 p-1.5 text-xs text-fg" rows={key === 'subject' || key === 'camera' || key === 'style' ? 3 : 2} value={master[key]} onChange={(event) => updateSection(key, event.target.value)} />
              </div>
            );
          })}
          {names.length > 0 && <div className="analysis-note" role="status" data-testid="master-names">This may contain a name ({names.join(', ')}). Names of real people do not belong in a style description: check these and take them out.</div>}
          <div className="border-t border-line pt-3 space-y-2">
            <div className="text-xs text-fg-muted">Make a look from this: saves the camera, light and style lines (not the subject or the setting) to your Library of looks, with one frame as its picture.</div>
            <div className="flex flex-wrap items-center gap-2">
              <input className="w-64 rounded border border-line bg-panel/60 px-2 py-1 text-xs text-fg" value={lookName} onChange={(event) => setLookName(event.target.value)} aria-label="Name of the look" placeholder="Name of the look" />
              <button type="button" className={toolButton} onClick={() => { void makeLook(); }} data-testid="master-make-look">Make a look from this</button>
            </div>
            {lookNotice && <div className="analysis-note" role="status" data-testid="master-look-notice">{lookNotice}</div>}
          </div>
        </div>
      )}
    </ToolFrame>
  );
};

export default VideoMasterPromptTool;
