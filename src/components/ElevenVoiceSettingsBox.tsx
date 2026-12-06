// "Voice settings" of the Voice page for an ElevenLabs voice: speed, stability, similarity, style and speaker boost, set here instead of
// only nudged by a mood. A slider shows the voice's own value until it is moved (the stored settings are read from the account, free);
// a field that was moved replaces the voice's value, either for every ElevenLabs voice the page speaks with or for this voice only (the
// voice's own set goes over the shared one), and a mood or speed in a line is added on top. Nothing is sent while nothing is moved.
// The rules are in services/elevenLabsSettings.ts.
import React, { useEffect, useState } from 'react';
import {
  DEFAULT_ELEVEN_SETTINGS, ELEVEN_SPEED_RANGE, describeTuning, fetchVoiceSettings, sanitizeTuning, type ElevenTuning, type ElevenVoiceSettings,
} from '../services/elevenLabsSettings';

type Props = {
  voiceId: string;
  /** What every ElevenLabs voice of the page gets, and what this voice gets on top of it. */
  shared: ElevenTuning | undefined;
  own: ElevenTuning | undefined;
  onShared: (next: ElevenTuning | undefined) => void;
  onOwn: (next: ElevenTuning | undefined) => void;
  /** Why the settings are not sent with the chosen model ('' when they are). */
  unavailable: string;
};

type NumberField = 'stability' | 'similarity_boost' | 'style' | 'speed';
const FIELDS: Array<{ key: NumberField; label: string; low: number; high: number; step: number; help: string }> = [
  { key: 'speed', label: 'Speed', low: ELEVEN_SPEED_RANGE.low, high: ELEVEN_SPEED_RANGE.high, step: 0.05, help: '1 is the voice\'s own speed; 0.7 to 1.2.' },
  { key: 'stability', label: 'Stability', low: 0, high: 1, step: 0.05, help: 'Lower gives a broader emotional range, higher a steadier, more even voice.' },
  { key: 'similarity_boost', label: 'Similarity', low: 0, high: 1, step: 0.05, help: 'How closely the voice sticks to the original voice.' },
  { key: 'style', label: 'Style', low: 0, high: 1, step: 0.05, help: 'Exaggerates the voice\'s manner; higher is slower and less steady.' },
];

const ElevenVoiceSettingsBox: React.FC<Props> = ({ voiceId, shared, own, onShared, onOwn, unavailable }) => {
  const [open, setOpen] = useState(false);
  // Which set the sliders change: the one every voice gets, or this voice's own.
  const [scope, setScope] = useState<'all' | 'voice'>('all');
  const [stored, setStored] = useState<{ settings: ElevenVoiceSettings; known: boolean } | null>(null);
  // The voice's own settings come from the account once the box is opened (read free, remembered for the session; defaults when unreadable).
  useEffect(() => {
    if (!open) return undefined;
    let cancelled = false;
    setStored(null);
    void fetchVoiceSettings(voiceId).then((result) => { if (!cancelled) setStored({ settings: result.settings, known: result.stored }); });
    return () => { cancelled = true; };
  }, [open, voiceId]);

  const sharedClean = sanitizeTuning(shared);
  const ownClean = sanitizeTuning(own);
  const forVoice = scope === 'voice' && Boolean(voiceId.trim());
  const active = forVoice ? ownClean : sharedClean;
  const base = stored?.settings ?? DEFAULT_ELEVEN_SETTINGS;
  // What a line of this voice gets: the voice's own values, the shared ones over them, this voice's own set over those.
  const shown: ElevenVoiceSettings = { ...base, ...(sharedClean || {}), ...(ownClean || {}) };
  const set = (patch: ElevenTuning) => (forVoice ? onOwn : onShared)(sanitizeTuning({ ...(active || {}), ...patch }));
  const summary = [
    sharedClean ? `every voice: ${describeTuning(sharedClean)}` : '',
    ownClean ? `this voice: ${describeTuning(ownClean)}` : '',
  ].filter(Boolean).join(' · ') || "the voice's own";

  return (
    <div className="rounded-lg border border-fg/10 p-2" data-testid="eleven-voice-settings">
      <button type="button" className="flex min-h-[22px] w-full items-center justify-between text-left text-xs" onClick={() => setOpen((value) => !value)} aria-expanded={open}>
        <span><strong>Voice settings:</strong> {summary}</span>
        <span className="text-fg-subtle">{open ? 'Hide' : 'Show'}</span>
      </button>
      {open && (
        <div className="mt-2 flex flex-col gap-2 text-[11px] text-fg-muted">
          {unavailable && <p className="text-warn" data-testid="eleven-settings-unavailable">{unavailable}</p>}
          {!voiceId.trim() && <p className="text-fg-subtle">Choose a voice first: its own settings are the starting point.</p>}
          {voiceId.trim() && stored && !stored.known && <p className="text-fg-subtle">The voice's own settings could not be read, so the sliders start from ElevenLabs' defaults.</p>}
          <div className="flex flex-wrap items-center gap-3" role="radiogroup" aria-label="Which voices the settings are for">
            <label className="flex items-center gap-1"><input type="radio" name="eleven-scope" checked={scope === 'all'} onChange={() => setScope('all')} data-testid="eleven-scope-all" /> every ElevenLabs voice</label>
            <label className="flex items-center gap-1" title="Settings of this voice only, on top of the ones for every voice: a cast of several voices keeps what makes each of them different."><input type="radio" name="eleven-scope" checked={scope === 'voice'} disabled={!voiceId.trim()} onChange={() => setScope('voice')} data-testid="eleven-scope-voice" /> this voice only</label>
          </div>
          <div className="grid grid-cols-2 gap-x-3 gap-y-2">
            {FIELDS.map((field) => (
              <label key={field.key} className="flex flex-col gap-1" title={field.help}>
                <span className="flex justify-between"><span>{field.label}{ownClean && field.key in ownClean ? <span className="ml-1 text-accent">this voice</span> : sharedClean && field.key in sharedClean ? <span className="ml-1 text-accent">every voice</span> : null}</span><span className="tabular-nums text-fg">{shown[field.key].toFixed(2)}</span></span>
                <input type="range" min={field.low} max={field.high} step={field.step} value={shown[field.key]} disabled={Boolean(unavailable)}
                  onChange={(event) => set({ [field.key]: Number(event.target.value) } as ElevenTuning)} aria-label={`ElevenLabs ${field.label.toLowerCase()}`} data-testid={`eleven-${field.key}`} />
              </label>
            ))}
          </div>
          <label className="flex items-center gap-1" title="Makes the voice more like the original, at a little more delay.">
            <input type="checkbox" checked={shown.use_speaker_boost} disabled={Boolean(unavailable)} onChange={(event) => set({ use_speaker_boost: event.target.checked })} aria-label="ElevenLabs speaker boost" data-testid="eleven-use_speaker_boost" /> speaker boost
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className="app-button text-[11px]" disabled={!active} onClick={() => (forVoice ? onOwn : onShared)(undefined)} data-testid="eleven-settings-reset">{forVoice ? "Clear this voice's settings" : "Use the voice's own settings"}</button>
            <span className="text-fg-subtle">A mood or speed in a line is added to these. Only the sliders you move are sent; the others stay the voice's own.</span>
          </div>
        </div>
      )}
    </div>
  );
};

export default ElevenVoiceSettingsBox;
