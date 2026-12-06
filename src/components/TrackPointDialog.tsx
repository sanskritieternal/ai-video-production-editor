import React, { useEffect, useRef, useState } from 'react';
import type { Keyframe, TimelineClip } from '../types';
import { readColorStill, readGrayFrames } from '../services/readVideoFrames';
import { trackPoint, type TrackedPoint } from '../utils/pointTracker';
import { trackToKeyframes } from '../utils/trackToKeyframes';
import { trackTimes } from '../utils/trackTimes';

type Props = {
  /** The clip that will follow the point (a title, a picture, a sticker). */
  follower: TimelineClip;
  /** The video clip with the thing to follow, and where its picture can be read. */
  source: TimelineClip;
  sourceUrl: string;
  onApply: (keyframes: Keyframe[]) => void;
  onClose: () => void;
};

export const TrackPointDialog: React.FC<Props> = ({ follower, source, sourceUrl, onApply, onClose }) => {
  const plan = React.useMemo(() => trackTimes(follower, source), [follower, source]);
  const [still, setStill] = useState<{ url: string; width: number; height: number } | null>(null);
  const [point, setPoint] = useState<{ x: number; y: number } | null>(null); // 0..1 of the picture
  const [busy, setBusy] = useState<string>('');
  const [error, setError] = useState('');
  const [result, setResult] = useState<{ points: TrackedPoint[]; width: number; height: number } | null>(null);
  const [offsetY, setOffsetY] = useState(0);
  const stop = useRef(false);

  useEffect(() => {
    let alive = true;
    if (plan.sourceTime.length < 2) { setError('The clip under this one does not cover enough of it to track.'); return undefined; }
    readColorStill(sourceUrl, plan.sourceTime[0]).then((value) => { if (alive) setStill(value); }).catch((e) => { if (alive) setError(e instanceof Error ? e.message : String(e)); });
    return () => { alive = false; };
  }, [plan, sourceUrl]);

  const track = async () => {
    if (!point) return;
    stop.current = false;
    setError(''); setResult(null);
    try {
      setBusy('Reading the picture…');
      const frames = await readGrayFrames(sourceUrl, plan.sourceTime, { maxWidth: 320, shouldStop: () => stop.current, onProgress: (done, total) => setBusy(`Reading frame ${done} of ${total}…`) });
      if (stop.current) { setBusy(''); return; }
      setBusy('Following the point…');
      await new Promise((resolve) => setTimeout(resolve, 0)); // let the message show before the heavy loop
      const width = frames[0].width; const height = frames[0].height;
      const points = trackPoint(frames, { x: point.x * width, y: point.y * height }, { half: Math.max(6, Math.round(width / 40)), search: Math.max(8, Math.round(width / 20)) });
      setResult({ points, width, height });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy('');
    }
  };

  const good = result ? result.points.filter((entry) => !entry.lost).length : 0;
  const apply = () => {
    if (!result) return;
    const keyframes = trackToKeyframes(result.points, { frameWidth: result.width, frameHeight: result.height, times: plan.local, offsetY });
    if (keyframes.length === 0) { setError('The point was lost at once; choose a sharper spot with more detail.'); return; }
    onApply(keyframes);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-6" onClick={onClose} role="dialog" aria-label="Follow a point">
      <div className="bg-panel border border-line-strong rounded-2xl shadow-2xl w-full max-w-3xl max-h-[92vh] overflow-auto" onClick={(event) => event.stopPropagation()}>
        <div className="p-4 border-b border-line flex items-center justify-between">
          <div className="text-sm font-bold text-fg">Follow a point</div>
          <button onClick={onClose} className="text-fg-muted hover:text-fg text-xl font-bold" aria-label="Close">&times;</button>
        </div>
        <div className="p-4 space-y-3">
          <p className="text-xs text-fg-muted">Click the spot to follow on the picture below. Pick a sharp corner or a detail, not a plain area. The selected clip will then move with it. This assumes the picture fills the frame.</p>
          {still ? (
            <div className="relative inline-block max-w-full">
              <img
                src={still.url} alt="Picture to click" className="max-w-full max-h-[50vh] cursor-crosshair block"
                onClick={(event) => {
                  const box = (event.currentTarget as HTMLImageElement).getBoundingClientRect();
                  setPoint({ x: (event.clientX - box.left) / box.width, y: (event.clientY - box.top) / box.height });
                  setResult(null);
                }}
              />
              {point && <span className="absolute w-4 h-4 -ml-2 -mt-2 rounded-full border-2 border-accent bg-accent/30 pointer-events-none" style={{ left: `${point.x * 100}%`, top: `${point.y * 100}%` }} />}
              {result && (
                <svg className="absolute inset-0 w-full h-full pointer-events-none text-accent" viewBox={`0 0 ${result.width} ${result.height}`} preserveAspectRatio="none">
                  <polyline fill="none" stroke="currentColor" strokeWidth={2} vectorEffect="non-scaling-stroke" points={result.points.filter((entry) => !entry.lost).map((entry) => `${entry.x},${entry.y}`).join(' ')} />
                </svg>
              )}
            </div>
          ) : (!error && <div className="text-xs text-fg-subtle">Loading the picture…</div>)}
          {result && <div className="text-xs text-fg">Followed {good} of {result.points.length} frames{good < result.points.length ? `; it was lost after ${(plan.local[good - 1] ?? 0).toFixed(1)} s, so the rest is not used` : ''}.</div>}
          {busy && <div className="text-xs text-fg-subtle">{busy}</div>}
          {error && <div className="text-xs text-danger">{error}</div>}
          <label className="flex items-center gap-2 text-xs text-fg-muted">
            Move the follower up or down (percent)
            <input type="number" className="app-input w-20 text-xs" value={offsetY} step={1} min={-50} max={50} onChange={(event) => setOffsetY(Number(event.target.value) || 0)} />
          </label>
          <div className="flex gap-2 justify-end">
            <button type="button" className="app-button app-secondary text-xs" onClick={() => { stop.current = true; onClose(); }}>Cancel</button>
            <button type="button" className="app-button app-secondary text-xs" disabled={!point || Boolean(busy)} onClick={track}>Track</button>
            <button type="button" className="app-button text-xs" disabled={!result || good < 2} onClick={apply}>Make the clip follow</button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default TrackPointDialog;
