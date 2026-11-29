import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { StudioToolProps } from '../workspaces/studioToolsRegistry';
import { CAPTION_STYLES } from '../captionStyles/captionStyles';
import { fetchEdgeVoices, type EdgeVoice } from '../services/voiceStudio';
import { drawReelFrame } from './looks/drawReelFrame';
import { DEFAULT_CAPTION_STYLE } from './reelExport';
import { buildRenderPayload, estimatePreview, linesToText, makeScriptLines, reelMediaItem, reelTitle, textToLines, voiceLines } from './reelSession';
import { REEL_LANGUAGES, REEL_LENGTHS, getReelLanguage, type ReelLanguageId, type ReelLookId, type ReelMode, type ReelScriptLine } from './reelTypes';
import type { ReelVoiceTrack } from './reelVoice';
import type { MediaItem } from '../types';

/**
 * Reel Maker (plan 33, phase 1): a voiced, captioned 1080x1920 reel from a topic or from your own script.
 * Left: the form. Right: a live preview of the picture (drawn by the same code the export uses) and the export bar.
 */

const LOOKS: Array<{ id: ReelLookId; name: string; blurb: string }> = [
  { id: 'paper-notes', name: 'Sticky notes', blurb: 'Ruled paper, a taped note per line, a marker on the key words' },
  { id: 'bold-type', name: 'Big words', blurb: 'Dark picture, huge words that pop in as they are said' },
];

const SAMPLE_LINES = [{ index: 0, text: 'Small steps add up', role: 'hook' as const, keyWords: ['steps'], start: 0, end: 1.6 }];

const FrameCanvas: React.FC<{ look: ReelLookId; lines: ReturnType<typeof estimatePreview>['lines']; t: number; rtl: boolean; width: number; height: number; label: string; className?: string }> = ({ look, lines, t, rtl, width, height, label, className = 'w-full' }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (ctx) drawReelFrame(ctx, { width, height, look, lines, t, rtl });
  }, [look, lines, t, rtl, width, height]);
  return <canvas ref={ref} width={width} height={height} className={`h-auto rounded-md ${className}`} role="img" aria-label={label} />;
};

const readBytes = async (url: string): Promise<Uint8Array> => new Uint8Array(await (await fetch(url)).arrayBuffer());
const askText = async (prompt: string) => (await import('../services/geminiService')).generateTextWithGemini3Pro(prompt);

const ReelMakerWorkspace: React.FC<StudioToolProps> = ({ onAddGeneratedMedia, onOpenSettings }) => {
  const [mode, setMode] = useState<ReelMode>('topic');
  const [topic, setTopic] = useState('');
  const [scriptText, setScriptText] = useState('');
  const [language, setLanguage] = useState<ReelLanguageId>('en');
  const [lengthSec, setLengthSec] = useState<number>(30);
  const [cta, setCta] = useState('');
  const [look, setLook] = useState<ReelLookId>('paper-notes');
  const [lines, setLines] = useState<ReelScriptLine[]>([]);
  const [linesText, setLinesText] = useState('');
  const [voices, setVoices] = useState<EdgeVoice[]>([]);
  const [voiceName, setVoiceName] = useState('');
  const [voiceNote, setVoiceNote] = useState('');
  const [captionsOn, setCaptionsOn] = useState(true);
  const [captionStyleId, setCaptionStyleId] = useState<string>(DEFAULT_CAPTION_STYLE['paper-notes']);
  const [music, setMusic] = useState<{ name: string; bytes: Uint8Array; mime: string } | null>(null);
  const [musicLevel, setMusicLevel] = useState(0.32);
  const [track, setTrack] = useState<(ReelVoiceTrack & { items: MediaItem[] }) | null>(null);
  const [busy, setBusy] = useState<null | 'script' | 'voice' | 'render'>(null);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');
  const [result, setResult] = useState<{ path: string; seconds: number; added: boolean } | null>(null);
  const [previewT, setPreviewT] = useState(1);
  const jobRef = useRef('');
  const rtl = getReelLanguage(language).rtl;

  useEffect(() => {
    let alive = true;
    fetchEdgeVoices().then((all) => { if (alive) { setVoices(all); setVoiceNote(''); } }).catch((e: unknown) => { if (alive) setVoiceNote(e instanceof Error ? e.message : String(e)); });
    return () => { alive = false; };
  }, []);

  const languageVoices = useMemo(() => voices.filter((voice) => voice.locale.toLowerCase().startsWith(`${language}-`)), [voices, language]);
  useEffect(() => {
    if (!languageVoices.some((voice) => voice.name === voiceName)) setVoiceName((languageVoices.find((voice) => voice.gender === 'Female') ?? languageVoices[0])?.name ?? '');
  }, [languageVoices, voiceName]);
  useEffect(() => setCaptionStyleId(DEFAULT_CAPTION_STYLE[look]), [look]);
  useEffect(() => () => { if (jobRef.current) void window.electron?.reel?.cancel({ jobId: jobRef.current }); }, []);

  const preview = useMemo(() => (track ? { lines: track.lines, totalSeconds: track.totalSeconds } : estimatePreview(lines, language)), [track, lines, language]);
  useEffect(() => { setPreviewT((t) => Math.min(t, Math.max(0, preview.totalSeconds - 0.1))); }, [preview.totalSeconds]);

  const fail = (e: unknown) => setError(e instanceof Error ? e.message : String(e));
  const changeLines = (next: ReelScriptLine[]) => { setLines(next); setLinesText(linesToText(next)); setTrack(null); setResult(null); };

  const writeScript = async () => {
    setError(''); setBusy('script');
    try {
      const request = mode === 'topic' ? { mode, topic, language, lengthSec, cta } as const : { mode, script: scriptText } as const;
      changeLines(await makeScriptLines(request, askText));
    } catch (e) { fail(e); } finally { setBusy(null); }
  };

  const speak = async () => {
    setError(''); setBusy('voice'); setProgress(0); setResult(null);
    try {
      if (!voiceName) throw new Error('Pick a voice first.');
      const { speakScripted } = await import('../services/voiceScripted');
      const spoken = await voiceLines(lines, { engine: 'edge', voice: voiceName, rate: 0, pitch: 0, volume: 0 }, speakScripted, (done, total) => setProgress(done / total));
      setTrack(spoken);
      setPreviewT(spoken.lines[0]?.start ?? 0);
    } catch (e) { fail(e); } finally { setBusy(null); }
  };

  const render = async () => {
    const bridge = window.electron?.reel;
    if (!track) return;
    if (!bridge) { setError('Exporting the video needs the desktop app.'); return; }
    setError(''); setBusy('render'); setProgress(0); setResult(null);
    const jobId = `reel-${Date.now().toString(36)}`;
    jobRef.current = jobId;
    const stop = bridge.onProgress((data) => { if (data.jobId === jobId) setProgress(data.fraction); });
    try {
      const payload = await buildRenderPayload({
        jobId, track, look, rtl, captionStyleId: captionsOn ? captionStyleId : null, suggestedName: reelTitle(topic, lines),
        music: music ? { bytes: music.bytes, mime: music.mime, level: musicLevel } : null,
      }, readBytes);
      const done = await bridge.render(payload);
      if (done.ok && done.path) setResult({ path: done.path, seconds: done.seconds ?? track.totalSeconds, added: false });
      else if (!done.canceled) setError(done.error || 'The reel could not be made.');
    } catch (e) { fail(e); } finally { stop(); jobRef.current = ''; setBusy(null); }
  };

  const addToProject = () => {
    if (!result) return;
    onAddGeneratedMedia(reelMediaItem(result.path, result.seconds, reelTitle(topic, lines)));
    setResult({ ...result, added: true });
  };

  const pickMusic = async (file: File | undefined) => {
    if (!file) { setMusic(null); return; }
    setMusic({ name: file.name, bytes: new Uint8Array(await file.arrayBuffer()), mime: file.type || 'audio/mpeg' });
  };

  const canWrite = mode === 'topic' ? topic.trim().length > 0 : scriptText.trim().length > 0;
  const words = lines.reduce((sum, line) => sum + line.text.split(/\s+/).filter(Boolean).length, 0);

  return (
    <div className="flex h-full min-h-0 flex-col gap-3 overflow-y-auto p-4 lg:flex-row" data-testid="reel-maker">
      <div className="flex w-full min-w-0 flex-col gap-3 lg:w-[26rem] lg:shrink-0">
        <header>
          <h2 className="text-base font-semibold text-fg">Reel Maker</h2>
          <p className="text-xs text-fg-muted">A voiced, captioned 1080×1920 reel from a topic or your own script. Check every fact before you post it: the writer is told not to invent numbers, prices or offers, but it can still be wrong.</p>
        </header>

        <div className="flex gap-1" role="tablist" aria-label="Where the script comes from">
          {([['topic', 'From a topic'], ['script', 'My own script']] as const).map(([id, label]) => (
            <button key={id} type="button" role="tab" aria-selected={mode === id} onClick={() => setMode(id)} className={`app-button text-xs ${mode === id ? 'app-primary' : 'app-secondary'}`} data-testid={`reel-mode-${id}`}>{label}</button>
          ))}
        </div>

        {mode === 'topic' ? (
          <label className="flex flex-col gap-1 text-xs text-fg-muted">What is the reel about?
            <textarea className="app-input min-h-[72px]" value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="For example: three habits that make mornings easier" data-testid="reel-topic" />
          </label>
        ) : (
          <label className="flex flex-col gap-1 text-xs text-fg-muted">Your script (used word for word, cut into short lines)
            <textarea className="app-input min-h-[120px]" value={scriptText} onChange={(e) => setScriptText(e.target.value)} data-testid="reel-script" />
          </label>
        )}

        <div className="grid grid-cols-2 gap-2 text-xs text-fg-muted">
          <label className="flex flex-col gap-1">Language
            <select className="app-select" value={language} onChange={(e) => { setLanguage(e.target.value as ReelLanguageId); setTrack(null); }} data-testid="reel-language">
              {REEL_LANGUAGES.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
            </select>
          </label>
          {mode === 'topic' && (
            <label className="flex flex-col gap-1">Length
              <select className="app-select" value={lengthSec} onChange={(e) => setLengthSec(Number(e.target.value))} data-testid="reel-length">
                {REEL_LENGTHS.map((n) => <option key={n} value={n}>{n} seconds</option>)}
              </select>
            </label>
          )}
          {mode === 'topic' && (
            <label className="col-span-2 flex flex-col gap-1">Call to action (optional)
              <input className="app-input" value={cta} onChange={(e) => setCta(e.target.value)} placeholder="Follow for more" />
            </label>
          )}
        </div>

        <button type="button" className="app-button app-primary" disabled={!canWrite || busy !== null} onClick={() => void writeScript()} data-testid="reel-write">
          {busy === 'script' ? 'Writing…' : mode === 'topic' ? 'Write the script' : 'Cut into lines'}
        </button>

        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-xs text-fg-muted">Look</legend>
          <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Reel look">
            {LOOKS.map((entry) => (
              <button key={entry.id} type="button" role="radio" aria-checked={look === entry.id} onClick={() => { setLook(entry.id); setResult(null); }} title={entry.blurb}
                className={`flex flex-col gap-1 rounded-lg border p-2 text-left ${look === entry.id ? 'border-accent bg-accent/10' : 'border-fg/10 bg-card hover:bg-fg/5'}`} data-testid={`reel-look-${entry.id}`}>
                <FrameCanvas look={entry.id} lines={SAMPLE_LINES} t={1.2} rtl={false} width={108} height={192} label={`${entry.name} sample`} className="mx-auto w-full max-w-[96px]" />
                <span className="text-xs font-semibold text-fg">{entry.name}</span>
                <span className="text-[10.5px] leading-tight text-fg-muted">{entry.blurb}</span>
              </button>
            ))}
          </div>
        </fieldset>

        <div className="flex flex-col gap-2 text-xs text-fg-muted">
          <label className="flex flex-col gap-1">Voice (free Edge voices)
            <select className="app-select" value={voiceName} onChange={(e) => { setVoiceName(e.target.value); setTrack(null); }} disabled={!languageVoices.length} data-testid="reel-voice">
              {languageVoices.length === 0 && <option value="">{voiceNote || 'No voice for this language'}</option>}
              {languageVoices.map((v) => <option key={v.name} value={v.name}>{v.friendlyName || v.name} ({v.gender})</option>)}
            </select>
          </label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={captionsOn} onChange={(e) => setCaptionsOn(e.target.checked)} data-testid="reel-captions" /> Burn in captions</label>
          {captionsOn && (
            <label className="flex flex-col gap-1">Caption look
              <select className="app-select" value={captionStyleId} onChange={(e) => setCaptionStyleId(e.target.value)}>
                {CAPTION_STYLES.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </label>
          )}
          <label className="flex flex-col gap-1">Music bed (optional audio file, looped and lowered under the voice)
            <input type="file" accept="audio/*" onChange={(e) => void pickMusic(e.target.files?.[0])} data-testid="reel-music" />
          </label>
          {music && (
            <label className="flex items-center justify-between gap-2">Music level
              <input type="range" min={0.05} max={0.8} step={0.01} value={musicLevel} onChange={(e) => setMusicLevel(Number(e.target.value))} aria-label="Music level" />
            </label>
          )}
        </div>
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <section className="flex flex-col gap-1" aria-label="Script lines">
          <label className="text-xs text-fg-muted" htmlFor="reel-lines">Script lines — one per row; edit, add or delete rows{words ? ` (${words} words)` : ''}</label>
          <textarea id="reel-lines" className="app-input min-h-[140px] font-mono text-xs" dir={rtl ? 'rtl' : 'ltr'} value={linesText} onChange={(e) => { setLinesText(e.target.value); setLines(textToLines(e.target.value, lines)); setTrack(null); setResult(null); }} placeholder="Write the script above, or type lines here." data-testid="reel-lines" />
        </section>

        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className="app-button app-primary" disabled={!lines.length || !voiceName || busy !== null} onClick={() => void speak()} data-testid="reel-voice-it">
            {busy === 'voice' ? `Recording the voice… ${Math.round(progress * 100)}%` : track ? 'Record the voice again' : 'Record the voice'}
          </button>
          <span className="text-[11px] text-fg-muted">{track ? `${track.totalSeconds.toFixed(1)} s, ${track.clips.filter((c) => c.timing === 'voice').length}/${track.clips.length} lines timed by the voice` : lines.length ? `About ${preview.totalSeconds.toFixed(0)} s (estimate until the voice is recorded)` : ''}</span>
        </div>

        <section className="flex flex-col items-center gap-2" aria-label="Preview">
          <div className="w-full max-w-[270px]">
            <FrameCanvas look={look} lines={preview.lines} t={previewT} rtl={rtl} width={270} height={480} label="Reel preview" />
          </div>
          <input type="range" className="w-full max-w-[270px]" min={0} max={Math.max(0.1, preview.totalSeconds)} step={0.05} value={previewT} onChange={(e) => setPreviewT(Number(e.target.value))} aria-label="Preview time" data-testid="reel-scrub" />
          <p className="text-[11px] text-fg-muted">Preview of the picture only; captions and sound are added when you make the video.</p>
        </section>

        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className="app-button app-primary" disabled={!track || busy !== null} onClick={() => void render()} data-testid="reel-make">
            {busy === 'render' ? `Making the video… ${Math.round(progress * 100)}%` : 'Make the video'}
          </button>
          {busy === 'render' && <button type="button" className="app-button app-secondary" onClick={() => void window.electron?.reel?.cancel({ jobId: jobRef.current })}>Cancel</button>}
          {!track && lines.length > 0 && <span className="text-[11px] text-fg-muted">Record the voice first.</span>}
        </div>

        {error && (
          <div className="rounded-md border border-red-500/40 bg-red-500/10 p-2 text-xs text-fg" role="alert" data-testid="reel-error">
            {error}{/api key/i.test(error) && <> <button type="button" className="underline" onClick={onOpenSettings}>Open settings</button></>}
          </div>
        )}
        {result && (
          <div className="rounded-md border border-fg/10 bg-card p-2 text-xs text-fg" data-testid="reel-result">
            <p>Saved {result.seconds.toFixed(1)} s reel to <span className="break-all font-mono">{result.path}</span></p>
            <button type="button" className="app-button app-secondary mt-1 text-xs" disabled={result.added} onClick={addToProject}>{result.added ? 'Added to the media bin' : 'Add to the project'}</button>
          </div>
        )}
      </div>
    </div>
  );
};

export default ReelMakerWorkspace;
