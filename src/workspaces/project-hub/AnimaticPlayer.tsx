import React, { useEffect, useMemo, useRef, useState } from 'react';
import { formatAnimaticTime, frameAt, planAnimatic, type AnimaticShotInput } from '../../services/animatic';

type Props = {
    shots: AnimaticShotInput[];
    /** Seconds for a shot with no narration (the production format's typical shot length). */
    defaultSeconds?: number;
};

/**
 * Plays the storyboard pictures in order with a time on each (audit C-038). The time of a shot comes from its narration, or the
 * production format's typical shot length when it has none. It is for judging pace before any clip is made; it makes no file.
 */
export const AnimaticButton: React.FC<Props> = ({ shots, defaultSeconds }) => {
    const [open, setOpen] = useState(false);
    const plan = useMemo(() => planAnimatic(shots, { defaultSeconds }), [shots, defaultSeconds]);
    return (
        <>
            <button
                type="button"
                className="app-button app-secondary text-xs"
                onClick={() => setOpen(true)}
                disabled={plan.frames.length === 0}
                title={plan.frames.length === 0 ? 'Make some storyboard pictures first' : 'Play the storyboard pictures in order, with timing'}
                data-automation-id="storyboard.animatic"
            >
                Play animatic
            </button>
            {open && <AnimaticDialog shots={shots} defaultSeconds={defaultSeconds} onClose={() => setOpen(false)} />}
        </>
    );
};

const AnimaticDialog: React.FC<Props & { onClose: () => void }> = ({ shots, defaultSeconds, onClose }) => {
    const plan = useMemo(() => planAnimatic(shots, { defaultSeconds }), [shots, defaultSeconds]);
    const [time, setTime] = useState(0);
    const [playing, setPlaying] = useState(true);
    const last = useRef<number | null>(null);

    useEffect(() => {
        if (!playing) { last.current = null; return undefined; }
        let raf = 0;
        const tick = (now: number) => {
            const before = last.current ?? now;
            last.current = now;
            setTime((current) => {
                const next = current + (now - before) / 1000;
                if (next >= plan.duration) { setPlaying(false); return plan.duration; }
                return next;
            });
            raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(raf);
    }, [playing, plan.duration]);

    useEffect(() => {
        const onKey = (event: KeyboardEvent) => {
            if (event.key === 'Escape') onClose();
            if (event.key === ' ') { event.preventDefault(); setPlaying((value) => !value); }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [onClose]);

    const frame = frameAt(plan, time);
    const restart = () => { setTime(0); setPlaying(true); };
    return (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-6" onClick={onClose} role="dialog" aria-label="Animatic">
            <div className="bg-panel border border-line-strong rounded-2xl shadow-2xl w-full max-w-4xl max-h-[92vh] overflow-hidden" onClick={(event) => event.stopPropagation()}>
                <div className="p-4 border-b border-line flex items-center justify-between">
                    <div className="text-sm font-bold text-fg">Animatic · {plan.frames.length} {plan.frames.length === 1 ? 'picture' : 'pictures'} · {formatAnimaticTime(plan.duration)}</div>
                    <button onClick={onClose} className="text-fg-muted hover:text-fg text-xl font-bold" aria-label="Close">&times;</button>
                </div>
                <div className="bg-black flex items-center justify-center" style={{ minHeight: 240, maxHeight: '60vh' }}>
                    {frame && <img src={frame.imageUrl} alt={`Shot ${frame.shot}`} className="max-h-[60vh] w-auto object-contain" />}
                </div>
                <div className="p-4 space-y-3">
                    <div className="text-xs text-fg-subtle">
                        {frame ? `Shot ${frame.shot}${frame.sceneSlugline ? ` · ${frame.sceneSlugline}` : ''}` : ''}
                    </div>
                    <div className="text-sm text-fg min-h-[2.5rem]">{frame?.caption || ''}</div>
                    <div className="flex items-center gap-3">
                        <button type="button" className="app-button app-secondary text-xs" onClick={() => (time >= plan.duration ? restart() : setPlaying((value) => !value))}>
                            {time >= plan.duration ? 'Replay' : playing ? 'Pause' : 'Play'}
                        </button>
                        <input
                            type="range" min={0} max={plan.duration} step={0.1} value={Math.min(time, plan.duration)}
                            onChange={(event) => { setPlaying(false); setTime(Number(event.target.value)); }}
                            className="flex-1" aria-label="Position"
                        />
                        <span className="text-xs text-fg-subtle tabular-nums">{formatAnimaticTime(time)} / {formatAnimaticTime(plan.duration)}</span>
                    </div>
                    {plan.skipped.length > 0 && (
                        <div className="text-[11px] text-fg-subtle">Left out because they have no picture yet: shot {plan.skipped.join(', ')}.</div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default AnimaticButton;
