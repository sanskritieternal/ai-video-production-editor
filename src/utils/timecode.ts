/**
 * Timecode helpers shared by the editor monitors and the timeline.
 */

import { getFrameRate, secondsToTimecode, timecodeBaseFromFps, timecodeToSeconds, type FrameRate, type TimecodeBase } from './frameRate.ts';

export const DEFAULT_TIMELINE_FPS = 24;

// The frame rate of the open project (and whether its timecode drops frames). The editor sets it when a project opens or its rate changes.
let activeRate: FrameRate = getFrameRate('24');
let activeDropFrame = false;
type RateListener = (id: string, dropFrame: boolean, source: 'project' | 'user') => void;
const rateListeners = new Set<RateListener>();
export const subscribeFrameRate = (listener: RateListener): (() => void) => { rateListeners.add(listener); return () => { rateListeners.delete(listener); }; };
const applyRate = (id: unknown, dropFrame: boolean, source: 'project' | 'user'): void => {
    const next = getFrameRate(id);
    const drop = dropFrame && next.canDropFrame;
    if (next.id === activeRate.id && drop === activeDropFrame) return;
    activeRate = next; activeDropFrame = drop;
    rateListeners.forEach((listener) => listener(next.id, drop, source));
};
/** The project says which rate it has (opening a project). */
export const setActiveFrameRate = (id: unknown, dropFrame = false): void => applyRate(id, dropFrame, 'project');
/** The user picks a rate; the editor saves it with the project. */
export const changeFrameRate = (id: unknown, dropFrame = false): void => applyRate(id, dropFrame, 'user');
export const getActiveFrameRate = (): FrameRate => activeRate;
export const isActiveDropFrame = (): boolean => activeDropFrame;
/** The open project's rate and drop-frame mode as one value, for code that parses typed timecode. */
export const getActiveTimecodeBase = (): TimecodeBase => ({ rate: activeRate, dropFrame: activeDropFrame });
/** The exact frames per second of the open project (23.976 is 24000/1001). */
export const timelineFps = (): number => activeRate.fps;

const pad = (value: number, size = 2) => Math.floor(Math.max(0, value)).toString().padStart(size, '0');

/** Formats seconds as HH:MM:SS:FF. Returns a dashed placeholder for empty values. */
export const formatTimecode = (seconds: number | null | undefined, fps?: number): string => {
    if (seconds === null || seconds === undefined || !Number.isFinite(seconds)) return '--:--:--:--';
    // Without a rate the project's rate is used, drop-frame included. A rate that is passed in is counted in the frame-rate model too
    // (29.97 is counted at 30 frames a second on the real clock, not at a fractional frame count), without drop-frame.
    if (fps === undefined) return secondsToTimecode(seconds, activeRate, activeDropFrame);
    return secondsToTimecode(seconds, timecodeBaseFromFps(fps > 0 ? fps : 24).rate, false);
};

/** Short label for ruler ticks: "0:05", "1:30", or "0.5s" for sub-second steps. */
export const formatRulerLabel = (seconds: number, step: number): string => {
    if (step < 1) return `${seconds.toFixed(step < 0.5 ? 2 : 1)}s`;
    const totalSeconds = Math.round(seconds);
    const minutes = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    if (minutes >= 60) {
        const hours = Math.floor(minutes / 60);
        return `${hours}:${pad(minutes % 60)}:${pad(secs)}`;
    }
    return `${minutes}:${pad(secs)}`;
};

const RULER_STEPS = [0.1, 0.25, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 1800];

/** Picks the coarsest tick spacing that keeps labels at least `minLabelPx` apart. */
export const pickRulerStep = (pixelsPerSecond: number, minLabelPx = 84): number => {
    for (const step of RULER_STEPS) {
        if (step * pixelsPerSecond >= minLabelPx) return step;
    }
    return RULER_STEPS[RULER_STEPS.length - 1];
};

/**
 * Parses user-typed positions: "hh:mm:ss:ff", "mm:ss:ff", "mm:ss", "12.5" (seconds),
 * "1230" (digits, right-aligned as hh:mm:ss:ff) and "+12"/"-1:00" relative to `current`.
 * Returns seconds or null when the input cannot be understood.
 */
export const parseTimecode = (input: string, fpsArg?: number, current = 0): number | null => {
    const fps = fpsArg ?? activeRate.nominal;
    const raw = input.trim();
    if (!raw) return null;
    const relative = raw.startsWith('+') || raw.startsWith('-') ? (raw.startsWith('-') ? -1 : 1) : 0;
    const body = relative ? raw.slice(1).trim() : raw;
    let seconds: number | null = null;
    if (fpsArg === undefined && /^\d+:\d{1,2}:\d{1,2}[:;]\d{1,3}$/.test(body)) {
        // A full timecode in the project's rate: exact, and drop-frame when typed with a semicolon.
        seconds = timecodeToSeconds(body, activeRate);
    } else if (/^\d+$/.test(body) && body.length > 2) {
        const padded = body.padStart(8, '0').slice(-8);
        const hh = Number(padded.slice(0, 2));
        const mm = Number(padded.slice(2, 4));
        const ss = Number(padded.slice(4, 6));
        const ff = Number(padded.slice(6, 8));
        seconds = hh * 3600 + mm * 60 + ss + Math.min(ff, fps - 1) / fps;
    } else if (/^[\d.]+$/.test(body)) {
        const value = Number.parseFloat(body);
        seconds = Number.isFinite(value) ? value : null;
    } else {
        const parts = body.split(/[:;]/).map((part) => part.trim());
        if (parts.some((part) => part === '' || !/^\d+(\.\d+)?$/.test(part))) return null;
        const numbers = parts.map(Number);
        if (numbers.length === 2) seconds = numbers[0] * 60 + numbers[1];
        else if (numbers.length === 3) seconds = numbers[0] * 60 + numbers[1] + Math.min(numbers[2], fps - 1) / fps;
        else if (numbers.length === 4) seconds = numbers[0] * 3600 + numbers[1] * 60 + numbers[2] + Math.min(numbers[3], fps - 1) / fps;
    }
    if (seconds === null || !Number.isFinite(seconds)) return null;
    return Math.max(0, relative ? current + relative * seconds : seconds);
};
