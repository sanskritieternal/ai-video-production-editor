import React from 'react';
import type { EdgeVoice } from '../services/voiceStudio';
import { VoiceSourceSelect } from '../components/VoiceSourceSelect';
import { pageVoiceReady } from '../services/pageVoiceSource';
import { CAPTION_STYLES } from '../captionStyles/captionStyles';
import { REEL_LANGUAGES, type ReelLanguageId } from '../reel/reelTypes';
import type { ReelVoiceTrack } from '../reel/reelVoice';
import type { MediaItem } from '../types';

export type PromoSound = {
  /** The words spoken over the video, one line per row. */
  script: string;
  language: ReelLanguageId;
  voiceName: string;
  track: (ReelVoiceTrack & { items: MediaItem[] }) | null;
  captionsOn: boolean;
  captionStyleId: string;
  music: { name: string; bytes: Uint8Array; mime: string } | null;
  musicLevel: number;
};

export const DEFAULT_PROMO_CAPTION_STYLE = 'dark-box';

export const emptySound = (): PromoSound => ({ script: '', language: 'en', voiceName: '', track: null, captionsOn: true, captionStyleId: DEFAULT_PROMO_CAPTION_STYLE, music: null, musicLevel: 0.32 });

/** One sentence about how the voice-over fits the video: it fits, or runs on and the last scene holds. */
export const voiceFit = (voiceSeconds: number, videoSeconds: number): string => {
  const voice = Math.round(voiceSeconds * 10) / 10;
  const video = Math.round(videoSeconds * 10) / 10;
  if (voice <= video) return `The voice is ${voice} s in a ${video} s video.`;
  return `The voice is ${voice} s, ${Math.round((voice - video) * 10) / 10} s longer than the ${video} s video: the last scene stays on screen until the voice ends. Shorten the lines to keep the video's own length.`;
};

type Props = {
  sound: PromoSound;
  onChange: (next: PromoSound) => void;
  voices: EdgeVoice[];
  voiceNote: string;
  videoSeconds: number;
  busy: boolean;
  progress: number;
  onRecord: () => void;
  onPickMusic: (file: File | undefined) => void;
};

/** The optional sound of a promo: a voice-over (the free Edge voices), burned-in captions timed by it, and a music bed. */
export const PromoSoundPanel: React.FC<Props> = ({ sound, onChange, voices, voiceNote, videoSeconds, busy, progress, onRecord, onPickMusic }) => {
  const languageVoices = voices.filter((voice) => voice.locale.toLowerCase().startsWith(`${sound.language}-`));
  const hasText = sound.script.trim().length > 0;
  return (
    <details className="flex flex-col gap-2 rounded-md border border-fg/10 bg-card p-3" data-testid="promo-sound">
      <summary className="cursor-pointer text-sm font-semibold text-fg">Sound: voice-over, captions and music (optional)</summary>
      <div className="mt-2 flex flex-col gap-2 text-xs text-fg-muted">
        <label className="flex flex-col gap-1">Voice-over, one line per row
          <textarea className="app-input min-h-[80px]" value={sound.script} onChange={(e) => onChange({ ...sound, script: e.target.value, track: null })} placeholder="Say it the way you want it heard. Leave it empty for a video with no voice." data-testid="promo-voice-script" />
        </label>
        <VoiceSourceSelect onChange={() => onChange({ ...sound, track: null })} testId="promo-voice-source" />
        <div className="flex flex-wrap gap-2">
          <label className="flex min-w-[8rem] flex-1 flex-col gap-1">Language
            <select className="app-select" value={sound.language} onChange={(e) => onChange({ ...sound, language: e.target.value as ReelLanguageId, voiceName: '', track: null })} data-testid="promo-voice-language">
              {REEL_LANGUAGES.map((language) => <option key={language.id} value={language.id}>{language.name}</option>)}
            </select>
          </label>
          <label className="flex min-w-[10rem] flex-[2] flex-col gap-1">Voice
            <select className="app-select" value={sound.voiceName} onChange={(e) => onChange({ ...sound, voiceName: e.target.value, track: null })} disabled={!languageVoices.length} data-testid="promo-voice-name">
              {languageVoices.map((voice) => <option key={voice.name} value={voice.name}>{voice.friendlyName || voice.name} ({voice.gender})</option>)}
            </select>
          </label>
        </div>
        {voiceNote && <span role="note" data-testid="promo-voice-note">{voiceNote}</span>}
        <div className="flex flex-col items-start gap-1">
          <button type="button" className="app-button app-secondary whitespace-nowrap text-xs" disabled={busy || !hasText || !pageVoiceReady(sound.voiceName)} onClick={onRecord} data-testid="promo-voice-record">
            {busy ? `Recording the voice… ${Math.round(progress * 100)}%` : sound.track ? 'Record the voice again' : 'Record the voice'}
          </button>
          {sound.track && <span data-testid="promo-voice-fit">{voiceFit(sound.track.totalSeconds, videoSeconds)}</span>}
        </div>

        <label className="flex items-center gap-2"><input type="checkbox" checked={sound.captionsOn} onChange={(e) => onChange({ ...sound, captionsOn: e.target.checked })} data-testid="promo-captions" /> Burn in captions (needs the voice-over)</label>
        {sound.captionsOn && (
          <label className="flex flex-col gap-1">Caption look
            <select className="app-select" value={sound.captionStyleId} onChange={(e) => onChange({ ...sound, captionStyleId: e.target.value })} data-testid="promo-caption-look">
              {CAPTION_STYLES.map((style) => <option key={style.id} value={style.id}>{style.name}</option>)}
            </select>
          </label>
        )}
        <span>The captions are added when the video is made; the preview shows the picture only.</span>

        <label className="flex flex-col gap-1">Music bed (an audio file, looped and lowered under the voice)
          <input type="file" accept="audio/*" onChange={(e) => onPickMusic(e.target.files?.[0])} data-testid="promo-music" />
        </label>
        {sound.music && (
          <label className="flex items-center justify-between gap-2">Music level
            <input type="range" min={0.05} max={0.8} step={0.01} value={sound.musicLevel} onChange={(e) => onChange({ ...sound, musicLevel: Number(e.target.value) })} aria-label="Music level" />
          </label>
        )}
      </div>
    </details>
  );
};

export default PromoSoundPanel;
