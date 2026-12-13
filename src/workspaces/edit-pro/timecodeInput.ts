/**
 * Parser for the click-to-edit timecode fields of the pro editor, with NLE
 * semantics (frame based, counted in the frame-rate model of the project):
 *   "00:00:05:12"  absolute hh:mm:ss:ff ("00:00:05;12" in a drop-frame project)
 *   "5:12"         right-aligned fields -> 5 s 12 f
 *   "512"          digits, right-aligned pairs -> 00:00:05:12
 *   "12"           12 frames
 *   "+12" / "-12"  relative, in whole frames
 *   "+1:00"        relative 1 s (the nominal frame count of the rate)
 *   "2.5s"         seconds (explicit unit), rounded to the nearest frame
 * Frame overflow is allowed ("+48" at 24 fps = 2 s). Returns seconds or null.
 *
 * The second argument is the base to count in: omit it for the open project (its exact rate, 23.976 / 29.97 / 59.94 included, and
 * drop-frame), pass a TimecodeBase for another rate, or a whole number of frames per second for the old behaviour. A semicolon is
 * the drop-frame marker before the frames and is only accepted in a drop-frame project; it is not a generic separator.
 */
import { timecodeBaseFromFps, type TimecodeBase } from '../../utils/frameRate.ts';
import { getActiveTimecodeBase } from '../../utils/timecode.ts';

/** Frame numbers skipped each minute (except every tenth) in drop-frame: 2 at 29.97, 4 at 59.94. */
const droppedPerMinute = (nominal: number) => (nominal === 60 ? 4 : 2);

export function parseTimecodeInput(input: string, base?: number | TimecodeBase, current = 0): number | null {
    const { rate, dropFrame } = base === undefined ? getActiveTimecodeBase() : typeof base === 'number' ? timecodeBaseFromFps(base > 0 ? base : 24) : base;
    const raw = (input || '').trim().replace(/\s+/g, '');
    if (!raw) return null;
    const sign = raw[0] === '+' ? 1 : raw[0] === '-' ? -1 : 0;
    const body = sign ? raw.slice(1) : raw;
    if (!body) return null;
    const { nominal, fps } = rate;

    const fromFields = (hh: number, mm: number, ss: number, ff: number): number => {
        let frames = (hh * 3600 + mm * 60 + ss) * nominal + ff;
        // An absolute drop-frame label skips frame numbers; a relative step does not.
        if (dropFrame && !sign) {
            const totalMinutes = hh * 60 + mm;
            frames -= droppedPerMinute(nominal) * (totalMinutes - Math.floor(totalMinutes / 10));
        }
        return frames;
    };

    let frames: number | null = null;
    const unit = /^(\d+(?:[.,]\d+)?)s$/i.exec(body);
    if (unit) {
        frames = Math.round(Number(unit[1].replace(',', '.')) * fps);
    } else if (/^\d+$/.test(body)) {
        const padded = (body.length > 8 ? body.slice(-8) : body).padStart(8, '0');
        frames = fromFields(Number(padded.slice(0, 2)), Number(padded.slice(2, 4)), Number(padded.slice(4, 6)), Number(padded.slice(6, 8)));
    } else if (/^\d+([:;.]\d+){1,3}$/.test(body)) {
        const separators = body.match(/[:;.]/g) ?? [];
        // A semicolon only marks drop-frame, only before the frames, and only where the project drops frames.
        const lastSeparator = separators.length - 1;
        const misplaced = separators.some((separator, index) => separator === ';' && (index !== lastSeparator || !dropFrame));
        if (misplaced) return null;
        const parts = body.split(/[:;.]/).map(Number);
        while (parts.length < 4) parts.unshift(0);
        frames = fromFields(parts[0], parts[1], parts[2], parts[3]);
    }
    if (frames === null || !Number.isFinite(frames)) return null;
    // Relative moves add whole frames to the frame the current time sits on; the result is always a frame.
    const total = sign ? Math.round(current * fps) + sign * frames : frames;
    return Math.max(0, total) / fps;
}
