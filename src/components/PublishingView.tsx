import React, { useMemo } from 'react';
import type { StoryBible } from '../types';
import { notify } from '../services/appDialogs';
import { publishDetailsAsText } from '../services/publishDetails';
import { hasPublishing, publishingRows } from '../scriptgen/publishing';

type Props = { storyBible: StoryBible; /** Opens the Marketing tab, where the same details can be edited. */ onEdit?: () => void };

const copy = async (text: string, what: string) => {
  try {
    await navigator.clipboard.writeText(text);
    notify(`${what} copied.`, { tone: 'success' });
  } catch {
    notify(`Could not copy ${what.toLowerCase()}. Select the text and copy it by hand.`, { tone: 'warning' });
  }
};

/** The Publishing tab: the YouTube details the Script Generator attached to the project, read only, with a Copy button for each field. */
export const PublishingView: React.FC<Props> = ({ storyBible, onEdit }) => {
  const details = storyBible.publishDetails;
  const rows = useMemo(() => (details ? publishingRows(details) : []), [details]);
  const toDecide = details?.toDecide || [];

  return (
    <div className="h-full overflow-y-auto">
      <div className="pk-card mb-4" aria-label="Publishing">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-lg font-semibold text-fg">Publishing: YouTube</h3>
            <p className="text-xs text-fg-muted">What the Script Generator wrote for the upload. Nothing is posted from here: copy each field into YouTube.</p>
          </div>
          <div className="flex gap-2">
            {onEdit && <button type="button" className="app-button app-secondary" onClick={onEdit}>Edit in Marketing</button>}
            <button type="button" className="app-button app-secondary" disabled={!details || !hasPublishing(details)} onClick={() => { if (details) void copy(publishDetailsAsText(details), 'All publish details'); }}>Copy all</button>
          </div>
        </div>
        {!details || !hasPublishing(details) ? (
          <p className="text-xs text-fg-subtle" style={{ marginTop: 10 }}>Nothing here yet. Make the YouTube extra in step 6 of the Script Generator and import the run in step 7, or type the details on the Marketing tab.</p>
        ) : (
          <div style={{ display: 'grid', gap: 10, marginTop: 10 }}>
            {rows.map((row) => (
              <div key={row.id} style={{ display: 'grid', gap: 4 }} data-publishing-row={row.id}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span className="text-[10px] uppercase tracking-wide text-fg-subtle">{row.label}</span>
                  <button type="button" className="app-button app-secondary text-xs" aria-label={`Copy ${row.label}`} onClick={() => { void copy(row.copy, row.label); }}>Copy</button>
                </div>
                <div className="text-xs text-fg bg-panel p-2 rounded border border-line-strong" style={{ whiteSpace: 'pre-wrap' }}>{row.value}</div>
                {row.note && <p className="text-xs text-fg-subtle">{row.note}</p>}
              </div>
            ))}
            {toDecide.length > 0 && (
              <div>
                <span className="text-[10px] uppercase tracking-wide text-fg-subtle">To decide by hand</span>
                <ul className="text-xs text-fg-muted" style={{ margin: '4px 0 0 16px', listStyle: 'disc' }}>{toDecide.map((item, index) => <li key={index}>{item}</li>)}</ul>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default PublishingView;
