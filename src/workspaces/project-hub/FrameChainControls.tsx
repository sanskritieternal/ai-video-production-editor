import type React from 'react';
import type { ShotPrompt } from '../../types';
import {
    CHAIN_DRIFT_HINT_AT, chainSourceOf, chainStatuses, pinnedPatch, planStartFrame, unchainedPatch,
    type FrameMode, type ShotFrameChain,
} from '../../services/frameChain';
import { previousInScreenOrder } from '../../utils/shotOrder';

/** The project's choice for where each clip starts. */
export const FrameModeSwitch: React.FC<{ mode: FrameMode | undefined; onChange: (mode: FrameMode) => void }> = ({ mode = 'manual', onChange }) => (
    <div className="flex flex-wrap items-center gap-2 rounded-lg border border-line px-3 py-2">
        <span className="text-xs font-semibold text-fg">Frame mode</span>
        <div className="flex gap-1" role="group" aria-label="Frame mode">
            {([['manual', 'Manual'], ['auto-chain', 'Auto-chain']] as const).map(([value, text]) => (
                <button key={value} type="button" aria-pressed={mode === value} onClick={() => onChange(value)}
                    className={`rounded-md border px-3 py-1 text-xs font-semibold ${mode === value ? 'border-accent bg-accent/10 text-accent' : 'border-line text-fg-muted hover:text-fg'}`}>
                    {text}
                </button>
            ))}
        </div>
        <span className="text-[11px] text-fg-subtle">
            {mode === 'auto-chain'
                ? 'Each shot of a scene starts from the end of the clip before it. Film a scene in order.'
                : 'Each shot starts from its own storyboard frame or uploaded start frame.'}
        </span>
    </div>
);

type Props = {
    shot: ShotPrompt;
    shots: ShotPrompt[];
    mode: FrameMode | undefined;
    formatShotLabel: (shot: ShotPrompt) => string;
    setShotPrompts: (update: (previous: ShotPrompt[]) => ShotPrompt[]) => void;
};

/** Under Frame Guides: this shot's own choice, what its clip started from, and the way back. */
export const FrameChainControls: React.FC<Props> = ({ shot, shots, mode, formatShotLabel, setShotPrompts }) => {
    const status = chainStatuses(shots).get(shot.shot);
    // A Burst Frame shot films from its own prompt and is never chained.
    const auto = mode === 'auto-chain' && !shot.burstFrame?.prompt?.trim();
    if (!auto && !status?.chained) return null;

    const patch = (change: Partial<ShotPrompt>) => setShotPrompts((previous) => previous.map((entry) => (entry.shot === shot.shot ? { ...entry, ...change } : entry)));
    const labelOf = (number: number | undefined) => {
        const found = shots.find((entry) => entry.shot === number);
        return found ? formatShotLabel(found) : 'a shot that is gone';
    };
    const previous = previousInScreenOrder(shots, shot.shot);
    const sceneStart = !previous || previous.sceneNumber !== shot.sceneNumber;
    const source = chainSourceOf(shots, shot.shot, mode);
    const plan = planStartFrame(shots, shot.shot, mode);

    const choose = (value: string) => {
        if (value === 'pinned') patch(pinnedPatch(shot.startFrameUrl || shot.imageUrl));
        else if (value === 'off') patch({ ...unchainedPatch(shot), frameChain: 'off' });
        else {
            // Pinning a shot that had no start frame copied the storyboard frame there: take the copy out again.
            const copied = shot.frameChain === 'pinned' && shot.startFrameUrl === shot.imageUrl;
            patch({ frameChain: (value || undefined) as ShotFrameChain | undefined, ...(copied ? { startFrameUrl: undefined } : {}) });
        }
    };

    let next = '';
    if (plan.kind === 'chain') next = `Next filming starts from the end of ${labelOf(plan.from.shot)}.`;
    else if (plan.reason === 'no-clip') next = `${labelOf(source?.shot)} has no clip yet. Filming now would use this shot's own frame.`;
    else if (plan.reason === 'first-of-scene') next = "First shot of the scene: it starts from its own frame.";
    else if (plan.reason === 'pinned') next = 'Pinned: the chain leaves this start frame alone.';
    else if (plan.reason === 'off') next = "Chain off: this shot starts from its own frame.";

    return (
        <div className="space-y-2 rounded-lg border border-line p-2">
            {auto && (
                <label className="flex items-center justify-between gap-2">
                    <span className="text-[10px] text-fg-subtle">This shot</span>
                    <select className="rounded border border-line bg-transparent px-2 py-1 text-xs text-fg" value={shot.frameChain || ''} onChange={(e) => choose(e.target.value)}>
                        <option value="">{sceneStart ? 'Auto (own frame)' : 'Auto (continue the chain)'}</option>
                        {sceneStart && previous && <option value="across">Continue from the scene before</option>}
                        <option value="off">Off (own frame)</option>
                        <option value="pinned">Pin this picture</option>
                    </select>
                </label>
            )}
            {status?.chained && (
                <p className="text-[10px] text-fg-muted">
                    Chained from {labelOf(status.fromShot)}.
                    {status.outOfDate && <span className="text-warn"> Out of date: the clip before it has changed. Film this shot again.</span>}
                </p>
            )}
            {auto && <p className="text-[10px] text-fg-subtle">{next}</p>}
            {status?.chained && status.depth >= CHAIN_DRIFT_HINT_AT && (
                <p className="text-[10px] text-warn">{status.depth} chained clips in a row. Colours and faces may have drifted: consider resetting to the storyboard here.</p>
            )}
            {status?.chained && (
                <button type="button" className="text-[10px] font-semibold text-accent" onClick={() => patch({ ...unchainedPatch(shot), frameChain: 'off' })}>
                    Reset to storyboard
                </button>
            )}
        </div>
    );
};
