// The "keep between sessions" row of the Voice page's settings (future-improve/voice-repos-research.md, D6 and C7): Speak after a restart asks a
// voice only for the lines that are new or changed, because what the voices said is kept on this computer (services/voiceLineStore.ts), and a
// dub that is run again does not pay again for the transcription or the translation, because those answers are kept too (voiceAnswerStore.ts).
import React, { useEffect, useState } from 'react';
import type { LineStore } from '../services/voiceLineStore';
import type { AnswerStore } from '../services/voiceAnswerStore';

type Props = {
  store: LineStore | undefined;
  /** What the transcription and translation services answered. */
  answers?: AnswerStore;
  remember: boolean;
  onRemember: (on: boolean) => void;
  onForget: () => void;
};

const size = (bytes: number): string => (bytes < 100_000 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1_048_576).toFixed(1)} MB`);

const VoiceLineMemoryRow: React.FC<Props> = ({ store, answers, remember, onRemember, onForget }) => {
  const [, tick] = useState(0);
  useEffect(() => {
    const stops = [store?.subscribe(() => tick((n) => n + 1)), answers?.subscribe(() => tick((n) => n + 1))];
    return () => { for (const stop of stops) stop?.(); };
  }, [store, answers]);
  const stats = store?.stats();
  const kept = answers?.stats();
  const error = stats?.error || kept?.error || '';
  const summary = [
    !stats || stats.lines === 0 ? 'No lines kept yet' : `${stats.lines} ${stats.lines === 1 ? 'line' : 'lines'} kept (${size(stats.bytes)})`,
    kept && kept.answers > 0 ? `${kept.answers} ${kept.answers === 1 ? 'answer' : 'answers'} of the transcription and translation services kept` : '',
  ].filter(Boolean).join(', ');
  return (
    <div className="flex flex-col gap-1" data-testid="voice-line-memory">
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-2 text-xs text-fg-muted">
          <input type="checkbox" checked={remember && Boolean(store)} disabled={!store} onChange={(event) => onRemember(event.target.checked)} aria-label="Keep spoken lines between sessions" data-testid="voice-remember" />
          Keep spoken lines between sessions
        </label>
        <button type="button" className="app-button app-secondary text-[11px]" onClick={onForget} data-testid="voice-forget">Forget spoken lines</button>
        {(stats || kept) && remember && <span className="text-[11px] text-fg-subtle" data-testid="voice-kept">{summary}.</span>}
      </div>
      <p className="text-[11px] text-fg-subtle">
        {store
          ? 'Speak again after a change, even after closing the editor, and only the changed lines are asked of the voice; the rest come back from this computer. The words a transcription service heard in a clip and what the text model translated are kept the same way, so running a dub again does not pay for them twice (tick New wording in Translate to ask the model again). Kept in this app only, up to 300 MB for 30 days. Turning this off forgets what was kept.'
          : 'This window cannot keep lines: the lines spoken are reused only until the editor is closed.'}
      </p>
      {error && <p className="text-[11px] text-warn" role="status" data-testid="voice-memory-error">Lines could not be kept: {error}</p>}
    </div>
  );
};

export default VoiceLineMemoryRow;
