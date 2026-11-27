import React, { useRef, useState } from 'react';
import type { MediaItem, ShotPrompt, StoryBible } from '../types';
import type { StudioToolContext } from '../mcp/toolModules';
import { GEMINI_VOICE_NAMES, NARRATION_PROVIDERS, NARRATION_PROVIDER_LABELS, isNarratorVoice, modelVoiceWarning, shotsToRecord, type NarratorVoice } from '../services/narratorVoice';
import { placeSounds, shotSpans } from '../services/cueTimeline';
import { confirmAction, notify } from '../services/appDialogs';
import { applyRoughCut, describeResult, makeTransparentTextMedia, planRoughCut, shotClipMedia, timelineEnd, withMeasuredDurations } from '../services/roughCut';
import { getVideoDuration } from '../utils/helpers';

type Props = {
  shots: ShotPrompt[];
  storyBible: StoryBible;
  setStoryBible: React.Dispatch<React.SetStateAction<StoryBible>>;
  setShotPrompts: React.Dispatch<React.SetStateAction<ShotPrompt[]>>;
  setMediaItems: React.Dispatch<React.SetStateAction<MediaItem[]>>;
  context?: StudioToolContext;
  /** The saved file of a clip that is still held as video data (the exporter reads files, not data). */
  clipSourceUrl?: (shot: ShotPrompt) => string | undefined;
};

const record = async (text: string, narrator: NarratorVoice): Promise<MediaItem> => {
  const voice = narrator.voice?.trim() || undefined;
  if (narrator.provider === 'gemini') return (await import('../services/geminiService')).generateSpeechWithTTS(text, undefined, voice || 'Kore');
  if (narrator.provider === 'minimax') return (await import('../services/replicateService')).generateSpeechWithMinimax(text, { voice });
  return (await import('../services/elevenLabsService')).generateSpeechWithElevenLabs(text, { voiceId: voice });
};

/**
 * One narrator for the whole film: choose a provider and voice once, record every spoken line with it,
 * film the clips silent and lay the recordings over them.
 */
export const NarratorPanel: React.FC<Props> = ({ shots, storyBible, setStoryBible, setShotPrompts, setMediaItems, context, clipSourceUrl }) => {
  const narrator: NarratorVoice = isNarratorVoice(storyBible.narratorVoice) ? storyBible.narratorVoice : { provider: 'gemini', voice: 'Kore' };
  const [busy, setBusy] = useState<string | null>(null);
  const cancelRef = useRef(false);

  const spoken = shots.filter((shot) => shot.voiceoverText?.trim()).length;
  if (spoken === 0) return null;
  const todo = shotsToRecord(shots);
  const recorded = spoken - todo.length;
  const warning = modelVoiceWarning(shots, storyBible.voiceSource);
  const update = (patch: Partial<NarratorVoice>) => setStoryBible((previous) => ({ ...previous, narratorVoice: { ...narrator, ...patch } }));

  const recordAll = async (redo: boolean) => {
    const lines = shotsToRecord(shots, redo);
    if (lines.length === 0) { notify('Every spoken line already has a recording.', { tone: 'info' }); return; }
    const alreadySpoken = shots.filter((shot) => shot.videoUrl && !shot.audioRemoved && shot.voiceoverText?.trim()).length;
    const doubling = alreadySpoken > 0
      ? `\n\n${alreadySpoken} narrated clip${alreadySpoken === 1 ? ' was' : 's were'} already filmed with the video model speaking. Use "Remove clip sound" first, or the model's voice will play together with the recording.`
      : '';
    const agreed = await confirmAction(
      `${lines.length} line${lines.length === 1 ? '' : 's'} will be recorded with ${NARRATION_PROVIDER_LABELS[narrator.provider]}${narrator.voice ? ` (${narrator.voice})` : ''}, the same voice for every one. Each recording spends provider credits.${doubling}\n\nAfterwards the project is set to "Recorded voiceover", so clips are filmed silent and the voice stays the same in every shot.`,
      { title: 'Record the narrator?', confirmLabel: `Record ${lines.length}` },
    );
    if (!agreed) return;
    cancelRef.current = false;
    let made = 0;
    let lastError = '';
    for (let index = 0; index < lines.length; index += 1) {
      if (cancelRef.current) break;
      const line = lines[index];
      setBusy(`Recording line ${index + 1} of ${lines.length}`);
      try {
        const item = await record(String(line.voiceoverText).trim(), narrator);
        const named = { ...item, name: `Shot ${line.shot} Narrator` };
        setMediaItems((previous) => [...previous, named]);
        setShotPrompts((previous) => previous.map((shot) => (shot.shot === line.shot ? { ...shot, voiceoverUrl: named.url } : shot)));
        made += 1;
      } catch (error) {
        lastError = error instanceof Error ? error.message : String(error);
        break;
      }
    }
    setBusy(null);
    if (made > 0) setStoryBible((previous) => ({ ...previous, voiceSource: 'provider' }));
    notify(lastError
      ? `${made} of ${lines.length} recorded, then it stopped: ${lastError}`
      : `${made} line${made === 1 ? '' : 's'} recorded${cancelRef.current ? ' (stopped early)' : ''}. Clips are now filmed silent over this one voice.`,
    { tone: lastError ? 'warning' : 'success' });
  };

  /** Filmed shots + their recordings + subtitles, in shot order, after what is on the Timeline. */
  const assembleRoughCut = async () => {
    if (!context) { notify('The timeline is not available here.', { tone: 'warning' }); return; }
    const state = context.getState();
    const byUrl = (url?: string | null) => (url ? state.mediaItems.find((item) => item.url === url) || null : null);
    const ordered = [...shots].sort((a, b) => a.shot - b.shot);
    const pieces = ordered.map((shot) => ({ label: `Shot ${shot.shot}`, text: String(shot.voiceoverText || '').trim(), video: byUrl(shot.videoUrl) || shotClipMedia(shot, clipSourceUrl?.(shot)), voice: byUrl(shot.voiceoverUrl) }))
      .filter((piece) => piece.video || piece.voice);
    if (!pieces.length) { notify('No shot has a filmed clip or a recording yet.', { tone: 'info' }); return; }
    const options = { clips: true, voice: true, subtitles: true, crossFade: 0.5 };
    const measured = await withMeasuredDurations(pieces, (url) => getVideoDuration(url));
    const plan = planRoughCut(measured, options, timelineEnd(context.getState().timelineClips));
    const result = applyRoughCut(context, plan, options, makeTransparentTextMedia);
    const notes = result.warnings.length ? `\n\n${result.warnings.slice(0, 4).join('\n')}` : '';
    notify(`${describeResult(result)}${notes}`, { tone: result.warnings.length ? 'warning' : 'success' });
  };

  const placeVoiceovers = () => {
    if (!context) { notify('The timeline is not available here.', { tone: 'warning' }); return; }
    const spans = shotSpans(context.getState(), shots);
    const placed = shots
      .filter((shot) => shot.voiceoverUrl && spans.has(shot.shot))
      .filter((shot) => !context.getState().timelineClips.some((clip) => clip.id.startsWith(`cue-voice-`) && context.getState().mediaItems.some((item) => item.id === clip.mediaId && item.url === shot.voiceoverUrl)))
      .map((shot) => {
        const media = context.getState().mediaItems.find((item) => item.url === shot.voiceoverUrl);
        return media ? { media, start: spans.get(shot.shot)!.start, kind: 'voice' as const } : null;
      })
      .filter((entry): entry is NonNullable<typeof entry> => Boolean(entry));
    if (placed.length === 0) { notify(spans.size === 0 ? 'No shot has a clip on the Timeline yet.' : 'The recordings are already on the Timeline, or there are none.', { tone: 'info' }); return; }
    const result = placeSounds(context, placed);
    notify(`${result.placed} voiceover${result.placed === 1 ? '' : 's'} placed on the Timeline, each at the start of its shot.`, { tone: 'success' });
  };

  return (
    <div className="batch-controls" role="group" aria-label="Narrator voice">
      {warning && !busy && <span className="batch-controls__status" role="status" style={{ flexBasis: '100%' }}>{warning}</span>}
      <label className="text-xs text-fg-muted flex items-center gap-1">Narrator
        <select className="app-select" aria-label="Narrator voice provider" value={narrator.provider} onChange={(event) => update({ provider: event.target.value as NarratorVoice['provider'], voice: event.target.value === 'gemini' ? 'Kore' : '' })}>
          {NARRATION_PROVIDERS.map((provider) => <option key={provider} value={provider}>{NARRATION_PROVIDER_LABELS[provider]}</option>)}
        </select>
      </label>
      <input
        className="app-input"
        aria-label="Narrator voice name or id"
        list="narrator-voice-names"
        value={narrator.voice || ''}
        placeholder={narrator.provider === 'gemini' ? 'Voice name, e.g. Kore' : narrator.provider === 'elevenlabs' ? 'ElevenLabs voice id' : 'MiniMax voice id (optional)'}
        onChange={(event) => update({ voice: event.target.value })}
      />
      <datalist id="narrator-voice-names">{narrator.provider === 'gemini' && GEMINI_VOICE_NAMES.map((name) => <option key={name} value={name} />)}</datalist>
      {busy
        ? <button type="button" className="app-button app-secondary" onClick={() => { cancelRef.current = true; }}>{busy} · Stop</button>
        : (
          <>
            <button type="button" className="app-button app-primary" disabled={todo.length === 0} onClick={() => { void recordAll(false); }} title="Record every spoken line with this one voice">Record narrator ({todo.length} left)</button>
            <button type="button" className="app-button app-secondary" disabled={recorded === 0} onClick={() => { void recordAll(true); }} title="Record all lines again with the voice above">Redo all {spoken}</button>
            <button type="button" className="app-button app-secondary" disabled={recorded === 0} onClick={placeVoiceovers} title="Lay each recording on the Timeline at the start of its shot">Place voiceovers on Timeline</button>
            <button type="button" className="app-button app-secondary" disabled={!context} onClick={() => void assembleRoughCut()} title="Filmed shots, their recordings and subtitles, in shot order, cross-faded, after what is on the Timeline">Assemble rough cut</button>
          </>
        )}
    </div>
  );
};
