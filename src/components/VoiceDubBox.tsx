// "Dub a clip" box of the Voice page, first native cut: a clip from the Media Bin is transcribed once (with who speaks, when the
// provider can tell), the transcript becomes a script of "Name: line" lines that remember their time slots, and the script goes
// into the text box. From there the Translate box, the voices and the speaker settings work as for any script; "Place the dub"
// puts the voiced lines on the Timeline at the times of the originals, one track per speaker. The rules live in services/voiceDub.ts.
import React, { useEffect, useMemo, useState } from 'react';
import type { MediaItem, TimelineClip } from '../types';
import { confirmAction, notify } from '../services/appDialogs';
import { transcribeForDubbing, transcriptionKeyTermsNote, transcriptionProviderLabel } from '../services/voiceCaptions';
import { keyTermsForTranscription } from '../services/voiceKeyTerms';
import { getLocalWhisperLanguage, transcriptionIsFree } from '../services/transcriptionService';
import { NON_ENGLISH_SPEAKER_NOTE, speakerThresholdFor } from '../services/speakerThreshold';
import { buildDubScript, describeSamplePlan, languageFromCode, planSpeakerSamples, scopeToClip, segmentTranscript, speakerLabels, type DubLine, type DubSlot, type SpeakerSamplePlan } from '../services/voiceDub';
import { findLanguage } from '../services/voiceTranslate';
import { ORIGINAL_SOUND_LABELS, type OriginalSoundMode } from '../services/voiceDuck';
import { DUB_FIT, DUB_FIT_LABELS, type DubFitMode } from '../services/voiceDub';
import type { CaptionFormat } from '../services/voiceTiming';
import { diarizeClip, fetchLocalSpeakerStatus, isSpeakerBridgeAvailable } from '../services/localSpeaker';
import { labelWordsWithTurns } from '../services/speakerTurns';

/** What the page remembers about the clip being dubbed. */
export type DubState = {
  mediaId: string;
  mediaName: string;
  /** Timeline seconds where the clip's own time 0 is (the clip's start); 0 when the clip is not on the Timeline. */
  origin: number;
  onTimeline: boolean;
  /** Our language code of what is spoken in the clip, when the transcription said. */
  language?: string;
  slots: DubSlot[];
  /** Where the part that plays starts in the original file, and the clip's speed: slot times are turned back into file times with these. */
  sourceIn?: number;
  speed?: number;
  mediaSeconds?: number;
};

type Props = {
  mediaItems: MediaItem[];
  timelineClips: TimelineClip[];
  /** Character names, offered as speaker names. */
  names: string[];
  dub: DubState | null;
  /** The dub script goes into the text box, and the page keeps the slots. */
  onUse: (dub: DubState, script: string) => void;
  onPlace: () => void;
  /** What the last placement did, in a sentence. */
  placeSummary: string | null;
  busy: boolean;
  /** What happens to the sound of the original clip when the dub is placed. */
  original: OriginalSoundMode;
  onOriginal: (mode: OriginalSoundMode) => void;
  /** What a voiced line that is longer than its slot may do when the dub is placed. */
  fit: DubFitMode;
  onFit: (mode: DubFitMode) => void;
  /** Cut the quiet at the start and end of each voiced line when it is placed, so it starts when its original line does. */
  trim: boolean;
  onTrim: (value: boolean) => void;
  /** Saves the dub's lines as a subtitle file. */
  onSubtitles: (format: CaptionFormat) => void;
  /** Cuts each speaker's clean lines out of the clip and opens the Character voices dialog with them. */
  onKeepVoices: (plans: SpeakerSamplePlan[]) => void;
};

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${(seconds % 60).toFixed(1).padStart(4, '0')}`;
const errorText = (error: unknown) => (error instanceof Error ? error.message : String(error));

const VoiceDubBox: React.FC<Props> = ({ mediaItems, timelineClips, names, dub, onUse, onPlace, placeSummary, busy, original, onOriginal, fit, onFit, trim, onTrim, onSubtitles, onKeepVoices }) => {
  const [open, setOpen] = useState(false);
  const [mediaId, setMediaId] = useState('');
  const [working, setWorking] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [lines, setLines] = useState<DubLine[]>([]);
  const [speakerNames, setSpeakerNames] = useState<Record<string, string>>({});
  // Telling the speakers apart on this computer (the offline speaker tools), for a transcription that does not say who speaks.
  const [localSpeakers, setLocalSpeakers] = useState(false);
  const [speakerCount, setSpeakerCount] = useState('');
  const [toolsInstalled, setToolsInstalled] = useState<boolean | null>(null);
  const [found, setFound] = useState<{ mediaId: string; mediaName: string; origin: number; onTimeline: boolean; language?: string; provider: string; sourceIn?: number; speed?: number; mediaSeconds?: number } | null>(null);

  useEffect(() => {
    if (!open || !isSpeakerBridgeAvailable()) return;
    fetchLocalSpeakerStatus().then((status) => setToolsInstalled(Boolean(status?.installed))).catch(() => setToolsInstalled(false));
  }, [open]);

  const sources = useMemo(() => mediaItems.filter((item) => (item.type === 'audio' || item.type === 'video') && item.url), [mediaItems]);
  const labels = useMemo(() => speakerLabels(lines), [lines]);
  const speakerIds = useMemo(() => [...labels.keys()], [labels]);

  const transcribe = async () => {
    const item = sources.find((entry) => entry.id === mediaId);
    if (!item || working) return;
    const provider = transcriptionProviderLabel();
    // The characters' names and the pronunciation list's words help the transcription spell them, when the user turned key terms on.
    const keyTerms = keyTermsForTranscription(names);
    if (!transcriptionIsFree() && !(await confirmAction(`The sound of "${item.name}" is sent to ${provider} once, to get every word, its time and who speaks. This can use ${provider} credits.${transcriptionKeyTermsNote(keyTerms.length)}`, { title: 'Transcribe the clip?', confirmLabel: 'Transcribe' }))) return;
    setError(null);
    setWorking('Transcribing…');
    try {
      const result = await transcribeForDubbing(item, { keyTerms });
      let words = result.words;
      let speakerNote = '';
      if (localSpeakers && toolsInstalled) {
        // The turns come from the sound alone, on this computer; they replace the speakers the transcription gave (or did not give).
        setWorking('Finding speakers…');
        const count = Number.parseInt(speakerCount, 10);
        const threshold = speakerThresholdFor(getLocalWhisperLanguage());
        const turns = await diarizeClip(item, count > 0 ? { speakers: count } : threshold ? { threshold } : {});
        words = labelWordsWithTurns(result.words, turns.turns).words;
        speakerNote = ` ${turns.speakers} speaker${turns.speakers === 1 ? '' : 's'} found on this computer${count > 0 ? '' : turns.speakers === 1 ? ' (only one: if more people speak, say how many above and transcribe again)' : ' (the count is a guess: say how many people speak if you know)'}${turns.stoppedEarly ? ` You said ${count}: it stopped looking for that many to stay in time, so this is the closest it found.` : ''}.`;
      }
      const clip = timelineClips.find((entry) => entry.mediaId === item.id);
      const scoped = scopeToClip(words, clip ? { start: clip.start, sourceIn: clip.sourceIn, sourceOut: clip.sourceOut, speed: clip.speed } : null);
      const segmented = segmentTranscript(scoped.words);
      if (!segmented.length) { setError('No speech was found in the part of the clip that plays.'); return; }
      setLines(segmented);
      setSpeakerNames({});
      setFound({ mediaId: item.id, mediaName: item.name, origin: scoped.origin, onTimeline: scoped.onTimeline, language: languageFromCode(result.languageCode), provider: result.provider, sourceIn: clip?.sourceIn, speed: clip?.speed, mediaSeconds: item.duration });
      notify(`${segmented.length} line${segmented.length === 1 ? '' : 's'} found${result.languageCode ? ` (${findLanguage(languageFromCode(result.languageCode))?.name || result.languageCode})` : ''}.${speakerNote} Check the text and the speaker names, then press "Use these lines".`, { tone: 'success' });
    } catch (failure) {
      setError(errorText(failure));
    } finally {
      setWorking(null);
    }
  };

  const useLines = () => {
    if (!found) return;
    const script = buildDubScript(lines, speakerNames);
    onUse({ mediaId: found.mediaId, mediaName: found.mediaName, origin: found.origin, onTimeline: found.onTimeline, language: found.language, slots: script.slots, sourceIn: found.sourceIn, speed: found.speed, mediaSeconds: found.mediaSeconds }, script.text);
  };

  const plans = useMemo(() => (dub ? planSpeakerSamples(dub.slots, { sourceIn: dub.sourceIn, speed: dub.speed }, dub.mediaSeconds) : []), [dub]);
  const editText = (index: number, value: string) => setLines((previous) => previous.map((line, position) => (position === index ? { ...line, text: value } : line)));

  return (
    <div className="rounded-lg border border-fg/10 p-2" data-testid="voice-dub">
      <button type="button" className="flex min-h-[22px] w-full items-center justify-between text-left text-xs" onClick={() => setOpen((value) => !value)} aria-expanded={open}>
        <span><strong>Dub a clip:</strong> {dub ? `${dub.slots.length} lines from ${dub.mediaName}` : 'not used'}</span>
        <span className="text-fg-subtle">{open ? 'Hide' : 'Show'}</span>
      </button>
      {open && (
        <div className="mt-2 flex flex-col gap-2">
          <p className="text-[11px] text-fg-subtle">
            1. Transcribe a clip from the Media Bin. 2. Translate the lines (Translate box), choose voices, press Speak. 3. Place the dub: each voiced line goes where the original was said, on a track per speaker. The original sound stays on its own track.
          </p>
          <div className="flex flex-wrap items-end gap-2">
            <label className="flex min-w-0 flex-1 flex-col gap-1 text-xs text-fg-muted">Clip
              <select className="app-select app-select--compact text-xs" value={mediaId} onChange={(event) => setMediaId(event.target.value)} aria-label="Clip to dub">
                <option value="">{sources.length ? 'Choose a clip' : 'No audio or video in the Media Bin'}</option>
                {sources.map((item) => <option key={item.id} value={item.id}>{item.name}{item.duration ? ` · ${item.duration.toFixed(1)} s` : ''}</option>)}
              </select>
            </label>
            <button type="button" className="app-button app-primary text-xs" disabled={!mediaId || Boolean(working)} onClick={() => void transcribe()} data-testid="voice-dub-transcribe">{working || 'Transcribe'}</button>
          </div>
          <p className="text-[11px] text-fg-subtle">Uses {transcriptionProviderLabel()} (Settings → transcription). Only the part of the clip that plays on the Timeline is dubbed, when it is on the Timeline.</p>
          <div className="flex flex-wrap items-center gap-2 text-[11px] text-fg-muted" data-testid="voice-dub-local-speakers-row">
            <label className="flex items-center gap-1" title="Finds who speaks when from the sound alone, with the offline speaker tools: free, nothing is sent out. Use it when the transcription does not say who speaks (Gemini), or to replace its guess. Two voices that sound alike can be mixed up; say how many people speak and it separates them far better.">
              <input type="checkbox" checked={localSpeakers} disabled={!toolsInstalled} onChange={(event) => setLocalSpeakers(event.target.checked)} data-testid="voice-dub-local-speakers" /> Tell the speakers apart on this computer
            </label>
            {localSpeakers && toolsInstalled && (
              <label className="flex items-center gap-1">How many people speak
                <input type="number" min={1} max={20} className="app-input app-input--compact w-16 text-[11px]" placeholder="find it" value={speakerCount} onChange={(event) => setSpeakerCount(event.target.value)} aria-label="How many people speak" data-testid="voice-dub-speaker-count" />
              </label>
            )}
            {localSpeakers && toolsInstalled && !!speakerThresholdFor(getLocalWhisperLanguage()) && <span className="basis-full text-fg-subtle" data-testid="voice-dub-speaker-language-note">{NON_ENGLISH_SPEAKER_NOTE}</span>}
            {!toolsInstalled && <span className="text-fg-subtle">{isSpeakerBridgeAvailable() ? '(install the Speaker tools first)' : '(needs the desktop app)'}</span>}
          </div>
          {error && <p className="rounded-lg bg-danger/10 p-2 text-xs text-danger" role="alert">{error}</p>}
          {lines.length > 0 && found && (
            <>
              <div className="flex flex-col gap-1">
                <span className="text-[11px] text-fg-subtle">{found.language ? `${findLanguage(found.language)?.name} · ` : ''}{lines.length} lines · timed by {found.provider}{found.onTimeline ? '' : ' · the clip is not on the Timeline, so the dub will start at 0 s'}</span>
                {speakerIds.length > 0 && speakerIds.map((id) => (
                  <label key={id} className="flex items-center gap-2 text-xs text-fg-muted">
                    <span className="w-20 shrink-0">{labels.get(id) || 'Speaker'}</span>
                    <input className="app-input app-input--compact min-w-0 flex-1 text-xs" list="dub-speaker-names" placeholder="Name, for example a character" value={speakerNames[id] || ''} onChange={(event) => setSpeakerNames((previous) => ({ ...previous, [id]: event.target.value }))} aria-label={`Name for ${labels.get(id) || 'the speaker'}`} />
                  </label>
                ))}
                <datalist id="dub-speaker-names">{names.map((name) => <option key={name} value={name} />)}</datalist>
              </div>
              <ul className="flex max-h-60 flex-col gap-1 overflow-y-auto pr-1" aria-label="Transcribed lines" data-testid="voice-dub-lines">
                {lines.map((line, index) => (
                  <li key={index} className="flex flex-col gap-1 rounded-md border border-fg/10 p-1.5 text-xs" data-testid="voice-dub-line">
                    <span className="text-[10px] text-fg-subtle">{clock(line.start)}–{clock(line.end)} · {(line.end - line.start).toFixed(1)} s{line.speakerId ? ` · ${(line.speakerId && (speakerNames[line.speakerId]?.trim() || labels.get(line.speakerId))) || ''}` : ''}</span>
                    <textarea className="app-input resize-y text-xs" rows={2} value={line.text} onChange={(event) => editText(index, event.target.value)} aria-label={`Transcribed line ${index + 1}`} />
                  </li>
                ))}
              </ul>
              <button type="button" className="app-button app-secondary self-start text-[11px]" onClick={useLines} data-testid="voice-dub-use">Use these lines</button>
            </>
          )}
          {dub && plans.length > 0 && (
            <div className="flex flex-col gap-1 rounded-lg border border-fg/10 p-2 text-[11px] text-fg-muted" data-testid="voice-dub-voices">
              <span className="font-medium text-fg">Keep each speaker's own voice</span>
              <ul className="flex flex-col gap-0.5">
                {plans.map((plan) => <li key={plan.speaker} data-testid="voice-dub-voice-plan"><strong className="text-fg">{plan.speaker}</strong>: {describeSamplePlan(plan)}</li>)}
              </ul>
              <p>Each speaker's clean lines (nobody talking over them) are cut out of the clip and put into the Character voices dialog, which asks whose voice it is before anything is sent to ElevenLabs. Use the speaker's name as the character's name, so the dub speaks in that voice.</p>
              <button type="button" className="app-button app-secondary self-start text-[11px]" disabled={busy || !plans.some((plan) => plan.ranges.length)} onClick={() => onKeepVoices(plans)} data-testid="voice-dub-keep-voices">Make voices from the clip…</button>
            </div>
          )}
          {dub && (
            <div className="flex flex-col gap-1 rounded-lg bg-accent/10 p-2 text-[11px] text-fg-muted" data-testid="voice-dub-ready">
              <span>Dubbing {dub.slots.length} lines of “{dub.mediaName}”{dub.language ? ` (${findLanguage(dub.language)?.name})` : ''}. Translate and speak them, then place the dub.</span>
              <div className="flex flex-wrap items-center gap-2">
                <label className="flex items-center gap-1">Original sound
                  <select className="app-select app-select--compact text-[11px]" value={original} onChange={(event) => onOriginal(event.target.value as OriginalSoundMode)} aria-label="Original sound under the dub" title="Lowering keeps the music and effects but also lowers the original voice; the clip's volume is set with keyframes. Separating the voice from the music is a separate step in the Sound page.">
                    {(Object.keys(ORIGINAL_SOUND_LABELS) as OriginalSoundMode[]).map((mode) => <option key={mode} value={mode}>{ORIGINAL_SOUND_LABELS[mode]}</option>)}
                  </select>
                </label>
                <label className="flex items-center gap-1">A line that is too long
                  <select className="app-select app-select--compact text-[11px]" value={fit} onChange={(event) => onFit(event.target.value as DubFitMode)} aria-label="A voiced line longer than its slot" data-testid="voice-dub-fit"
                    title={`Use the quiet: the line runs on into the silence before the next original line starts (nothing in the audio changes). Then speed it up: by as little as it takes, never above x${DUB_FIT.maxSpeed}, with the pitch kept when the video is exported. Subtitles follow the line.`}>
                    {(Object.keys(DUB_FIT_LABELS) as DubFitMode[]).map((mode) => <option key={mode} value={mode}>{DUB_FIT_LABELS[mode]}</option>)}
                  </select>
                </label>
                <label className="flex items-center gap-1" title="Cuts the quiet at the start and end of each voiced line (the audio itself is not changed), so a line starts when its original line does and its fit is judged on its speech.">
                  <input type="checkbox" checked={trim} onChange={(event) => onTrim(event.target.checked)} aria-label="Cut the quiet round each line" data-testid="voice-trim-dub" /> cut the quiet round each line
                </label>
                <button type="button" className="app-button app-secondary text-[11px]" disabled={busy} onClick={onPlace} data-testid="voice-dub-place">Place the dub on the Timeline</button>
                <select className="app-select app-select--compact text-[11px]" value="" onChange={(event) => { if (event.target.value) onSubtitles(event.target.value as CaptionFormat); }} aria-label="Save subtitles of the dub" data-testid="voice-dub-subtitles">
                  <option value="">Subtitles…</option>
                  <option value="srt">SRT</option>
                  <option value="vtt">WebVTT</option>
                  <option value="ass">ASS (words highlighted)</option>
                </select>
                {placeSummary && <span className="text-fg" role="status" data-testid="voice-dub-summary">{placeSummary}</span>}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default VoiceDubBox;
