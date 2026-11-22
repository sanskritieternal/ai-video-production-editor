// The "keep spoken lines" row of the Voice page's settings (future-improve/voice-repos-research.md, D6 and C7): Speak after a restart asks a
// voice only for the lines that are new or changed, because what the voices said is kept on this computer (services/voiceLineStore.ts).
import React, { useEffect, useState } from 'react';
import type { LineStore } from '../services/voiceLineStore';

type Props = {
  store: LineStore | undefined;
  remember: boolean;
  onRemember: (on: boolean) => void;
  onForget: () => void;
};

const size = (bytes: number): string => (bytes < 100_000 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1_048_576).toFixed(1)} MB`);

const VoiceLineMemoryRow: React.FC<Props> = ({ store, remember, onRemember, onForget }) => {
  const [, tick] = useState(0);
  useEffect(() => (store ? store.subscribe(() => tick((n) => n + 1)) : undefined), [store]);
  const stats = store?.stats();
  return (
    <div className="flex flex-col gap-1" data-testid="voice-line-memory">
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-2 text-xs text-fg-muted">
          <input type="checkbox" checked={remember && Boolean(store)} disabled={!store} onChange={(event) => onRemember(event.target.checked)} aria-label="Keep spoken lines between sessions" data-testid="voice-remember" />
          Keep spoken lines between sessions
        </label>
        <button type="button" className="app-button app-secondary text-[11px]" onClick={onForget} data-testid="voice-forget">Forget spoken lines</button>
        {stats && remember && <span className="text-[11px] text-fg-subtle" data-testid="voice-kept">{stats.lines === 0 ? 'Nothing kept yet.' : `${stats.lines} ${stats.lines === 1 ? 'line' : 'lines'} kept (${size(stats.bytes)}).`}</span>}
      </div>
      <p className="text-[11px] text-fg-subtle">
        {store
          ? 'Speak again after a change, even after closing the editor, and only the changed lines are asked of the voice; the rest come back from this computer. Kept up to 300 MB for 30 days, in this app only (a paid voice is not charged again for a line it already said). Turning this off forgets what was kept.'
          : 'This window cannot keep lines: the lines spoken are reused only until the editor is closed.'}
      </p>
      {stats?.error && <p className="text-[11px] text-warn" role="status" data-testid="voice-memory-error">Lines could not be kept: {stats.error}</p>}
    </div>
  );
};

export default VoiceLineMemoryRow;
