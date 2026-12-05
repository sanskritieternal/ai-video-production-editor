import React, { useSyncExternalStore } from 'react';
import { FRAME_RATES } from '../utils/frameRate';
import { changeFrameRate, getActiveFrameRate, isActiveDropFrame, subscribeFrameRate } from '../utils/timecode';

// useSyncExternalStore needs a stable snapshot: the rate id and the drop-frame flag as one string.
const snapshot = () => `${getActiveFrameRate().id}|${isActiveDropFrame() ? 'df' : 'ndf'}`;
const subscribe = (onChange: () => void) => subscribeFrameRate(() => onChange());

/** Project frame rate (and drop-frame timecode for 29.97 and 59.94). It is saved with the project and drives the timecode, frame steps and the interchange files. */
const FrameRateSelect: React.FC<{ automationId?: string; compact?: boolean }> = ({ automationId = 'edit.frameRate', compact = false }) => {
    const [id, mode] = useSyncExternalStore(subscribe, snapshot, snapshot).split('|');
    const rate = FRAME_RATES.find((entry) => entry.id === id) ?? FRAME_RATES[1];
    return (
        <span className="inline-flex items-center gap-1 text-xs">
            <select
                className={compact ? 'ppx-select' : 'edit-select'}
                style={compact ? { width: '5.2rem', flex: '0 0 auto' } : undefined}
                value={rate.id}
                data-automation-id={automationId}
                title="Project frame rate"
                onChange={(event) => changeFrameRate(event.target.value, mode === 'df')}
            >
                {FRAME_RATES.map((entry) => <option key={entry.id} value={entry.id}>{compact ? `${entry.id} fps` : entry.label}</option>)}
            </select>
            {rate.canDropFrame ? (
                <label className="inline-flex items-center gap-1" title="Drop-frame timecode keeps the clock in step with real time">
                    <input type="checkbox" checked={mode === 'df'} data-automation-id={`${automationId}.dropFrame`} onChange={(event) => changeFrameRate(rate.id, event.target.checked)} />
                    DF
                </label>
            ) : null}
        </span>
    );
};

export default FrameRateSelect;
