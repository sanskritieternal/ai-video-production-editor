/**
 * Timeline of the set animation (APP-718): play, scrub, set and delete keys, drag keys in time,
 * change a key's easing, and set length, frame rate and loop. Every change is a set design
 * command (animation.*), the same ones the agent tools use, so keys an agent sets show up here
 * and keys set here show up in setdesign_get_animation.
 *
 * Working like a 3D program's auto-key workflow: move the playhead, place the object, press
 * "Set key". Moving the playhead puts every animated object where its keys say.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pause, Play, Repeat, SkipBack, SkipForward, StepBack, StepForward, Trash2, X } from 'lucide-react';
import type { SetDesignState } from '../../types';
import type { SetDesignUiState } from '../../setdesign/commands.ts';
import { KEY_EASINGS, allKeyTimes, effectiveTime, getAnimation } from '../../setdesign/sceneAnimation.ts';
import { fractionToTime, formatTime, nextKeyTime, previousKeyTime, rulerMarks, timeToPercent, timelineRows } from '../../setdesign/timelineMath.ts';
import { setDesignBus } from '../../setdesign/bus.ts';
import { NumberField, ObjectIcon, runCommand } from './ui.tsx';

type Props = {
  scene: SetDesignState;
  ui: SetDesignUiState;
  onError: (message: string) => void;
  onClose: () => void;
};

type DragState = { objectId: string; keyId: string; time: number; moved: boolean };

const Timeline: React.FC<Props> = ({ scene, ui, onError, onClose }) => {
  const animation = useMemo(() => getAnimation(scene), [scene]);
  const rows = useMemo(() => timelineRows(scene, ui.selectedIds), [scene, ui.selectedIds]);
  const [playing, setPlaying] = useState(false);
  const [selectedKey, setSelectedKey] = useState<{ objectId: string; keyId: string } | null>(null);
  const [drag, setDrag] = useState<DragState | null>(null);
  const rulerRef = useRef<HTMLDivElement | null>(null);
  const time = ui.animationTime;
  const lastKey = allKeyTimes(animation).slice(-1)[0] || 0;

  const seek = (to: number) => runCommand('animation.seek', { time: to }, onError);
  const stop = () => setPlaying(false);

  // Playback: step the playhead with the clock; stops at the end unless the animation loops.
  useEffect(() => {
    if (!playing) return undefined;
    const bus = setDesignBus;
    const current = getAnimation(bus.getScene());
    let t = bus.getUi().animationTime;
    if (!current.loop && t >= current.durationS) t = 0;
    let last = performance.now();
    let frame = 0;
    let lastShown = -1;
    const tick = (now: number) => {
      const a = getAnimation(bus.getScene());
      t += (now - last) / 1000;
      last = now;
      if (!a.loop && t >= a.durationS) {
        runCommand('animation.seek', { time: a.durationS }, onError);
        setPlaying(false);
        return;
      }
      const shown = Math.round(effectiveTime(a, t) * a.fps);
      if (shown !== lastShown) {
        lastShown = shown;
        runCommand('animation.seek', { time: shown / a.fps }, onError);
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing]);

  const timeFromPointer = (event: { clientX: number }, lane: HTMLElement | null) => {
    const rect = (lane || rulerRef.current)?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return time;
    return fractionToTime((event.clientX - rect.left) / rect.width, animation);
  };

  const scrub = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    stop();
    const lane = event.currentTarget;
    try { lane.setPointerCapture(event.pointerId); } catch { /* no active pointer to capture */ }
    seek(timeFromPointer(event, lane));
    const move = (e: PointerEvent) => seek(timeFromPointer(e, lane));
    const up = () => { lane.removeEventListener('pointermove', move); lane.removeEventListener('pointerup', up); lane.removeEventListener('pointercancel', up); };
    lane.addEventListener('pointermove', move);
    lane.addEventListener('pointerup', up);
    lane.addEventListener('pointercancel', up);
  };

  const startKeyDrag = (event: React.PointerEvent<HTMLButtonElement>, objectId: string, keyId: string, keyTime: number) => {
    if (event.button !== 0) return;
    event.stopPropagation();
    stop();
    setSelectedKey({ objectId, keyId });
    runCommand('select.set', { objects: [objectId] }, onError);
    seek(keyTime);
    const button = event.currentTarget;
    const lane = button.parentElement as HTMLElement;
    try { button.setPointerCapture(event.pointerId); } catch { /* no active pointer to capture */ }
    let state: DragState = { objectId, keyId, time: keyTime, moved: false };
    const move = (e: PointerEvent) => {
      const next = timeFromPointer(e, lane);
      if (!state.moved && Math.abs(e.clientX - event.clientX) < 3) return;
      state = { ...state, time: next, moved: true };
      setDrag(state);
    };
    const finish = (commit: boolean) => {
      button.removeEventListener('pointermove', move);
      button.removeEventListener('pointerup', up);
      button.removeEventListener('pointercancel', cancel);
      setDrag(null);
      if (commit && state.moved && Math.abs(state.time - keyTime) > 1e-6) {
        if (runCommand('animation.move_key', { object: objectId, id: keyId, time: state.time }, onError)) seek(state.time);
      }
    };
    const up = () => finish(true);
    const cancel = () => finish(false);
    button.addEventListener('pointermove', move);
    button.addEventListener('pointerup', up);
    button.addEventListener('pointercancel', cancel);
  };

  const setKeys = () => {
    stop();
    for (const id of ui.selectedIds) runCommand('animation.set_key', { object: id, time }, onError);
  };

  const selected = selectedKey ? rows.find((r) => r.id === selectedKey.objectId)?.keys.find((k) => k.id === selectedKey.keyId) : undefined;
  const deleteKey = () => {
    if (!selectedKey || !selected) return;
    runCommand('animation.remove_keys', { object: selectedKey.objectId, ids: [selectedKey.keyId] }, onError);
    setSelectedKey(null);
  };

  const step = (direction: -1 | 1) => {
    stop();
    const frame = 1 / animation.fps;
    seek(Math.min(animation.durationS, Math.max(0, Math.round((time + direction * frame) * animation.fps) / animation.fps)));
  };
  const jump = (to: number | null) => { if (to !== null) { stop(); seek(to); } };

  const marks = rulerMarks(animation.durationS, 600);
  const playheadLeft = `${timeToPercent(time, animation.durationS)}%`;

  return (
    <div className="sdx-timeline" data-automation-id="setdesign-timeline">
      <div className="sdx-areahead">
        <span style={{ fontWeight: 600, marginRight: 4 }}>Timeline</span>
        <div className="sdx-seg" role="group" aria-label="Playback">
          <button type="button" title="Go to start" aria-label="Go to start" onClick={() => jump(0)} data-automation-id="setdesign-timeline-start"><SkipBack size={13} /></button>
          <button type="button" title="Previous key" aria-label="Previous key" onClick={() => jump(previousKeyTime(animation, time))} disabled={previousKeyTime(animation, time) === null}><StepBack size={13} /></button>
          <button type="button" title={playing ? 'Pause' : 'Play'} aria-label={playing ? 'Pause' : 'Play'} className={playing ? 'is-on' : ''} onClick={() => setPlaying((value) => !value)} data-automation-id="setdesign-timeline-play">{playing ? <Pause size={13} /> : <Play size={13} />}</button>
          <button type="button" title="Next key" aria-label="Next key" onClick={() => jump(nextKeyTime(animation, time))} disabled={nextKeyTime(animation, time) === null}><StepForward size={13} /></button>
          <button type="button" title="Go to end" aria-label="Go to end" onClick={() => jump(animation.durationS)}><SkipForward size={13} /></button>
        </div>
        <span className="sdx-timeline__time" data-automation-id="setdesign-timeline-time">{formatTime(time, animation.fps)}</span>
        <button type="button" className="sdx-btn" onClick={() => step(-1)} title="One frame back" aria-label="One frame back">−1</button>
        <button type="button" className="sdx-btn" onClick={() => step(1)} title="One frame on" aria-label="One frame on">+1</button>
        <span style={{ flex: 1 }} />
        <button type="button" className="sdx-btn sdx-btn--primary" disabled={!ui.selectedIds.length} onClick={setKeys} title={ui.selectedIds.length ? 'Key the selected objects as they are now, at the playhead' : 'Select an object first'} data-automation-id="setdesign-timeline-setkey">Set key</button>
        {selected && (
          <>
            <select aria-label="Easing of the selected key" className="sdx-select" value={selected.easing || 'smooth'} onChange={(event) => runCommand('animation.set_easing', { object: selectedKey!.objectId, id: selectedKey!.keyId, easing: event.target.value }, onError)} title="How the values travel from this key to the next" data-automation-id="setdesign-timeline-easing">
              {KEY_EASINGS.map((easing) => <option key={easing} value={easing}>{easing}</option>)}
            </select>
            <button type="button" className="sdx-btn sdx-btn--icon" onClick={deleteKey} title="Delete the selected key" aria-label="Delete the selected key" data-automation-id="setdesign-timeline-delete-key"><Trash2 size={13} /></button>
          </>
        )}
        <label className="sdx-timeline__field">Length
          <NumberField value={animation.durationS} unit=" s" digits={1} step={0.5} min={Math.max(0.1, lastKey)} max={3600} onChange={(value) => runCommand('animation.settings', { durationS: value }, onError)} automationId="setdesign-timeline-length" />
        </label>
        <label className="sdx-timeline__field">FPS
          <NumberField value={animation.fps} digits={0} step={1} min={1} max={240} onChange={(value) => runCommand('animation.settings', { fps: Math.round(value) }, onError)} automationId="setdesign-timeline-fps" />
        </label>
        <label className="sdx-check" title="Wrap time around the length"><input type="checkbox" checked={!!animation.loop} onChange={(event) => runCommand('animation.settings', { loop: event.target.checked }, onError)} data-automation-id="setdesign-timeline-loop" /> <Repeat size={12} /> Loop</label>
        <button type="button" className="sdx-btn sdx-btn--icon" onClick={onClose} title="Close the timeline" aria-label="Close the timeline"><X size={13} /></button>
      </div>
      <div className="sdx-timeline__body">
        <div className="sdx-timeline__row sdx-timeline__row--ruler">
          <div className="sdx-timeline__label">Seconds</div>
          <div className="sdx-timeline__lane sdx-timeline__ruler" ref={rulerRef} onPointerDown={scrub} data-automation-id="setdesign-timeline-ruler">
            {marks.map((mark) => <span key={mark} className="sdx-timeline__mark" style={{ left: `${timeToPercent(mark, animation.durationS)}%` }}>{mark}</span>)}
          </div>
        </div>
        {rows.length === 0 && <div className="sdx-empty">No keys yet. Select an object, move it, move the playhead to another time, move it again and press Set key at each place. An agent can also key moves with setdesign_set_keyframes.</div>}
        {rows.map((row) => (
          <div key={row.id} className={`sdx-timeline__row${ui.selectedIds.includes(row.id) ? ' is-selected' : ''}`} data-automation-id={`setdesign-timeline-row-${row.id}`}>
            <div className="sdx-timeline__label" onClick={() => runCommand('select.set', { objects: [row.id] }, onError)}><ObjectIcon type={row.type} /> <span className="sdx-row__name">{row.name}</span></div>
            <div className="sdx-timeline__lane" onPointerDown={scrub}>
              {row.keys.map((key) => {
                const dragging = drag && drag.keyId === key.id && drag.objectId === row.id && drag.moved;
                const keyTime = dragging ? drag.time : key.time;
                const isSelected = selectedKey?.keyId === key.id && selectedKey.objectId === row.id;
                return (
                  <button
                    key={key.id}
                    type="button"
                    className={`sdx-timeline__key${isSelected ? ' is-selected' : ''}${key.easing === 'step' ? ' is-step' : ''}`}
                    style={{ left: `${timeToPercent(keyTime, animation.durationS)}%` }}
                    title={`${keyTime.toFixed(2)} s, ${key.easing || 'smooth'}. Drag to move.`}
                    aria-label={`Key at ${keyTime.toFixed(2)} seconds`}
                    onPointerDown={(event) => startKeyDrag(event, row.id, key.id, key.time)}
                    data-automation-id={`setdesign-timeline-key-${key.id}`}
                  />
                );
              })}
            </div>
          </div>
        ))}
        <div className="sdx-timeline__overlay" aria-hidden="true"><div className="sdx-timeline__playhead" style={{ left: playheadLeft }} data-automation-id="setdesign-timeline-playhead" /></div>
      </div>
    </div>
  );
};

export default Timeline;
