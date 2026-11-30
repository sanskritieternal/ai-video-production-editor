import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { confirmAction } from '../services/appDialogs';
import { bytesToUrl } from '../services/voiceStudio';
import { describeEntry, enginesIn, groupByDay, searchEntries, type VoiceHistoryEntry } from '../services/voiceHistory';
import { costsCredits, mediaItemFromHistory, speakAgainText } from '../services/voiceHistoryClient';
import type { MediaItem } from '../types';

/**
 * The Voice page's history: every voice-over that was made, with its audio kept by the desktop app. Play it, add it to Media or the
 * timeline without paying a provider again, put its text back in the editor to speak again, or delete it.
 */

type Props = {
  /** Changes after each clip is saved, so the list reloads. */
  refreshKey: number;
  isInMedia: (id: string) => boolean;
  onAddToMedia: (item: MediaItem) => void;
  onAddToTimeline: (item: MediaItem) => void;
  onSpeakAgain: (text: string) => void;
};

const mb = (bytes: number) => `${(bytes / 1024 / 1024).toFixed(bytes >= 10 * 1024 * 1024 ? 0 : 1)} MB`;

const VoiceHistoryPanel: React.FC<Props> = ({ refreshKey, isInMedia, onAddToMedia, onAddToTimeline, onSpeakAgain }) => {
  const bridge = typeof window !== 'undefined' ? window.electron?.voiceHistory : undefined;
  const [entries, setEntries] = useState<VoiceHistoryEntry[]>([]);
  const [total, setTotal] = useState(0);
  const [maxBytes, setMaxBytes] = useState(0);
  const [query, setQuery] = useState('');
  const [engine, setEngine] = useState('');
  const [error, setError] = useState('');
  const [playing, setPlaying] = useState<{ id: string; url: string } | null>(null);
  const [open, setOpen] = useState(false);

  const load = useCallback(async () => {
    if (!bridge) return;
    const result = await bridge.list();
    if (!result.ok) { setError(result.error || 'The history could not be read.'); return; }
    setError('');
    setEntries(result.entries ?? []); setTotal(result.totalBytes ?? 0); setMaxBytes(result.limits?.maxBytes ?? 0);
  }, [bridge]);
  useEffect(() => { void load(); }, [load, refreshKey]);

  const shown = useMemo(() => searchEntries(entries, { query, engine: engine || undefined }), [entries, query, engine]);
  const groups = useMemo(() => groupByDay(shown, Date.now()), [shown]);

  const urlFor = async (entry: VoiceHistoryEntry): Promise<string | null> => {
    const result = await bridge!.read({ id: entry.id });
    if (!result.ok || !result.bytes) { setError(result.error || 'That clip could not be read.'); await load(); return null; }
    return bytesToUrl(result.bytes instanceof Uint8Array ? result.bytes : new Uint8Array(result.bytes as ArrayLike<number>), result.mime || entry.mime);
  };
  const play = async (entry: VoiceHistoryEntry) => {
    if (playing?.id === entry.id) { setPlaying(null); return; }
    const url = await urlFor(entry);
    if (url) setPlaying({ id: entry.id, url });
  };
  const add = async (entry: VoiceHistoryEntry, toTimeline: boolean) => {
    const url = await urlFor(entry);
    if (!url) return;
    const item = mediaItemFromHistory(entry, url);
    if (toTimeline) onAddToTimeline(item); else onAddToMedia(item);
  };
  const remove = async (entry: VoiceHistoryEntry) => {
    if (!(await confirmAction(`Delete this clip from the history? Its audio file is deleted too.\n\n“${entry.text.slice(0, 120)}”`, { confirmLabel: 'Delete clip', danger: true }))) return;
    await bridge!.remove({ id: entry.id });
    if (playing?.id === entry.id) setPlaying(null);
    await load();
  };
  const clearAll = async () => {
    if (!(await confirmAction(`Delete ${entries.length === 1 ? 'the only clip' : `all ${entries.length} clips`} from the history? Their audio files are deleted too. Clips already in Media stay there.`, { confirmLabel: 'Delete all', danger: true }))) return;
    await bridge!.clear();
    setPlaying(null);
    await load();
  };

  if (!bridge) {
    return <p className="border-t border-fg/10 pt-2 text-[11px] text-fg-subtle" data-testid="voice-history-unavailable">Voice history is kept by the desktop app.</p>;
  }

  return (
    <details className="border-t border-fg/10 pt-2" open={open} onToggle={(event) => setOpen((event.target as HTMLDetailsElement).open)} data-testid="voice-history">
      <summary className="cursor-pointer text-[11px] font-semibold uppercase tracking-wide text-fg-muted">History ({entries.length})</summary>
      <div className="mt-2 flex flex-col gap-2 text-xs">
        <p className="text-[11px] text-fg-subtle" data-testid="voice-history-size">Every clip you make is kept here with its audio, so you can use it again without paying a voice provider twice. {entries.length ? `${entries.length} ${entries.length === 1 ? 'clip' : 'clips'}, ${mb(total)}${maxBytes ? ` of ${mb(maxBytes)}` : ''}; the oldest are removed first when it is full.` : ''}</p>
        {entries.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <input className="app-input min-w-[8rem] flex-1 text-[11px]" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search text, voice or speaker" aria-label="Search the history" data-testid="voice-history-search" />
            <select className="app-select app-select--compact text-[11px]" value={engine} onChange={(e) => setEngine(e.target.value)} aria-label="Engine" data-testid="voice-history-engine">
              <option value="">All engines</option>
              {enginesIn(entries).map((name) => <option key={name} value={name}>{name}</option>)}
            </select>
            <button type="button" className="app-button text-[11px]" onClick={() => void clearAll()} data-testid="voice-history-clear">Delete all</button>
          </div>
        )}
        {error && <p className="text-danger" role="alert" data-testid="voice-history-error">{error}</p>}
        {!entries.length && !error && <p className="text-fg-muted" data-testid="voice-history-empty">Nothing yet. Clips you make appear here and stay after you close this page.</p>}
        {entries.length > 0 && !shown.length && <p className="text-fg-muted">No clip matches.</p>}
        <div className="max-h-72 overflow-y-auto pr-1">
          {groups.map((group) => (
            <section key={group.label} aria-label={group.label}>
              <h4 className="sticky top-0 bg-panel py-1 text-[10px] font-semibold uppercase tracking-wide text-fg-subtle">{group.label}</h4>
              <ul>
                {group.entries.map((entry) => (
                  <li key={entry.id} className="mb-2 rounded-lg border border-fg/10 bg-card p-2" data-testid="voice-history-entry">
                    <div className="line-clamp-2 text-fg" title={entry.text}>{entry.speaker && <strong className="mr-1">{entry.speaker}:</strong>}{entry.text}</div>
                    <div className="mt-0.5 text-[10px] text-fg-subtle">{new Date(entry.createdAt).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })} · {describeEntry(entry)}</div>
                    {playing?.id === entry.id && <audio controls autoPlay src={playing.url} className="mt-1 h-8 w-full" data-testid="voice-history-audio" />}
                    <div className="mt-1 flex flex-wrap gap-1">
                      <button type="button" className="app-button text-[11px]" onClick={() => void play(entry)}>{playing?.id === entry.id ? 'Stop' : 'Play'}</button>
                      <button type="button" className="app-button text-[11px]" disabled={isInMedia(entry.id)} onClick={() => void add(entry, false)}>{isInMedia(entry.id) ? 'In Media' : 'Add to Media'}</button>
                      <button type="button" className="app-button text-[11px]" onClick={() => void add(entry, true)}>Add to Timeline</button>
                      <button type="button" className="app-button text-[11px]" onClick={() => onSpeakAgain(speakAgainText(entry))} title={costsCredits(entry) ? `Puts the text back in the editor. Speaking it again uses ${entry.engine} credits; adding this clip to Media does not.` : 'Puts the text back in the editor'}>Speak again{costsCredits(entry) ? ' (credits)' : ''}</button>
                      <button type="button" className="app-button text-[11px]" onClick={() => void remove(entry)}>Delete</button>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </div>
    </details>
  );
};

export default VoiceHistoryPanel;
