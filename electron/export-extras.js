// Text clips and transitions in the FFmpeg export.
//
// Text clips (titles, chapter cards) are drawn with drawtext over the finished picture for exactly the
// time the clip sits on the timeline. The words go in through a small text file, so apostrophes, colons
// and accents need no escaping.
//
// A cross fade needs both pictures at once, but the clips only touch. To keep every other clip, the
// voiceover and the text where they are, each side is held for half the fade (its first or last frame is
// repeated) and the incoming picture fades in over the outgoing one for the whole fade. A "fade to black"
// fades the outgoing picture out over its last seconds. Any other kind is exported as a cross fade of the same length.

const fs = require('fs');
const os = require('os');
const path = require('path');

const SUPPORTED_TRANSITIONS = new Map([
    ['cross fade', 'crossfade'],
    ['crossfade', 'crossfade'],
    ['fade to black', 'fadeblack'],
]);

/**
 * Directional transitions the export draws itself: the outgoing picture slides out and the incoming one slides in
 * over the same stretch of time as a cross fade (centred on the cut). `dx`/`dy` is the way the OUTGOING picture
 * leaves, as a fraction of the canvas (+x right, +y down); the incoming picture arrives from the opposite side.
 * "Whip Pan Left" is the camera whipping left, so the picture streaks to the right. Whips ease hard and blur
 * along the move; pushes ease softly and stay sharp.
 */
const MOTION_TRANSITIONS = new Map([
    ['whip pan left', { id: 'whip-pan-left', dx: 1, dy: 0, ease: 'whip', blur: 'horizontal' }],
    ['whip pan right', { id: 'whip-pan-right', dx: -1, dy: 0, ease: 'whip', blur: 'horizontal' }],
    ['push up', { id: 'push-up', dx: 0, dy: -1, ease: 'smooth', blur: null }],
    ['push down', { id: 'push-down', dx: 0, dy: 1, ease: 'smooth', blur: null }],
    ['swipe left', { id: 'swipe-left', dx: -1, dy: 0, ease: 'smooth', blur: null }],
    ['whip pan', { id: 'whip-pan', dx: -1, dy: 0, ease: 'whip', blur: 'horizontal' }],
]);

const motionTransitionOf = (type) => MOTION_TRANSITIONS.get(String(type || '').trim().toLowerCase()) || null;

const NO_TRANSITION = /^(none|cut|hard cut)$/i;

/** True when the export draws this kind itself; false when it is exported as a Cross Fade of the same length. */
const transitionIsDrawn = (type) => SUPPORTED_TRANSITIONS.has(String(type || '').trim().toLowerCase()) || Boolean(motionTransitionOf(type));

/**
 * How a transition is exported. Cross Fade and Fade to Black are drawn as named. Any other kind (Dip to White,
 * Whip Pan, ...) is exported as a Cross Fade of the same length, so one transition the export cannot draw never
 * stops the whole film. null means no transition. The six directional kinds (Whip Pan, Whip Pan Left/Right, Swipe Left, Push Up/Down) come back as their own ids.
 */
const transitionKind = (type) => {
    const key = String(type || '').trim().toLowerCase();
    if (!key || NO_TRANSITION.test(key)) return null;
    if (MOTION_TRANSITIONS.has(key)) return MOTION_TRANSITIONS.get(key).id;
    return SUPPORTED_TRANSITIONS.get(key) || 'crossfade';
};

const MAX_TRANSITION_SECONDS = 3;
const ADJACENT_SECONDS = 0.05;

/**
 * Adds `holdBefore`, `holdAfter`, `fadeIn` and `fadeOut` (seconds) to the picture entries that take part in a
 * supported transition. Entries are not reordered; the originals are not changed.
 */
const planTransitions = (entries) => {
    const result = entries.map((entry) => ({ ...entry, holdBefore: 0, holdAfter: 0, fadeIn: 0, fadeOut: 0, motionIn: null, motionOut: null }));
    const byTrack = new Map();
    result.forEach((entry) => {
        const key = entry.clip?.trackId ?? '';
        if (!byTrack.has(key)) byTrack.set(key, []);
        byTrack.get(key).push(entry);
    });
    for (const list of byTrack.values()) {
        list.sort((a, b) => a.start - b.start);
        list.forEach((entry, index) => {
            const kind = transitionKind(entry.clip?.transitionOut?.type);
            const wanted = Number(entry.clip?.transitionOut?.duration);
            if (!kind || !(wanted > 0)) return;
            if (kind === 'fadeblack') {
                entry.fadeOut = Math.min(wanted, MAX_TRANSITION_SECONDS, entry.end - entry.start);
                return;
            }
            const next = list[index + 1];
            if (!next || Math.abs(next.start - entry.end) > ADJACENT_SECONDS) return;
            // A fade can be no longer than either clip allows it to be.
            const d = Math.min(wanted, MAX_TRANSITION_SECONDS, entry.end - entry.start, next.end - next.start);
            if (d <= 0.04) return;
            entry.holdAfter = Math.max(entry.holdAfter, d / 2);
            next.holdBefore = Math.max(next.holdBefore, d / 2);
            const motion = motionTransitionOf(entry.clip?.transitionOut?.type);
            if (motion) {
                // Slides instead of a fade: both pictures stay fully opaque and move across the canvas.
                entry.motionOut = { ...motion, duration: d };
                next.motionIn = { ...motion, duration: d };
                return;
            }
            next.fadeIn = Math.max(next.fadeIn, d);
        });
    }
    return result;
};

const motionNum = (value) => String(Math.round(Number(value) * 1e5) / 1e5);

/** ffmpeg expression (0..1) for the eased progress of a slide that starts at timeline second `from` and lasts `duration`. */
const motionProgressExpr = (ease, from, duration) => {
    const p = `clip((t-${motionNum(from)})/${motionNum(duration)},0,1)`;
    // whip: a quintic ease in and out (slow, then a fast streak across the middle); push: smoothstep.
    return ease === 'whip'
        ? `if(lt(${p},0.5),16*pow(${p},5),1-pow(2-2*${p},5)/2)`
        : `(${p}*${p}*(3-2*${p}))`;
};

/**
 * Extra overlay offsets (fractions of the canvas width and height, as ffmpeg expressions) for a clip that slides in
 * and/or out. `picture` is where the clip's picture sits on the timeline, holds included: { start, end }.
 * Returns { x, y } strings that are empty when the clip does not slide, so other clips are untouched.
 */
const buildMotionOffsets = (entry, picture) => {
    const terms = { x: [], y: [] };
    if (entry.motionIn) {
        const m = entry.motionIn;
        const e = motionProgressExpr(m.ease, picture.start, m.duration);
        if (m.dx) terms.x.push(`${motionNum(-m.dx)}*(1-${e})`);
        if (m.dy) terms.y.push(`${motionNum(-m.dy)}*(1-${e})`);
    }
    if (entry.motionOut) {
        const m = entry.motionOut;
        const e = motionProgressExpr(m.ease, picture.end - m.duration, m.duration);
        if (m.dx) terms.x.push(`${motionNum(m.dx)}*${e}`);
        if (m.dy) terms.y.push(`${motionNum(m.dy)}*${e}`);
    }
    return { x: terms.x.join('+'), y: terms.y.join('+') };
};

/**
 * Motion-blur filters for a whip (clip-relative time, applied to the clip's own stream before it is placed on the
 * canvas). Blurs along the direction of the move for the middle 70 percent of the slide.
 */
const buildMotionBlurFilters = (entry, { visibleDuration, width }) => {
    const filters = [];
    const sigma = Math.max(2, Math.round((Number(width) || 1920) / 64));
    const add = (motion, from) => {
        if (!motion?.blur) return;
        const a = from + motion.duration * 0.15;
        const b = from + motion.duration * 0.85;
        const axis = motion.blur === 'horizontal' ? `sigma=${sigma}:sigmaV=0` : `sigma=0:sigmaV=${sigma}`;
        filters.push(`format=rgba,gblur=${axis}:steps=2:enable='between(t,${motionNum(a)},${motionNum(b)})'`);
    };
    add(entry.motionIn, 0);
    add(entry.motionOut, Math.max(0, visibleDuration - (entry.motionOut?.duration || 0)));
    return filters;
};

const FONT_FILES = {
    win32: {
        georgia: 'georgia.ttf', arial: 'arial.ttf', 'times new roman': 'times.ttf', verdana: 'verdana.ttf', tahoma: 'tahoma.ttf',
        'trebuchet ms': 'trebuc.ttf', 'courier new': 'cour.ttf', calibri: 'calibri.ttf', cambria: 'cambria.ttc', 'segoe ui': 'segoeui.ttf',
        impact: 'impact.ttf', 'palatino linotype': 'pala.ttf',
    },
    darwin: {
        georgia: 'Georgia.ttf', arial: 'Arial.ttf', 'times new roman': 'Times New Roman.ttf', verdana: 'Verdana.ttf', helvetica: 'Helvetica.ttc',
    },
};
const FONT_DIRS = { win32: ['C:\\Windows\\Fonts'], darwin: ['/System/Library/Fonts/Supplemental', '/Library/Fonts', '/System/Library/Fonts'], linux: ['/usr/share/fonts/truetype/dejavu'] };
const FONT_FALLBACK = { win32: ['arial.ttf', 'segoeui.ttf'], darwin: ['Arial.ttf', 'Helvetica.ttc'], linux: ['DejaVuSans.ttf'] };

/** The font file for a font name, or the platform default; null when none exists (drawtext then uses fontconfig). */
const resolveTextFontFile = (fontName, { platform = process.platform, exists = fs.existsSync } = {}) => {
    const dirs = FONT_DIRS[platform] || [];
    const named = (FONT_FILES[platform] || {})[String(fontName || '').trim().toLowerCase()];
    const candidates = [...(named ? [named] : []), ...(FONT_FALLBACK[platform] || [])];
    for (const file of candidates) {
        for (const dir of dirs) {
            const full = path.join(dir, file);
            try { if (exists(full)) return full; } catch { /* next */ }
        }
    }
    return null;
};

const hexColor = (value, fallback = 'white') => {
    const text = String(value || '').trim();
    return /^#[0-9a-f]{6}$/i.test(text) ? `0x${text.slice(1)}` : /^#[0-9a-f]{3}$/i.test(text) ? `0x${text.slice(1).split('').map((c) => c + c).join('')}` : fallback;
};

const positionExpr = (position) => {
    const [vertical, horizontal] = !position || position === 'center' ? ['center', 'center'] : String(position).split('-');
    const x = horizontal === 'left' ? 'w*0.05' : horizontal === 'right' ? 'w-text_w-w*0.05' : '(w-text_w)/2';
    const y = vertical === 'top' ? 'h*0.06' : vertical === 'bottom' ? 'h-text_h-h*0.06' : '(h-text_h)/2';
    return { x, y };
};

const num = (value, digits = 3) => String(Math.round(Number(value) * 10 ** digits) / 10 ** digits);
const quotePath = (file) => String(file).replace(/\\/g, '/').replace(/'/g, '').replace(/:/g, '\\:');

/**
 * One drawtext filter per text clip. `textFile` is a UTF-8 file holding the words. The size is the clip's
 * size at 1080 lines, scaled to the picture height; the words fade in and out over at most 0.4 s.
 */
const buildTextFilter = (entry, { height, textFile, fontFile }) => {
    const start = Number(entry.start);
    const end = Number(entry.end);
    const size = Math.max(8, Math.round((Number(entry.size) || 72) * (Number(height) || 1080) / 1080));
    const { x, y } = positionExpr(entry.position);
    const fade = Math.max(0.05, Math.min(0.4, (end - start) / 3));
    const alpha = `if(lt(t,${num(start)}),0,if(lt(t,${num(start + fade)}),(t-${num(start)})/${num(fade)},if(lt(t,${num(end - fade)}),1,if(lt(t,${num(end)}),(${num(end)}-t)/${num(fade)},0))))`;
    const parts = [
        fontFile ? `fontfile='${quotePath(fontFile)}'` : '',
        `textfile='${quotePath(textFile)}'`,
        `fontsize=${size}`,
        `fontcolor=${hexColor(entry.color)}`,
        'borderw=' + Math.max(1, Math.round(size * 0.025)),
        'bordercolor=black@0.35',
        'shadowcolor=black@0.45',
        `shadowx=${Math.max(1, Math.round(size * 0.03))}`,
        `shadowy=${Math.max(1, Math.round(size * 0.03))}`,
        `x=${x}`,
        `y=${y}`,
        `alpha='${alpha}'`,
        `enable='between(t,${num(start)},${num(end)})'`,
    ];
    if (entry.background?.enabled) {
        const pad = Math.round(Number(entry.background.paddingX) || size * 0.3);
        parts.push('box=1', `boxcolor=${hexColor(entry.background.color, 'black')}@${num(Math.min(1, Math.max(0, Number(entry.background.opacity) ?? 0.7)), 2)}`, `boxborderw=${pad}`);
    }
    return `drawtext=${parts.filter(Boolean).join(':')}`;
};

/** Writes each text clip's words to its own file in a new temp folder. Returns the folder and a clean-up function. */
const writeTextFiles = (entries) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'avpe-text-'));
    const files = entries.map((entry, index) => {
        const file = path.join(dir, `t${index}.txt`);
        fs.writeFileSync(file, String(entry.content ?? ''), 'utf8');
        return file;
    });
    return { dir, files, cleanup: () => { try { fs.rmSync(dir, { recursive: true, force: true }); } catch { /* temp folder: the OS clears it */ } } };
};

module.exports = { planTransitions, transitionKind, transitionIsDrawn, motionTransitionOf, buildMotionOffsets, buildMotionBlurFilters, MOTION_TRANSITIONS, resolveTextFontFile, buildTextFilter, writeTextFiles, MAX_TRANSITION_SECONDS };
