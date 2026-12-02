import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { StudioToolProps } from '../workspaces/studioToolsRegistry';
import type { MediaItem } from '../types';
import { routesFor } from '../services/bulkQueueRoutes';
import { fetchEdgeVoices, type EdgeVoice } from '../services/voiceStudio';
import { CAPTION_STYLES } from '../captionStyles/captionStyles';
import { REEL_LANGUAGES, getReelLanguage, type ReelLanguageId } from '../reel/reelTypes';
import { reelMediaItem, voiceLines } from '../reel/reelSession';
import type { ReelVoiceTrack } from '../reel/reelVoice';
import { createExplainerComposer, explainerSeconds, EXPLAINER_SIZES, pictureKey, type ExplainerAspect } from './compose';
import type { DrawSpeed, Pixels } from './drawOn';
import { buildTopicScriptPrompt, cleanScriptReply, scriptProblem } from './explainerScript';
import { costNote, makePictures, makePlan, pictureTally, picturesToMake, planScript, sceneLines, voiceMatchesScript, type PictureResults, type PlannedScript } from './explainerSession';
import { EXPLAINER_STYLES, getExplainerStyle } from './styles';
import { clipFile, draftHasWork, draftName, newDraftId, pictureFile, type DraftSummary, type ExplainerDraft } from './explainerDraft';

const askText = async (prompt: string) => (await import('../services/geminiService')).generateTextWithGemini3Pro(prompt);
const readBytes = async (url: string): Promise<Uint8Array> => new Uint8Array(await (await fetch(url)).arrayBuffer());
const WORKING_EDGE = 900;
const AUTOSAVE_MS = 1500;

/** The bytes and the type of what an address holds (a voice clip, to be kept). */
const readClip = async (url: string): Promise<{ bytes: Uint8Array; mime: string }> => {
  const blob = await (await fetch(url)).blob();
  return { bytes: new Uint8Array(await blob.arrayBuffer()), mime: blob.type || 'audio/mpeg' };
};

/** A picture's bytes as pixels (at most 900 px along the long edge), for the preview. */
const decodePixels = (bytes: Uint8Array): Promise<Pixels> => new Promise((resolve, reject) => {
  const url = URL.createObjectURL(new Blob([bytes as BlobPart]));
  const image = new Image();
  image.onload = () => {
    URL.revokeObjectURL(url);
    const scale = Math.min(1, WORKING_EDGE / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    resolve({ width: canvas.width, height: canvas.height, data: ctx.getImageData(0, 0, canvas.width, canvas.height).data });
  };
  image.onerror = () => { URL.revokeObjectURL(url); reject(new Error('That picture could not be read.')); };
  image.src = url;
});

const SPEEDS: Array<{ id: DrawSpeed; label: string }> = [{ id: 'slow', label: 'Slow' }, { id: 'normal', label: 'Normal' }, { id: 'fast', label: 'Fast' }];
const PREVIEW_WIDTH: Record<ExplainerAspect, number> = { '9:16': 270, '16:9': 480 };

const Card: React.FC<{ title: string; children: React.ReactNode; testId?: string }> = ({ title, children, testId }) => (
  <section className="flex flex-col gap-2 rounded-md border border-fg/10 bg-card p-3" data-testid={testId}>
    <h3 className="text-sm font-semibold text-fg">{title}</h3>
    {children}
  </section>
);

const ExplainerWorkspace: React.FC<StudioToolProps> = ({ onAddGeneratedMedia }) => {
  const [mode, setMode] = useState<'topic' | 'script'>('topic');
  const [topic, setTopic] = useState('');
  const [topicScenes, setTopicScenes] = useState(5);
  const [script, setScript] = useState('');
  const [language, setLanguage] = useState<ReelLanguageId>('en');
  const [styleId, setStyleId] = useState(EXPLAINER_STYLES[0].id);
  const [aspect, setAspect] = useState<ExplainerAspect>('16:9');
  const [speed, setSpeed] = useState<DrawSpeed>('normal');
  const [sceneCount, setSceneCount] = useState(0);
  const [voices, setVoices] = useState<EdgeVoice[]>([]);
  const [voiceName, setVoiceName] = useState('');
  const [voiceNote, setVoiceNote] = useState('');
  const [captionsOn, setCaptionsOn] = useState(true);
  const [captionStyleId, setCaptionStyleId] = useState(EXPLAINER_STYLES[0].captionStyleId);
  const routes = useMemo(() => routesFor('image'), []);
  const [routeId, setRouteId] = useState(routes[0]?.id ?? '');

  const [planned, setPlanned] = useState<PlannedScript | null>(null);
  const [plannedFrom, setPlannedFrom] = useState('');
  const [track, setTrack] = useState<(ReelVoiceTrack & { items: MediaItem[] }) | null>(null);
  const [results, setResults] = useState<PictureResults>({});
  const [working, setWorking] = useState<Record<string, boolean>>({});
  const [pixels, setPixels] = useState<Record<string, Pixels>>({});
  const [busy, setBusy] = useState<null | 'script' | 'plan' | 'voice' | 'pictures' | 'render'>(null);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');
  const [result, setResult] = useState<{ path: string; seconds: number; added: boolean; note: string } | null>(null);
  const [notice, setNotice] = useState('');
  const [t, setT] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [draftId, setDraftId] = useState('');
  const [drafts, setDrafts] = useState<DraftSummary[]>([]);
  const [savedAt, setSavedAt] = useState(0);
  const [saveNote, setSaveNote] = useState('');
  const [confirmDelete, setConfirmDelete] = useState('');
  const draftIdRef = useRef('');
  /** What is already on disk for the open draft, so a save sends only what is new: the picture bytes and the voice track last saved. */
  const savedRef = useRef<{ pictures: Map<string, Uint8Array>; track: unknown; sig: string }>({ pictures: new Map(), track: null, sig: '' });
  const clipDataRef = useRef<{ track: unknown; clips: Array<{ bytes: Uint8Array; mime: string }> }>({ track: null, clips: [] });
  const keepCaptionRef = useRef(false);
  const stopRef = useRef({ aborted: false });
  const jobRef = useRef('');
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const style = getExplainerStyle(styleId);
  const route = routes.find((entry) => entry.id === routeId);
  const routeProblem = route ? route.unavailableReason() : 'There is no image model to use.';
  const languageName = getReelLanguage(language).name;
  const plan = useMemo(() => (planned ? makePlan(planned, track) : null), [planned, track]);
  const tally = useMemo(() => (plan ? pictureTally(plan, results) : { total: 0, done: 0, failed: 0, missing: 0 }), [plan, results]);
  const seconds = plan ? explainerSeconds(plan) : 0;
  const languageVoices = useMemo(() => voices.filter((voice) => voice.locale.toLowerCase().startsWith(`${language}-`)), [voices, language]);
  const stale = Boolean(planned) && plannedFrom !== script;

  useEffect(() => {
    let alive = true;
    fetchEdgeVoices().then((all) => { if (alive) { setVoices(all); setVoiceNote(''); } }).catch((e: unknown) => { if (alive) setVoiceNote(e instanceof Error ? e.message : String(e)); });
    return () => { alive = false; };
  }, []);
  useEffect(() => {
    if (languageVoices.length && !languageVoices.some((voice) => voice.name === voiceName)) setVoiceName((languageVoices.find((voice) => voice.gender === 'Female') ?? languageVoices[0]).name);
  }, [languageVoices, voiceName]);
  useEffect(() => { if (keepCaptionRef.current) { keepCaptionRef.current = false; return; } setCaptionStyleId(style.captionStyleId); }, [style]);
  // The pictures are drawn in the style's words (white board or chalk): another style needs new ones.
  const chooseStyle = (id: string) => {
    if (id === styleId) return;
    setStyleId(id); setResult(null);
    if (Object.keys(results).length) { setResults({}); setPixels({}); setNotice('The pictures were drawn for the other style, so they were cleared. Make them again for this one.'); }
  };
  useEffect(() => () => { stopRef.current.aborted = true; if (jobRef.current) void window.electron?.explainer?.cancel({ jobId: jobRef.current }); }, []);

  // A made picture is decoded once for the preview.
  useEffect(() => {
    let alive = true;
    for (const [key, entry] of Object.entries(results)) {
      if (entry.state !== 'done' || pixels[key]) continue;
      decodePixels(entry.bytes).then((decoded) => { if (alive) setPixels((all) => ({ ...all, [key]: decoded })); }).catch(() => undefined);
    }
    return () => { alive = false; };
  }, [results, pixels]);

  const composer = useMemo(() => {
    if (!plan || plan.length === 0) return null;
    const { width, height } = EXPLAINER_SIZES[aspect];
    const scale = PREVIEW_WIDTH[aspect] / width;
    return createExplainerComposer({ plan, style, aspect, width: Math.round(width * scale), height: Math.round(height * scale), pictures: pixels, speed, makeCanvas: (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; } });
  }, [plan, style, aspect, pixels, speed]);

  useEffect(() => {
    const ctx = canvasRef.current?.getContext('2d');
    if (ctx && composer) composer.drawFrame(ctx, t);
  }, [composer, t]);
  useEffect(() => { setT((value) => Math.min(value, Math.max(0, seconds))); }, [seconds]);
  useEffect(() => {
    if (!playing || !composer) return undefined;
    let raf = 0; let last = performance.now();
    const tick = (now: number) => { const dt = (now - last) / 1000; last = now; setT((value) => { const next = value + dt; if (next >= seconds) { setPlaying(false); return 0; } return next; }); raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, composer, seconds]);

  const bridge = typeof window !== 'undefined' ? window.electron?.explainerDrafts : undefined;
  const refreshDrafts = async () => { const listed = await bridge?.list().catch(() => null); if (listed?.ok && listed.drafts) setDrafts(listed.drafts); };
  useEffect(() => { void refreshDrafts(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  /** The page as a draft, with the picture and voice bytes that are not on disk yet. */
  const collectDraft = async (): Promise<{ draft: ExplainerDraft; files: Record<string, Uint8Array>; sig: string }> => {
    const settings = { mode, topic, topicScenes, script, language, styleId, aspect, speed, sceneCount, voiceName, captionsOn, captionStyleId, routeId };
    const pictures: Record<string, string> = {}; const failed: Record<string, string> = {}; const files: Record<string, Uint8Array> = {};
    for (const [key, entry] of Object.entries(results)) {
      if (entry.state === 'done') { pictures[key] = pictureFile(key); if (savedRef.current.pictures.get(key) !== entry.bytes) files[pictureFile(key)] = entry.bytes; } else failed[key] = entry.error;
    }
    let savedTrack: ExplainerDraft['track'] = null;
    if (track && planned && track.clips.length === planned.scenes.length) {
      if (clipDataRef.current.track !== track) clipDataRef.current = { track, clips: await Promise.all(track.clips.map((clip) => readClip(clip.url))) };
      savedTrack = { clips: track.clips.map((clip, i) => ({ index: i, url: '', offset: clip.offset, duration: clip.duration, timing: clip.timing })), words: track.words, lines: track.lines, totalSeconds: track.totalSeconds, clipMimes: clipDataRef.current.clips.map((clip) => clip.mime) };
      if (savedRef.current.track !== track) clipDataRef.current.clips.forEach((clip, i) => { files[clipFile(i)] = clip.bytes; });
    }
    const id = draftIdRef.current || newDraftId();
    const draft: ExplainerDraft = { version: 1, id, name: draftName(settings), savedAt: 0, settings, planned, plannedFrom, track: savedTrack, pictures, failed };
    const sig = JSON.stringify({ ...draft, id: '' }) + Object.keys(pictures).map((key) => `${key}:${(results[key] as { bytes: Uint8Array }).bytes.length}`).join(',');
    return { draft, files, sig };
  };

  const saveNow = async () => {
    if (!bridge || !draftHasWork({ topic, script }, planned)) return;
    try {
      const { draft, files, sig } = await collectDraft();
      if (sig === savedRef.current.sig && draftIdRef.current === draft.id) return;
      const saved = await bridge.save({ draft, files });
      if (!saved.ok) { setSaveNote(saved.error || 'The work could not be saved.'); return; }
      draftIdRef.current = draft.id; setDraftId(draft.id); setSavedAt(saved.savedAt ?? Date.now()); setSaveNote('');
      savedRef.current = { pictures: new Map(Object.entries(results).filter(([, entry]) => entry.state === 'done').map(([key, entry]) => [key, (entry as { bytes: Uint8Array }).bytes])), track, sig };
      void refreshDrafts();
    } catch (e) { setSaveNote(e instanceof Error ? e.message : String(e)); }
  };
  // The work is kept as it changes: a moment after the last change, not on every keystroke.
  useEffect(() => {
    if (!bridge) return undefined;
    const timer = window.setTimeout(() => { void saveNow(); }, AUTOSAVE_MS);
    return () => window.clearTimeout(timer);
  }); // eslint-disable-line react-hooks/exhaustive-deps

  const startNew = () => {
    draftIdRef.current = ''; setDraftId(''); setSavedAt(0); setSaveNote(''); setConfirmDelete('');
    savedRef.current = { pictures: new Map(), track: null, sig: '' }; clipDataRef.current = { track: null, clips: [] };
    setMode('topic'); setTopic(''); setScript(''); setPlanned(null); setPlannedFrom(''); setSceneCount(0); resetWork(); setError('');
  };

  const openDraft = async (id: string) => {
    if (!bridge) return;
    setError(''); setConfirmDelete('');
    const loaded = await bridge.read({ id });
    if (!loaded.ok || !loaded.draft || !loaded.files) { setError(loaded.error || 'That saved work could not be opened.'); void refreshDrafts(); return; }
    const { draft, files } = loaded;
    const settings = draft.settings;
    if (settings.styleId !== styleId) keepCaptionRef.current = true;
    setMode(settings.mode); setTopic(settings.topic); setTopicScenes(settings.topicScenes); setScript(settings.script); setLanguage(settings.language as ReelLanguageId);
    setStyleId(settings.styleId); setAspect(settings.aspect); setSpeed(settings.speed); setSceneCount(settings.sceneCount); setVoiceName(settings.voiceName);
    setCaptionsOn(settings.captionsOn); setCaptionStyleId(settings.captionStyleId);
    if (settings.routeId && routes.some((entry) => entry.id === settings.routeId)) setRouteId(settings.routeId);
    setPlanned(draft.planned); setPlannedFrom(draft.plannedFrom);
    const restored: PictureResults = {};
    for (const [key, file] of Object.entries(draft.pictures)) if (files[file]) restored[key] = { state: 'done', bytes: new Uint8Array(files[file]) };
    for (const [key, message] of Object.entries(draft.failed)) restored[key] = { state: 'failed', error: message };
    setResults(restored); setPixels({}); setWorking({}); setResult(null); setT(0); setPlaying(false); setNotice('');
    let restoredTrack: (ReelVoiceTrack & { items: MediaItem[] }) | null = null;
    if (draft.track) {
      const saved = draft.track;
      const clips = saved.clips.map((clip, i) => ({ ...clip, url: URL.createObjectURL(new Blob([new Uint8Array(files[clipFile(i)]) as BlobPart], { type: saved.clipMimes[i] })) }));
      restoredTrack = { clips, words: saved.words as ReelVoiceTrack['words'], lines: saved.lines as ReelVoiceTrack['lines'], totalSeconds: saved.totalSeconds, items: [] };
    }
    setTrack(restoredTrack);
    draftIdRef.current = draft.id; setDraftId(draft.id); setSavedAt(0);
    // What is on disk now is what was just read, so the next save sends nothing that did not change.
    savedRef.current = { pictures: new Map(Object.entries(restored).filter(([, entry]) => entry.state === 'done').map(([key, entry]) => [key, (entry as { bytes: Uint8Array }).bytes])), track: restoredTrack, sig: '' };
    clipDataRef.current = restoredTrack && draft.track ? { track: restoredTrack, clips: restoredTrack.clips.map((_clip, i) => ({ bytes: new Uint8Array(files[clipFile(i)]), mime: draft.track!.clipMimes[i] })) } : { track: null, clips: [] };
  };

  const removeDraft = async (id: string) => {
    if (confirmDelete !== id) { setConfirmDelete(id); return; }
    setConfirmDelete('');
    await bridge?.remove({ id });
    if (id === draftIdRef.current) startNew();
    void refreshDrafts();
  };

  const fail = (e: unknown) => setError(e instanceof Error ? e.message : String(e));
  const resetWork = () => { setTrack(null); setResults({}); setPixels({}); setResult(null); setT(0); setPlaying(false); setNotice(''); };

  const writeScript = async () => {
    setError(''); setBusy('script');
    try {
      const reply = await askText(buildTopicScriptPrompt({ topic, language: languageName, scenes: topicScenes }));
      const clean = cleanScriptReply(reply);
      if (!clean) throw new Error('The model did not write a narration. Try again, or write it yourself.');
      setScript(clean); setMode('script');
    } catch (e) { fail(e); } finally { setBusy(null); }
  };

  const planScenes = async () => {
    setError('');
    const problem = scriptProblem(script);
    if (problem) { setError(problem); return; }
    setBusy('plan');
    try {
      setPlanned(await planScript(script, languageName, askText, sceneCount > 0 ? { sceneCount } : {}));
      setPlannedFrom(script); resetWork();
    } catch (e) { fail(e); } finally { setBusy(null); }
  };

  const editCue = (scene: number, cue: number, text: string) => {
    setPlanned((current) => current ? { ...current, cues: current.cues.map((list, i) => (i === scene ? list.map((entry, k) => (k === cue ? { ...entry, prompt: text } : entry)) : list)) } : current);
    // The picture made from the old words no longer fits them.
    setResults((all) => { const next = { ...all }; delete next[pictureKey(scene, cue)]; return next; });
    setPixels((all) => { const next = { ...all }; delete next[pictureKey(scene, cue)]; return next; });
    setResult(null);
  };

  const recordVoice = async () => {
    if (!planned) return;
    setError(''); setBusy('voice'); setProgress(0); setResult(null);
    try {
      if (!voiceName) throw new Error('Pick a voice first.');
      const { speakScripted } = await import('../services/voiceScripted');
      const spoken = await voiceLines(sceneLines(planned.scenes), { engine: 'edge', voice: voiceName, rate: 0, pitch: 0, volume: 0 }, speakScripted, (done, total) => setProgress(done / total));
      if (!voiceMatchesScript(planned, spoken)) throw new Error('The voice\'s word times do not match the script. Record the voice again.');
      setTrack(spoken);
    } catch (e) { fail(e); } finally { setBusy(null); }
  };

  const makePicturesNow = async () => {
    if (!plan || !route || routeProblem) return;
    setError(''); setNotice(''); setBusy('pictures'); setResult(null);
    stopRef.current = { aborted: false };
    try {
      const made = await makePictures({
        plan, style, aspect, existing: results, signal: stopRef.current,
        generate: ({ prompt, aspectRatio }) => route.generate({ prompt, aspectRatio, seconds: 0 }),
        fetchBytes: readBytes,
        onUpdate: (key, entry) => { setWorking((all) => ({ ...all, [key]: entry === null })); if (entry) setResults((all) => ({ ...all, [key]: entry })); },
      });
      setResults(made);
    } catch (e) { fail(e); } finally { setBusy(null); setWorking({}); }
  };

  const exportVideo = async () => {
    const bridge = window.electron?.explainer;
    if (!plan || !track) return;
    if (!bridge) { setError('Making the video needs the desktop app.'); return; }
    setError(''); setResult(null); setProgress(0); setBusy('render'); setPlaying(false);
    const jobId = `explainer-${Date.now()}`;
    jobRef.current = jobId;
    const stop = bridge.onProgress((data) => { if (data.jobId === jobId) setProgress(data.fraction); });
    try {
      const pictures = Object.fromEntries(Object.entries(results).filter(([, entry]) => entry.state === 'done').map(([key, entry]) => [key, (entry as { bytes: Uint8Array }).bytes]));
      const clipBytes = await Promise.all(track.clips.map((clip) => readBytes(clip.url)));
      const audio = { track: { clips: track.clips.map((clip) => ({ ...clip, url: '' })), words: track.words, lines: track.lines, totalSeconds: track.totalSeconds }, clipBytes, ...(captionsOn ? { captionStyleId } : {}) };
      const name = (planned?.scenes[0]?.text ?? 'Explainer').split(/\s+/).slice(0, 6).join(' ');
      const done = await bridge.render({ jobId, plan, styleId, aspect, speed, pictures, audio, suggestedName: name });
      if (done.ok && done.path) setResult({ path: done.path, seconds: done.seconds ?? seconds, added: false, note: [done.sound ? 'with the voice' : '', done.captions ? 'and captions' : ''].filter(Boolean).join(' ') });
      else if (!done.canceled) setError(done.error || 'The video could not be made.');
    } catch (e) { fail(e); } finally { stop(); jobRef.current = ''; setBusy(null); }
  };

  const addToProject = () => {
    if (!result) return;
    onAddGeneratedMedia({ ...reelMediaItem(result.path, result.seconds, (planned?.scenes[0]?.text ?? 'Explainer').split(/\s+/).slice(0, 6).join(' ')), generatedBy: 'Explainer Videos' });
    setResult({ ...result, added: true });
  };

  const canVoice = Boolean(planned) && !stale && busy === null && Boolean(voiceName);
  const canPictures = Boolean(plan) && Boolean(track) && !stale && busy === null && !routeProblem && tally.total > 0 && tally.done < tally.total;
  const canRender = Boolean(plan) && Boolean(track) && !stale && busy === null;

  return (
    <div className="flex h-full min-h-0 flex-col gap-3 overflow-y-auto p-4 lg:flex-row" data-testid="explainer-videos">
      <div className="flex w-full min-w-0 flex-col gap-3 lg:w-[28rem] lg:shrink-0">
        <header>
          <h2 className="text-base font-semibold text-fg">Explainer Videos</h2>
          <p className="text-xs text-fg-muted">A narrated whiteboard video: the scenes are drawn on, stroke by stroke, to your voice.</p>
        </header>

        <Card title="Saved work" testId="explainer-saved">
          {!bridge ? <p className="text-xs text-fg-muted">Saving your work needs the desktop app.</p> : (
            <>
              <div className="flex items-center gap-2 text-xs text-fg-muted">
                <span data-testid="explainer-save-status">{saveNote ? saveNote : savedAt ? `Saved ${new Date(savedAt).toLocaleTimeString()}` : draftId ? 'Opened' : 'Your work is kept as you go.'}</span>
                <button type="button" className="app-button app-secondary ml-auto text-xs" disabled={busy !== null} onClick={startNew} data-testid="explainer-new">Start a new one</button>
              </div>
              {drafts.length > 0 && (
                <ul className="flex max-h-40 flex-col gap-1 overflow-y-auto text-xs" data-testid="explainer-drafts">
                  {drafts.map((entry) => (
                    <li key={entry.id} className={`flex items-center gap-2 rounded border px-2 py-1 ${entry.id === draftId ? 'border-fg/40' : 'border-fg/10'}`} data-testid={`explainer-draft-${entry.id}`}>
                      <span className="min-w-0 flex-1 truncate text-fg" title={entry.name}>{entry.name}</span>
                      <span className="shrink-0 text-fg-muted">{getExplainerStyle(entry.styleId).name} · {entry.scenes} {entry.scenes === 1 ? 'scene' : 'scenes'} · {entry.pictures} {entry.pictures === 1 ? 'picture' : 'pictures'}{entry.hasVoice ? ' · voice' : ''}</span>
                      <button type="button" className="app-button app-secondary text-xs" disabled={busy !== null || entry.id === draftId} onClick={() => void openDraft(entry.id)} data-testid={`explainer-open-${entry.id}`}>Open</button>
                      <button type="button" className="app-button app-secondary text-xs" disabled={busy !== null} onClick={() => void removeDraft(entry.id)} data-testid={`explainer-delete-${entry.id}`}>{confirmDelete === entry.id ? 'Sure?' : 'Delete'}</button>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </Card>

        <Card title="1. The narration" testId="explainer-source">
          <div className="flex gap-2">
            {(['topic', 'script'] as const).map((id) => (
              <button key={id} type="button" className={`app-button text-xs ${mode === id ? 'app-primary' : 'app-secondary'}`} onClick={() => setMode(id)} data-testid={`explainer-mode-${id}`}>{id === 'topic' ? 'From a topic' : 'My own script'}</button>
            ))}
            <label className="ml-auto flex items-center gap-1 text-xs text-fg-muted">Language
              <select className="app-select" value={language} onChange={(e) => { setLanguage(e.target.value as ReelLanguageId); resetWork(); }} data-testid="explainer-language">
                {REEL_LANGUAGES.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
              </select>
            </label>
          </div>
          {mode === 'topic' && (
            <div className="flex flex-col gap-2 text-xs text-fg-muted">
              <label className="flex flex-col gap-1">What is the video about?
                <input className="app-input" value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="Why the sky is blue" data-testid="explainer-topic" />
              </label>
              <div className="flex items-center gap-2">
                <label className="flex items-center gap-1">Scenes
                  <select className="app-select" value={topicScenes} onChange={(e) => setTopicScenes(Number(e.target.value))} data-testid="explainer-topic-scenes">
                    {[3, 4, 5, 6, 8, 10].map((n) => <option key={n} value={n}>{n}</option>)}
                  </select>
                </label>
                <button type="button" className="app-button app-secondary text-xs" disabled={busy !== null || !topic.trim()} onClick={() => void writeScript()} data-testid="explainer-write">{busy === 'script' ? 'Writing…' : 'Write the narration'}</button>
              </div>
            </div>
          )}
          <label className="flex flex-col gap-1 text-xs text-fg-muted">The narration (one paragraph for each scene is a good size; edit it freely)
            <textarea className="app-input min-h-[140px]" value={script} onChange={(e) => setScript(e.target.value)} placeholder="Paste or write it here, or have it written from a topic above." data-testid="explainer-script" />
          </label>
        </Card>

        <Card title="2. The look" testId="explainer-look">
          <div className="flex flex-col gap-1.5" role="radiogroup" aria-label="Style">
            {EXPLAINER_STYLES.map((entry) => (
              <button key={entry.id} type="button" role="radio" aria-checked={styleId === entry.id} onClick={() => chooseStyle(entry.id)} data-testid={`explainer-style-${entry.id}`}
                className={`rounded-md border p-2 text-left text-xs ${styleId === entry.id ? 'border-accent bg-accent/10' : 'border-fg/10'}`}>
                <span className="mr-2 inline-block h-3 w-5 rounded-sm align-middle" style={{ background: entry.boardColour, border: `2px solid ${entry.frameColour}` }} />
                <strong className="text-fg">{entry.name}</strong>
                <span className="block text-fg-muted">{entry.bestFor}</span>
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs text-fg-muted">
            <label className="flex flex-col gap-1">Shape
              <select className="app-select" value={aspect} onChange={(e) => { setAspect(e.target.value as ExplainerAspect); setResult(null); }} data-testid="explainer-aspect">
                <option value="16:9">Wide 16:9 (YouTube)</option><option value="9:16">Tall 9:16 (Reels, Shorts)</option>
              </select>
            </label>
            <label className="flex flex-col gap-1">Drawing speed
              <select className="app-select" value={speed} onChange={(e) => { setSpeed(e.target.value as DrawSpeed); setResult(null); }} data-testid="explainer-speed">
                {SPEEDS.map((entry) => <option key={entry.id} value={entry.id}>{entry.label}</option>)}
              </select>
            </label>
          </div>
        </Card>

        <Card title="3. Plan the scenes" testId="explainer-plan">
          <div className="flex items-center gap-2 text-xs text-fg-muted">
            <label className="flex items-center gap-1">Scenes
              <select className="app-select" value={sceneCount} onChange={(e) => setSceneCount(Number(e.target.value))} data-testid="explainer-scene-count">
                <option value={0}>Automatic</option>{[2, 3, 4, 5, 6, 8, 10, 12].map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </label>
            <button type="button" className="app-button app-secondary text-xs" disabled={busy !== null || !script.trim()} onClick={() => void planScenes()} data-testid="explainer-plan-button">{busy === 'plan' ? 'Planning…' : planned ? 'Plan again' : 'Plan the scenes'}</button>
          </div>
          {stale && <p className="text-xs text-amber-600" role="status" data-testid="explainer-stale">The narration changed since the plan. Plan again to use the new words.</p>}
          {planned && (
            <ol className="flex flex-col gap-2 text-xs" data-testid="explainer-scenes">
              {planned.scenes.map((scene, i) => (
                <li key={scene.index} className="rounded-md border border-fg/10 p-2">
                  <div className="font-medium text-fg">Scene {i + 1} <span className="font-normal text-fg-muted">({scene.wordCount} words)</span></div>
                  <div className="line-clamp-2 text-fg-muted">{scene.text}</div>
                  {planned.cues[i].map((cue, k) => (
                    <label key={k} className="mt-1 flex flex-col gap-0.5 text-fg-muted">Picture {k + 1}{cue.anchor ? ` (at "${cue.anchor}")` : ''}
                      <input className="app-input" value={cue.prompt} onChange={(e) => editCue(i, k, e.target.value)} data-testid={`explainer-cue-${i}-${k}`} />
                    </label>
                  ))}
                </li>
              ))}
            </ol>
          )}
        </Card>

        <Card title="4. The voice" testId="explainer-voice">
          <div className="flex flex-col gap-2 text-xs text-fg-muted">
            <label className="flex flex-col gap-1">Voice (the free Edge voices)
              <select className="app-select" value={voiceName} onChange={(e) => { setVoiceName(e.target.value); setTrack(null); setResult(null); }} disabled={!languageVoices.length} data-testid="explainer-voice-name">
                {languageVoices.map((voice) => <option key={voice.name} value={voice.name}>{voice.friendlyName || voice.name} ({voice.gender})</option>)}
              </select>
            </label>
            {voiceNote && <span role="note">{voiceNote}</span>}
            <button type="button" className="app-button app-secondary text-xs" disabled={!canVoice} onClick={() => void recordVoice()} data-testid="explainer-record">
              {busy === 'voice' ? `Recording the voice… ${Math.round(progress * 100)}%` : track ? 'Record the voice again' : 'Record the voice'}
            </button>
            {track && <span data-testid="explainer-voice-fit">The voice is {Math.round(track.totalSeconds * 10) / 10} s for {planned?.scenes.length} scenes. The pictures appear on their words.</span>}
            {!planned && <span>Plan the scenes first.</span>}
          </div>
        </Card>

        <Card title="5. The pictures" testId="explainer-pictures">
          <div className="flex flex-col gap-2 text-xs text-fg-muted">
            <label className="flex flex-col gap-1">Image model
              <select className="app-select" value={routeId} onChange={(e) => setRouteId(e.target.value)} data-testid="explainer-route">
                {routes.map((entry) => <option key={entry.id} value={entry.id}>{entry.label}</option>)}
              </select>
            </label>
            {routeProblem && <span role="note" data-testid="explainer-route-problem">{routeProblem}</span>}
            <span data-testid="explainer-cost">{plan && track ? costNote(picturesToMake(plan, style, aspect).filter((item) => results[item.key]?.state !== 'done').length, route?.label ?? 'the image model') : 'Record the voice first: then the pictures that fall too late to be seen are not made.'}</span>
            <div className="flex gap-2">
              <button type="button" className="app-button app-primary text-xs" disabled={!canPictures} onClick={() => void makePicturesNow()} data-testid="explainer-make-pictures">
                {busy === 'pictures' ? 'Making the pictures…' : tally.failed > 0 ? 'Try the failed ones again' : 'Make the pictures'}
              </button>
              {busy === 'pictures' && <button type="button" className="app-button app-secondary text-xs" onClick={() => { stopRef.current.aborted = true; }} data-testid="explainer-stop">Stop</button>}
            </div>
            {plan && tally.total > 0 && <span data-testid="explainer-tally">{tally.done} of {tally.total} made{tally.failed ? `, ${tally.failed} failed` : ''}.</span>}
            {plan && Object.entries(results).filter(([, entry]) => entry.state === 'failed').map(([key, entry]) => <span key={key} className="text-red-500" role="note">Picture {key}: {(entry as { error: string }).error}</span>)}
          </div>
        </Card>

        <Card title="6. Captions">
          <label className="flex items-center gap-2 text-xs text-fg-muted"><input type="checkbox" checked={captionsOn} onChange={(e) => { setCaptionsOn(e.target.checked); setResult(null); }} data-testid="explainer-captions" /> Burn in captions</label>
          {captionsOn && (
            <select className="app-select text-xs" value={captionStyleId} onChange={(e) => setCaptionStyleId(e.target.value)} aria-label="Caption look" data-testid="explainer-caption-look">
              {CAPTION_STYLES.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
            </select>
          )}
        </Card>
      </div>

      <div className="flex min-w-0 flex-1 flex-col items-start gap-3">
        {composer ? (
          <>
            <canvas ref={canvasRef} width={Math.round(EXPLAINER_SIZES[aspect].width * (PREVIEW_WIDTH[aspect] / EXPLAINER_SIZES[aspect].width))} height={Math.round(EXPLAINER_SIZES[aspect].height * (PREVIEW_WIDTH[aspect] / EXPLAINER_SIZES[aspect].width))} className="h-auto max-w-full rounded-md" role="img" aria-label="Preview of the video" data-testid="explainer-preview" />
            <div className="flex w-full max-w-[480px] items-center gap-2">
              <button type="button" className="app-button app-secondary text-xs" onClick={() => { if (!playing && t >= seconds - 0.05) setT(0); setPlaying((p) => !p); }} data-testid="explainer-play">{playing ? 'Pause' : 'Play'}</button>
              <input type="range" className="min-w-0 flex-1" min={0} max={Math.max(0.1, seconds)} step={0.05} value={Math.min(t, seconds)} onChange={(e) => { setPlaying(false); setT(Number(e.target.value)); }} aria-label="Preview time" data-testid="explainer-time" />
              <span className="w-16 text-right text-[11px] text-fg-muted">{t.toFixed(1)} / {seconds.toFixed(1)} s</span>
            </div>
            <p className="max-w-[480px] text-[11px] text-fg-muted">The preview is drawn by the same code as the video; the voice and the captions are added when the video is made.</p>
          </>
        ) : (
          <div className="rounded-md border border-dashed border-fg/20 p-6 text-xs text-fg-muted" data-testid="explainer-empty">Write or paste the narration, then plan the scenes. The preview shows up here.</div>
        )}

        {plan && track && tally.missing + tally.failed > 0 && <p className="max-w-md text-xs text-amber-600" role="status" data-testid="explainer-missing">{tally.missing + tally.failed} of {tally.total} pictures are not made yet; they are left out of the video.</p>}
        <button type="button" className="app-button app-primary" disabled={!canRender} onClick={() => void exportVideo()} data-testid="explainer-make">{busy === 'render' ? `Making the video… ${Math.round(progress * 100)}%` : 'Make the video'}</button>
        {busy === 'render' && <button type="button" className="app-button app-secondary text-xs" onClick={() => void window.electron?.explainer?.cancel({ jobId: jobRef.current })}>Cancel</button>}
        {!track && planned && <p className="text-[11px] text-fg-muted">Record the voice to make the video: it decides when each picture appears.</p>}
        {notice && <div className="max-w-md rounded-md border border-amber-500/40 bg-amber-500/10 p-2 text-xs text-fg" role="status" data-testid="explainer-notice">{notice}</div>}
        {error && <div className="max-w-md rounded-md border border-red-500/40 bg-red-500/10 p-2 text-xs text-fg" role="alert" data-testid="explainer-error">{error}</div>}
        {result && (
          <div className="max-w-md rounded-md border border-fg/10 bg-card p-2 text-xs text-fg" data-testid="explainer-result">
            <div>Saved {Math.round(result.seconds * 10) / 10} s{result.note ? ` ${result.note}` : ''} to <span className="break-all font-mono">{result.path}</span></div>
            <button type="button" className="app-button app-secondary mt-2 text-xs" disabled={result.added} onClick={addToProject}>{result.added ? 'Added to the project' : 'Add to the project'}</button>
          </div>
        )}
      </div>
    </div>
  );
};

export default ExplainerWorkspace;
