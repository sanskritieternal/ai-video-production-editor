import React, { useEffect, useRef, useState } from 'react';
import type { MediaItem } from '../types';
import {
  CONVERT_MODELS,
  DEFAULT_DETAILED_LIMIT,
  DETAILED_LIMITS,
  STANDARD_PRICE_USD,
  detailedMaxCost,
  formatDollars,
  type ConvertChoice,
} from '../services/convertToSvg';
import { convertPicture, hasFalKeyForConvert, type ConvertedPicture } from '../services/convertToSvgClient';
import { useDialogFocus } from '../hooks/useDialogFocus';

type Props = {
  source: MediaItem;
  onClose: () => void;
  /** The new library picture; the source is not changed. */
  onSaved: (item: MediaItem) => void;
};

/** Asks Standard or Detailed (and the most Detailed may spend), shows the price, converts, and saves the SVG as a new picture. */
const ConvertToSvgDialog: React.FC<Props> = ({ source, onClose, onSaved }) => {
  const dialogRef = React.useRef<HTMLDivElement>(null);
  useDialogFocus(dialogRef);
  const [choice, setChoice] = useState<ConvertChoice>('standard');
  const [limit, setLimit] = useState<number>(DEFAULT_DETAILED_LIMIT);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<ConvertedPicture | null>(null);
  const alive = useRef(true);
  useEffect(() => () => { alive.current = false; }, []);
  const hasKey = hasFalKeyForConvert();

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busy) { event.preventDefault(); event.stopPropagation(); onClose(); }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [busy, onClose]);

  const price = choice === 'standard'
    ? `${formatDollars(STANDARD_PRICE_USD)} for this picture.`
    : `At most ${formatDollars(detailedMaxCost(limit))} (${CONVERT_MODELS.detailed.priceNote}, up to ${limit.toLocaleString('en-US')} tokens). The real cost is shown after.`;

  const run = async () => {
    setBusy(true);
    setError(null);
    try {
      const converted = await convertPicture(source, choice, choice === 'detailed' ? limit : undefined);
      if (!alive.current) return;
      onSaved(converted.item);
      setDone(converted);
    } catch (e) {
      if (alive.current) setError(e instanceof Error ? e.message : String(e));
    } finally {
      if (alive.current) setBusy(false);
    }
  };

  return (
    <div className="app-confirm__backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) onClose(); }}>
      <div ref={dialogRef} className="app-confirm" role="dialog" aria-modal="true" aria-labelledby="convert-svg-title" data-automation-id="convert-svg.dialog" style={{ maxWidth: 520 }}>
        <h2 id="convert-svg-title" className="app-confirm__title">Convert to SVG</h2>
        {done ? (
          <>
            <p className="app-confirm__message">
              Saved <strong>{done.item.name}</strong> to your library. The original picture is unchanged.
              {done.result.costUsd !== undefined && ` Cost: ${formatDollars(done.result.costUsd)}${done.result.outputTokens !== undefined ? ` (${done.result.outputTokens.toLocaleString('en-US')} tokens)` : ''}.`}
            </p>
            {done.result.incomplete && (
              <p className="text-xs text-warn" role="status" data-automation-id="convert-svg.incomplete">
                The model used its whole token limit, so the drawing may be incomplete. Try a higher limit, or the Standard choice.
              </p>
            )}
            <div className="mt-2 aspect-video bg-black/60 rounded-lg overflow-hidden">
              <img src={done.item.url} alt={done.item.name} className="w-full h-full object-contain" />
            </div>
            <div className="app-confirm__actions">
              <a href={done.item.url} download={done.item.name} className="app-button app-secondary">Download .svg</a>
              <button type="button" className="app-button app-primary" onClick={onClose}>Done</button>
            </div>
          </>
        ) : (
          <>
            <p className="app-confirm__message">Turns <strong>{source.name}</strong> into a vector picture with your fal.ai key. The original is not changed.</p>
            {!hasKey && (
              <p className="text-xs text-danger" role="alert" data-automation-id="convert-svg.nokey">
                There is no fal.ai key yet. Add it in Settings, then come back.
              </p>
            )}
            <fieldset className="mt-2 space-y-2" disabled={busy}>
              <label className="flex items-start gap-2 text-sm">
                <input type="radio" name="convert-svg-choice" checked={choice === 'standard'} onChange={() => setChoice('standard')} data-automation-id="convert-svg.standard" />
                <span><strong>Standard</strong> (Recraft). Clean shapes, {CONVERT_MODELS.standard.priceNote}.</span>
              </label>
              <label className="flex items-start gap-2 text-sm">
                <input type="radio" name="convert-svg-choice" checked={choice === 'detailed'} onChange={() => setChoice('detailed')} data-automation-id="convert-svg.detailed" />
                <span><strong>Detailed</strong> (Unlimited-SVG). More detail, billed by length.</span>
              </label>
              {choice === 'detailed' && (
                <label className="flex items-center gap-2 text-xs ml-6">
                  Most it may write
                  <select
                    className="bg-panel text-fg text-xs p-1.5 rounded border border-line-strong"
                    value={limit}
                    onChange={(event) => setLimit(Number(event.target.value))}
                    data-automation-id="convert-svg.limit"
                  >
                    {DETAILED_LIMITS.map((value) => (
                      <option key={value} value={value}>{value.toLocaleString('en-US')} tokens, at most {formatDollars(detailedMaxCost(value))}</option>
                    ))}
                  </select>
                </label>
              )}
            </fieldset>
            <p className="mt-2 text-xs text-fg-muted" data-automation-id="convert-svg.price">{price}</p>
            {error && <p className="mt-2 text-xs text-danger" role="alert" data-automation-id="convert-svg.error">{error}</p>}
            <div className="app-confirm__actions">
              <button type="button" className="app-button app-secondary" onClick={onClose} disabled={busy}>Cancel</button>
              <button type="button" className="app-button app-primary" onClick={run} disabled={busy || !hasKey} data-automation-id="convert-svg.run">
                {busy ? 'Converting...' : 'Convert'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default ConvertToSvgDialog;
