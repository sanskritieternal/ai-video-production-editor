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

/**
 * Transitions the export draws with fades, a zoom, a shake and a flash or burn laid over the picture (APP-197). They are built
 * from the same pieces the preview uses. `p` is the progress of the transition (0 to 1) over its length d, centred on the cut:
 * the outgoing picture fades from 1 to 0 over `out.fade` (progress values, may run past 1 when the preview never reaches 0) and
 * is on screen until `out.until`; the incoming picture is on screen from `in.from` and fades in over `in.fade`. `zoom` is the
 * scale of the picture at progress 0 and 1. `shake` moves the picture sideways by `amp` pixels of a 1920 wide picture.
 * `overlay` is a white or burn layer whose opacity is `expr` of the progress P.
 */
const EFFECT_TRANSITIONS = new Map([
    ['fade to white', { id: 'fade-to-white', out: { fade: [0, 1], until: 1 }, in: { fade: [0, 1], from: 0 }, overlay: { kind: 'white', expr: '0.7*sin(PI*P)' } }],
    ['dip to white', { id: 'dip-to-white', out: { fade: [0, 0.5], until: 0.5 }, in: { fade: [0.5, 1], from: 0.5 }, overlay: { kind: 'white', expr: '0.8*max(0,1-abs(2*P-1))' } }],
    ['zoom in', { id: 'zoom-in', out: { fade: null, until: 1, zoom: [1, 1.12] }, in: { fade: [0, 1], from: 0, zoom: [1.08, 1] } }],
    ['glitch cut', {
        id: 'glitch-cut',
        out: { fade: [0, 1], until: 1, shake: { amp: 34, freq: 120, phase: 0, mode: 'out' } },
        in: { fade: [0, 1], from: 0, shake: { amp: 26, freq: 130, phase: 1.7, mode: 'in' } },
        overlay: { kind: 'white', expr: 'max(0,0.28-abs(P-0.5)*0.7)' },
    }],
    ['lightning flash', {
        id: 'lightning-flash',
        out: { fade: [0, 1 / 1.3], until: 0.58 },
        in: { fade: [0.34, 1], from: 0.34, shake: { amp: 8, freq: 80, phase: 0, mode: 'out' } },
        overlay: { kind: 'white', expr: '0.95*sin(PI*P)' },
    }],
    ['film burn', { id: 'film-burn', out: { fade: [0, 1 / 0.92], until: 1 }, in: { fade: [0.18, 1], from: 0.18 }, overlay: { kind: 'burn', expr: '0.85*sin(PI*P)' } }],
]);

const effectTransitionOf = (type) => EFFECT_TRANSITIONS.get(String(type || '').trim().toLowerCase()) || null;

const NO_TRANSITION = /^(none|cut|hard cut)$/i;

/** True when the export draws this kind itself; false when it is exported as a Cross Fade of the same length. */
const transitionIsDrawn = (type) => SUPPORTED_TRANSITIONS.has(String(type || '').trim().toLowerCase()) || Boolean(motionTransitionOf(type)) || Boolean(effectTransitionOf(type));

/**
 * How a transition is exported. Cross Fade and Fade to Black are drawn as named. Any other kind (Dip to White,
 * Whip Pan, ...) is exported as a Cross Fade of the same length, so one transition the export cannot draw never
 * stops the whole film. null means no transition. The six directional kinds (Whip Pan, Whip Pan Left/Right, Swipe Left, Push Up/Down) come back as their own ids.
 */
const transitionKind = (type) => {
    const key = String(type || '').trim().toLowerCase();
    if (!key || NO_TRANSITION.test(key)) return null;
    if (MOTION_TRANSITIONS.has(key)) return MOTION_TRANSITIONS.get(key).id;
    if (EFFECT_TRANSITIONS.has(key)) return EFFECT_TRANSITIONS.get(key).id;
    return SUPPORTED_TRANSITIONS.get(key) || 'crossfade';
};

const MAX_TRANSITION_SECONDS = 3;
const ADJACENT_SECONDS = 0.05;

/**
 * Adds `holdBefore`, `holdAfter`, `fadeIn` and `fadeOut` (seconds) to the picture entries that take part in a
 * supported transition. Entries are not reordered; the originals are not changed.
 */
const planTransitions = (entries) => {
    const result = entries.map((entry) => ({ ...entry, holdBefore: 0, holdAfter: 0, fadeIn: 0, fadeOut: 0, fadeInAt: 0, fadeOutLead: 0, motionIn: null, motionOut: null, effectIn: null, effectOut: null, overlayOut: null }));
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
            const effect = effectTransitionOf(entry.clip?.transitionOut?.type);
            if (effect) {
                // Fades, zoom, shake and a flash or burn: the picture of each clip is held for the stretch of the transition it is on screen.
                const t0 = entry.end - d / 2;
                const holdOut = Math.max(0, (effect.out.until - 0.5) * d);
                const holdIn = Math.max(0, (0.5 - effect.in.from) * d);
                entry.holdAfter = Math.max(entry.holdAfter, holdOut);
                next.holdBefore = Math.max(next.holdBefore, holdIn);
                entry.effectOut = { ...effect.out, t0, d, hold: holdOut };
                next.effectIn = { ...effect.in, t0, d };
                if (effect.out.fade) {
                    entry.fadeOut = (effect.out.fade[1] - effect.out.fade[0]) * d;
                    entry.fadeOutLead = 0.5 * d + holdOut - effect.out.fade[0] * d;
                }
                if (effect.in.fade) {
                    next.fadeIn = (effect.in.fade[1] - effect.in.fade[0]) * d;
                    next.fadeInAt = Math.max(0, (effect.in.fade[0] - effect.in.from) * d);
                }
                if (effect.overlay) entry.overlayOut = { ...effect.overlay, t0, d };
                return;
            }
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
    terms.x.push(...buildShakeTerms(entry));
    return { x: terms.x.join('+'), y: terms.y.join('+') };
};

/** The shake of a glitch or flash as an addition to the overlay x offset (fractions of the canvas width), only while the transition runs. */
const buildShakeTerms = (entry) => {
    const terms = [];
    [entry.effectIn, entry.effectOut].forEach((effect) => {
        if (!effect?.shake) return;
        const s = effect.shake;
        const p = `clip((t-${motionNum(effect.t0)})/${motionNum(effect.d)},0,1)`;
        const weight = s.mode === 'in' ? p : `(1-${p})`;
        terms.push(`between(t,${motionNum(effect.t0)},${motionNum(effect.t0 + effect.d)})*${motionNum(s.amp / 1920)}*${weight}*sin(t*${motionNum(s.freq)}+${motionNum(s.phase || 0)})`);
    });
    return terms;
};

/**
 * Extra scale factor (an ffmpeg expression of the clip's own time `t`, empty when the clip does not zoom) for a clip that zooms
 * out of or into a transition. The picture's own time starts at 0 where its held start begins.
 */
const buildZoomFactor = (entry, { visibleDuration }) => {
    const parts = [];
    const ramp = (zoom, start, duration) => `(${motionNum(zoom[0])}+(${motionNum(zoom[1])}-${motionNum(zoom[0])})*clip((t-${motionNum(start)})/${motionNum(duration)},0,1))`;
    if (entry.effectIn?.zoom) parts.push(ramp(entry.effectIn.zoom, -entry.effectIn.from * entry.effectIn.d, entry.effectIn.d));
    if (entry.effectOut?.zoom) parts.push(ramp(entry.effectOut.zoom, visibleDuration - (0.5 * entry.effectOut.d + (entry.effectOut.hold || 0)), entry.effectOut.d));
    return parts.join('*');
};

/** The flashes and burns to lay over the finished picture: { kind, expr, t0, d } for each transition that has one. */
const buildTransitionOverlays = (entries) => entries.filter((entry) => entry.overlayOut).map((entry) => entry.overlayOut);

/**
 * One source filter chain that makes the flash or burn layer for a transition: a layer of the canvas size that lasts d seconds,
 * with its opacity set by the overlay's expression of the progress P, placed on the timeline at t0. The burn is the preview's
 * diagonal pale yellow to orange to deep red wash.
 */
const buildOverlayFilter = (overlay, { width, height, fps }) => {
    const size = `${Math.round(Number(width) || 1920)}x${Math.round(Number(height) || 1080)}`;
    const alpha = overlay.expr.replace(/\bP\b/g, `(T/${motionNum(overlay.d)})`);
    const place = `setpts=PTS-STARTPTS+${motionNum(overlay.t0)}/TB`;
    if (overlay.kind === 'burn') {
        // The preview's wash: a diagonal gradient from pale yellow (top left) through orange and red to deep red (bottom right).
        const w = Math.round(Number(width) || 1920);
        const h = Math.round(Number(height) || 1080);
        const along = `(X*${w}+Y*${h})/${w * w + h * h}`;
        const stops = [[0, [255, 245, 190, 229.5]], [0.38, [255, 180, 66, 158.1]], [0.72, [255, 86, 28, 114.75]], [1, [20, 5, 0, 38.25]]];
        const channel = (index) => {
            const v = stops.map((stop) => stop[1][index]);
            return `if(lt(ld(0),0.38),${v[0]}+(${v[1]}-${v[0]})*ld(0)/0.38,if(lt(ld(0),0.72),${v[1]}+(${v[2]}-${v[1]})*(ld(0)-0.38)/0.34,${v[2]}+(${v[3]}-${v[2]})*(ld(0)-0.72)/0.28))`;
        };
        const set = `st(0,${along});`;
        return `color=c=black:s=${size}:r=${Number(fps) || 30}:d=${motionNum(overlay.d)},`
            + `format=gbrap,geq=r='${set}${channel(0)}':g='${set}${channel(1)}':b='${set}${channel(2)}':a='${set}(${channel(3)})*clip(${alpha},0,1)',format=rgba,${place}`;
    }
    return `color=c=white:s=${size}:r=${Number(fps) || 30}:d=${motionNum(overlay.d)},format=gbrap,geq=r=255:g=255:b=255:a='255*clip(${alpha},0,1)',format=rgba,${place}`;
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

/**
 * Writes each text clip's words to its own file. By default in a new temp folder; with `into` (an existing work folder the command runs in)
 * the files go there. `names` are the short file names (t0.txt, ...) to use in the filter when ffmpeg runs from that folder, so no
 * absolute path (and no apostrophe in a user name) is ever part of the filter.
 */
const writeTextFiles = (entries, into = null) => {
    const dir = into || fs.mkdtempSync(path.join(os.tmpdir(), 'avpe-text-'));
    const names = entries.map((entry, index) => {
        const name = `t${index}.txt`;
        fs.writeFileSync(path.join(dir, name), String(entry.content ?? ''), 'utf8');
        return name;
    });
    const files = names.map((name) => path.join(dir, name));
    return { dir, files, names, cleanup: () => { try { fs.rmSync(dir, { recursive: true, force: true }); } catch { /* temp folder: the OS clears it */ } } };
};

module.exports = { planTransitions, transitionKind, transitionIsDrawn, motionTransitionOf, effectTransitionOf, EFFECT_TRANSITIONS, buildZoomFactor, buildTransitionOverlays, buildOverlayFilter, buildMotionOffsets, buildMotionBlurFilters, MOTION_TRANSITIONS, resolveTextFontFile, buildTextFilter, writeTextFiles, MAX_TRANSITION_SECONDS };
