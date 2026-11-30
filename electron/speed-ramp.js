// Speed ramp: a clip whose playback speed changes smoothly from one value to another across the clip's source.
//
// The speed at a point of the SOURCE (u = 0 at the clip's first source frame, 1 at its last) is
//     speed(u) = from + (to - from) * ease(u)
// so the time the picture takes to play is  T(x) = integral of 1 / speed over the source up to x.
// For a linear ramp from s0 to s1 over a source of length L the whole clip plays in L * ln(s1 / s0) / (s1 - s0)
// seconds (L / s0 when the two speeds are equal).
//
// The export needs "output time as a function of source time" for setpts, which has no closed form for the eased
// shapes, so T(x) is tabulated at 24 even steps of the source and the table becomes a piecewise-linear setpts
// expression. The preview reads the same table backwards. src/utils/speedRamp.ts does the same arithmetic for the
// renderer; src/utils/speedRamp.test.ts checks that the two agree.
//
// Sound cannot follow a changing speed (atempo takes one fixed factor), so the export mutes the sound of a ramped clip.

const MIN_SPEED = 0.1;
const MAX_SPEED = 8;
const SEGMENTS = 24;
const EASES = ['linear', 'ease-in', 'ease-out'];

const clampSpeed = (value, fallback) => {
    const n = Number(value);
    return Math.min(MAX_SPEED, Math.max(MIN_SPEED, Number.isFinite(n) && n > 0 ? n : fallback));
};

/** { from, to, ease } with safe numbers, or null when `raw` is not a ramp. */
const normalizeSpeedRamp = (raw) => {
    if (!raw || typeof raw !== 'object') return null;
    const from = clampSpeed(raw.from, 1);
    const to = clampSpeed(raw.to, 1);
    const ease = EASES.includes(raw.ease) ? raw.ease : 'linear';
    return { from, to, ease };
};

const easeOf = (ease, u) => (ease === 'ease-in' ? u * u : ease === 'ease-out' ? 1 - (1 - u) * (1 - u) : u);
const speedAtU = (ramp, u) => ramp.from + (ramp.to - ramp.from) * easeOf(ramp.ease, Math.min(1, Math.max(0, u)));

/** Integral of 1/speed(u) from a to b by Simpson's rule (8 sub-steps: far finer than a frame needs). */
const integrate = (ramp, a, b) => {
    const steps = 8;
    const h = (b - a) / steps;
    let sum = 1 / speedAtU(ramp, a) + 1 / speedAtU(ramp, b);
    for (let i = 1; i < steps; i += 1) sum += (i % 2 ? 4 : 2) / speedAtU(ramp, a + i * h);
    return (sum * h) / 3;
};

/** [{ x, t }]: source seconds into the clip and the seconds of output they take, at SEGMENTS + 1 points. */
const speedRampTable = (ramp, sourceSeconds) => {
    const L = Math.max(0.001, Number(sourceSeconds) || 0);
    const table = [{ x: 0, t: 0 }];
    for (let i = 1; i <= SEGMENTS; i += 1) {
        const previous = table[i - 1];
        table.push({ x: (L * i) / SEGMENTS, t: previous.t + L * integrate(ramp, (i - 1) / SEGMENTS, i / SEGMENTS) });
    }
    return table;
};

/** Seconds the whole source plays in. */
const speedRampDuration = (ramp, sourceSeconds) => speedRampTable(ramp, sourceSeconds)[SEGMENTS].t;

/** Source seconds played after `outputSeconds` of output (clamped to the source). */
const speedRampSourceOffset = (ramp, sourceSeconds, outputSeconds) => {
    const table = speedRampTable(ramp, sourceSeconds);
    const tau = Math.max(0, Number(outputSeconds) || 0);
    if (tau >= table[SEGMENTS].t) return table[SEGMENTS].x;
    let i = 0;
    while (i < SEGMENTS - 1 && tau > table[i + 1].t) i += 1;
    const a = table[i];
    const b = table[i + 1];
    return a.x + ((tau - a.t) / (b.t - a.t)) * (b.x - a.x);
};

const num = (value) => String(Math.round(Number(value) * 1e6) / 1e6);

/**
 * The setpts expression for a ramped clip: maps each frame's source time (PTS - STARTPTS, after trim) to its output
 * time. Piecewise linear over the table; past the end it carries on with the last slope.
 */
const buildSpeedRampSetpts = (ramp, sourceSeconds) => {
    const table = speedRampTable(ramp, sourceSeconds);
    const segment = (i) => {
        const a = table[i];
        const b = table[i + 1];
        return `${num(a.t)}+(ld(0)-${num(a.x)})*${num((b.t - a.t) / (b.x - a.x))}`;
    };
    let expr = segment(SEGMENTS - 1);
    for (let i = SEGMENTS - 2; i >= 0; i -= 1) expr = `if(lt(ld(0),${num(table[i + 1].x)}),${segment(i)},${expr})`;
    return `st(0,(PTS-STARTPTS)*TB);(${expr})/TB`;
};

module.exports = {
    normalizeSpeedRamp, speedRampTable, speedRampDuration, speedRampSourceOffset, buildSpeedRampSetpts, MIN_SPEED, MAX_SPEED, SEGMENTS, EASES,
};
