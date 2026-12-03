// Explainer videos, the stickman path (APP-157, step 5, slice D2): the two pieces of the page that are only for it. The clips step (the video model, what a run
// will ask for, Make the clips, Try the failed ones again, Stop) and the scene list that stands in for the preview (each scene's clip, or why it has none).
import React, { useEffect, useRef, useState } from 'react';
import type { PlannedScene } from './scenePlan';
import type { ClipResults } from './stickman';

export type VideoRouteOption = { id: string; label: string };

type ClipsCardProps = {
  routes: VideoRouteOption[];
  routeId: string;
  onRoute: (id: string) => void;
  routeProblem: string | null;
  /** The video model can start a clip from a picture, so the clips can be chained. */
  canChain: boolean;
  keepFigure: boolean;
  onKeepFigure: (on: boolean) => void;
  cost: string;
  tally: { total: number; done: number; failed: number; missing: number };
  failures: Array<{ scene: number; message: string }>;
  busy: boolean;
  canMake: boolean;
  onMake: () => void;
  onStop: () => void;
};

export const StickmanClipsCard: React.FC<ClipsCardProps> = ({ routes, routeId, onRoute, routeProblem, canChain, keepFigure, onKeepFigure, cost, tally, failures, busy, canMake, onMake, onStop }) => (
  <div className="flex flex-col gap-2 text-xs text-fg-muted" data-testid="stickman-clips">
    <label className="flex flex-col gap-1">Video model
      <select className="app-select" value={routeId} onChange={(e) => onRoute(e.target.value)} data-testid="stickman-route">
        {routes.map((entry) => <option key={entry.id} value={entry.id}>{entry.label}</option>)}
      </select>
    </label>
    {routeProblem && <span role="note" data-testid="stickman-route-problem">{routeProblem}</span>}
    {canChain && (
      <label className="flex items-start gap-2" data-testid="stickman-keep-figure-label">
        <input type="checkbox" className="mt-0.5" checked={keepFigure} disabled={busy} onChange={(e) => onKeepFigure(e.target.checked)} data-testid="stickman-keep-figure" />
        <span>Keep the figure steady: start each clip from the last picture of the one before. The clips are made one at a time, so it takes longer.</span>
      </label>
    )}
    <span data-testid="stickman-cost">{cost}</span>
    <div className="flex gap-2">
      <button type="button" className="app-button app-primary text-xs" disabled={!canMake} onClick={onMake} data-testid="stickman-make-clips">
        {busy ? 'Making the clips…' : tally.failed > 0 ? 'Try the failed ones again' : 'Make the clips'}
      </button>
      {busy && <button type="button" className="app-button app-secondary text-xs" onClick={onStop} data-testid="stickman-stop">Stop</button>}
    </div>
    {tally.total > 0 && <span data-testid="stickman-tally">{tally.done} of {tally.total} made{tally.failed ? `, ${tally.failed} failed` : ''}.</span>}
    {failures.map((entry) => <span key={entry.scene} className="text-red-500" role="note">Scene {entry.scene + 1}: {entry.message}</span>)}
  </div>
);

/** The address of a made clip for a video element, made once for the clip and given back when it goes. */
const useClipUrls = (results: ClipResults): Record<string, string> => {
  const [urls, setUrls] = useState<Record<string, string>>({});
  const made = useRef(new Map<string, { bytes: Uint8Array; url: string }>());
  useEffect(() => {
    const next: Record<string, string> = {};
    for (const [key, entry] of Object.entries(results)) {
      if (entry.state !== 'done') continue;
      const known = made.current.get(key);
      if (known && known.bytes === entry.bytes) { next[key] = known.url; continue; }
      if (known) URL.revokeObjectURL(known.url);
      const url = URL.createObjectURL(new Blob([entry.bytes as BlobPart], { type: 'video/mp4' }));
      made.current.set(key, { bytes: entry.bytes, url });
      next[key] = url;
    }
    for (const [key, known] of [...made.current]) if (!next[key]) { URL.revokeObjectURL(known.url); made.current.delete(key); }
    setUrls(next);
  }, [results]);
  useEffect(() => () => { for (const known of made.current.values()) URL.revokeObjectURL(known.url); made.current.clear(); }, []);
  return urls;
};

type ScenesProps = { plan: PlannedScene[]; results: ClipResults; working: Record<string, boolean>; wide: boolean };

export const StickmanScenes: React.FC<ScenesProps> = ({ plan, results, working, wide }) => {
  const urls = useClipUrls(results);
  return (
    <ol className="flex w-full max-w-xl flex-col gap-2" data-testid="stickman-scenes">
      {plan.map((scene) => {
        const key = String(scene.index);
        const entry = results[key];
        return (
          <li key={key} className="flex gap-3 rounded-md border border-fg/10 bg-card p-2 text-xs" data-testid={`stickman-scene-${scene.index}`}>
            <div className={`shrink-0 overflow-hidden rounded bg-white ${wide ? 'w-40' : 'w-20'}`} style={{ aspectRatio: wide ? '16 / 9' : '9 / 16' }}>
              {urls[key] ? <video src={urls[key]} controls muted playsInline className="h-full w-full object-contain" data-testid={`stickman-video-${scene.index}`} /> : null}
            </div>
            <div className="min-w-0 flex-1">
              <div className="font-medium text-fg">Scene {scene.index + 1} <span className="font-normal text-fg-muted">({Math.round((scene.end - scene.start) * 10) / 10} s)</span></div>
              <div className="line-clamp-2 text-fg-muted">{scene.text}</div>
              <div className="mt-1 text-fg-muted" data-testid={`stickman-status-${scene.index}`}>
                {working[key] ? 'Making the clip…' : entry?.state === 'done' ? 'Clip made.' : entry?.state === 'failed' ? `Failed: ${entry.error}` : 'No clip yet: this scene shows a plain white screen.'}
              </div>
            </div>
          </li>
        );
      })}
    </ol>
  );
};
