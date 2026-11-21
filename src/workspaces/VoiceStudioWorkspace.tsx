import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { MediaItem, ShotPrompt } from '../types';
import type { StudioToolContext } from '../mcp/toolModules';
import { confirmAction, notify } from '../services/appDialogs';
import { placeSounds, shotSpans } from '../services/cueTimeline';
import { estimateNarrationSeconds, runLimited, wordCount } from '../services/scriptFlow';
import {
  DEFAULT_VOICE_FOR, GEMINI_ALL_VOICES, VOICE_ENGINES, VOICE_ENGINE_LABELS, VOICE_ENGINE_NOTES, edgeLanguages, edgeVoiceShortLabel,
  engineIsPaid, fetchEdgeVoices, filterEdgeVoices, isEdgeAvailable, loadFavoriteVoices, loadVoiceSettings, localeLabel,
  saveFavoriteVoices, saveVoiceSettings, splitIntoClips, synthesizeVoice,
  type ClipSplit, type EdgeVoice, type VoiceEngine, type VoiceSettings,
} from '../services/voiceStudio';
import { AudioIcon, DownloadIcon, PlayIcon, SearchIcon, TrashIcon } from '../components/icons';

type Props = {
  shotPrompts: ShotPrompt[];
  setShotPrompts: React.Dispatch<React.SetStateAction<ShotPrompt[]>>;
  onAddGeneratedMedia: (item: MediaItem) => void;
  onAddToTimeline: (item: MediaItem) => void;
  onSwitchToEdit: () => void;
  onOpenSettings: () => void;
  studioContext?: StudioToolContext;
  /** Text handed over from ScriptFlow; consumed once. */
  initialText?: string | null;
  onConsumeInitialText?: () => void;
};

type Clip = { id: string; text: string; status: 'waiting' | 'making' | 'done' | 'error'; item?: MediaItem; error?: string; addedToMedia?: boolean };

type ElevenVoice = { voice_id: string; name: string; labels?: Record<string, string>; preview_url?: string };

const errorText = (error: unknown) => (error instanceof Error ? error.message : String(error));
const SAMPLE_TEXT = 'Hello! This is how I sound. I can narrate your story, your lesson or your next video.';

const Slider: React.FC<{ label: string; value: number; min: number; max: number; unit: string; onChange: (value: number) => void }> = ({ label, value, min, max, unit, onChange }) => (
  <label className="flex flex-col gap-1 text-xs text-fg-muted">
    <span className="flex justify-between"><span>{label}</span><span className="tabular-nums text-fg">{value > 0 ? '+' : ''}{value}{unit}</span></span>
    <input type="range" min={min} max={max} step={1} value={value} onChange={(event) => onChange(Number(event.target.value))} onDoubleClick={() => onChange(0)} aria-label={label} />
  </label>
);

const VoiceStudioWorkspace: React.FC<Props> = ({ shotPrompts, setShotPrompts, onAddGeneratedMedia, onAddToTimeline, onSwitchToEdit, onOpenSettings, studioContext, initialText, onConsumeInitialText }) => {
  const [settings, setSettings] = useState<VoiceSettings>(() => loadVoiceSettings());
  const [text, setText] = useState('');
  const [split, setSplit] = useState<ClipSplit>('paragraphs');
  const [clips, setClips] = useState<Clip[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [edgeVoices, setEdgeVoices] = useState<EdgeVoice[]>([]);
  const [edgeError, setEdgeError] = useState<string | null>(null);
  const [elevenVoices, setElevenVoices] = useState<ElevenVoice[]>([]);
  const [favorites, setFavorites] = useState<string[]>(() => loadFavoriteVoices());
  const [query, setQuery] = useState('');
  const [language, setLanguage] = useState('all');
  const [gender, setGender] = useState('all');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [sampling, setSampling] = useState<string | null>(null);
  const sampleAudio = useRef<HTMLAudioElement | null>(null);
  const cancelRef = useRef(false);
  const edgeReady = isEdgeAvailable();

  useEffect(() => saveVoiceSettings(settings), [settings]);
  useEffect(() => saveFavoriteVoices(favorites), [favorites]);
  useEffect(() => {
    if (initialText && initialText.trim()) {
      setText(initialText);
      onConsumeInitialText?.();
    }
  }, [initialText, onConsumeInitialText]);
  useEffect(() => {
    if (settings.engine !== 'edge' || !edgeReady || edgeVoices.length) return;
    fetchEdgeVoices().then((voices) => { setEdgeVoices(voices); setEdgeError(null); }).catch((error) => setEdgeError(errorText(error)));
  }, [settings.engine, edgeReady, edgeVoices.length]);

  const update = (patch: Partial<VoiceSettings>) => setSettings((previous) => ({ ...previous, ...patch }));
  const setEngine = (engine: VoiceEngine) => setSettings((previous) => ({ ...previous, engine, voice: previous.engine === engine ? previous.voice : DEFAULT_VOICE_FOR[engine] }));

  const languages = useMemo(() => edgeLanguages(edgeVoices), [edgeVoices]);
  const shownVoices = useMemo(() => filterEdgeVoices(edgeVoices, { query, locale: language, gender, favoritesOnly, favorites }), [edgeVoices, query, language, gender, favoritesOnly, favorites]);
  const selectedEdge = edgeVoices.find((voice) => voice.name === settings.voice);
  const pieces = useMemo(() => splitIntoClips(text, split), [text, split]);
  const narratedShots = shotPrompts.filter((shot) => shot.voiceoverText?.trim());

  const toggleFavorite = (name: string) => setFavorites((previous) => (previous.includes(name) ? previous.filter((entry) => entry !== name) : [...previous, name]));

  const playSample = async (voice: string, engine: VoiceEngine = settings.engine) => {
    sampleAudio.current?.pause();
    setSampling(voice);
    try {
      const item = await synthesizeVoice(SAMPLE_TEXT, { ...settings, engine, voice });
      const audio = new Audio(item.url);
      sampleAudio.current = audio;
      await audio.play();
    } catch (error) {
      notify(errorText(error), { tone: 'warning' });
    } finally {
      setSampling(null);
    }
  };

  const loadElevenVoices = async () => {
    try {
      const list = await (await import('../services/elevenLabsService')).fetchElevenLabsVoices();
      setElevenVoices(list as ElevenVoice[]);
      if (!settings.voice && list[0]) update({ voice: list[0].voice_id });
    } catch (error) {
      notify(`${errorText(error)} Add your ElevenLabs key in Settings.`, { tone: 'warning' });
    }
  };

  const generate = async () => {
    if (!pieces.length) { notify('Type or paste the text to speak.', { tone: 'info' }); return; }
    if (settings.engine === 'edge' && !edgeReady) { notify('The free Edge voices need the desktop app. Choose another engine here in the browser.', { tone: 'warning' }); return; }
    if (engineIsPaid(settings.engine) && pieces.length > 1 && !(await confirmAction(`${pieces.length} clips will be made with ${VOICE_ENGINE_LABELS[settings.engine]}. Each one uses provider credits.`, { title: 'Make the voice clips?', confirmLabel: `Make ${pieces.length}` }))) return;
    const batch: Clip[] = pieces.map((piece) => ({ id: `clip-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`, text: piece, status: 'waiting' }));
    setClips((previous) => [...batch, ...previous]);
    cancelRef.current = false;
    let done = 0;
    setBusy(`Making ${batch.length} clip${batch.length === 1 ? '' : 's'}…`);
    const patch = (id: string, value: Partial<Clip>) => setClips((previous) => previous.map((clip) => (clip.id === id ? { ...clip, ...value } : clip)));
    const results = await runLimited(batch, settings.engine === 'edge' ? 3 : 2, async (clip) => {
      patch(clip.id, { status: 'making' });
      try {
        const item = await synthesizeVoice(clip.text, settings);
        patch(clip.id, { status: 'done', item });
        done += 1;
        setBusy(`Making clips… ${done} of ${batch.length}`);
      } catch (error) {
        patch(clip.id, { status: 'error', error: errorText(error) });
        throw error;
      }
    }, () => cancelRef.current);
    setBusy(null);
    const failed = results.filter((result) => result?.status === 'rejected');
    if (failed.length) notify(`${done} made, ${failed.length} failed: ${failed[0]?.status === 'rejected' ? errorText(failed[0].reason) : ''}`, { tone: 'warning' });
  };

  const addToMedia = (clip: Clip) => {
    if (!clip.item || clip.addedToMedia) return;
    onAddGeneratedMedia(clip.item);
    setClips((previous) => previous.map((entry) => (entry.id === clip.id ? { ...entry, addedToMedia: true } : entry)));
  };
  const addToTimeline = (clip: Clip) => {
    if (!clip.item) return;
    onAddToTimeline(clip.item);
    setClips((previous) => previous.map((entry) => (entry.id === clip.id ? { ...entry, addedToMedia: true } : entry)));
  };
  const finished = clips.filter((clip) => clip.item);
  const addAllToTimeline = () => {
    // Oldest first, so paragraphs land in reading order one after another.
    const ordered = [...finished].reverse();
    if (!ordered.length) return;
    if (studioContext) {
      const state = studioContext.getState();
      // Start after the last sound already on an audio track, so nothing is covered.
      const end = Math.max(0, ...state.timelineClips.filter((clip) => state.timelineTracks.find((track) => track.id === clip.trackId)?.type === 'audio').map((clip) => clip.end));
      let at = end;
      const placed = ordered.map((clip) => {
        if (!state.mediaItems.some((item) => item.id === clip.item!.id)) studioContext.actions.addMediaItem(clip.item!);
        const entry = { media: clip.item!, start: at, kind: 'voice' as const };
        at += clip.item!.duration || estimateNarrationSeconds(clip.text);
        return entry;
      });
      const result = placeSounds(studioContext, placed);
      notify(`${result.placed} clip${result.placed === 1 ? '' : 's'} placed one after another on a voice track.`, { tone: 'success' });
    } else {
      ordered.forEach((clip) => onAddToTimeline(clip.item!));
      notify(`${ordered.length} clips added to the Timeline.`, { tone: 'success' });
    }
    setClips((previous) => previous.map((clip) => (clip.item ? { ...clip, addedToMedia: true } : clip)));
  };

  const voiceStoryboard = async (redo: boolean) => {
    const todo = narratedShots.filter((shot) => redo || !shot.voiceoverUrl);
    if (!todo.length) { notify(narratedShots.length ? 'Every narrated shot already has a recording.' : 'No storyboard shot has narration text. Send scenes from ScriptFlow with narration first.', { tone: 'info' }); return; }
    if (settings.engine === 'edge' && !edgeReady) { notify('The free Edge voices need the desktop app.', { tone: 'warning' }); return; }
    const voiceName = settings.engine === 'edge' ? edgeVoiceShortLabel(settings.voice) : settings.voice || 'default voice';
    if (!(await confirmAction(`${todo.length} storyboard line${todo.length === 1 ? '' : 's'} will be recorded with ${VOICE_ENGINE_LABELS[settings.engine]} (${voiceName}), the same voice for every shot.${engineIsPaid(settings.engine) ? ' Each recording uses provider credits.' : ''}`, { title: 'Voice the storyboard?', confirmLabel: `Record ${todo.length}` }))) return;
    cancelRef.current = false;
    let done = 0;
    setBusy(`Recording ${todo.length} storyboard lines…`);
    const results = await runLimited(todo, settings.engine === 'edge' ? 3 : 2, async (shot) => {
      const item = await synthesizeVoice(String(shot.voiceoverText).trim(), settings);
      const named = { ...item, name: `Shot ${shot.shot} narration.mp3` };
      onAddGeneratedMedia(named);
      setShotPrompts((previous) => previous.map((entry) => (entry.shot === shot.shot ? { ...entry, voiceoverUrl: named.url, voiceoverDurationSeconds: named.duration ?? entry.voiceoverDurationSeconds } : entry)));
      done += 1;
      setBusy(`Recording… ${done} of ${todo.length}`);
    }, () => cancelRef.current);
    setBusy(null);
    const failed = results.filter((result) => result?.status === 'rejected');
    notify(failed.length ? `${done} recorded, ${failed.length} failed: ${failed[0]?.status === 'rejected' ? errorText(failed[0].reason) : ''}` : `${done} storyboard line${done === 1 ? '' : 's'} recorded. Use "Place under shots" once the clips are on the Timeline.`, { tone: failed.length ? 'warning' : 'success' });
  };

  const placeUnderShots = () => {
    if (!studioContext) { notify('The Timeline is not available here.', { tone: 'warning' }); return; }
    const spans = shotSpans(studioContext.getState(), shotPrompts);
    const placed = shotPrompts
      .filter((shot) => shot.voiceoverUrl && spans.has(shot.shot))
      .map((shot) => {
        const media = studioContext.getState().mediaItems.find((item) => item.url === shot.voiceoverUrl);
        return media ? { media, start: spans.get(shot.shot)!.start, kind: 'voice' as const } : null;
      })
      .filter((entry): entry is NonNullable<typeof entry> => Boolean(entry));
    if (!placed.length) { notify(spans.size === 0 ? 'No shot has a clip on the Timeline yet.' : 'No recorded shot is on the Timeline.', { tone: 'info' }); return; }
    const result = placeSounds(studioContext, placed);
    notify(`${result.placed} recording${result.placed === 1 ? '' : 's'} placed at the start of their shots.`, { tone: 'success' });
  };

  const labelClass = 'text-[11px] font-semibold uppercase tracking-wide text-fg-muted';
  const words = wordCount(text);

  return (
    <div className="studio-workspace voice-studio-workspace w-full h-full bg-surface text-fg flex flex-col overflow-hidden" data-testid="voice-studio-workspace">
      <div className="flex flex-wrap items-center gap-3 border-b border-fg/10 px-4 py-3">
        <AudioIcon className="h-5 w-5 text-accent" />
        <div>
          <h1 className="text-base font-semibold leading-tight">Voice</h1>
          <p className="text-xs text-fg-muted">Text to speech: pick a voice, speak a script, put it on the Timeline or under your shots.</p>
        </div>
        <div className="ml-auto flex flex-wrap gap-1" role="tablist" aria-label="Voice engine">
          {VOICE_ENGINES.map((engine) => (
            <button key={engine} type="button" role="tab" aria-selected={settings.engine === engine}
              className={`rounded-lg border px-3 py-1.5 text-xs transition ${settings.engine === engine ? 'border-accent/40 bg-accent/10 text-accent' : 'border-fg/10 bg-fg/5 text-fg-muted hover:text-fg'}`}
              onClick={() => setEngine(engine)}>{VOICE_ENGINE_LABELS[engine]}</button>
          ))}
        </div>
        {busy && (
          <span className="flex items-center gap-2 rounded-full bg-accent/10 px-3 py-1 text-xs text-accent" role="status">
            {busy}<button type="button" className="underline" onClick={() => { cancelRef.current = true; }}>Stop</button>
          </span>
        )}
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 overflow-auto p-3 lg:grid-cols-[minmax(280px,1fr)_minmax(360px,1.4fr)_minmax(280px,1fr)] lg:overflow-hidden">
        {/* Voices */}
        <section className="flex min-h-[320px] flex-col gap-2 overflow-hidden rounded-xl border border-fg/10 bg-panel p-3 lg:min-h-0" aria-label="Voices">
          <span className={labelClass}>Voice</span>
          <p className="text-[11px] text-fg-subtle">{VOICE_ENGINE_NOTES[settings.engine]}</p>

          {settings.engine === 'edge' && (!edgeReady ? (
            <div className="rounded-lg bg-warn/10 p-2 text-xs text-warn">Open the desktop app to use the free Edge voices.</div>
          ) : (
            <>
              <div className="relative">
                <SearchIcon className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-fg-subtle" />
                <input className="app-input app-input--compact w-full pl-7 text-xs" placeholder="Search name, language, style" value={query} onChange={(event) => setQuery(event.target.value)} aria-label="Search voices" />
              </div>
              <div className="grid grid-cols-2 gap-1">
                <select className="app-select app-select--compact text-xs" value={language} onChange={(event) => setLanguage(event.target.value)} aria-label="Language">
                  <option value="all">All languages ({edgeVoices.length})</option>
                  {languages.map((entry) => <option key={entry.code} value={entry.code}>{entry.label} ({entry.count})</option>)}
                </select>
                <select className="app-select app-select--compact text-xs" value={gender} onChange={(event) => setGender(event.target.value)} aria-label="Gender">
                  <option value="all">Any voice</option><option value="Female">Female</option><option value="Male">Male</option>
                </select>
              </div>
              <label className="flex items-center gap-2 text-xs text-fg-muted"><input type="checkbox" checked={favoritesOnly} onChange={(event) => setFavoritesOnly(event.target.checked)} /> Favorites only ({favorites.length})</label>
              {edgeError && (
                <div className="rounded-lg bg-danger/10 p-2 text-xs text-danger">{edgeError} <button type="button" className="underline" onClick={() => { setEdgeError(null); fetchEdgeVoices(true).then(setEdgeVoices).catch((error) => setEdgeError(errorText(error))); }}>Try again</button></div>
              )}
              <ul className="min-h-0 flex-1 overflow-y-auto pr-1" aria-label="Edge voices">
                {!edgeVoices.length && !edgeError && <li className="p-2 text-xs text-fg-muted">Loading voices…</li>}
                {shownVoices.map((voice) => (
                  <li key={voice.name} className={`mb-1 flex items-center gap-2 rounded-lg border px-2 py-1.5 text-xs ${settings.voice === voice.name ? 'border-accent/40 bg-accent/10' : 'border-transparent hover:bg-fg/5'}`}>
                    <button type="button" className="min-w-0 flex-1 text-left" onClick={() => update({ voice: voice.name })} aria-pressed={settings.voice === voice.name}>
                      <div className="truncate font-medium">{edgeVoiceShortLabel(voice.name)} <span className="font-normal text-fg-subtle">· {voice.gender === 'Female' ? '♀' : voice.gender === 'Male' ? '♂' : '•'}</span></div>
                      <div className="truncate text-[10px] text-fg-subtle">{localeLabel(voice.locale)}{voice.styles.length ? ` · ${voice.styles.slice(0, 3).join(', ')}` : ''}</div>
                    </button>
                    <button type="button" className="app-button text-[11px]" title="Play a sample" disabled={Boolean(sampling)} onClick={() => void playSample(voice.name)}>{sampling === voice.name ? '…' : <PlayIcon className="h-3 w-3" />}</button>
                    <button type="button" className={`text-sm ${favorites.includes(voice.name) ? 'text-warn' : 'text-fg-subtle'}`} title="Favorite" aria-label={`Favorite ${voice.name}`} onClick={() => toggleFavorite(voice.name)}>★</button>
                  </li>
                ))}
                {edgeVoices.length > 0 && !shownVoices.length && <li className="p-2 text-xs text-fg-muted">No voice matches.</li>}
              </ul>
            </>
          ))}

          {settings.engine === 'gemini' && (
            <div className="grid min-h-0 grid-cols-2 gap-1 overflow-y-auto">
              {GEMINI_ALL_VOICES.map((voice) => (
                <div key={voice} className={`flex items-center gap-1 rounded-lg border px-2 py-1.5 text-xs ${settings.voice === voice ? 'border-accent/40 bg-accent/10' : 'border-fg/10'}`}>
                  <button type="button" className="flex-1 text-left" onClick={() => update({ voice })} aria-pressed={settings.voice === voice}>{voice}</button>
                  <button type="button" className="app-button text-[11px]" title="Play a sample (uses credits)" disabled={Boolean(sampling)} onClick={() => void playSample(voice)}>{sampling === voice ? '…' : <PlayIcon className="h-3 w-3" />}</button>
                </div>
              ))}
            </div>
          )}

          {settings.engine === 'elevenlabs' && (
            <div className="flex min-h-0 flex-col gap-1">
              <button type="button" className="app-button app-secondary text-xs" onClick={() => void loadElevenVoices()}>{elevenVoices.length ? 'Reload my voices' : 'Load my ElevenLabs voices'}</button>
              <input className="app-input app-input--compact text-xs" placeholder="Voice ID" value={settings.voice} onChange={(event) => update({ voice: event.target.value })} aria-label="ElevenLabs voice ID" />
              <ul className="min-h-0 overflow-y-auto">
                {elevenVoices.map((voice) => (
                  <li key={voice.voice_id} className={`mb-1 flex items-center gap-2 rounded-lg border px-2 py-1.5 text-xs ${settings.voice === voice.voice_id ? 'border-accent/40 bg-accent/10' : 'border-transparent hover:bg-fg/5'}`}>
                    <button type="button" className="min-w-0 flex-1 text-left" onClick={() => update({ voice: voice.voice_id })}>
                      <div className="truncate font-medium">{voice.name}</div>
                      <div className="truncate text-[10px] text-fg-subtle">{Object.values(voice.labels || {}).join(' · ')}</div>
                    </button>
                    {voice.preview_url && <button type="button" className="app-button text-[11px]" title="Play the free preview" onClick={() => { sampleAudio.current?.pause(); sampleAudio.current = new Audio(voice.preview_url); void sampleAudio.current.play().catch(() => undefined); }}><PlayIcon className="h-3 w-3" /></button>}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {settings.engine === 'minimax' && (
            <label className="flex flex-col gap-1 text-xs text-fg-muted">MiniMax voice ID (empty = default)
              <input className="app-input app-input--compact text-xs" placeholder="e.g. Wise_Woman" value={settings.voice} onChange={(event) => update({ voice: event.target.value })} aria-label="MiniMax voice ID" />
            </label>
          )}
          {settings.engine !== 'edge' && <button type="button" className="self-start text-[11px] text-fg-muted underline" onClick={onOpenSettings}>API keys in Settings</button>}
        </section>

        {/* Text */}
        <section className="flex min-h-[320px] flex-col gap-2 rounded-xl border border-fg/10 bg-panel p-3 lg:min-h-0" aria-label="Text">
          <div className="flex items-center justify-between">
            <span className={labelClass}>Text</span>
            <span className="text-[11px] text-fg-subtle">{text.length} characters · {words} words · ~{Math.round(estimateNarrationSeconds(text))} s</span>
          </div>
          <textarea className="app-input min-h-[200px] flex-1 resize-none text-sm leading-relaxed" placeholder="Type or paste what the voice should say. Blank lines split it into separate clips." value={text} onChange={(event) => setText(event.target.value)} aria-label="Text to speak" />
          <div className="flex flex-wrap items-end gap-2">
            <label className="flex flex-col gap-1 text-xs text-fg-muted">Make
              <select className="app-select app-select--compact" value={split} onChange={(event) => setSplit(event.target.value as ClipSplit)} aria-label="Clip split">
                <option value="single">One clip</option><option value="paragraphs">One clip per paragraph</option><option value="lines">One clip per line</option>
              </select>
            </label>
            {narratedShots.length > 0 && <button type="button" className="app-button app-secondary text-xs" onClick={() => setText(narratedShots.map((shot) => String(shot.voiceoverText).trim()).join('\n\n'))}>Load storyboard narration ({narratedShots.length})</button>}
            <button type="button" className="app-button app-primary ml-auto" disabled={Boolean(busy) || !pieces.length} onClick={() => void generate()}>
              Speak {pieces.length > 1 ? `${pieces.length} clips` : ''}
            </button>
          </div>
          {settings.engine === 'edge' && (
            <div className="grid grid-cols-3 gap-3 rounded-lg border border-fg/10 p-2">
              <Slider label="Speed" value={settings.rate} min={-50} max={100} unit="%" onChange={(rate) => update({ rate })} />
              <Slider label="Pitch" value={settings.pitch} min={-50} max={50} unit="Hz" onChange={(pitch) => update({ pitch })} />
              <Slider label="Volume" value={settings.volume} min={-50} max={50} unit="%" onChange={(volume) => update({ volume })} />
            </div>
          )}
          {settings.engine === 'minimax' && <Slider label="Speed" value={settings.rate} min={-50} max={100} unit="%" onChange={(rate) => update({ rate })} />}
          <div className="text-[11px] text-fg-subtle">
            Voice: <strong className="text-fg">{settings.engine === 'edge' ? `${edgeVoiceShortLabel(settings.voice)}${selectedEdge ? ` · ${localeLabel(selectedEdge.locale)}` : ''}` : settings.voice || 'provider default'}</strong>
          </div>
        </section>

        {/* Clips */}
        <section className="flex min-h-[320px] flex-col gap-2 overflow-hidden rounded-xl border border-fg/10 bg-panel p-3 lg:min-h-0" aria-label="Clips">
          <div className="flex items-center gap-2">
            <span className={labelClass}>Clips ({finished.length})</span>
            <button type="button" className="app-button app-secondary ml-auto text-[11px]" disabled={!finished.length} onClick={addAllToTimeline}>All to Timeline</button>
            <button type="button" className="app-button app-secondary text-[11px]" disabled={!clips.length || Boolean(busy)} onClick={() => setClips([])}>Clear</button>
          </div>
          <ul className="min-h-0 flex-1 overflow-y-auto pr-1">
            {!clips.length && <li className="p-2 text-xs text-fg-muted">Clips you make appear here. Play them, then add them to Media or the Timeline.</li>}
            {clips.map((clip) => (
              <li key={clip.id} className="mb-2 rounded-lg border border-fg/10 bg-card p-2 text-xs" data-testid="voice-clip">
                <div className="mb-1 line-clamp-2 text-fg-muted" title={clip.text}>{clip.text}</div>
                {clip.status === 'making' && <div className="text-accent">Speaking…</div>}
                {clip.status === 'waiting' && <div className="text-fg-subtle">Waiting…</div>}
                {clip.status === 'error' && <div className="text-danger">{clip.error}</div>}
                {clip.item && (
                  <>
                    <audio controls src={clip.item.url} className="h-8 w-full" preload="metadata" />
                    <div className="mt-1 flex flex-wrap gap-1">
                      <span className="mr-auto self-center text-[10px] text-fg-subtle">{clip.item.duration ? `${clip.item.duration.toFixed(1)} s` : ''}{clip.addedToMedia ? ' · in Media' : ''}</span>
                      <button type="button" className="app-button text-[11px]" disabled={clip.addedToMedia} onClick={() => addToMedia(clip)}>Add to Media</button>
                      <button type="button" className="app-button text-[11px]" onClick={() => addToTimeline(clip)}>Timeline</button>
                      <a className="app-button text-[11px]" href={clip.item.url} download={clip.item.name} title="Download"><DownloadIcon className="h-3 w-3" /></a>
                      <button type="button" className="app-button text-[11px]" title="Remove" onClick={() => setClips((previous) => previous.filter((entry) => entry.id !== clip.id))}><TrashIcon className="h-3 w-3" /></button>
                    </div>
                  </>
                )}
              </li>
            ))}
          </ul>
          <div className="flex flex-col gap-1 border-t border-fg/10 pt-2">
            <span className={labelClass}>Storyboard narration</span>
            <p className="text-[11px] text-fg-subtle">{narratedShots.length ? `${narratedShots.length} shots have narration text, ${narratedShots.filter((shot) => shot.voiceoverUrl).length} recorded.` : 'No storyboard shot has narration yet.'}</p>
            <div className="flex flex-wrap gap-1">
              <button type="button" className="app-button app-secondary text-[11px]" disabled={Boolean(busy) || !narratedShots.length} onClick={() => void voiceStoryboard(false)}>Record missing lines</button>
              <button type="button" className="app-button app-secondary text-[11px]" disabled={Boolean(busy) || !narratedShots.length} onClick={() => void voiceStoryboard(true)}>Record all again</button>
              <button type="button" className="app-button app-secondary text-[11px]" disabled={!narratedShots.some((shot) => shot.voiceoverUrl)} onClick={placeUnderShots}>Place under shots</button>
              <button type="button" className="app-button app-secondary text-[11px]" onClick={onSwitchToEdit}>Open Timeline</button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};

export default VoiceStudioWorkspace;
