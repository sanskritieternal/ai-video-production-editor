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
import { ChevronDown, ChevronRight, Pause, Play, Plus, Repeat, SkipBack, SkipForward, StepBack, StepForward, Trash2, X } from 'lucide-react';
import type { SetDesignState } from '../../types';
import type { SetDesignUiState } from '../../setdesign/commands.ts';
import { KEY_EASINGS, allKeyTimes, effectiveTime, getAnimation } from '../../setdesign/sceneAnimation.ts';
import { CHANNEL_LABELS, channelRows, channelsForType, fractionToTime, formatTime, keyChannels, nextKeyTime, previousKeyTime, rulerMarks, timeToPercent, timelineRows, type TimelineChannel, type TimelineRow } from '../../setdesign/timelineMath.ts';
import { toBlenderLocation, toBlenderRotation, toBlenderScale, type RotationKind } from '../../setdesign/coords.ts';
import { findSceneObject } from '../../setdesign/sceneModel.ts';
import type { SetDesignKeyframe } from '../../types';
import { setDesignBus } from '../../setdesign/bus.ts';
import { NumberField, ObjectIcon, runCommand } from './ui.tsx';

type Props = {
  scene: SetDesignState;
  ui: SetDesignUiState;
  onError: (message: string) => void;
  onClose: () => void;
};

/** Rotation kind of a row (cameras and lights keep their local axes through the Blender conversion). */
const rotationKindOf = (type: string): RotationKind => (type === 'camera' ? 'camera' : channelsForType(type).includes('power') ? 'light' : 'mesh');
const AXES = ['X', 'Y', 'Z'] as const;

type DragState = { objectId: string; keyId: string; time: number; moved: boolean };

const Timeline: React.FC<Props> = ({ scene, ui, onError, onClose }) => {
  const animation = useMemo(() => getAnimation(scene), [scene]);
  const rows = useMemo(() => timelineRows(scene, ui.selectedIds), [scene, ui.selectedIds]);
  const [playing, setPlaying] = useState(false);
  const [selectedKey, setSelectedKey] = useState<{ objectId: string; keyId: string } | null>(null);
  const [drag, setDrag] = useState<DragState | null>(null);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const toggleRow = (id: string) => setExpanded((current) => { const next = new Set(current); if (next.has(id)) next.delete(id); else next.add(id); return next; });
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

  const selectedRow = selectedKey ? rows.find((r) => r.id === selectedKey.objectId) : undefined;
  const selected = selectedKey ? selectedRow?.keys.find((k) => k.id === selectedKey.keyId) : undefined;
  const deleteKey = () => {
    if (!selectedKey || !selected) return;
    runCommand('animation.remove_keys', { object: selectedKey.objectId, ids: [selectedKey.keyId] }, onError);
    setSelectedKey(null);
  };

  // Numeric editing of the selected key: values are shown and typed in Blender axes, like the object's own panel.
  const editKey = (args: Record<string, unknown>) => runCommand('animation.edit_key', { object: selectedKey!.objectId, id: selectedKey!.keyId, ...args }, onError);
  const blenderValue = (key: SetDesignKeyframe, channel: TimelineChannel, kind: RotationKind): number[] | null => {
    if (channel === 'location' && key.position) { const v = toBlenderLocation(key.position); return [v.x, v.y, v.z]; }
    if (channel === 'rotation' && key.rotation) { const v = toBlenderRotation(key.rotation, kind); return [v.x, v.y, v.z]; }
    if (channel === 'scale' && key.scale) { const v = toBlenderScale(key.scale); return [v.x, v.y, v.z]; }
    return null;
  };
  const setAxis = (key: SetDesignKeyframe, channel: 'location' | 'rotation' | 'scale', kind: RotationKind, axis: number, value: number) => {
    const current = blenderValue(key, channel, kind);
    if (!current) return;
    const next = [...current];
    next[axis] = value;
    editKey({ [channel]: next });
  };
  /** Put a channel on the key with the object's value at this moment (then type the number you want). */
  const addChannel = (channel: TimelineChannel) => {
    const ref = findSceneObject(scene, selectedKey!.objectId);
    if (!ref) return;
    const kind = rotationKindOf(selectedRow!.type);
    const o = ref.object as unknown as { position?: { x: number; y: number; z: number }; rotation?: { x: number; y: number; z: number }; scale?: { x: number; y: number; z: number }; lensMm?: number; power?: number };
    if (channel === 'location' && o.position) { const v = toBlenderLocation(o.position); editKey({ location: [v.x, v.y, v.z] }); }
    else if (channel === 'rotation' && o.rotation) { const v = toBlenderRotation(o.rotation, kind); editKey({ rotation: [v.x, v.y, v.z] }); }
    else if (channel === 'scale' && o.scale) { const v = toBlenderScale(o.scale); editKey({ scale: [v.x, v.y, v.z] }); }
    else if (channel === 'lens') editKey({ lensMm: o.lensMm ?? 50 });
    else if (channel === 'power') editKey({ power: o.power ?? 1 });
  };
  const beginEdit = () => { if (!setDesignBus.inInteraction()) setDesignBus.beginInteraction('Edit key'); };
  const endEdit = (commit: boolean) => setDesignBus.endInteraction(commit);

  const step = (direction: -1 | 1) => {
    stop();
    const frame = 1 / animation.fps;
    seek(Math.min(animation.durationS, Math.max(0, Math.round((time + direction * frame) * animation.fps) / animation.fps)));
  };
  const jump = (to: number | null) => { if (to !== null) { stop(); seek(to); } };

  /** One diamond. On a channel line it is the same key (it moves with all its channels). */
  const renderKey = (row: TimelineRow, key: SetDesignKeyframe, channel?: TimelineChannel) => {
    const dragging = drag && drag.keyId === key.id && drag.objectId === row.id && drag.moved;
    const keyTime = dragging ? drag.time : key.time;
    const isSelected = selectedKey?.keyId === key.id && selectedKey.objectId === row.id;
    return (
      <button
        key={key.id}
        type="button"
        className={`sdx-timeline__key${isSelected ? ' is-selected' : ''}${key.easing === 'step' ? ' is-step' : ''}`}
        style={{ left: `${timeToPercent(keyTime, animation.durationS)}%` }}
        title={`${keyTime.toFixed(2)} s, ${key.easing || 'smooth'}${channel ? `, ${CHANNEL_LABELS[channel]}` : ''}. Drag to move the key.`}
        aria-label={`Key at ${keyTime.toFixed(2)} seconds${channel ? `, ${CHANNEL_LABELS[channel]}` : ''}`}
        onPointerDown={(event) => startKeyDrag(event, row.id, key.id, key.time)}
        data-automation-id={`setdesign-timeline-key-${key.id}${channel ? `-${channel}` : ''}`}
      />
    );
  };

  const marks = rulerMarks(animation.durationS, 600);
  const playheadLeft = `${timeToPercent(time, animation.durationS)}%`;

  return (
    <div className={`sdx-timeline${selected ? ' has-keyedit' : ''}`} data-automation-id="setdesign-timeline">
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
      {selected && selectedRow && selectedKey && (
        <div className="sdx-timeline__keyedit" data-automation-id="setdesign-timeline-keyedit" role="group" aria-label={`Values of the key at ${selected.time.toFixed(2)} seconds`}>
          <span className="sdx-timeline__keyedit-name">{selectedRow.name}</span>
          <label className="sdx-timeline__field">Time
            <NumberField value={selected.time} unit=" s" digits={2} step={1 / animation.fps} min={0} max={3600} onChange={(value) => { if (runCommand('animation.move_key', { object: selectedKey.objectId, id: selectedKey.keyId, time: value }, onError)) seek(value); }} automationId="setdesign-timeline-key-time" />
          </label>
          {keyChannels(selected).map((channel) => {
            const kind = rotationKindOf(selectedRow.type);
            const values = blenderValue(selected, channel, kind);
            return (
              <span key={channel} className="sdx-timeline__keyedit-channel" data-automation-id={`setdesign-timeline-keyedit-${channel}`}>
                <span className="sdx-timeline__keyedit-label">{CHANNEL_LABELS[channel]}</span>
                {values ? values.map((value, axis) => (
                  <NumberField key={AXES[axis]} value={value} label={AXES[axis]} unit={channel === 'rotation' ? '°' : channel === 'location' ? ' m' : ''} digits={channel === 'rotation' ? 1 : 2} step={channel === 'rotation' ? 5 : 0.1} min={channel === 'scale' ? 0.001 : undefined} onBegin={beginEdit} onEnd={endEdit} onChange={(next) => setAxis(selected, channel as 'location' | 'rotation' | 'scale', kind, axis, next)} automationId={`setdesign-timeline-keyedit-${channel}-${AXES[axis].toLowerCase()}`} />
                )) : channel === 'lens' ? (
                  <NumberField value={selected.lensMm ?? 50} unit=" mm" digits={1} step={1} min={1} max={2000} onBegin={beginEdit} onEnd={endEdit} onChange={(next) => editKey({ lensMm: next })} automationId="setdesign-timeline-keyedit-lens-value" />
                ) : (
                  <NumberField value={selected.power ?? 1} digits={2} step={0.1} min={0} onBegin={beginEdit} onEnd={endEdit} onChange={(next) => editKey({ power: next })} automationId="setdesign-timeline-keyedit-power-value" />
                )}
                <button type="button" className="sdx-btn sdx-btn--icon" disabled={keyChannels(selected).length < 2} onClick={() => editKey({ clear: [channel] })} title={keyChannels(selected).length < 2 ? 'A key keeps at least one channel' : `Take ${CHANNEL_LABELS[channel]} out of this key`} aria-label={`Take ${CHANNEL_LABELS[channel]} out of this key`} data-automation-id={`setdesign-timeline-keyedit-clear-${channel}`}><X size={12} /></button>
              </span>
            );
          })}
          {channelsForType(selectedRow.type).filter((channel) => !keyChannels(selected).includes(channel)).map((channel) => (
            <button key={channel} type="button" className="sdx-btn" onClick={() => addChannel(channel)} title={`Key ${CHANNEL_LABELS[channel]} on this key too (starts at the value the object has now)`} data-automation-id={`setdesign-timeline-keyedit-add-${channel}`}><Plus size={12} /> {CHANNEL_LABELS[channel]}</button>
          ))}
        </div>
      )}
      <div className="sdx-timeline__body">
        <div className="sdx-timeline__row sdx-timeline__row--ruler">
          <div className="sdx-timeline__label">Seconds</div>
          <div className="sdx-timeline__lane sdx-timeline__ruler" ref={rulerRef} onPointerDown={scrub} data-automation-id="setdesign-timeline-ruler">
            {marks.map((mark) => <span key={mark} className="sdx-timeline__mark" style={{ left: `${timeToPercent(mark, animation.durationS)}%` }}>{mark}</span>)}
          </div>
        </div>
        {rows.length === 0 && <div className="sdx-empty">No keys yet. Select an object, move it, move the playhead to another time, move it again and press Set key at each place. An agent can also key moves with setdesign_set_keyframes.</div>}
        {rows.map((row) => (
          <React.Fragment key={row.id}>
            <div className={`sdx-timeline__row${ui.selectedIds.includes(row.id) ? ' is-selected' : ''}`} data-automation-id={`setdesign-timeline-row-${row.id}`}>
              <div className="sdx-timeline__label" onClick={() => runCommand('select.set', { objects: [row.id] }, onError)}>
                <button type="button" className="sdx-row__toggle" aria-expanded={expanded.has(row.id)} aria-label={expanded.has(row.id) ? `Hide the channels of ${row.name}` : `Show the channels of ${row.name}`} title="Show one line per channel (location, rotation, scale ...)" disabled={row.empty} onClick={(event) => { event.stopPropagation(); toggleRow(row.id); }} data-automation-id={`setdesign-timeline-expand-${row.id}`}>
                  {expanded.has(row.id) ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
                </button>
                <ObjectIcon type={row.type} /> <span className="sdx-row__name">{row.name}</span>
              </div>
              <div className="sdx-timeline__lane" onPointerDown={scrub}>{row.keys.map((key) => renderKey(row, key))}</div>
            </div>
            {expanded.has(row.id) && channelRows(row.keys).map((line) => (
              <div key={line.channel} className="sdx-timeline__row sdx-timeline__row--channel" data-automation-id={`setdesign-timeline-channel-${row.id}-${line.channel}`}>
                <div className="sdx-timeline__label sdx-timeline__label--channel">{line.label}</div>
                <div className="sdx-timeline__lane" onPointerDown={scrub}>{line.keys.map((key) => renderKey(row, key, line.channel))}</div>
              </div>
            ))}
          </React.Fragment>
        ))}
        <div className="sdx-timeline__overlay" aria-hidden="true"><div className="sdx-timeline__playhead" style={{ left: playheadLeft }} data-automation-id="setdesign-timeline-playhead" /></div>
      </div>
    </div>
  );
};

export default Timeline;
